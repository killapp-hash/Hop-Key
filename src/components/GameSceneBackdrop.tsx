import { useEffect, useRef } from 'react';
import { CHARACTERS } from '../data/characters';
import { LEVELS } from '../data/levels';
import { CANVAS_H, CANVAS_W, createLevelRuntime } from '../engine/gameEngine';
import { renderLevel } from '../engine/renderer';
import { CharacterId, HomeBgScene } from '../types/game';

interface GameSceneBackdropProps {
  scene: HomeBgScene;
  characterId: CharacterId;
  tintColor: string;
  hidePlayer?: boolean;
}

const SCENE_LEVEL_INDEX: Record<Exclude<HomeBgScene, 'none'>, number> = {
  meadow: 0,    // Level 1: City
  canyon: 12,   // Level 13: Canyon Express
  frost: 22,    // Level 23: Frozen Lake
  obsidian: 31, // Level 32: Lava Moat
  jungle: 40,   // Level 41: Canopy Rise
  reef: 50,     // Level 51: Coral Basin
  citadel: 60,  // Level 61: Sky Gate
  void: 70,     // Level 71: Starlight Rim
  reactor: 80,  // Level 81: Reactor Entry
  solar: 90,    // Level 91: Solar Flare
};

export function GameSceneBackdrop({
  scene,
  characterId,
  tintColor,
  hidePlayer = false,
}: GameSceneBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (scene === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const level = LEVELS[SCENE_LEVEL_INDEX[scene]] ?? LEVELS[0];
    const rt = createLevelRuntime(level);
    const char = CHARACTERS[characterId] ?? CHARACTERS.businessman;

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      rt.timeSec += dt;

      // Gently animate moving platforms in background preview
      for (const mp of rt.movingPlatforms) {
        if (mp.travelPx > 0) {
          mp.t += (mp.speedPx * dt) / mp.travelPx;
          const norm = 0.5 - 0.5 * Math.cos(mp.t * Math.PI);
          mp.x = mp.startX + norm * mp.rangePx;
          mp.y = mp.startY + norm * mp.rangeYPx;
        }
      }

      renderLevel(ctx, rt, char, { hidePlayer });
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [scene, characterId, hidePlayer]);

  if (scene === 'none') return null;

  const isDarkScene =
    scene === 'frost' ||
    scene === 'obsidian' ||
    scene === 'reef' ||
    scene === 'void' ||
    scene === 'reactor' ||
    scene === 'solar';

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="w-full h-full object-cover pixelated"
      />
      {/* Subtle customizable color tint */}
      {tintColor.toLowerCase() !== '#f8fafc' && (
        <div
          className="absolute inset-0 opacity-25"
          style={{ backgroundColor: tintColor }}
        />
      )}
      <div
        className={`absolute inset-0 ${
          isDarkScene ? 'bg-slate-950/30' : 'bg-white/25'
        }`}
      />
    </div>
  );
}
