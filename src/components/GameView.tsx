import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  Music,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { CHARACTER_LIST, CHARACTERS } from '../data/characters';
import { LEVELS, WORLDS } from '../data/levels';
import {
  CANVAS_H,
  CANVAS_W,
  collectedCoinValue,
  createLevelRuntime,
  keysRemaining,
  LevelRuntime,
  stepLevel,
  totalCoinValue,
} from '../engine/gameEngine';
import { renderLevel } from '../engine/renderer';
import { CharacterId, GameState, LevelDef } from '../types/game';
import { PixelSprite } from './PixelSprite';

interface GameViewProps {
  level: LevelDef;
  characterId: CharacterId;
  hardMode: boolean;
  muted: boolean;
  musicEnabled: boolean;
  gameState: GameState;
  onSetGameState: (state: GameState) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onRecordClear: (levelId: number, coinsCollected: number, timeMs: number) => void;
  onLevelComplete: (levelId: number, coinsCollected: number, timeMs: number) => void;
  onNextLevel: () => void;
  onBackToMenu: () => void;
}

interface HudSnapshot {
  coins: number;
  totalCoins: number;
  keysLeft: number;
  totalKeys: number;
  elapsedMs: number;
}

function formatTime(ms: number): string {
  const sec = ms / 1000;
  return `${sec.toFixed(1)}s`;
}

const HARD_MODE_LIMIT_MS = 15000;

export function GameView({
  level,
  characterId,
  hardMode,
  muted,
  musicEnabled,
  gameState,
  onSetGameState,
  onSelectCharacter,
  onToggleMute,
  onToggleMusic,
  onRecordClear,
  onLevelComplete,
  onNextLevel,
  onBackToMenu,
}: GameViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<LevelRuntime>(createLevelRuntime(level));
  const wonRecordedRef = useRef(false);
  const keysRef = useRef({
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const hardModeRef = useRef(hardMode);
  hardModeRef.current = hardMode;

  const charRef = useRef(CHARACTERS[characterId] ?? CHARACTERS.businessman);
  charRef.current = CHARACTERS[characterId] ?? CHARACTERS.businessman;

  const [hud, setHud] = useState<HudSnapshot>({
    coins: 0,
    totalCoins: 3,
    keysLeft: 1,
    totalKeys: 1,
    elapsedMs: 0,
  });
  const [charPickerOpen, setCharPickerOpen] = useState(false);

  const resetRuntime = useCallback(() => {
    const fresh = createLevelRuntime(level);
    runtimeRef.current = fresh;
    wonRecordedRef.current = false;
    keysRef.current.jumpJustPressed = false;
    setHud({
      coins: 0,
      totalCoins: totalCoinValue(fresh),
      keysLeft: fresh.keys.length,
      totalKeys: fresh.keys.length,
      elapsedMs: 0,
    });
    if (gameStateRef.current !== 'PLAYING') {
      onSetGameState('PLAYING');
    }
  }, [level, onSetGameState]);

  // Re-initialize whenever level changes
  useEffect(() => {
    const fresh = createLevelRuntime(level);
    runtimeRef.current = fresh;
    wonRecordedRef.current = false;
    keysRef.current = {
      left: false,
      right: false,
      jumpHeld: false,
      jumpJustPressed: false,
    };
    setHud({
      coins: 0,
      totalCoins: totalCoinValue(fresh),
      keysLeft: fresh.keys.length,
      totalKeys: fresh.keys.length,
      elapsedMs: 0,
    });
  }, [level]);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const k = e.key.toLowerCase();

      if (k === 'r') {
        resetRuntime();
        return;
      }
      if (k === 'p' || k === 'escape') {
        if (gameStateRef.current === 'PLAYING') onSetGameState('PAUSED');
        else if (gameStateRef.current === 'PAUSED') onSetGameState('PLAYING');
        return;
      }
      if (k === 'enter' && gameStateRef.current === 'LEVEL_CLEAR') {
        onNextLevel();
        return;
      }
      if (k === 'enter' && gameStateRef.current === 'TIME_UP') {
        resetRuntime();
        return;
      }

      if (k === 'arrowleft' || k === 'a') keysRef.current.left = true;
      if (k === 'arrowright' || k === 'd') keysRef.current.right = true;
      if (k === 'arrowup' || k === 'w' || e.code === 'Space') {
        if (!keysRef.current.jumpHeld) {
          keysRef.current.jumpJustPressed = true;
        }
        keysRef.current.jumpHeld = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') keysRef.current.left = false;
      if (k === 'arrowright' || k === 'd') keysRef.current.right = false;
      if (k === 'arrowup' || k === 'w' || e.code === 'Space') {
        keysRef.current.jumpHeld = false;
      }
    };

    const onBlur = () => {
      keysRef.current = { left: false, right: false, jumpHeld: false, jumpJustPressed: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [resetRuntime, onSetGameState, onNextLevel]);

  // Fixed-timestep 60Hz game loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const FIXED_DT = 1 / 60;
    let hudSyncTimer = 0;

    const frame = (now: number) => {
      const elapsed = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const rt = runtimeRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (gameStateRef.current === 'PLAYING') {
        accumulator += elapsed;
        while (accumulator >= FIXED_DT) {
          const result = stepLevel(rt, FIXED_DT, keysRef.current, charRef.current);
          keysRef.current.jumpJustPressed = false;
          accumulator -= FIXED_DT;

          if (rt.player.won && !wonRecordedRef.current) {
            wonRecordedRef.current = true;
            const coinsCollected = collectedCoinValue(rt);
            onRecordClear(rt.level.id, coinsCollected, Math.round(rt.elapsedMs));
          }

          if (result === 'cleared') {
            const coinsCollected = collectedCoinValue(rt);
            if (rt.level.id === LEVELS.length) {
              sfx.gameComplete();
            }
            onLevelComplete(rt.level.id, coinsCollected, Math.round(rt.elapsedMs));
            break;
          }

          if (hardModeRef.current && rt.elapsedMs >= HARD_MODE_LIMIT_MS && !rt.player.won) {
            rt.elapsedMs = HARD_MODE_LIMIT_MS;
            sfx.hurt();
            onSetGameState('TIME_UP');
            setHud({
              coins: collectedCoinValue(rt),
              totalCoins: totalCoinValue(rt),
              keysLeft: keysRemaining(rt),
              totalKeys: rt.keys.length,
              elapsedMs: HARD_MODE_LIMIT_MS,
            });
            break;
          }
        }
      } else {
        keysRef.current.jumpJustPressed = false;
      }

      if (ctx) {
        renderLevel(ctx, rt, charRef.current);
      }

      hudSyncTimer += elapsed;
      if (hudSyncTimer >= 0.08) {
        hudSyncTimer = 0;
        const collectedCoins = collectedCoinValue(rt);
        const leftKeys = keysRemaining(rt);
        setHud({
          coins: collectedCoins,
          totalCoins: totalCoinValue(rt),
          keysLeft: leftKeys,
          totalKeys: rt.keys.length,
          elapsedMs: rt.elapsedMs,
        });
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [onLevelComplete, onRecordClear]);

  const world = WORLDS[level.world];
  const currentChar = CHARACTERS[characterId] ?? CHARACTERS.businessman;
  const isFinalLevel = level.id === LEVELS.length;

  return (
    <div className="h-dvh overflow-hidden bg-slate-950 text-slate-100 flex flex-col">
      {/* Top HUD Bar */}
      <header className="shrink-0 border-b border-slate-800 bg-slate-900/90">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToMenu}
              className="h-9 px-3 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Levels</span>
            </button>

            <div className="min-w-0">
              <div className="font-pixel text-sm text-amber-400 truncate flex items-center gap-2">
                <span>
                  Level {String(level.id).padStart(2, '0')}/{LEVELS.length} · {level.name}
                </span>
                {level.isBonus && (
                  <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400 text-slate-950 text-[10px] font-bold tracking-wide uppercase shrink-0">
                    Bonus
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400 truncate">
                World {level.world}: {world.name}
              </div>
            </div>
          </div>

          {/* Live Counters */}
          <div className="flex items-center gap-4 text-xs sm:text-sm text-slate-200 tabular-nums">
            <span className={hud.keysLeft === 0 ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              Keys: {hud.totalKeys - hud.keysLeft}/{hud.totalKeys}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              Coins: {hud.coins}/{hud.totalCoins}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            {hardMode ? (
              <span
                className={
                  HARD_MODE_LIMIT_MS - hud.elapsedMs <= 5000
                    ? 'text-red-400 font-semibold'
                    : 'text-amber-300 font-semibold'
                }
              >
                15s Mode: {formatTime(Math.max(0, HARD_MODE_LIMIT_MS - hud.elapsedMs))}
              </span>
            ) : (
              <span className="text-slate-400 hidden sm:inline">
                {formatTime(hud.elapsedMs)}
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setCharPickerOpen((v) => !v)}
              className="h-9 px-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Switch character"
            >
              <PixelSprite character={currentChar} scale={1} animate={false} />
              <span className="hidden sm:inline">{currentChar.name}</span>
            </button>

            {charPickerOpen && (
              <div className="absolute right-0 top-11 z-30 w-56 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl p-2 flex flex-col gap-1">
                <div className="px-2 py-1 text-xs font-medium text-slate-400">
                  Switch Character
                </div>
                {CHARACTER_LIST.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      onSelectCharacter(ch.id);
                      setCharPickerOpen(false);
                    }}
                    className={`px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-left text-xs transition-colors cursor-pointer ${
                      ch.id === characterId
                        ? 'bg-slate-800 text-amber-400 font-semibold'
                        : 'text-slate-200 hover:bg-slate-800/70'
                    }`}
                  >
                    <PixelSprite character={ch} scale={1} animate={false} />
                    <span>{ch.name}</span>
                    <span className="ml-auto text-[11px] text-slate-400">{ch.perkLabel}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={resetRuntime}
              title="Restart level (R)"
              className="h-9 px-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Restart</span>
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              aria-pressed={musicEnabled}
              aria-label={musicEnabled ? 'Turn arcade music off' : 'Turn arcade music on'}
              title={musicEnabled ? 'Arcade music: On' : 'Arcade music: Off'}
              className={`h-9 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                musicEnabled
                  ? 'border-amber-500/40 bg-slate-800 hover:bg-slate-700 text-amber-300'
                  : 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-400'
              }`}
            >
              <Music className={`w-3.5 h-3.5 ${musicEnabled ? '' : 'opacity-50'}`} />
              <span className="hidden md:inline">{musicEnabled ? 'Music On' : 'Music Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="h-9 w-9 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onSetGameState(gameState === 'PAUSED' ? 'PLAYING' : 'PAUSED')}
              aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="h-9 w-9 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              {gameState === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Play Stage */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-3 py-2 gap-1.5">
        <div className="relative w-[min(100%,960px,calc((100dvh-175px)*1.6))] sm:w-[min(100%,960px,calc((100dvh-105px)*1.6))] aspect-[16/10] rounded-xl overflow-hidden border-2 border-slate-800 bg-slate-900 shadow-2xl shrink-0">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="w-full h-full block pixelated"
          />

          {/* Pause Overlay */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 max-w-sm w-full text-center flex flex-col gap-4">
                <h2 className="font-pixel text-xl text-amber-400">Paused</h2>
                <p className="text-sm text-slate-300">
                  Level {level.id}: {level.name}
                </p>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSetGameState('PLAYING')}
                    className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={resetRuntime}
                    className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
                  >
                    Restart Level
                  </button>
                  <button
                    type="button"
                    onClick={onBackToMenu}
                    className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium text-sm cursor-pointer"
                  >
                    Level Select
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Time's Up Overlay (Hard Mode) */}
          {gameState === 'TIME_UP' && (
            <div className="absolute inset-0 bg-slate-950/85 flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-red-500/60 rounded-xl p-6 max-w-sm w-full text-center flex flex-col gap-4">
                <div className="font-pixel text-xl text-red-400">Time&apos;s Up!</div>
                <p className="text-sm text-slate-300">
                  15-second Hard Mode limit reached on Level {level.id}.
                </p>
                <div className="flex flex-col gap-2.5 mt-1">
                  <button
                    type="button"
                    onClick={resetRuntime}
                    className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
                  >
                    Try Again (R)
                  </button>
                  <button
                    type="button"
                    onClick={onBackToMenu}
                    className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium text-sm cursor-pointer"
                  >
                    Level Select
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Level Clear Overlay */}
          {gameState === 'LEVEL_CLEAR' && (
            <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-emerald-500/50 rounded-xl p-6 max-w-sm w-full text-center flex flex-col gap-4">
                <div className="font-pixel text-xl text-emerald-400">Level {level.id} Cleared</div>
                <div className="text-sm text-slate-300">{level.name}</div>

                <div className="flex items-center justify-center gap-4 text-sm text-slate-200 tabular-nums py-1">
                  <span>Coins: {hud.coins}/{hud.totalCoins}</span>
                  <span aria-hidden="true">·</span>
                  <span>Time: {formatTime(hud.elapsedMs)}</span>
                </div>

                {hud.totalCoins <= 5 ? (
                  <div className="flex items-center justify-center gap-2">
                    {Array.from({ length: hud.totalCoins }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-5 h-5 rounded-sm ${
                          i < hud.coins ? 'bg-amber-400' : 'bg-slate-800 border border-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="w-full h-3 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400 transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((hud.coins / Math.max(1, hud.totalCoins)) * 100))}%`,
                      }}
                    />
                  </div>
                )}

                <div className="flex flex-col gap-2.5 mt-1">
                  {!isFinalLevel && (
                    <button
                      type="button"
                      onClick={onNextLevel}
                      className="h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
                    >
                      Next Level ({level.id + 1}/{LEVELS.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetRuntime}
                    className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
                  >
                    Replay Level
                  </button>
                  <button
                    type="button"
                    onClick={onBackToMenu}
                    className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium text-sm cursor-pointer"
                  >
                    Level Select
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Grand 100-Level Victory Overlay */}
          {gameState === 'GAME_COMPLETE' && (
            <div className="absolute inset-0 bg-slate-950/88 flex items-center justify-center p-4">
              <div className="bg-slate-900 border border-amber-400/60 rounded-xl p-6 max-w-md w-full text-center flex flex-col gap-4">
                <div className="mx-auto w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
                  <Trophy className="w-6 h-6" />
                </div>
                <div className="font-pixel text-xl text-amber-400">
                  {level.isBonus ? 'Bonus Vault Cleared!' : `All ${LEVELS.length} Levels Complete`}
                </div>
                <p className="text-sm text-slate-300">
                  You conquered every puzzle from City to Solar Core as {currentChar.name}!
                </p>
                <div className="flex items-center justify-center gap-4 text-sm text-slate-200 tabular-nums">
                  <span>Coin Score: {hud.coins}/{hud.totalCoins}</span>
                  <span aria-hidden="true">·</span>
                  <span>Time: {formatTime(hud.elapsedMs)}</span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 via-amber-400 to-cyan-400 transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((hud.coins / Math.max(1, hud.totalCoins)) * 100))}%`,
                    }}
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 mt-1">
                  <button
                    type="button"
                    onClick={onBackToMenu}
                    className="flex-1 h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
                  >
                    Level Select
                  </button>
                  <button
                    type="button"
                    onClick={resetRuntime}
                    className="flex-1 h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
                  >
                    Replay Level {LEVELS.length}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Hint & Controls Strip */}
        <div className="w-[min(100%,960px,calc((100dvh-175px)*1.6))] sm:w-[min(100%,960px,calc((100dvh-105px)*1.6))] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1 shrink-0">
          <span className="truncate">{level.hint ?? 'Collect all keys and reach the exit door.'}</span>
          <span className="hidden sm:inline whitespace-nowrap">
            Move: Arrows / WASD · Jump: Space / W · Restart: R · Pause: P
          </span>
        </div>

        {/* Touch Controls for Mobile / Tablet */}
        <div className="w-full max-w-[960px] flex sm:hidden items-center justify-between gap-4 pt-1 select-none">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={() => { keysRef.current.left = true; }}
              onPointerUp={() => { keysRef.current.left = false; }}
              onPointerLeave={() => { keysRef.current.left = false; }}
              onPointerCancel={() => { keysRef.current.left = false; }}
              className="w-14 h-14 rounded-xl bg-slate-800 active:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-100"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={() => { keysRef.current.right = true; }}
              onPointerUp={() => { keysRef.current.right = false; }}
              onPointerLeave={() => { keysRef.current.right = false; }}
              onPointerCancel={() => { keysRef.current.right = false; }}
              className="w-14 h-14 rounded-xl bg-slate-800 active:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-100"
            >
              <ArrowRight className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            aria-label="Jump"
            onPointerDown={() => {
              if (!keysRef.current.jumpHeld) keysRef.current.jumpJustPressed = true;
              keysRef.current.jumpHeld = true;
            }}
            onPointerUp={() => { keysRef.current.jumpHeld = false; }}
            onPointerLeave={() => { keysRef.current.jumpHeld = false; }}
            onPointerCancel={() => { keysRef.current.jumpHeld = false; }}
            className="w-20 h-14 rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-semibold flex items-center justify-center gap-1"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
        </div>
      </main>
    </div>
  );
}
