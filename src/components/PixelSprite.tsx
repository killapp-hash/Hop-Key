import { useEffect, useRef } from 'react';
import { drawPixelMatrix } from '../engine/renderer';
import { CharacterSpec } from '../types/game';

interface PixelSpriteProps {
  character: CharacterSpec;
  scale?: number;
  animate?: boolean;
  className?: string;
}

export function PixelSprite({
  character,
  scale = 3,
  animate = true,
  className = '',
}: PixelSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = 16 * scale;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frameIdx = 0;
    let lastSwitch = 0;

    const draw = (time: number) => {
      if (animate && time - lastSwitch > 240) {
        frameIdx = (frameIdx + 1) % 3;
        lastSwitch = time;
      }
      const frames = [
        character.frames.idle,
        character.frames.run1,
        character.frames.run2,
      ];
      const activeFrame = animate ? frames[frameIdx] : character.frames.idle;
      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = false;
      drawPixelMatrix(ctx, activeFrame, character.palette, 0, 0, false, scale);
      if (animate) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [character, scale, animate, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className={`pixelated block ${className}`}
      aria-hidden="true"
    />
  );
}
