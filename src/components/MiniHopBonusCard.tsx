import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CHARACTERS } from '../data/characters';
import { WORLDS } from '../data/levels';
import { drawPixelMatrix } from '../engine/renderer';
import { ArcadeTheme } from '../utils/arcadeSettings';

interface MiniHopBonusCardProps {
  onOpenHopBonus: () => void;
  animated?: boolean;
  theme?: ArcadeTheme;
  className?: string;
}

const PREVIEW_SIZE = 240;
const TILE = 16;
const GRID_SIZE = 15;

// Peaceful Bonus Vault preview: only platforms, gold coins (C), rainbow coins (*), key (K), door (E)
const BONUS_SCENE_GRID = [
  '###############',
  '#.............#',
  '#..*...K...*..#',
  '#.---.---.---.#',
  '#.............#',
  '#....C...C....#',
  '#...---.---...#',
  '#.............#',
  '#..*...*...*..#',
  '#.---.---.---.#',
  '#.............#',
  '#....C...C....#',
  '#..S..---..E..#',
  '###############',
  '###############',
];

const RAINBOW_PALETTE = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];

export function MiniHopBonusCard({
  onOpenHopBonus,
  animated = true,
  theme = 'classic',
  className = '',
}: MiniHopBonusCardProps) {
  const isCasino = theme === 'casino';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const world = WORLDS[10];
    const char = CHARACTERS.duck;

    const render = (now: number) => {
      const timeSec = animated ? (now - start) / 1000 : 0;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;

        // Sky gradient
        const grad = ctx.createLinearGradient(0, 0, 0, PREVIEW_SIZE);
        grad.addColorStop(0, '#311042');
        grad.addColorStop(0.55, '#6b21a8');
        grad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

        // Soft twinkling stars
        for (let i = 0; i < 16; i++) {
          const sx = (i * 37 + 19) % PREVIEW_SIZE;
          const sy = (i * 23 + 13) % (PREVIEW_SIZE - 48);
          const bright = Math.sin(timeSec * 3 + i) > 0;
          ctx.fillStyle = bright ? 'rgba(254, 240, 138, 0.75)' : 'rgba(255, 255, 255, 0.35)';
          ctx.fillRect(sx, sy, 2, 2);
        }

        for (let ty = 0; ty < GRID_SIZE; ty++) {
          for (let tx = 0; tx < GRID_SIZE; tx++) {
            const ch = BONUS_SCENE_GRID[ty][tx];
            const px = tx * TILE;
            const py = ty * TILE;

            if (ch === '#') {
              const aboveSolid = ty > 0 && BONUS_SCENE_GRID[ty - 1][tx] === '#';
              ctx.fillStyle = '#3b2459';
              ctx.fillRect(px, py, TILE, TILE);
              ctx.fillStyle = '#241438';
              ctx.fillRect(px, py + 7, TILE, 1);
              ctx.fillRect(px + 7, py, 1, 7);
              if (!aboveSolid) {
                ctx.fillStyle = world.tileTop;
                ctx.fillRect(px, py, TILE, 3);
              }
            } else if (ch === '-') {
              ctx.fillStyle = '#f59e0b';
              ctx.fillRect(px, py, TILE, 5);
              ctx.fillStyle = '#fef3c7';
              ctx.fillRect(px + 2, py + 1, 3, 1);
              ctx.fillRect(px + 11, py + 1, 3, 1);
              ctx.fillStyle = '#78350f';
              ctx.fillRect(px, py + 5, TILE, 1);
            } else if (ch === 'E') {
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(px + 1, py + 1, 14, 15);
              ctx.fillStyle = '#22c55e';
              ctx.fillRect(px + 2, py + 2, 12, 14);
              ctx.fillStyle = '#bbf7d0';
              ctx.fillRect(px + 4, py + 4, 8, 12);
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
              const spin = Math.floor((timeSec * 6 + tx) % 4);
              const w = [8, 6, 2, 6][spin];
              const cx = Math.round(px + 8 - w / 2);
              const cy = Math.round(py + 4 + bob);
              ctx.fillStyle = '#facc15';
              ctx.fillRect(cx, cy, w, 8);
              if (w >= 6) {
                ctx.fillStyle = '#fef08a';
                ctx.fillRect(cx + 1, cy + 1, w - 2, 2);
              }
            } else if (ch === '*') {
              const bob = Math.round(Math.sin(timeSec * 4.2 + tx + ty) * 1.5);
              const spin = Math.floor((timeSec * 7 + tx) % 4);
              const w = [10, 8, 4, 8][spin];
              const cx = Math.round(px + 8 - w / 2);
              const cy = Math.round(py + 3 + bob);
              const shift = Math.floor(timeSec * 8 + tx);
              for (let row = 0; row < 5; row++) {
                ctx.fillStyle = RAINBOW_PALETTE[(shift + row) % RAINBOW_PALETTE.length];
                ctx.fillRect(cx, cy + row * 2, w, 2);
              }
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(cx + Math.floor(w / 2) - 1, cy + 2, 2, 6);
            }
          }
        }

        // Animated hopping character
        const hopPhase = (timeSec * 1.3) % 1;
        const hopArc = Math.sin(hopPhase * Math.PI) * 12;
        const frame = hopArc > 2 ? char.frames.jump : char.frames.idle;
        drawPixelMatrix(
          ctx,
          frame,
          char.palette,
          36,
          Math.round(13 * TILE - 12 - hopArc)
        );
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
      onClick={onOpenHopBonus}
      aria-label="Play Hop & Key 10 Bonus Levels"
      className={`group relative rounded-none overflow-hidden text-left cursor-pointer block select-none ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 bg-[#2A1810] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] bg-slate-900 shadow-xs'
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
            ? 'bg-gradient-to-t from-[#140A06]/90 via-transparent to-transparent'
            : 'bg-gradient-to-t from-slate-950/80 via-transparent to-transparent'
        }`}
      />

      <div className="absolute inset-x-0 bottom-0 px-3.5 py-2.5 flex items-end justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <span
            className={`text-xs sm:text-sm leading-tight truncate ${
              isCasino
                ? 'font-casino font-bold tracking-wide text-[#FAF3E0]'
                : 'font-google-sans font-medium text-white'
            }`}
          >
            Hop &amp; Key
          </span>
          <span
            className={`text-[11px] leading-tight truncate ${
              isCasino ? 'font-casino italic text-[#E7C665]' : 'text-amber-300 font-medium'
            }`}
          >
            10 Bonus Levels
          </span>
        </div>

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
