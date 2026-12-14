import {
  ArrowDown,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  ChevronLeft,
  Music,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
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
  totalLevels?: number;
  levelLabelPrefix?: string;
  allowHardMode?: boolean;
  characterId: CharacterId;
  hardMode: boolean;
  touchMode: boolean;
  muted: boolean;
  musicEnabled: boolean;
  gameState: GameState;
  onSetGameState: (state: GameState) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onToggleTouchMode: () => void;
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

type Dir8 = 'ul' | 'u' | 'ur' | 'l' | 'r' | 'dl' | 'd' | 'dr';

const DIR8_BUTTONS: {
  dir: Dir8;
  label: string;
  left?: boolean;
  right?: boolean;
  up?: boolean;
  down?: boolean;
}[] = [
  { dir: 'ul', label: 'Jump Left', left: true, up: true },
  { dir: 'u', label: 'Jump Up', up: true },
  { dir: 'ur', label: 'Jump Right', right: true, up: true },
  { dir: 'l', label: 'Move Left', left: true },
  { dir: 'r', label: 'Move Right', right: true },
  { dir: 'dl', label: 'Drop Left', left: true, down: true },
  { dir: 'd', label: 'Drop Down', down: true },
  { dir: 'dr', label: 'Drop Right', right: true, down: true },
];

export function GameView({
  level,
  totalLevels = LEVELS.length,
  levelLabelPrefix = 'Level',
  allowHardMode = true,
  characterId,
  hardMode,
  touchMode,
  muted,
  musicEnabled,
  gameState,
  onSetGameState,
  onSelectCharacter,
  onToggleTouchMode,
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
    down: false,
    jumpHeld: false,
    jumpJustPressed: false,
  });
  const kbKeysRef = useRef({
    left: false,
    right: false,
    down: false,
    jumpHeld: false,
  });
  const activePointersRef = useRef<Map<number, Dir8>>(new Map());
  const [pressedDirs, setPressedDirs] = useState<Dir8[]>([]);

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

  const syncMergedInputs = useCallback((triggerJump = false) => {
    let tLeft = false;
    let tRight = false;
    let tDown = false;
    let tJump = false;
    const uniqueDirs = new Set<Dir8>();

    for (const dir of activePointersRef.current.values()) {
      uniqueDirs.add(dir);
      if (dir === 'ul' || dir === 'l' || dir === 'dl') tLeft = true;
      if (dir === 'ur' || dir === 'r' || dir === 'dr') tRight = true;
      if (dir === 'ul' || dir === 'u' || dir === 'ur') tJump = true;
      if (dir === 'dl' || dir === 'd' || dir === 'dr') tDown = true;
    }

    const kb = kbKeysRef.current;
    keysRef.current.left = kb.left || tLeft;
    keysRef.current.right = kb.right || tRight;
    keysRef.current.down = kb.down || tDown;
    keysRef.current.jumpHeld = kb.jumpHeld || tJump;
    if (triggerJump) {
      keysRef.current.jumpJustPressed = true;
    }
    setPressedDirs(Array.from(uniqueDirs));
  }, []);

  const clearTouchPointers = useCallback(() => {
    if (activePointersRef.current.size > 0) {
      activePointersRef.current.clear();
      syncMergedInputs(false);
    }
  }, [syncMergedInputs]);

  useEffect(() => {
    if (!touchMode) {
      clearTouchPointers();
    }
  }, [touchMode, clearTouchPointers]);

  const resetRuntime = useCallback(() => {
    const fresh = createLevelRuntime(level);
    runtimeRef.current = fresh;
    wonRecordedRef.current = false;
    activePointersRef.current.clear();
    setPressedDirs([]);
    keysRef.current.jumpJustPressed = false;
    syncMergedInputs(false);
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
  }, [level, onSetGameState, syncMergedInputs]);

  // Re-initialize whenever level changes
  useEffect(() => {
    const fresh = createLevelRuntime(level);
    runtimeRef.current = fresh;
    wonRecordedRef.current = false;
    kbKeysRef.current = { left: false, right: false, down: false, jumpHeld: false };
    activePointersRef.current.clear();
    setPressedDirs([]);
    keysRef.current = {
      left: false,
      right: false,
      down: false,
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

      if (k === 'arrowleft' || k === 'a') {
        kbKeysRef.current.left = true;
        syncMergedInputs(false);
      }
      if (k === 'arrowright' || k === 'd') {
        kbKeysRef.current.right = true;
        syncMergedInputs(false);
      }
      if (k === 'arrowdown' || k === 's') {
        kbKeysRef.current.down = true;
        syncMergedInputs(false);
      }
      if (k === 'arrowup' || k === 'w' || e.code === 'Space') {
        const shouldTrigger = !kbKeysRef.current.jumpHeld;
        kbKeysRef.current.jumpHeld = true;
        syncMergedInputs(shouldTrigger);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        kbKeysRef.current.left = false;
        syncMergedInputs(false);
      }
      if (k === 'arrowright' || k === 'd') {
        kbKeysRef.current.right = false;
        syncMergedInputs(false);
      }
      if (k === 'arrowdown' || k === 's') {
        kbKeysRef.current.down = false;
        syncMergedInputs(false);
      }
      if (k === 'arrowup' || k === 'w' || e.code === 'Space') {
        kbKeysRef.current.jumpHeld = false;
        syncMergedInputs(false);
      }
    };

    const onBlur = () => {
      kbKeysRef.current = { left: false, right: false, down: false, jumpHeld: false };
      activePointersRef.current.clear();
      keysRef.current.jumpJustPressed = false;
      syncMergedInputs(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [resetRuntime, onSetGameState, onNextLevel, syncMergedInputs]);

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
            if (rt.level.id === totalLevels) {
              sfx.gameComplete();
            }
            onLevelComplete(rt.level.id, coinsCollected, Math.round(rt.elapsedMs));
            break;
          }

          if (allowHardMode && hardModeRef.current && rt.elapsedMs >= HARD_MODE_LIMIT_MS && !rt.player.won) {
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
  }, [onLevelComplete, onRecordClear, totalLevels, allowHardMode]);

  const world = WORLDS[level.world];
  const currentChar = CHARACTERS[characterId] ?? CHARACTERS.businessman;
  const isFinalLevel = level.id === totalLevels;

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
                  {levelLabelPrefix} {String(level.id).padStart(2, '0')}/{totalLevels} · {level.name}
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
              onClick={onToggleTouchMode}
              aria-pressed={touchMode}
              aria-label={touchMode ? 'Turn Touchscreen mode off' : 'Turn Touchscreen mode on'}
              title={touchMode ? 'Touchscreen Mode (8-Way): On' : 'Touchscreen Mode (8-Way): Off'}
              className={`h-9 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                touchMode
                  ? 'border-amber-400 bg-amber-500 text-slate-950 font-semibold'
                  : 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{touchMode ? 'Touch On' : 'Touch'}</span>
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
      <main
        className={`flex-1 min-h-0 flex flex-col items-center justify-center px-3 py-2 ${
          touchMode ? 'lg:flex-row gap-3 lg:gap-5' : 'gap-1.5'
        }`}
      >
        <div className="flex flex-col items-center gap-1.5 min-w-0 max-w-full">
          <div
            className={`relative aspect-[16/10] rounded-xl overflow-hidden border-2 border-slate-800 bg-slate-900 shadow-2xl shrink-0 ${
              touchMode
                ? 'w-[min(100%,960px,calc((100dvh-285px)*1.6))] lg:w-[min(100%,820px,calc((100dvh-105px)*1.6))]'
                : 'w-[min(100%,960px,calc((100dvh-175px)*1.6))] sm:w-[min(100%,960px,calc((100dvh-105px)*1.6))]'
            }`}
          >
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
                <div className="font-pixel text-xl text-emerald-400">{levelLabelPrefix} {level.id} Cleared</div>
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
                      Next {levelLabelPrefix} ({level.id + 1}/{totalLevels})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={resetRuntime}
                    className="h-10 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
                  >
                    Replay {levelLabelPrefix}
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
                  {level.isBonus ? `All ${totalLevels} Bonus Levels Cleared!` : `All ${totalLevels} Levels Complete`}
                </div>
                <p className="text-sm text-slate-300">
                  {level.isBonus
                    ? `You gathered rainbow treasure across every bonus stage as ${currentChar.name}!`
                    : `You conquered every puzzle from City to Solar Core as ${currentChar.name}!`}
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
                    Replay {levelLabelPrefix} {totalLevels}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

          {/* Hint & Controls Strip */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1 shrink-0">
            <span className="truncate">{level.hint ?? 'Collect all keys and reach the exit door.'}</span>
            <span className="hidden sm:inline whitespace-nowrap">
              Move: Arrows / WASD · Jump: Space / W · Restart: R · Pause: P
            </span>
          </div>
        </div>

        {/* 8-Button Touchscreen Mode Pad (visible on all screens when Touch Mode is ON) */}
        {touchMode ? (
          <div
            className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-900/95 border border-slate-700/90 shadow-2xl touch-none select-none shrink-0"
            aria-label="8-Direction Touch Controls"
          >
            {(['ul', 'u', 'ur', 'l', 'center', 'r', 'dl', 'd', 'dr'] as const).map((slot) => {
              if (slot === 'center') {
                return (
                  <div
                    key="center"
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-slate-950/90 border border-slate-800 flex items-center justify-center"
                    aria-hidden="true"
                  >
                    <PixelSprite character={currentChar} scale={1} animate={false} />
                  </div>
                );
              }
              const meta = DIR8_BUTTONS.find((b) => b.dir === slot)!;
              const isPressed = pressedDirs.includes(slot);
              const Icon =
                slot === 'ul'
                  ? ArrowUpLeft
                  : slot === 'u'
                  ? ArrowUp
                  : slot === 'ur'
                  ? ArrowUpRight
                  : slot === 'l'
                  ? ArrowLeft
                  : slot === 'r'
                  ? ArrowRight
                  : slot === 'dl'
                  ? ArrowDownLeft
                  : slot === 'd'
                  ? ArrowDown
                  : ArrowDownRight;

              return (
                <button
                  key={slot}
                  type="button"
                  aria-label={meta.label}
                  title={meta.label}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    activePointersRef.current.set(e.pointerId, slot);
                    syncMergedInputs(Boolean(meta.up));
                  }}
                  onPointerUp={(e) => {
                    activePointersRef.current.delete(e.pointerId);
                    syncMergedInputs(false);
                  }}
                  onPointerCancel={(e) => {
                    activePointersRef.current.delete(e.pointerId);
                    syncMergedInputs(false);
                  }}
                  onLostPointerCapture={(e) => {
                    activePointersRef.current.delete(e.pointerId);
                    syncMergedInputs(false);
                  }}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl border flex items-center justify-center transition-all touch-none select-none cursor-pointer ${
                    isPressed
                      ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-lg shadow-amber-500/30 scale-95'
                      : 'bg-slate-800 hover:bg-slate-700 active:bg-amber-500 active:text-slate-950 border-slate-600 text-slate-100'
                  }`}
                >
                  <Icon className="w-6 h-6 sm:w-7 sm:h-7" strokeWidth={2.5} />
                </button>
              );
            })}
          </div>
        ) : (
          /* Default Compact Touch Controls on Mobile when Touchscreen Mode is OFF */
          <div className="w-full max-w-[960px] flex sm:hidden items-center justify-between gap-4 pt-1 select-none">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Move Left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  activePointersRef.current.set(e.pointerId, 'l');
                  syncMergedInputs(false);
                }}
                onPointerUp={(e) => {
                  activePointersRef.current.delete(e.pointerId);
                  syncMergedInputs(false);
                }}
                onPointerCancel={(e) => {
                  activePointersRef.current.delete(e.pointerId);
                  syncMergedInputs(false);
                }}
                onLostPointerCapture={(e) => {
                  activePointersRef.current.delete(e.pointerId);
                  syncMergedInputs(false);
                }}
                className="w-14 h-14 rounded-xl bg-slate-800 active:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-100 touch-none"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  activePointersRef.current.set(e.pointerId, 'r');
                  syncMergedInputs(false);
                }}
                onPointerUp={(e) => {
                  activePointersRef.current.delete(e.pointerId);
                  syncMergedInputs(false);
                }}
                onPointerCancel={(e) => {
                  activePointersRef.current.delete(e.pointerId);
                  syncMergedInputs(false);
                }}
                onLostPointerCapture={(e) => {
                  activePointersRef.current.delete(e.pointerId);
                  syncMergedInputs(false);
                }}
                className="w-14 h-14 rounded-xl bg-slate-800 active:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-100 touch-none"
              >
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>

            <button
              type="button"
              aria-label="Jump"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                activePointersRef.current.set(e.pointerId, 'u');
                syncMergedInputs(true);
              }}
              onPointerUp={(e) => {
                activePointersRef.current.delete(e.pointerId);
                syncMergedInputs(false);
              }}
              onPointerCancel={(e) => {
                activePointersRef.current.delete(e.pointerId);
                syncMergedInputs(false);
              }}
              onLostPointerCapture={(e) => {
                activePointersRef.current.delete(e.pointerId);
                syncMergedInputs(false);
              }}
              className="w-20 h-14 rounded-xl bg-amber-500 active:bg-amber-400 text-slate-950 font-semibold flex items-center justify-center gap-1 touch-none"
            >
              <ArrowUp className="w-6 h-6" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
