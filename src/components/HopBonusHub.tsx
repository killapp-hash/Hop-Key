import {
  ArrowLeft,
  CheckCircle2,
  Music,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { arcadeMusic } from '../audio/music';
import { sfx } from '../audio/sfx';
import { HOP_BONUS_LEVELS } from '../data/bonusLevels';
import { CHARACTER_LIST, CHARACTERS } from '../data/characters';
import { WORLDS } from '../data/levels';
import { CharacterId, GameState, LevelProgress } from '../types/game';
import { loadArcadeSettings, saveArcadeSettings } from '../utils/arcadeSettings';
import { GameView } from './GameView';
import { PixelSprite } from './PixelSprite';

interface HopBonusHubProps {
  onBackToArcade: () => void;
}

const BONUS_PROGRESS_KEY = 'hop_and_key_bonus_progress_v1';
const BONUS_CHAR_KEY = 'hop_and_key_bonus_char_v1';

type BonusProgressStore = Record<number, LevelProgress>;

function loadBonusProgress(): BonusProgressStore {
  try {
    const raw = localStorage.getItem(BONUS_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as BonusProgressStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveBonusProgress(store: BonusProgressStore) {
  try {
    localStorage.setItem(BONUS_PROGRESS_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function loadBonusChar(): CharacterId {
  try {
    const raw = localStorage.getItem(BONUS_CHAR_KEY) as CharacterId | null;
    if (raw && ['businessman', 'mario', 'luigi', 'duck'].includes(raw)) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'businessman';
}

function countLevelPoints(grid: string[]): { coins: number; rainbow: number; totalScore: number } {
  let coins = 0;
  let rainbow = 0;
  for (const row of grid) {
    for (const ch of row) {
      if (ch === 'C') coins++;
      else if (ch === '*') rainbow++;
    }
  }
  return { coins, rainbow, totalScore: coins + rainbow * 5 };
}

function formatMs(ms: number | null): string {
  if (ms === null) return '--';
  return `${(ms / 1000).toFixed(1)}s`;
}

export function HopBonusHub({ onBackToArcade }: HopBonusHubProps) {
  const [arcadeSettings, setArcadeSettings] = useState(() => loadArcadeSettings());
  const isCasino = arcadeSettings.theme === 'casino';

  const [progress, setProgress] = useState<BonusProgressStore>(() => loadBonusProgress());
  const [characterId, setCharacterId] = useState<CharacterId>(() => loadBonusChar());
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [activeLevelId, setActiveLevelId] = useState<number | null>(null);
  const [gameState, setGameState] = useState<GameState>('PLAYING');

  useEffect(() => {
    sfx.muted = arcadeSettings.muted;
    arcadeMusic.sync(musicEnabled, arcadeSettings.muted);
    return () => {
      arcadeMusic.sync(false, arcadeSettings.muted);
    };
  }, [musicEnabled, arcadeSettings.muted]);

  const handleSelectCharacter = useCallback((id: CharacterId) => {
    setCharacterId(id);
    try {
      localStorage.setItem(BONUS_CHAR_KEY, id);
    } catch {
      // ignore
    }
  }, []);

  const handleToggleTouchMode = useCallback(() => {
    setArcadeSettings((prev) => {
      const next = { ...prev, touchMode: !prev.touchMode };
      saveArcadeSettings(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setArcadeSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveArcadeSettings(next);
      sfx.muted = next.muted;
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicEnabled((prev) => {
      const next = !prev;
      if (next && !arcadeSettings.muted) {
        arcadeMusic.sync(true, false);
        arcadeMusic.unlockFromGesture();
      }
      return next;
    });
  }, [arcadeSettings.muted]);

  const handleRecordClear = useCallback(
    (levelId: number, coinsCollected: number, timeMs: number) => {
      setProgress((prev) => {
        const old = prev[levelId];
        const bestCoins = Math.max(old?.coins ?? 0, coinsCollected);
        const bestTimeMs =
          old?.bestTimeMs != null ? Math.min(old.bestTimeMs, timeMs) : timeMs;
        const updated: BonusProgressStore = {
          ...prev,
          [levelId]: {
            completed: true,
            coins: bestCoins,
            bestTimeMs,
          },
        };
        saveBonusProgress(updated);
        return updated;
      });
    },
    []
  );

  const handleLevelComplete = useCallback(
    (levelId: number, coinsCollected: number, timeMs: number) => {
      handleRecordClear(levelId, coinsCollected, timeMs);
      if (levelId >= HOP_BONUS_LEVELS.length) {
        setGameState('GAME_COMPLETE');
      } else {
        setGameState('LEVEL_CLEAR');
      }
    },
    [handleRecordClear]
  );

  const handleNextLevel = useCallback(() => {
    setActiveLevelId((prev) => {
      if (prev === null) return 1;
      return Math.min(HOP_BONUS_LEVELS.length, prev + 1);
    });
    setGameState('PLAYING');
  }, []);

  const totals = useMemo(() => {
    let completed = 0;
    let earnedScore = 0;
    let maxScore = 0;
    for (const lvl of HOP_BONUS_LEVELS) {
      const meta = countLevelPoints(lvl.grid);
      maxScore += meta.totalScore;
      const p = progress[lvl.id];
      if (p?.completed) completed++;
      earnedScore += p?.coins ?? 0;
    }
    return { completed, earnedScore, maxScore };
  }, [progress]);

  if (activeLevelId !== null) {
    const level =
      HOP_BONUS_LEVELS.find((l) => l.id === activeLevelId) ?? HOP_BONUS_LEVELS[0];
    return (
      <GameView
        level={level}
        totalLevels={HOP_BONUS_LEVELS.length}
        levelLabelPrefix="Bonus"
        allowHardMode={false}
        characterId={characterId}
        hardMode={false}
        touchMode={arcadeSettings.touchMode}
        muted={arcadeSettings.muted}
        musicEnabled={musicEnabled}
        gameState={gameState}
        onSetGameState={setGameState}
        onSelectCharacter={handleSelectCharacter}
        onToggleTouchMode={handleToggleTouchMode}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onRecordClear={handleRecordClear}
        onLevelComplete={handleLevelComplete}
        onNextLevel={handleNextLevel}
        onBackToMenu={() => setActiveLevelId(null)}
      />
    );
  }

  const pageClass = isCasino
    ? 'min-h-screen bg-[#0B3B28] text-[#FAF3E0] flex flex-col font-google-sans'
    : 'min-h-screen bg-[#F6F4EF] text-[#1F2421] flex flex-col font-google-sans';

  const headerClass = isCasino
    ? 'border-b border-[#C8A14B]/55 bg-[#080603]/95'
    : 'border-b border-[#E3DDD3] bg-[#F6F4EF]';

  return (
    <div className={pageClass}>
      <header className={headerClass}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToArcade}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/60 bg-[#28160F] hover:bg-[#351D13] text-[#F3D574]'
                  : 'rounded-lg border-[#D8D1C6] bg-white hover:bg-[#EFECE6] text-[#2A302B]'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Games</span>
            </button>
            <h1
              className={`text-base sm:text-lg truncate ${
                isCasino
                  ? 'font-casino font-bold tracking-wide text-[#F3D574]'
                  : 'font-google-sans font-semibold text-[#1F2421]'
              }`}
            >
              Hop &amp; Key · 10 Bonus Levels
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTouchMode}
              aria-pressed={arcadeSettings.touchMode}
              className={`h-9 px-2.5 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                arcadeSettings.touchMode
                  ? isCasino
                    ? 'rounded-sm bg-[#E7C665] border-[#FCE79C] text-[#1C1008] font-semibold'
                    : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                  : isCasino
                  ? 'rounded-sm border-[#C8A14B]/45 bg-[#28160F] text-[#E7D8B9]'
                  : 'rounded-lg border-[#D8D1C6] bg-white text-[#2A302B]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Touch</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMusic}
              aria-pressed={musicEnabled}
              className={`h-9 px-2.5 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/45 bg-[#28160F] text-[#F3D574]'
                  : 'rounded-lg border-[#D8D1C6] bg-white text-[#2A302B]'
              }`}
            >
              <Music className={`w-3.5 h-3.5 ${musicEnabled ? '' : 'opacity-40'}`} />
              <span className="hidden sm:inline">{musicEnabled ? 'Music On' : 'Music Off'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={arcadeSettings.muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className={`h-9 w-9 border flex items-center justify-center transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/45 bg-[#28160F] text-[#F3D574]'
                  : 'rounded-lg border-[#D8D1C6] bg-white text-[#2A302B]'
              }`}
            >
              {arcadeSettings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Intro + Character Picker */}
        <div
          className={`p-5 border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isCasino
              ? 'border-[#C8A14B]/45 bg-[#07261A]/85 text-[#FAF3E0]'
              : 'border-[#DDD6CA] bg-white rounded-xl text-[#1F2421]'
          }`}
        >
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Sparkles className={`w-4 h-4 ${isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'}`} />
              <span className="text-sm font-semibold">
                Pure Treasure Stages · No Lasers, No Hazards
              </span>
            </div>
            <p className={`text-xs sm:text-sm ${isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'}`}>
              10 peaceful platforming bonus stages using only gold coins (1 pt) and rainbow coins (5 pts).
              Cleared {totals.completed}/10 · Score {totals.earnedScore}/{totals.maxScore}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {CHARACTER_LIST.map((ch) => {
              const selected = ch.id === characterId;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectCharacter(ch.id)}
                  className={`h-11 px-3 border flex items-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                    selected
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C] text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm border-[#C8A14B]/40 bg-[#0B3B28] text-[#FAF3E0] hover:border-[#F3D574]'
                      : 'rounded-lg border-[#DDD6CA] bg-[#FAF8F4] text-[#1F2421] hover:bg-[#EFECE6]'
                  }`}
                >
                  <PixelSprite character={ch} scale={1} animate={false} />
                  <span>{ch.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 10 Bonus Levels Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {HOP_BONUS_LEVELS.map((lvl) => {
            const world = WORLDS[lvl.world];
            const counts = countLevelPoints(lvl.grid);
            const prog = progress[lvl.id];

            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => {
                  sfx.coin();
                  setActiveLevelId(lvl.id);
                  setGameState('PLAYING');
                }}
                className={`group text-left p-4 border flex flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5 cursor-pointer ${
                  isCasino
                    ? 'border-[#C8A14B]/50 bg-[#07261A]/90 hover:border-[#F3D574] text-[#FAF3E0] shadow-md'
                    : 'border-[#DDD6CA] bg-white hover:border-[#2D6A65] rounded-xl text-[#1F2421] shadow-xs'
                }`}
              >
                <div className="flex flex-col gap-2">
                  <div
                    className="h-2 w-full rounded-xs"
                    style={{
                      background: `linear-gradient(90deg, ${world.skyTop}, ${world.accent})`,
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'
                      }`}
                    >
                      Bonus {String(lvl.id).padStart(2, '0')}
                    </span>
                    {prog?.completed && (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isCasino ? 'text-[#F3D574]' : 'text-emerald-600'
                        }`}
                      />
                    )}
                  </div>
                  <div className="text-sm font-semibold leading-snug">{lvl.name}</div>
                  <div className={`text-xs ${isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'}`}>
                    {counts.coins} Coins · {counts.rainbow} Rainbow
                  </div>
                </div>

                <div
                  className={`pt-2.5 border-t flex items-center justify-between text-xs tabular-nums ${
                    isCasino ? 'border-[#C8A14B]/30 text-[#E7D8B9]' : 'border-[#EAE4DA] text-[#4D554F]'
                  }`}
                >
                  <span>
                    Best: {prog ? `${prog.coins}/${counts.totalScore}` : `0/${counts.totalScore}`}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <span>{prog?.completed ? formatMs(prog.bestTimeMs) : 'Play'}</span>
                    <Play className="w-3 h-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Reset Progress */}
        {totals.completed > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setProgress({});
                saveBonusProgress({});
              }}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/40 bg-[#07261A] text-[#E7D8B9] hover:border-[#F3D574]'
                  : 'rounded-lg border-[#DDD6CA] bg-white text-[#4D554F] hover:bg-[#EFECE6]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Bonus Scores</span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
