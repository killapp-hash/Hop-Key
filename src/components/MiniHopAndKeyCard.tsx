import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CHARACTERS } from '../data/characters';
import { WORLDS } from '../data/levels';
import { drawPixelMatrix } from '../engine/renderer';
import { ArcadeTheme } from '../utils/arcadeSettings';

interface MiniHopAndKeyCardProps {
  onPlayHopAndKey: () => void;
  animated?: boolean;
  theme?: ArcadeTheme;
  className?: string;
}

const PREVIEW_SIZE = 240; // 15 x 15 tiles at 16px = exact 1:1 native pixel buffer
const TILE = 16;
const GRID_SIZE = 15;

// 15x15 World 1: City level scene in full color
const CITY_SCENE_GRID = [
  '###############',
  '#.............#',
  '#..K..........#',
  '#.###...C.....#',
  '#......---....#',
  '#...........C.#',
  '#..........---#',
  '#.............#',
  '#.....###.....#',
  '#.............#',
  '#..C..........#',
  '#.---.....###.#',
  '#....B......E.#',
  '#####^^^^######',
  '###############',
];

export function MiniHopAndKeyCard({
  onPlayHopAndKey,
  animated = true,
  theme = 'classic',
  className = '',
}: MiniHopAndKeyCardProps) {
  const isCasino = theme === 'casino';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const world = WORLDS[1];
    const char = CHARACTERS.mario;

    const render = (now: number) => {
      const timeSec = animated ? (now - start) / 1000 : 0;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;

        // 1) World 1: City daytime sky gradient
        const grad = ctx.createLinearGradient(0, 0, 0, PREVIEW_SIZE);
        grad.addColorStop(0, world.skyTop);
        grad.addColorStop(1, world.skyBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

        // 2) Drifting pixel clouds
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        const clouds = [
          [22, 26, 40],
          [116, 18, 46],
          [194, 34, 36],
        ];
        for (const [cx, cy, cw] of clouds) {
          const ox = ((cx + timeSec * 3.5) % (PREVIEW_SIZE + 54)) - 28;
          ctx.fillRect(Math.floor(ox), cy, cw, 8);
          ctx.fillRect(Math.floor(ox) + 8, cy - 4, cw - 16, 4);
        }

        // 3) Distant pixel city skyline & lit windows
        const buildings = [
          [0, 126, 36, 114],
          [34, 96, 32, 144],
          [64, 134, 34, 106],
          [96, 84, 38, 156],
          [132, 116, 30, 124],
          [160, 92, 38, 148],
          [196, 120, 32, 120],
          [224, 98, 28, 142],
        ];
        ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
        for (const [bx, by, bw, bh] of buildings) {
          ctx.fillRect(bx, by, bw, bh);
        }
        ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
        for (const [bx, by, bw] of buildings) {
          for (let wy = by + 8; wy < 188; wy += 12) {
            for (let wx = bx + 5; wx < bx + bw - 6; wx += 9) {
              if ((wx + wy) % 3 !== 0) {
                ctx.fillRect(wx, wy, 4, 5);
              }
            }
          }
        }

        // 4) City street strip & dashed yellow lane markings
        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.fillRect(0, 190, PREVIEW_SIZE, 3);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.42)';
        ctx.fillRect(0, 193, PREVIEW_SIZE, 17);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
        for (let lx = 6; lx < PREVIEW_SIZE; lx += 18) {
          ctx.fillRect(lx, 200, 9, 2);
        }

        // 5) Decorative pixel traffic lights
        const lightSpots = [52, 158];
        const lightCycle = Math.floor(timeSec * 0.65) % 4;
        for (let i = 0; i < lightSpots.length; i++) {
          const tx = lightSpots[i];
          const phase = (lightCycle + i) % 4;
          ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
          ctx.fillRect(tx + 2, 178, 2, 16);
          ctx.fillRect(tx + 1, 192, 4, 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(tx, 164, 6, 15);
          ctx.fillStyle = phase === 3 ? '#ef4444' : 'rgba(127, 29, 29, 0.45)';
          ctx.fillRect(tx + 2, 166, 2, 3);
          ctx.fillStyle = phase === 2 ? '#facc15' : 'rgba(113, 63, 18, 0.45)';
          ctx.fillRect(tx + 2, 170, 2, 3);
          ctx.fillStyle = phase <= 1 ? '#22c55e' : 'rgba(20, 83, 45, 0.45)';
          ctx.fillRect(tx + 2, 174, 2, 3);
        }

        // 6) Decorative pixel-art cars cruising along the city street
        const cars = [
          { offset: 30, speed: 22, body: '#facc15', roof: '#fef08a', dir: 1 },
          { offset: 155, speed: -18, body: '#ef4444', roof: '#fca5a5', dir: -1 },
          { offset: 215, speed: 15, body: '#38bdf8', roof: '#bae6fd', dir: 1 },
        ];
        for (const car of cars) {
          const span = PREVIEW_SIZE + 48;
          const rawX = (car.offset + timeSec * car.speed) % span;
          const cx = Math.floor(rawX < 0 ? rawX + span : rawX) - 24;
          const cy = car.dir === 1 ? 196 : 189;
          ctx.save();
          ctx.globalAlpha = 0.82;
          ctx.fillStyle = car.roof;
          ctx.fillRect(cx + 4, cy, 10, 4);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(car.dir === 1 ? cx + 9 : cx + 5, cy + 1, 4, 3);
          ctx.fillStyle = car.body;
          ctx.fillRect(cx, cy + 4, 18, 5);
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(car.dir === 1 ? cx + 17 : cx, cy + 5, 1, 2);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(car.dir === 1 ? cx : cx + 17, cy + 5, 1, 2);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(cx + 2, cy + 8, 4, 3);
          ctx.fillRect(cx + 12, cy + 8, 4, 3);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(cx + 3, cy + 9, 2, 1);
          ctx.fillRect(cx + 13, cy + 9, 2, 1);
          ctx.restore();
        }

        // 7) Foreground World 1: City tiles
        for (let ty = 0; ty < GRID_SIZE; ty++) {
          for (let tx = 0; tx < GRID_SIZE; tx++) {
            const ch = CITY_SCENE_GRID[ty][tx];
            const px = tx * TILE;
            const py = ty * TILE;

            if (ch === '#') {
              const aboveIsSolid = ty > 0 && CITY_SCENE_GRID[ty - 1][tx] === '#';
              ctx.fillStyle = world.tileMain;
              ctx.fillRect(px, py, TILE, TILE);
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
            } else if (ch === '-') {
              ctx.fillStyle = world.platformColor;
              ctx.fillRect(px, py, TILE, 5);
              ctx.fillStyle = '#fde68a';
              ctx.fillRect(px + 2, py + 1, 2, 1);
              ctx.fillRect(px + 12, py + 1, 2, 1);
              ctx.fillStyle = world.tileDark;
              ctx.fillRect(px, py + 5, TILE, 1);
            } else if (ch === 'B') {
              ctx.fillStyle = '#475569';
              ctx.fillRect(px + 2, py + 13, 12, 3);
              ctx.fillStyle = '#cbd5e1';
              ctx.fillRect(px + 5, py + 10, 6, 3);
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(px + 2, py + 7, 12, 3);
              ctx.fillStyle = '#fde047';
              ctx.fillRect(px + 4, py + 7, 8, 1);
            } else if (ch === '^') {
              for (let s = 0; s < 3; s++) {
                const sx = px + 1 + s * 5;
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(sx, py + 12, 4, 4);
                ctx.fillRect(sx + 1, py + 8, 2, 4);
                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(sx + 1, py + 7, 1, 4);
              }
            } else if (ch === 'E') {
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(px + 1, py + 1, 14, 15);
              ctx.fillStyle = '#78350f';
              ctx.fillRect(px + 2, py + 2, 12, 14);
              ctx.fillStyle = '#fbbf24';
              ctx.fillRect(px + 5, py + 8, 6, 5);
              ctx.fillStyle = '#fde68a';
              ctx.fillRect(px + 6, py + 5, 4, 3);
              ctx.fillStyle = '#78350f';
              ctx.fillRect(px + 7, py + 6, 2, 2);
            } else if (ch === 'K') {
              const bob = Math.round(Math.sin(timeSec * 4.5) * 1.5);
              const kx = px + 3;
              const ky = py + 4 + bob;
              ctx.fillStyle = '#fbbf24';
              ctx.fillRect(kx, ky + 1, 5, 5);
              ctx.fillRect(kx + 5, ky + 3, 6, 2);
              ctx.fillRect(kx + 8, ky + 5, 1, 2);
              ctx.fillRect(kx + 10, ky + 5, 1, 2);
              ctx.fillStyle = '#fef08a';
              ctx.fillRect(kx + 1, ky + 2, 2, 2);
            } else if (ch === 'C') {
              const bob = Math.round(Math.sin(timeSec * 4 + tx) * 1.5);
              const spinPhase = Math.floor((timeSec * 6 + tx) % 4);
              const widths = [8, 6, 2, 6];
              const w = widths[spinPhase];
              const cx = Math.round(px + 8 - w / 2);
              const cy = Math.round(py + 4 + bob);
              ctx.fillStyle = '#facc15';
              ctx.fillRect(cx, cy, w, 8);
              if (w >= 6) {
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(cx + 1, cy + 1, w - 2, 2);
                ctx.fillStyle = '#ca8a04';
                ctx.fillRect(cx + 2, cy + 3, Math.max(1, w - 4), 3);
              }
            }
          }
        }

        // 8) Full-color Mario standing on center city ledge
        const playerX = 7 * TILE;
        const playerY = 8 * TILE - 15;
        drawPixelMatrix(ctx, char.frames.idle, char.palette, playerX, playerY, false, 1);
      }
      if (animated) {
        rafId = requestAnimationFrame(render);
      }
    };

    if (animated) {
      rafId = requestAnimationFrame(render);
      return () => cancelAnimationFrame(rafId);
    }
    render(start);
    return undefined;
  }, [animated]);

  return (
    <button
      type="button"
      onClick={onPlayHopAndKey}
      aria-label="Play Hop & Key"
      className={`group relative rounded-none overflow-hidden bg-[#3b82f6] text-left cursor-pointer block ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] shadow-xs'
      } ${className}`}
    >
      <canvas
        ref={canvasRef}
        width={PREVIEW_SIZE}
        height={PREVIEW_SIZE}
        className="w-full h-full block [image-rendering:pixelated]"
      />

      <div
        className={`absolute inset-0 pointer-events-none ${
          isCasino
            ? 'bg-gradient-to-t from-[#140A06]/85 via-transparent to-transparent'
            : 'bg-gradient-to-t from-slate-950/70 via-transparent to-transparent'
        }`}
      />

      <div className="absolute inset-x-0 bottom-0 px-3.5 py-2.5 flex items-end justify-between gap-2">
        <span
          className={`text-xs sm:text-sm leading-tight whitespace-nowrap ${
            isCasino
              ? 'font-casino font-bold tracking-wide text-[#FAF3E0]'
              : 'font-google-sans font-medium text-white'
          }`}
        >
          Hop &amp; Key
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
            isCasino
              ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] group-hover:from-[#F2D57B] group-hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60 shadow-sm'
              : 'rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white font-medium'
          }`}
        >
          <span>Play</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </button>
  );
}
