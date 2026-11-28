import { WORLDS } from '../data/levels';
import { CharacterSpec } from '../types/game';
import {
  CANVAS_H,
  CANVAS_W,
  COLS,
  keysRemaining,
  LevelRuntime,
  ROWS,
  TILE,
} from './gameEngine';

export function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  frame: string[],
  palette: Record<string, string>,
  x: number,
  y: number,
  flipX = false,
  scale = 1
) {
  const h = frame.length;
  const w = frame[0]?.length ?? 16;
  for (let row = 0; row < h; row++) {
    const line = frame[row];
    for (let col = 0; col < w; col++) {
      const ch = line[col];
      if (ch === '.') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      const drawCol = flipX ? w - 1 - col : col;
      ctx.fillRect(
        Math.round(x + drawCol * scale),
        Math.round(y + row * scale),
        scale,
        scale
      );
    }
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, rt: LevelRuntime) {
  const world = WORLDS[rt.level.world];
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, world.skyTop);
  grad.addColorStop(1, world.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle pixel scenery silhouettes per world
  if (rt.level.world === 1) {
    // Pixel clouds
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    const clouds = [
      [34, 28, 42],
      [172, 20, 50],
      [304, 34, 44],
    ];
    for (const [cx, cy, cw] of clouds) {
      const ox = ((cx + rt.timeSec * 3.5) % (CANVAS_W + 60)) - 30;
      ctx.fillRect(Math.floor(ox), cy, cw, 8);
      ctx.fillRect(Math.floor(ox) + 8, cy - 4, cw - 16, 4);
    }
    // Distant pixel city skyline
    const buildings = [
      [0, 126, 44, 114],
      [40, 96, 38, 144],
      [76, 138, 42, 102],
      [114, 84, 46, 156],
      [158, 118, 36, 122],
      [192, 92, 48, 148],
      [238, 134, 40, 106],
      [276, 78, 44, 162],
      [318, 112, 38, 128],
      [352, 98, 36, 142],
    ];
    ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
    for (const [bx, by, bw, bh] of buildings) {
      ctx.fillRect(bx, by, bw, bh);
    }
    // Lit pixel windows
    ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
    for (const [bx, by, bw] of buildings) {
      for (let wy = by + 8; wy < 188; wy += 12) {
        for (let wx = bx + 6; wx < bx + bw - 8; wx += 10) {
          if ((wx + wy) % 3 !== 0) {
            ctx.fillRect(wx, wy, 4, 5);
          }
        }
      }
    }

    // Background street strip & dashed lane markings (purely decorative)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.fillRect(0, 190, CANVAS_W, 3);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.42)';
    ctx.fillRect(0, 193, CANVAS_W, 17);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
    for (let lx = 6; lx < CANVAS_W; lx += 18) {
      ctx.fillRect(lx, 200, 9, 2);
    }

    // Decorative pixel-art traffic lights
    const lightSpots = [68, 196, 316];
    const lightCycle = Math.floor(rt.timeSec * 0.65) % 4; // 0,1 = green, 2 = amber, 3 = red
    for (let i = 0; i < lightSpots.length; i++) {
      const tx = lightSpots[i];
      const phase = (lightCycle + i) % 4;
      // Pole & base
      ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
      ctx.fillRect(tx + 2, 178, 2, 16);
      ctx.fillRect(tx + 1, 192, 4, 2);
      // Traffic light housing
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(tx, 164, 6, 15);
      // Bulbs: red, amber, green
      ctx.fillStyle = phase === 3 ? '#ef4444' : 'rgba(127, 29, 29, 0.45)';
      ctx.fillRect(tx + 2, 166, 2, 3);
      ctx.fillStyle = phase === 2 ? '#facc15' : 'rgba(113, 63, 18, 0.45)';
      ctx.fillRect(tx + 2, 170, 2, 3);
      ctx.fillStyle = phase <= 1 ? '#22c55e' : 'rgba(20, 83, 45, 0.45)';
      ctx.fillRect(tx + 2, 174, 2, 3);
    }

    // Decorative pixel-art cars cruising along the background street
    const cars = [
      { offset: 40, speed: 22, body: '#facc15', roof: '#fef08a', dir: 1 },  // Yellow taxi
      { offset: 205, speed: -18, body: '#ef4444', roof: '#fca5a5', dir: -1 }, // Red sedan
      { offset: 320, speed: 15, body: '#38bdf8', roof: '#bae6fd', dir: 1 },  // Sky compact
    ];
    for (const car of cars) {
      const span = CANVAS_W + 48;
      const rawX = (car.offset + rt.timeSec * car.speed) % span;
      const cx = Math.floor(rawX < 0 ? rawX + span : rawX) - 24;
      const cy = car.dir === 1 ? 196 : 189;
      ctx.save();
      ctx.globalAlpha = 0.82;
      // Car roof & windshield
      ctx.fillStyle = car.roof;
      ctx.fillRect(cx + 4, cy, 10, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(car.dir === 1 ? cx + 9 : cx + 5, cy + 1, 4, 3);
      // Car body
      ctx.fillStyle = car.body;
      ctx.fillRect(cx, cy + 4, 18, 5);
      // Headlight & taillight
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(car.dir === 1 ? cx + 17 : cx, cy + 5, 1, 2);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(car.dir === 1 ? cx : cx + 17, cy + 5, 1, 2);
      // Wheels
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx + 2, cy + 8, 4, 3);
      ctx.fillRect(cx + 12, cy + 8, 4, 3);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx + 3, cy + 9, 2, 1);
      ctx.fillRect(cx + 13, cy + 9, 2, 1);
      ctx.restore();
    }
  } else if (rt.level.world === 2) {
    // Sun & mesas
    ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
    ctx.fillRect(310, 26, 26, 26);
    ctx.fillStyle = 'rgba(154, 52, 18, 0.25)';
    ctx.fillRect(16, 152, 74, 88);
    ctx.fillRect(140, 168, 96, 72);
    ctx.fillRect(274, 144, 82, 96);
  } else if (rt.level.world === 3) {
    // Drifting pixel snowflakes & cavern arches
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 18; i++) {
      const sx = (i * 53 + Math.floor(rt.timeSec * (8 + (i % 3) * 4))) % CANVAS_W;
      const sy = (i * 37 + Math.floor(rt.timeSec * (12 + (i % 4) * 3))) % CANVAS_H;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.fillRect(40, 0, 22, 48);
    ctx.fillRect(180, 0, 28, 36);
    ctx.fillRect(310, 0, 18, 52);
  } else {
    // Obsidian Keep pillars & floating embers
    ctx.fillStyle = 'rgba(24, 24, 27, 0.45)';
    ctx.fillRect(48, 0, 24, CANVAS_H);
    ctx.fillRect(182, 0, 24, CANVAS_H);
    ctx.fillRect(314, 0, 24, CANVAS_H);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
    for (let i = 0; i < 14; i++) {
      const ex = (i * 41 + Math.floor(Math.sin(rt.timeSec + i) * 6) + CANVAS_W) % CANVAS_W;
      const ey = (CANVAS_H - ((i * 29 + Math.floor(rt.timeSec * 18)) % CANVAS_H));
      ctx.fillRect(ex, ey, 2, 2);
    }
  }
}

export function renderLevel(
  ctx: CanvasRenderingContext2D,
  rt: LevelRuntime,
  char: CharacterSpec,
  options?: { hidePlayer?: boolean }
) {
  ctx.imageSmoothingEnabled = false;
  drawBackground(ctx, rt);

  const world = WORLDS[rt.level.world];
  const remainingKeys = keysRemaining(rt);

  // Draw tiles
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const ch = rt.grid[ty][tx];
      const px = tx * TILE;
      const py = ty * TILE;

      if (ch === '#') {
        const aboveIsSolid = ty > 0 && rt.grid[ty - 1][tx] === '#';
        ctx.fillStyle = world.tileMain;
        ctx.fillRect(px, py, TILE, TILE);
        // Brick details
        ctx.fillStyle = world.tileDark;
        ctx.fillRect(px, py + 7, TILE, 1);
        ctx.fillRect(px + 7, py, 1, 7);
        ctx.fillRect(px + 3, py + 8, 1, 8);
        ctx.fillRect(px + 12, py + 8, 1, 8);
        if (!aboveIsSolid) {
          ctx.fillStyle = world.tileTop;
          ctx.fillRect(px, py, TILE, 3);
          ctx.fillRect(px + 2, py + 3, 3, 1);
          ctx.fillRect(px + 10, py + 3, 4, 1);
        }
      } else if (ch === 'I') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(px, py, TILE, 3);
        ctx.fillRect(px + 2, py + 5, 4, 2);
        ctx.fillRect(px + 9, py + 10, 5, 2);
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(px, py + 14, TILE, 2);
      } else if (ch === '-') {
        ctx.fillStyle = world.platformColor;
        ctx.fillRect(px, py, TILE, 5);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(px + 2, py + 1, 2, 1);
        ctx.fillRect(px + 12, py + 1, 2, 1);
        ctx.fillStyle = world.tileDark;
        ctx.fillRect(px, py + 5, TILE, 1);
      } else if (ch === 'X') {
        const cb = rt.crumbles.find((b) => b.tx === tx && b.ty === ty);
        if (cb && cb.state === 'gone') {
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(px + 2, py + 2, 2, 2);
          ctx.fillRect(px + 12, py + 2, 2, 2);
          ctx.fillRect(px + 2, py + 12, 2, 2);
          ctx.fillRect(px + 12, py + 12, 2, 2);
        } else {
          const jx = cb?.state === 'shaking' ? (Math.sin(rt.timeSec * 60) > 0 ? 1 : -1) : 0;
          ctx.fillStyle = cb?.state === 'shaking' ? '#fca5a5' : '#94a3b8';
          ctx.fillRect(px + jx, py, TILE, TILE);
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + jx + 3, py + 2, 1, 5);
          ctx.fillRect(px + jx + 4, py + 7, 5, 1);
          ctx.fillRect(px + jx + 9, py + 8, 1, 6);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(px + jx, py, TILE, 2);
        }
      } else if (ch === 'G') {
        if (remainingKeys > 0) {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px + 6, py + 5, 4, 6);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(px + 7, py + 7, 2, 3);
        } else {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
          ctx.fillRect(px + 2, py + 2, 2, 12);
          ctx.fillRect(px + 12, py + 2, 2, 12);
        }
      } else if (ch === 'R') {
        const solid = !rt.switchActive;
        if (solid) {
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#fca5a5';
          ctx.fillRect(px + 3, py + 3, 10, 2);
          ctx.fillRect(px + 3, py + 11, 10, 2);
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
          ctx.fillRect(px + 1, py + 1, 2, 14);
          ctx.fillRect(px + 13, py + 1, 2, 14);
        }
      } else if (ch === 'T') {
        const solid = rt.switchActive;
        if (solid) {
          ctx.fillStyle = '#0d9488';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#99f6e4';
          ctx.fillRect(px + 3, py + 3, 10, 2);
          ctx.fillRect(px + 3, py + 11, 10, 2);
        } else {
          ctx.fillStyle = 'rgba(20, 184, 166, 0.22)';
          ctx.fillRect(px + 1, py + 1, 2, 14);
          ctx.fillRect(px + 13, py + 1, 2, 14);
        }
      } else if (ch === '1') {
        // Toggle floor switch
        ctx.fillStyle = '#475569';
        ctx.fillRect(px + 1, py + 13, 14, 3);
        ctx.fillStyle = rt.switchActive ? '#14b8a6' : '#ef4444';
        ctx.fillRect(px + 3, rt.switchActive ? py + 11 : py + 9, 10, rt.switchActive ? 2 : 4);
      } else if (ch === 'B') {
        const sp = rt.springs.find((s) => s.tx === tx && s.ty === ty);
        const stretched = (sp?.bounceTimer ?? 0) > 0;
        ctx.fillStyle = '#475569';
        ctx.fillRect(px + 2, py + 13, 12, 3);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(px + 5, stretched ? py + 6 : py + 10, 6, stretched ? 7 : 3);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(px + 2, stretched ? py + 3 : py + 7, 12, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(px + 4, stretched ? py + 3 : py + 7, 8, 1);
      } else if (ch === '^') {
        for (let s = 0; s < 3; s++) {
          const sx = px + 1 + s * 5;
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(sx, py + 12, 4, 4);
          ctx.fillRect(sx + 1, py + 8, 2, 4);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(sx + 1, py + 7, 1, 4);
        }
      } else if (ch === 'v') {
        for (let s = 0; s < 3; s++) {
          const sx = px + 1 + s * 5;
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(sx, py, 4, 4);
          ctx.fillRect(sx + 1, py + 4, 2, 4);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(sx + 1, py + 5, 1, 4);
        }
      } else if (ch === 'W') {
        const wave = Math.sin(rt.timeSec * 5 + tx) > 0 ? 1 : 0;
        ctx.fillStyle = world.hazardColor;
        ctx.fillRect(px, py + 5 + wave, TILE, 11 - wave);
        ctx.fillStyle = world.hazardGlow;
        ctx.fillRect(px + 1, py + 5 + wave, 5, 2);
        ctx.fillRect(px + 9, py + 6 - wave, 5, 1);
      } else if (ch === 'P' || ch === 'Q') {
        const pulse = Math.floor((rt.timeSec * 8) % 2);
        ctx.fillStyle = ch === 'P' ? '#a855f7' : '#06b6d4';
        ctx.fillRect(px + 2, py + 1, 12, 14);
        ctx.fillStyle = ch === 'P' ? '#e9d5ff' : '#cffafe';
        ctx.fillRect(px + 4 + pulse, py + 3, 8 - pulse * 2, 10);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(px + 6, py + 5, 4, 6);
      }
    }
  }

  // Moving platforms
  for (const mp of rt.movingPlatforms) {
    const mx = Math.round(mp.x);
    const my = Math.round(mp.y);
    if (rt.level.world === 3) {
      // Ice-metal bridge: steel beam + frost top + metal rivets
      ctx.fillStyle = '#64748b';
      ctx.fillRect(mx, my, mp.w, mp.h);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(mx, my, mp.w, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(mx, my + mp.h - 2, mp.w, 2);
      ctx.fillStyle = '#cbd5e1';
      for (let rx = 3; rx < mp.w - 2; rx += 6) {
        ctx.fillRect(mx + rx, my + 2, 2, 2);
      }
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(mx, my, mp.w, mp.h);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(mx + 1, my + 1, mp.w - 2, 1);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(mx, my + mp.h - 2, mp.w, 2);
    }
  }

  // Exit Door
  const dx = rt.door.tx * TILE;
  const dy = rt.door.ty * TILE;
  const doorOpen = remainingKeys === 0;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(dx + 1, dy + 1, 14, 15);
  ctx.fillStyle = doorOpen ? '#22c55e' : '#78350f';
  ctx.fillRect(dx + 2, dy + 2, 12, 14);
  if (doorOpen) {
    const glow = Math.sin(rt.timeSec * 6) > 0 ? '#bbf7d0' : '#4ade80';
    ctx.fillStyle = glow;
    ctx.fillRect(dx + 4, dy + 4, 8, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(dx + 7, dy + 7, 2, 4);
  } else {
    // Padlock icon
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(dx + 5, dy + 8, 6, 5);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(dx + 6, dy + 5, 4, 3);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(dx + 7, dy + 6, 2, 2);
  }

  // Coins
  for (const c of rt.coins) {
    if (c.collected) continue;
    const bob = Math.round(Math.sin(rt.timeSec * 4 + c.id) * 1.5);
    const spinPhase = Math.floor((rt.timeSec * 6 + c.id) % 4);
    const widths = [8, 6, 2, 6];
    const w = widths[spinPhase];
    const cx = Math.round(c.x - w / 2);
    const cy = Math.round(c.y - 4 + bob);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx, cy, w, 8);
    if (w >= 6) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx + 1, cy + 1, w - 2, 2);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(cx + 2, cy + 3, Math.max(1, w - 4), 3);
    }
  }

  // Keys
  for (const k of rt.keys) {
    if (k.collected) continue;
    const bob = Math.round(Math.sin(rt.timeSec * 4.5 + k.id) * 1.5);
    const kx = Math.round(k.x - 5);
    const ky = Math.round(k.y - 4 + bob);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(kx, ky + 1, 5, 5);
    ctx.fillRect(kx + 5, ky + 3, 6, 2);
    ctx.fillRect(kx + 8, ky + 5, 1, 2);
    ctx.fillRect(kx + 10, ky + 5, 1, 2);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(kx + 1, ky + 2, 2, 2);
  }

  // Patrolling Critters
  for (const cr of rt.critters) {
    if (!cr.alive) continue;
    const cx = Math.round(cr.x);
    const cy = Math.round(cr.y);
    const squish = Math.floor(cr.anim) % 2;
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(cx + 1, cy + 2 + squish, 10, 8 - squish);
    ctx.fillRect(cx, cy + 4 + squish, 12, 6 - squish);
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(cx + 3, cy + 3 + squish, 4, 2);
    // Eyes facing direction
    const eyeOffset = cr.vx > 0 ? 5 : 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx + eyeOffset, cy + 4 + squish, 2, 2);
    ctx.fillRect(cx + eyeOffset + 3, cy + 4 + squish, 2, 2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx + eyeOffset + (cr.vx > 0 ? 1 : 0), cy + 5 + squish, 1, 1);
    ctx.fillRect(cx + eyeOffset + 3 + (cr.vx > 0 ? 1 : 0), cy + 5 + squish, 1, 1);
  }

  // Player
  const p = rt.player;
  if (!options?.hidePlayer && !p.dead) {
    let frame = char.frames.idle;
    if (!p.onGround) {
      frame = p.vy < 0 ? char.frames.jump : char.frames.fall;
    } else if (Math.abs(p.vx) > 8) {
      frame = Math.floor(p.animTime) % 2 === 0 ? char.frames.run1 : char.frames.run2;
    }

    ctx.save();
    const anchorX = Math.round(p.x + p.w / 2);
    const anchorY = Math.round(p.y + p.h);
    ctx.translate(anchorX, anchorY);
    ctx.scale(p.squashX, p.squashY);
    if (p.won) {
      ctx.globalAlpha = Math.max(0, p.winTimer / 0.42);
    }
    drawPixelMatrix(ctx, frame, char.palette, -8, -15, p.facing === -1, 1);
    ctx.restore();
  }

  // Particles
  for (const pt of rt.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / 0.25));
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.ceil(pt.size), Math.ceil(pt.size));
  }
  ctx.globalAlpha = 1;
}
