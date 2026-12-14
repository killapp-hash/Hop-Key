import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { getPocketColor, WHEEL_NUMBERS } from '../engine/rouletteEngine';
import { ArcadeTheme } from '../utils/arcadeSettings';

interface MiniRouletteCardProps {
  onPlayRoulette: () => void;
  animated?: boolean;
  theme?: ArcadeTheme;
  className?: string;
}

const PREVIEW_SIZE = 240;

export function MiniRouletteCard({
  onPlayRoulette,
  animated = true,
  theme = 'casino',
  className = '',
}: MiniRouletteCardProps) {
  const isCasino = theme === 'casino';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const elapsedSec = animated ? (now - start) / 1000 : 0;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const cx = PREVIEW_SIZE / 2;
        const cy = PREVIEW_SIZE / 2 - 12;

        // Felt table backdrop
        ctx.fillStyle = isCasino ? '#0A3523' : '#16423B';
        ctx.fillRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

        // Subtle gold felt grid lines at bottom
        ctx.strokeStyle = 'rgba(231, 198, 101, 0.25)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          ctx.strokeRect(16 + i * 35, 192, 32, 22);
        }

        // Mahogany outer bowl
        ctx.beginPath();
        ctx.arc(cx, cy, 84, 0, Math.PI * 2);
        ctx.fillStyle = '#3B1A0E';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#C8A14B';
        ctx.stroke();

        // Inner ball track
        ctx.beginPath();
        ctx.arc(cx, cy, 74, 0, Math.PI * 2);
        ctx.fillStyle = '#241008';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#D4AF37';
        ctx.stroke();

        // Spinning 37-pocket rotor
        const wheelAngle = elapsedSec * 0.45;
        const slice = (Math.PI * 2) / WHEEL_NUMBERS.length;

        for (let i = 0; i < WHEEL_NUMBERS.length; i++) {
          const num = WHEEL_NUMBERS[i];
          const pocketColor = getPocketColor(num);
          const a0 = wheelAngle + i * slice - slice / 2;
          const a1 = a0 + slice;

          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a0) * 34, cy + Math.sin(a0) * 34);
          ctx.arc(cx, cy, 66, a0, a1);
          ctx.lineTo(cx + Math.cos(a1) * 34, cy + Math.sin(a1) * 34);
          ctx.arc(cx, cy, 34, a1, a0, true);
          ctx.closePath();

          ctx.fillStyle =
            pocketColor === 'green'
              ? '#0F6B3E'
              : pocketColor === 'red'
              ? '#991B1B'
              : '#111827';
          ctx.fill();
          ctx.strokeStyle = '#D4AF37';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }

        // Orbiting ivory ball
        const ballAngle = -elapsedSec * 1.45;
        const ballRadius = 70;
        const bx = cx + Math.cos(ballAngle) * ballRadius;
        const by = cy + Math.sin(ballAngle) * ballRadius;
        ctx.beginPath();
        ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = '#FAF3E0';
        ctx.fill();
        ctx.strokeStyle = '#926213';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Center mahogany cone & brass turret
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fillStyle = '#4A2111';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#D4AF37';
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(wheelAngle);
        ctx.strokeStyle = '#E7C665';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.moveTo(0, -22);
        ctx.lineTo(0, 22);
        ctx.stroke();

        for (const [tx, ty] of [
          [-22, 0],
          [22, 0],
          [0, -22],
          [0, 22],
        ]) {
          ctx.beginPath();
          ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#F3D574';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#F3D574';
        ctx.fill();
        ctx.strokeStyle = '#8C5E14';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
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
  }, [animated, isCasino]);

  return (
    <button
      type="button"
      onClick={onPlayRoulette}
      aria-label="Play Roulette"
      className={`group relative rounded-none overflow-hidden text-left cursor-pointer block ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 bg-[#0A3523] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] bg-[#16423B] shadow-xs'
      } ${className}`}
    >
      <canvas
        ref={canvasRef}
        width={PREVIEW_SIZE}
        height={PREVIEW_SIZE}
        className="w-full h-full block"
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
          Roulette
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
