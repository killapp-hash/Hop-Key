import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  BoltBlock,
  buildBoltBlocks,
  CITY_TILE_W,
  drawFlatCeruleanSea,
  drawLightningBolt,
  drawPixelCity,
  drawPixelCloud,
  drawPixelMatrix,
  drawPixelRain,
  drawStormSky,
  SEAGULL_FRAMES,
  SEAGULL_PALETTE,
} from '../engine/seagullArt';
import { MiniHopAndKeyCard } from './MiniHopAndKeyCard';
import { MiniSudokuCard } from './MiniSudokuCard';

interface ArcadeHubProps {
  onPlayHopAndKey: () => void;
  onPlaySudoku: () => void;
  onPlaySeagull: () => void;
}

const PREVIEW_W = 180;
const PREVIEW_H = 320;
const PREVIEW_SEA_Y = PREVIEW_H - 28;

export function ArcadeHub({
  onPlayHopAndKey,
  onPlaySudoku,
  onPlaySeagull,
}: ArcadeHubProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    // High long clouds matching the real game screen
    const clouds = [
      { x: -18, y: 16, w: 96, h: 22, isStorm: true },
      { x: 92, y: 26, w: 102, h: 24, isStorm: true },
      { x: 20, y: 50, w: 88, h: 20, isStorm: false },
      { x: 118, y: 46, w: 94, h: 21, isStorm: true },
    ];

    // Staggered repeating thunderbolt slots so lots of thunder strikes constantly
    const boltSlots = [
      { x: 26, y: 37, phaseOffset: 0.0 },
      { x: 142, y: 49, phaseOffset: 0.35 },
      { x: 160, y: 66, phaseOffset: 0.7 },
      { x: 48, y: 37, phaseOffset: 1.05 },
      { x: 118, y: 49, phaseOffset: 1.4 },
    ];
    const cachedBolts = new Map<number, { cycle: number; blocks: BoltBlock[] }>();

    const render = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      const canvas = previewCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;

        // Calculate active bolts & thunder flash
        const activeBolts: BoltBlock[][] = [];
        let flash = 0;
        const period = 1.8;
        boltSlots.forEach((slot, idx) => {
          const t = elapsedSec + slot.phaseOffset;
          const cycle = Math.floor(t / period);
          const inCycle = t - cycle * period;
          if (inCycle < 0.42) {
            const cached = cachedBolts.get(idx);
            if (!cached || cached.cycle !== cycle) {
              cachedBolts.set(idx, {
                cycle,
                blocks: buildBoltBlocks(slot.x, slot.y, PREVIEW_SEA_Y),
              });
            }
            const entry = cachedBolts.get(idx);
            if (entry) activeBolts.push(entry.blocks);
            flash = Math.max(flash, (0.42 - inCycle) * 1.1);
          }
        });

        const cityOffset = (elapsedSec * 12) % CITY_TILE_W;

        // 1) Exact stormy pixel sky + flash
        drawStormSky(ctx, PREVIEW_W, PREVIEW_SEA_Y, flash);

        // 2) Exact coastal pixel city
        drawPixelCity(ctx, PREVIEW_W, PREVIEW_SEA_Y, cityOffset, elapsedSec);

        // 3) Exact pixel rain
        drawPixelRain(ctx, PREVIEW_W, PREVIEW_SEA_Y, now);

        // 4) Lots of thunderbolts straight underneath storm clouds
        for (const blocks of activeBolts) {
          drawLightningBolt(ctx, blocks);
        }

        // 5) Exact high, long pixel clouds (no lightning icons)
        for (const c of clouds) {
          drawPixelCloud(ctx, c, flash > 0.15);
        }

        // 6) Exact flat #18a6cb sea
        drawFlatCeruleanSea(ctx, PREVIEW_W, PREVIEW_H, PREVIEW_SEA_Y, cityOffset);

        // 7) Exact pixel-art Seagull flapping mid-sky
        const wingStep = Math.floor(elapsedSec * 7) % 3;
        const frameIdx = wingStep === 0 ? 0 : wingStep === 1 ? 1 : 2;
        const birdY = Math.round(PREVIEW_H * 0.53 + Math.sin(elapsedSec * 3.2) * 5);
        drawPixelMatrix(
          ctx,
          SEAGULL_FRAMES[frameIdx],
          SEAGULL_PALETTE,
          Math.round(PREVIEW_W * 0.36),
          birdY
        );
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1F2421] font-google-sans flex flex-col">
      {/* Full-Width Minimal Top Bar */}
      <header className="border-b border-[#E3DDD3] bg-[#F6F4EF]">
        <div className="w-full px-6 sm:px-10 h-14 flex items-center justify-between gap-8">
          <span className="font-google-sans font-medium text-base tracking-tight text-[#1F2421] whitespace-nowrap shrink-0">
            THE ARCADE
          </span>

          <nav aria-label="Primary" className="flex items-center">
            <a
              href="#games"
              className="font-google-sans text-xs font-medium text-[#4D554F] hover:text-[#1F2421] transition-colors whitespace-nowrap shrink-0"
            >
              Games
            </a>
          </nav>
        </div>
      </header>

      <main
        id="games"
        className="flex-1 w-full px-6 sm:px-10 py-6 flex items-center justify-center"
      >
        {/* Hop & Key (1:1) + Sudoku (1:1, 1/2 height) beside Seagull Skies (9:16) */}
        <div className="[--seagull-h:480px] md:[--seagull-h:min(calc(100dvh_-_7.5rem),82vw,840px)] flex flex-col md:flex-row items-center md:items-end justify-center gap-5 shrink-0">
          <div className="flex flex-col items-center md:items-end gap-5 shrink-0">
            <MiniHopAndKeyCard
              onPlayHopAndKey={onPlayHopAndKey}
              className="h-[calc(var(--seagull-h)_*_0.5_-_0.625rem)] aspect-square shrink-0"
            />
            <MiniSudokuCard
              onOpenFullSudoku={onPlaySudoku}
              className="h-[calc(var(--seagull-h)_*_0.5_-_0.625rem)] aspect-square shrink-0"
            />
          </div>

          <button
            type="button"
            onClick={onPlaySeagull}
            aria-label="Play Seagull Skies"
            className="group relative h-[var(--seagull-h)] aspect-[9/16] rounded-none overflow-hidden border border-[#DDD6CA] bg-[#1e293b] text-left shadow-xs cursor-pointer block shrink-0"
          >
            <canvas
              ref={previewCanvasRef}
              width={PREVIEW_W}
              height={PREVIEW_H}
              className="w-full h-full block [image-rendering:pixelated]"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />

            <div className="absolute inset-x-0 bottom-0 px-5 py-4 flex items-end justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="font-google-sans font-medium text-base text-white leading-tight">
                  THE ARCADE
                </span>
                <span className="font-google-sans text-xs text-slate-200">
                  Seagull Skies
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2D6A65] group-hover:bg-[#235450] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0">
                <span>Play</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
}


