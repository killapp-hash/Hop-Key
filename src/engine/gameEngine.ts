import { sfx } from '../audio/sfx';
import { CharacterSpec, LevelDef } from '../types/game';

export const TILE = 16;
export const COLS = 24;
export const ROWS = 15;
export const CANVAS_W = COLS * TILE; // 384
export const CANVAS_H = ROWS * TILE; // 240

const MOVE_SPEED = 104;
const GRAVITY_UP = 680;
const GRAVITY_DOWN = 760;
const MAX_FALL_SPEED = 290;
const JUMP_VEL = -282;
const SPRING_VEL = -420;

export interface InputState {
  left: boolean;
  right: boolean;
  down?: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  onIce: boolean;
  coyoteTimer: number;
  jumpBuffer: number;
  animTime: number;
  squashX: number;
  squashY: number;
  dead: boolean;
  deathTimer: number;
  portalCooldown: number;
  won: boolean;
  winTimer: number;
  ridingPlatformIdx: number;
  springLaunched: boolean;
}

export interface Collectible {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  value?: number;
}

export interface SpringObj {
  tx: number;
  ty: number;
  bounceTimer: number;
}

export interface CrumbleBlock {
  tx: number;
  ty: number;
  state: 'solid' | 'shaking' | 'gone';
  timer: number;
}

export interface SwitchObj {
  tx: number;
  ty: number;
  overlapping: boolean;
}

export interface PortalObj {
  tx: number;
  ty: number;
  kind: 'P' | 'Q';
}

export interface MovingPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  startX: number;
  startY: number;
  axis: 'x' | 'y' | 'xy';
  rangePx: number;
  rangeYPx: number;
  travelPx: number;
  speedPx: number;
  t: number;
  dx: number;
  dy: number;
}

export interface Critter {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  alive: boolean;
  anim: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface LaserRuntime {
  x: number;
  y: number;
  len: number;
  axis: 'x' | 'y';
  periodSec: number;
  onSec: number;
  phaseSec: number;
}

export interface LevelRuntime {
  level: LevelDef;
  grid: string[][];
  player: PlayerState;
  spawn: { x: number; y: number };
  door: { tx: number; ty: number };
  coins: Collectible[];
  keys: Collectible[];
  springs: SpringObj[];
  crumbles: CrumbleBlock[];
  switches: SwitchObj[];
  switchActive: boolean;
  portals: PortalObj[];
  movingPlatforms: MovingPlatform[];
  lasers: LaserRuntime[];
  critters: Critter[];
  particles: Particle[];
  elapsedMs: number;
  timeSec: number;
  gatesUnlockedNotified: boolean;
}

function makePlayer(spawnX: number, spawnY: number): PlayerState {
  return {
    x: spawnX,
    y: spawnY,
    w: 10,
    h: 14,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    onIce: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    animTime: 0,
    squashX: 1,
    squashY: 1,
    dead: false,
    deathTimer: 0,
    portalCooldown: 0,
    won: false,
    winTimer: 0,
    ridingPlatformIdx: -1,
    springLaunched: false,
  };
}

export function createLevelRuntime(level: LevelDef): LevelRuntime {
  const grid: string[][] = level.grid.map((row) => row.split(''));
  let spawn = { x: 2 * TILE + 3, y: 12 * TILE + 2 };
  let door = { tx: 21, ty: 12 };
  const coins: Collectible[] = [];
  const keys: Collectible[] = [];
  const springs: SpringObj[] = [];
  const crumbles: CrumbleBlock[] = [];
  const switches: SwitchObj[] = [];
  const portals: PortalObj[] = [];
  const critters: Critter[] = [];

  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const ch = grid[ty]?.[tx] ?? '.';
      if (ch === 'S') {
        spawn = { x: tx * TILE + 3, y: ty * TILE + 2 };
        grid[ty][tx] = '.';
      } else if (ch === 'E') {
        door = { tx, ty };
        grid[ty][tx] = '.';
      } else if (ch === 'C') {
        coins.push({ id: coins.length, x: tx * TILE + 8, y: ty * TILE + 8, collected: false, value: 1 });
        grid[ty][tx] = '.';
      } else if (ch === '*') {
        coins.push({ id: coins.length, x: tx * TILE + 8, y: ty * TILE + 8, collected: false, value: 5 });
        grid[ty][tx] = '.';
      } else if (ch === 'K') {
        keys.push({ id: keys.length, x: tx * TILE + 8, y: ty * TILE + 8, collected: false });
        grid[ty][tx] = '.';
      } else if (ch === 'B') {
        springs.push({ tx, ty, bounceTimer: 0 });
      } else if (ch === 'X') {
        crumbles.push({ tx, ty, state: 'solid', timer: 0 });
      } else if (ch === '1') {
        switches.push({ tx, ty, overlapping: false });
      } else if (ch === 'P' || ch === 'Q') {
        portals.push({ tx, ty, kind: ch });
      } else if (ch === 'O') {
        critters.push({
          id: critters.length,
          x: tx * TILE + 2,
          y: ty * TILE + 6,
          w: 12,
          h: 10,
          vx: 36,
          alive: true,
          anim: 0,
        });
        grid[ty][tx] = '.';
      }
    }
  }

  const movingPlatforms: MovingPlatform[] = (level.movingPlatforms ?? []).map((mp) => {
    const rangePx = mp.axis === 'y' ? 0 : mp.range * TILE;
    const rangeYPx = mp.axis === 'y' ? mp.range * TILE : (mp.rangeY ?? 0) * TILE;
    return {
      x: mp.x * TILE,
      y: mp.y * TILE,
      w: mp.w * TILE,
      h: 6,
      startX: mp.x * TILE,
      startY: mp.y * TILE,
      axis: mp.axis,
      rangePx,
      rangeYPx,
      travelPx: Math.hypot(rangePx, rangeYPx),
      speedPx: mp.speed * TILE,
      t: 0,
      dx: 0,
      dy: 0,
    };
  });

  const lasers: LaserRuntime[] = (level.lasers ?? []).map((l) => ({
    x: l.x,
    y: l.y,
    len: l.len,
    axis: l.axis ?? 'x',
    periodSec: l.periodSec ?? 2.8,
    onSec: l.onSec ?? 1.2,
    phaseSec: l.phaseSec ?? 0,
  }));

  return {
    level,
    grid,
    player: makePlayer(spawn.x, spawn.y),
    spawn,
    door,
    coins,
    keys,
    springs,
    crumbles,
    switches,
    switchActive: false,
    portals,
    movingPlatforms,
    lasers,
    critters,
    particles: [],
    elapsedMs: 0,
    timeSec: 0,
    gatesUnlockedNotified: false,
  };
}

export function getLaserState(laser: LaserRuntime, timeSec: number): 'off' | 'warn' | 'on' {
  const cyc = ((timeSec + laser.phaseSec) % laser.periodSec + laser.periodSec) % laser.periodSec;
  if (cyc < laser.onSec) return 'on';
  if (cyc >= laser.periodSec - 0.45) return 'warn';
  return 'off';
}

export function totalCoinValue(rt: LevelRuntime): number {
  return rt.coins.reduce((sum, c) => sum + (c.value ?? 1), 0);
}

export function collectedCoinValue(rt: LevelRuntime): number {
  return rt.coins.reduce((sum, c) => sum + (c.collected ? (c.value ?? 1) : 0), 0);
}

export function keysRemaining(rt: LevelRuntime): number {
  return rt.keys.filter((k) => !k.collected).length;
}

export function isTileSolid(rt: LevelRuntime, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return true;
  const ch = rt.grid[ty][tx];
  if (ch === '#' || ch === 'I') return true;
  if (ch === 'G') return keysRemaining(rt) > 0;
  if (ch === 'R') return !rt.switchActive;
  if (ch === 'T') return rt.switchActive;
  if (ch === 'X') {
    const c = rt.crumbles.find((b) => b.tx === tx && b.ty === ty);
    return c ? c.state !== 'gone' : true;
  }
  return false;
}

export function isTileOneWay(rt: LevelRuntime, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return false;
  return rt.grid[ty][tx] === '-';
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function spawnParticles(
  rt: LevelRuntime,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 65
) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
    const mag = speed * (0.4 + Math.random() * 0.8);
    rt.particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 18,
      life: 0.25 + Math.random() * 0.25,
      maxLife: 0.5,
      color,
      size: Math.random() > 0.5 ? 2 : 1.5,
    });
  }
}

function killPlayer(rt: LevelRuntime, charColor: string) {
  if (rt.player.dead || rt.player.won) return;
  rt.player.dead = true;
  rt.player.deathTimer = 0.45;
  sfx.hurt();
  spawnParticles(
    rt,
    rt.player.x + rt.player.w / 2,
    rt.player.y + rt.player.h / 2,
    charColor,
    14,
    95
  );
}

export function respawnAfterDeath(rt: LevelRuntime) {
  rt.player = makePlayer(rt.spawn.x, rt.spawn.y);
  // Restore crumbling blocks so player never gets stuck at spawn
  for (const c of rt.crumbles) {
    c.state = 'solid';
    c.timer = 0;
  }
}

export function stepLevel(
  rt: LevelRuntime,
  dt: number,
  input: InputState,
  char: CharacterSpec
): 'playing' | 'cleared' {
  rt.timeSec += dt;

  // Update particles
  for (let i = rt.particles.length - 1; i >= 0; i--) {
    const p = rt.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 180 * dt;
    p.life -= dt;
    if (p.life <= 0) {
      rt.particles.splice(i, 1);
    }
  }

  // Update springs animation
  for (const s of rt.springs) {
    if (s.bounceTimer > 0) s.bounceTimer = Math.max(0, s.bounceTimer - dt);
  }

  // Update crumbling blocks
  for (const c of rt.crumbles) {
    if (c.state === 'shaking') {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.state = 'gone';
        c.timer = 2.4;
        sfx.crumble();
        spawnParticles(rt, c.tx * TILE + 8, c.ty * TILE + 8, '#cbd5e1', 6, 45);
      }
    } else if (c.state === 'gone') {
      c.timer -= dt;
      if (c.timer <= 0) {
        c.state = 'solid';
        c.timer = 0;
      }
    }
  }

  // Update moving platforms
  for (const mp of rt.movingPlatforms) {
    const prevX = mp.x;
    const prevY = mp.y;
    if (mp.travelPx > 0) {
      mp.t += (mp.speedPx * dt) / mp.travelPx;
      // Smooth ping-pong triangle-sine wave
      const norm = 0.5 - 0.5 * Math.cos(mp.t * Math.PI);
      mp.x = mp.startX + norm * mp.rangePx;
      mp.y = mp.startY + norm * mp.rangeYPx;
    }
    mp.dx = mp.x - prevX;
    mp.dy = mp.y - prevY;
  }

  // Update critters
  for (const cr of rt.critters) {
    if (!cr.alive) continue;
    cr.anim += dt * 6;
    const nextX = cr.x + cr.vx * dt;
    const dir = cr.vx > 0 ? 1 : -1;

    // Wall check
    const leadX = dir > 0 ? nextX + cr.w : nextX;
    const txWall = Math.floor(leadX / TILE);
    const tyBody = Math.floor((cr.y + cr.h * 0.5) / TILE);
    const tyBelow = Math.floor((cr.y + cr.h + 2) / TILE);

    const hitWall = isTileSolid(rt, txWall, tyBody);
    const hasFloorAhead =
      isTileSolid(rt, txWall, tyBelow) || isTileOneWay(rt, txWall, tyBelow);
    const tileAheadChar = rt.grid[tyBody]?.[txWall];
    const hazardAhead = tileAheadChar === '^' || tileAheadChar === 'W';

    if (hitWall || !hasFloorAhead || hazardAhead) {
      cr.vx = -cr.vx;
    } else {
      cr.x = nextX;
    }
  }

  const p = rt.player;

  if (p.won) {
    p.winTimer -= dt;
    if (p.winTimer <= 0) return 'cleared';
    return 'playing';
  }

  rt.elapsedMs += dt * 1000;

  if (p.dead) {
    p.deathTimer -= dt;
    if (p.deathTimer <= 0) {
      respawnAfterDeath(rt);
    }
    return 'playing';
  }

  if (p.portalCooldown > 0) {
    p.portalCooldown = Math.max(0, p.portalCooldown - dt);
  }

  // Smooth squash & stretch recovery
  p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
  p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

  // Carry by moving platform if riding
  if (p.onGround && p.ridingPlatformIdx >= 0) {
    const mp = rt.movingPlatforms[p.ridingPlatformIdx];
    if (mp) {
      p.x += mp.dx;
      p.y += mp.dy;
    }
  }
  p.ridingPlatformIdx = -1;

  // Horizontal movement with ice inertia
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetVx = moveDir * MOVE_SPEED * char.speedMult;

  if (moveDir !== 0) {
    p.facing = moveDir > 0 ? 1 : -1;
    p.animTime += dt * 10;
  } else {
    p.animTime = 0;
  }

  if (p.onIce && p.onGround) {
    const accel = moveDir !== 0 ? 220 : 95;
    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
  } else {
    const accel = p.onGround ? 1400 : 880;
    if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
    else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);
  }

  // Coyote & Jump Buffer
  if (p.onGround) {
    p.coyoteTimer = 0.1;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    p.jumpBuffer = 0.12;
  } else {
    p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  }

  if (p.jumpBuffer > 0 && p.coyoteTimer > 0) {
    p.vy = JUMP_VEL * char.jumpMult;
    p.onGround = false;
    p.coyoteTimer = 0;
    p.jumpBuffer = 0;
    p.springLaunched = false;
    p.squashX = 0.78;
    p.squashY = 1.24;
    sfx.jump(char.jumpPitch);
    spawnParticles(rt, p.x + p.w / 2, p.y + p.h, '#e2e8f0', 4, 35);
  }

  // Variable jump height cut (never cut a spring bounce!)
  if (!p.springLaunched && !input.jumpHeld && p.vy < -95) {
    p.vy *= Math.pow(0.08, dt * 8);
  }
  if (p.vy >= 0) {
    p.springLaunched = false;
  }

  // Gravity (with Chicken/Duck subtle flutter when holding jump while falling, or fast-fall on down)
  let g = p.vy < 0 ? GRAVITY_UP : GRAVITY_DOWN;
  let maxFall = MAX_FALL_SPEED;
  if (p.vy > 0 && input.jumpHeld && char.glideGravityMult < 1) {
    g *= char.glideGravityMult;
    maxFall = 95;
  } else if (input.down && p.vy >= 0) {
    g *= 1.45;
    maxFall = 340;
  }
  p.vy = Math.min(maxFall, p.vy + g * dt);

  // Move X + collide
  p.x += p.vx * dt;
  const minTyX = Math.floor((p.y + 1) / TILE);
  const maxTyX = Math.floor((p.y + p.h - 1) / TILE);
  if (p.vx > 0) {
    const rightTx = Math.floor((p.x + p.w) / TILE);
    for (let ty = minTyX; ty <= maxTyX; ty++) {
      if (isTileSolid(rt, rightTx, ty)) {
        p.x = rightTx * TILE - p.w - 0.01;
        p.vx = 0;
        break;
      }
    }
  } else if (p.vx < 0) {
    const leftTx = Math.floor(p.x / TILE);
    for (let ty = minTyX; ty <= maxTyX; ty++) {
      if (isTileSolid(rt, leftTx, ty)) {
        p.x = (leftTx + 1) * TILE + 0.01;
        p.vx = 0;
        break;
      }
    }
  }

  // Move Y + collide
  const prevBottom = p.y + p.h;
  const wasOnGround = p.onGround;
  p.y += p.vy * dt;
  p.onGround = false;
  p.onIce = false;

  const minTxY = Math.floor((p.x + 0.5) / TILE);
  const maxTxY = Math.floor((p.x + p.w - 0.5) / TILE);

  if (p.vy >= 0) {
    const bottomTy = Math.floor((p.y + p.h) / TILE);
    for (let tx = minTxY; tx <= maxTxY; tx++) {
      const solid = isTileSolid(rt, tx, bottomTy);
      const oneWay =
        !input.down &&
        isTileOneWay(rt, tx, bottomTy) &&
        prevBottom <= bottomTy * TILE + 3;
      if (solid || oneWay) {
        p.y = bottomTy * TILE - p.h;
        if (!wasOnGround && p.vy > 140) {
          p.squashX = 1.2;
          p.squashY = 0.82;
        }
        p.vy = 0;
        p.onGround = true;
        if (rt.grid[bottomTy]?.[tx] === 'I') {
          p.onIce = true;
        }
        if (rt.grid[bottomTy]?.[tx] === 'X') {
          const cb = rt.crumbles.find((b) => b.tx === tx && b.ty === bottomTy);
          if (cb && cb.state === 'solid') {
            cb.state = 'shaking';
            cb.timer = 0.42;
          }
        }
      }
    }

    // Moving platforms top landing
    for (let i = 0; i < rt.movingPlatforms.length; i++) {
      const mp = rt.movingPlatforms[i];
      if (
        p.x + p.w > mp.x + 1 &&
        p.x < mp.x + mp.w - 1 &&
        prevBottom <= mp.y + 4 + Math.max(0, mp.dy) &&
        p.y + p.h >= mp.y
      ) {
        p.y = mp.y - p.h;
        p.vy = 0;
        p.onGround = true;
        p.ridingPlatformIdx = i;
      }
    }
  } else if (p.vy < 0) {
    const topTy = Math.floor(p.y / TILE);
    for (let tx = minTxY; tx <= maxTxY; tx++) {
      if (isTileSolid(rt, tx, topTy)) {
        p.y = (topTy + 1) * TILE + 0.01;
        p.vy = 0;
        break;
      }
    }
  }

  // Out of bounds safety
  if (p.y > CANVAS_H + 16) {
    killPlayer(rt, char.accentColor);
    return 'playing';
  }

  // Tile interactions: Springs, Switches, Portals, Spikes, Pools
  const pMinTx = Math.floor(p.x / TILE);
  const pMaxTx = Math.floor((p.x + p.w) / TILE);
  const pMinTy = Math.floor(p.y / TILE);
  const pMaxTy = Math.floor((p.y + p.h) / TILE);

  // Track switch overlaps
  for (const sw of rt.switches) {
    const overlap = rectsOverlap(
      p.x,
      p.y,
      p.w,
      p.h,
      sw.tx * TILE + 2,
      sw.ty * TILE + 8,
      TILE - 4,
      8
    );
    if (overlap && !sw.overlapping) {
      rt.switchActive = !rt.switchActive;
      sw.overlapping = true;
      sfx.switchToggle();
      spawnParticles(
        rt,
        sw.tx * TILE + 8,
        sw.ty * TILE + 12,
        rt.switchActive ? '#2dd4bf' : '#f87171',
        8,
        55
      );
    } else if (!overlap) {
      sw.overlapping = false;
    }
  }

  for (let ty = pMinTy; ty <= pMaxTy; ty++) {
    for (let tx = pMinTx; tx <= pMaxTx; tx++) {
      if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) continue;
      const ch = rt.grid[ty][tx];

      if (ch === 'B') {
        if (rectsOverlap(p.x, p.y, p.w, p.h, tx * TILE + 2, ty * TILE + 7, 12, 9)) {
          p.vy = rt.level.springVel ?? SPRING_VEL;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.springLaunched = true;
          p.squashX = 0.72;
          p.squashY = 1.32;
          const sp = rt.springs.find((s) => s.tx === tx && s.ty === ty);
          if (sp) sp.bounceTimer = 0.25;
          sfx.spring();
          spawnParticles(rt, tx * TILE + 8, ty * TILE + 8, '#fde047', 6, 55);
        }
      } else if (ch === '^') {
        if (rectsOverlap(p.x, p.y, p.w, p.h, tx * TILE + 3, ty * TILE + 8, 10, 8)) {
          killPlayer(rt, char.accentColor);
          return 'playing';
        }
      } else if (ch === 'v') {
        if (rectsOverlap(p.x, p.y, p.w, p.h, tx * TILE + 3, ty * TILE, 10, 8)) {
          killPlayer(rt, char.accentColor);
          return 'playing';
        }
      } else if (ch === 'W') {
        if (rectsOverlap(p.x, p.y, p.w, p.h, tx * TILE + 1, ty * TILE + 6, 14, 10)) {
          killPlayer(rt, char.accentColor);
          return 'playing';
        }
      } else if ((ch === 'P' || ch === 'Q') && p.portalCooldown <= 0) {
        if (rectsOverlap(p.x, p.y, p.w, p.h, tx * TILE + 3, ty * TILE + 2, 10, 12)) {
          const targetKind = ch === 'P' ? 'Q' : 'P';
          const target = rt.portals.find((pt) => pt.kind === targetKind);
          if (target) {
            spawnParticles(rt, p.x + p.w / 2, p.y + p.h / 2, '#c084fc', 10, 65);
            p.x = target.tx * TILE + 3;
            p.y = target.ty * TILE + 1;
            p.portalCooldown = 0.55;
            sfx.portal();
            spawnParticles(rt, p.x + p.w / 2, p.y + p.h / 2, '#38bdf8', 10, 65);
          }
        }
      }
    }
  }

  // Active laser beam collisions
  for (const laser of rt.lasers) {
    if (getLaserState(laser, rt.timeSec) === 'on') {
      const bx = laser.axis === 'y' ? laser.x * TILE + 5 : laser.x * TILE + 2;
      const by = laser.axis === 'y' ? laser.y * TILE + 2 : laser.y * TILE + 5;
      const bw = laser.axis === 'y' ? 6 : laser.len * TILE - 4;
      const bh = laser.axis === 'y' ? laser.len * TILE - 4 : 6;
      if (rectsOverlap(p.x, p.y, p.w, p.h, bx, by, bw, bh)) {
        killPlayer(rt, char.accentColor);
        return 'playing';
      }
    }
  }

  // Collect coins & rainbow coins (worth 5)
  for (const c of rt.coins) {
    const isRainbow = (c.value ?? 1) >= 5;
    const hitR = isRainbow ? 6 : 5;
    if (!c.collected && rectsOverlap(p.x, p.y, p.w, p.h, c.x - hitR, c.y - hitR, hitR * 2, hitR * 2)) {
      c.collected = true;
      if (isRainbow) {
        sfx.rainbowCoin();
        const rainbowColors = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
        rainbowColors.forEach((col) => spawnParticles(rt, c.x, c.y, col, 3, 75));
      } else {
        sfx.coin();
        spawnParticles(rt, c.x, c.y, '#facc15', 8, 60);
      }
    }
  }

  // Collect keys
  for (const k of rt.keys) {
    if (!k.collected && rectsOverlap(p.x, p.y, p.w, p.h, k.x - 6, k.y - 6, 12, 12)) {
      k.collected = true;
      sfx.key();
      spawnParticles(rt, k.x, k.y, '#fbbf24', 12, 75);
      if (keysRemaining(rt) === 0 && !rt.gatesUnlockedNotified) {
        rt.gatesUnlockedNotified = true;
        sfx.unlock();
        spawnParticles(rt, rt.door.tx * TILE + 8, rt.door.ty * TILE + 8, '#4ade80', 12, 70);
      }
    }
  }

  // Critter collisions
  for (const cr of rt.critters) {
    if (!cr.alive) continue;
    if (rectsOverlap(p.x, p.y, p.w, p.h, cr.x, cr.y, cr.w, cr.h)) {
      const stomping = p.vy > 0 && p.y + p.h - 4 <= cr.y + cr.h * 0.65;
      if (stomping) {
        cr.alive = false;
        p.vy = -235;
        p.squashX = 1.15;
        p.squashY = 0.85;
        sfx.squish();
        spawnParticles(rt, cr.x + cr.w / 2, cr.y + cr.h / 2, '#4ade80', 10, 65);
      } else {
        killPlayer(rt, char.accentColor);
        return 'playing';
      }
    }
  }

  // Exit door check (open when all keys collected)
  if (keysRemaining(rt) === 0) {
    const dx = rt.door.tx * TILE + 2;
    const dy = rt.door.ty * TILE + 1;
    if (rectsOverlap(p.x, p.y, p.w, p.h, dx, dy, 12, 15)) {
      p.won = true;
      p.winTimer = 0.42;
      sfx.levelClear();
      spawnParticles(rt, dx + 6, dy + 8, '#4ade80', 18, 90);
    }
  }

  return 'playing';
}
