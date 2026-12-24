import { Lock } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { calmMusic } from './audio/calmMusic';
import { arcadeMusic } from './audio/music';
import { sfx } from './audio/sfx';
import { ArcadeHub, GamesPage, HubTab } from './components/ArcadeHub';
import { BaccaratGame } from './components/BaccaratGame';
import { BlackjackGame } from './components/BlackjackGame';
import { CasinoGameId } from './components/CasinoHubGrid';
import { ChessGame } from './components/ChessGame';
import { CrapsGame } from './components/CrapsGame';
import { CrosswordGame } from './components/CrosswordGame';
import { GameView } from './components/GameView';
import { HopBonusHub } from './components/HopBonusHub';
import { RouletteGame } from './components/RouletteGame';
import { SeagullGame } from './components/SeagullGame';
import { SignInScreen } from './components/SignInScreen';
import { SlotsGame } from './components/SlotsGame';
import { SudokuGame } from './components/SudokuGame';
import { TicTacToeGame } from './components/TicTacToeGame';
import { TitleScreen } from './components/TitleScreen';
import { VideoPokerGame } from './components/VideoPokerGame';
import { WordfindGame } from './components/WordfindGame';
import { LEVELS } from './data/levels';
import { CharacterId, GameState, HomeBgScene, SaveData } from './types/game';
import { loadArcadeSettings, saveArcadeSettings } from './utils/arcadeSettings';
import { containsProfanity, hashPassword } from './utils/nicknames';

const PROFILES_KEY = 'hop_and_key_profiles_v2';
const LEGACY_PROFILES_KEY = 'hop_and_key_profiles_v1';

interface ProfileEntry {
  nickname: string;
  passwordHash?: string;
  data: SaveData;
}

type ProfilesStore = Record<string, ProfileEntry>;

const DEFAULT_SAVE: SaveData = {
  selectedCharacter: 'businessman',
  unlockedLevel: 1,
  unlockAll: false,
  hardMode: false,
  touchMode: false,
  muted: false,
  musicEnabled: true,
  homeBgColor: '#f8fafc',
  homeBgScene: 'none',
  charBoxColor: '#ffffff',
  levelBoxColor: '#ffffff',
  bgBoxColor: '#ffffff',
  levels: {},
};

function normalizeKey(nickname: string): string {
  return nickname.trim().replace(/\s+/g, ' ').toLowerCase();
}

function sanitizeSaveData(raw: Partial<SaveData> | undefined): SaveData {
  return {
    selectedCharacter:
      raw?.selectedCharacter &&
      ['businessman', 'mario', 'luigi', 'duck'].includes(raw.selectedCharacter)
        ? raw.selectedCharacter
        : 'businessman',
    unlockedLevel:
      typeof raw?.unlockedLevel === 'number'
        ? Math.max(1, Math.min(100, raw.unlockedLevel))
        : 1,
    unlockAll: Boolean(raw?.unlockAll),
    hardMode: Boolean(raw?.hardMode),
    touchMode: Boolean(raw?.touchMode),
    muted: Boolean(raw?.muted),
    musicEnabled: raw?.musicEnabled !== undefined ? Boolean(raw.musicEnabled) : true,
    homeBgColor:
      typeof raw?.homeBgColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.homeBgColor)
        ? raw.homeBgColor
        : '#f8fafc',
    homeBgScene:
      raw?.homeBgScene &&
      [
        'none',
        'meadow',
        'canyon',
        'frost',
        'obsidian',
        'jungle',
        'reef',
        'citadel',
        'void',
        'reactor',
        'solar',
      ].includes(raw.homeBgScene)
        ? raw.homeBgScene
        : 'none',
    charBoxColor:
      typeof raw?.charBoxColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.charBoxColor)
        ? raw.charBoxColor
        : '#ffffff',
    levelBoxColor:
      typeof raw?.levelBoxColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.levelBoxColor)
        ? raw.levelBoxColor
        : '#ffffff',
    bgBoxColor:
      typeof raw?.bgBoxColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.bgBoxColor)
        ? raw.bgBoxColor
        : '#ffffff',
    levels:
      raw?.levels && typeof raw.levels === 'object'
        ? raw.levels
        : {},
  };
}

function loadProfiles(): ProfilesStore {
  try {
    const raw =
      localStorage.getItem(PROFILES_KEY) ??
      localStorage.getItem(LEGACY_PROFILES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ProfilesStore;
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: ProfilesStore = {};
    for (const entry of Object.values(parsed)) {
      if (
        entry &&
        typeof entry.nickname === 'string' &&
        !containsProfanity(entry.nickname) &&
        entry.data
      ) {
        const key = normalizeKey(entry.nickname);
        if (!key) continue;
        const passwordHash =
          typeof entry.passwordHash === 'string' && entry.passwordHash.length > 0
            ? entry.passwordHash
            : key === 'aaron'
            ? hashPassword('aaron', '2555')
            : undefined;
        normalized[key] = {
          nickname: entry.nickname.trim().replace(/\s+/g, ' '),
          passwordHash,
          data: sanitizeSaveData(entry.data),
        };
      }
    }
    return normalized;
  } catch {
    return {};
  }
}

function persistProfiles(store: ProfilesStore) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [profiles, setProfiles] = useState<ProfilesStore>(() => loadProfiles());
  const [activeProfileKey, setActiveProfileKey] = useState<string | null>(null);
  const [hubTab, setHubTab] = useState<HubTab>('games');
  const [gamesPage, setGamesPage] = useState<GamesPage>(1);
  const [activeView, setActiveView] = useState<
    | 'ARCADE_HUB'
    | 'HOP_AND_KEY'
    | 'SUDOKU'
    | 'SEAGULL'
    | 'CROSSWORD'
    | 'WORDFIND'
    | 'HOP_BONUS'
    | 'TIC_TAC_TOE'
    | 'CHESS'
    | CasinoGameId
  >('ARCADE_HUB');
  const [gameState, setGameState] = useState<GameState>('SIGN_IN');
  const [activeLevelId, setActiveLevelId] = useState<number>(1);
  const [lv95PwOpen, setLv95PwOpen] = useState(false);
  const [lv95PwInput, setLv95PwInput] = useState('');
  const [lv95PwError, setLv95PwError] = useState<string | null>(null);

  const activeProfile = activeProfileKey ? profiles[activeProfileKey] : null;
  const saveData: SaveData = activeProfile?.data ?? DEFAULT_SAVE;

  useEffect(() => {
    if (activeView === 'HOP_BONUS') {
      calmMusic.sync(false, true);
      return;
    }
    if (activeView === 'HOP_AND_KEY') {
      calmMusic.sync(false, true);
      sfx.muted = saveData.muted;
      arcadeMusic.sync(Boolean(activeProfile) && saveData.musicEnabled, saveData.muted);
    } else {
      const arcadePrefs = loadArcadeSettings();
      sfx.muted = arcadePrefs.muted;
      arcadeMusic.sync(false, arcadePrefs.muted);
      calmMusic.sync(arcadePrefs.bgMusicEnabled, arcadePrefs.muted);
    }
  }, [activeView, activeProfile, saveData.muted, saveData.musicEnabled]);

  useEffect(() => {
    const unlock = () => {
      arcadeMusic.unlockFromGesture();
      calmMusic.unlockFromGesture();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    persistProfiles(profiles);
  }, [profiles]);

  const updateActiveSave = useCallback(
    (updater: (prev: SaveData) => SaveData) => {
      if (!activeProfileKey) return;
      setProfiles((prev) => {
        const current = prev[activeProfileKey];
        if (!current) return prev;
        const next: ProfilesStore = {
          ...prev,
          [activeProfileKey]: {
            ...current,
            data: updater(current.data),
          },
        };
        persistProfiles(next);
        return next;
      });
    },
    [activeProfileKey]
  );

  const handleSignIn = useCallback(
    (rawNickname: string, rawPassword: string): string | null => {
      const cleaned = rawNickname.trim().replace(/\s+/g, ' ');
      if (containsProfanity(cleaned)) {
        return 'Please choose a friendly nickname with no swear words.';
      }
      const pw = rawPassword.trim();
      if (!pw) {
        return 'Please enter a PW (or generate one).';
      }

      const key = normalizeKey(cleaned);
      const latestStored = loadProfiles();
      const existing = profiles[key] ?? latestStored[key];

      if (existing) {
        if (existing.passwordHash) {
          if (hashPassword(key, pw) !== existing.passwordHash) {
            return `Wrong PW for ${existing.nickname}.`;
          }
          if (!profiles[key]) {
            setProfiles((prev) => {
              const next = { ...latestStored, ...prev, [key]: existing };
              persistProfiles(next);
              return next;
            });
          }
        } else {
          // Legacy profile without PW: bind this PW now
          const updated: ProfileEntry = {
            ...existing,
            passwordHash: hashPassword(key, pw),
          };
          setProfiles((prev) => {
            const next = { ...latestStored, ...prev, [key]: updated };
            persistProfiles(next);
            return next;
          });
        }
      } else {
        const arcadePrefs = loadArcadeSettings();
        setProfiles((prev) => {
          const next: ProfilesStore = {
            ...prev,
            [key]: {
              nickname: cleaned,
              passwordHash: hashPassword(key, pw),
              data: {
                ...DEFAULT_SAVE,
                touchMode: arcadePrefs.touchMode,
                muted: arcadePrefs.muted,
              },
            },
          };
          persistProfiles(next);
          return next;
        });
      }

      setActiveProfileKey(key);
      setGameState('TITLE_MENU');
      arcadeMusic.unlockFromGesture();
      return null;
    },
    [profiles]
  );

  const handleSignOut = useCallback(() => {
    setActiveProfileKey(null);
    setGameState('SIGN_IN');
  }, []);

  const handleSelectCharacter = useCallback(
    (id: CharacterId) => {
      updateActiveSave((prev) => ({ ...prev, selectedCharacter: id }));
    },
    [updateActiveSave]
  );

  const handleToggleHardMode = useCallback(() => {
    updateActiveSave((prev) => ({ ...prev, hardMode: !prev.hardMode }));
  }, [updateActiveSave]);

  const handleToggleTouchMode = useCallback(() => {
    updateActiveSave((prev) => {
      const nextTouch = !prev.touchMode;
      const current = loadArcadeSettings();
      saveArcadeSettings({ ...current, touchMode: nextTouch });
      return { ...prev, touchMode: nextTouch };
    });
  }, [updateActiveSave]);

  const handleToggleUnlockAll = useCallback(() => {
    updateActiveSave((prev) => ({ ...prev, unlockAll: !prev.unlockAll }));
  }, [updateActiveSave]);

  const handleToggleMute = useCallback(() => {
    updateActiveSave((prev) => {
      const nextMuted = !prev.muted;
      const current = loadArcadeSettings();
      saveArcadeSettings({ ...current, muted: nextMuted });
      return { ...prev, muted: nextMuted };
    });
  }, [updateActiveSave]);

  const handleToggleMusic = useCallback(() => {
    updateActiveSave((prev) => {
      const nextEnabled = !prev.musicEnabled;
      if (nextEnabled && !prev.muted) {
        arcadeMusic.sync(true, false);
        arcadeMusic.unlockFromGesture();
      }
      return { ...prev, musicEnabled: nextEnabled };
    });
  }, [updateActiveSave]);

  const handleChangeBgColor = useCallback(
    (homeBgColor: string) => {
      updateActiveSave((prev) => ({ ...prev, homeBgColor }));
    },
    [updateActiveSave]
  );

  const handleChangeBgScene = useCallback(
    (homeBgScene: HomeBgScene) => {
      updateActiveSave((prev) => ({ ...prev, homeBgScene }));
    },
    [updateActiveSave]
  );

  const handleChangeBoxColors = useCallback(
    (colors: { charBoxColor?: string; levelBoxColor?: string; bgBoxColor?: string }) => {
      updateActiveSave((prev) => ({ ...prev, ...colors }));
    },
    [updateActiveSave]
  );

  const handleResetAppearance = useCallback(() => {
    updateActiveSave((prev) => ({
      ...prev,
      homeBgColor: '#f8fafc',
      homeBgScene: 'none',
      charBoxColor: '#ffffff',
      levelBoxColor: '#ffffff',
      bgBoxColor: '#ffffff',
    }));
  }, [updateActiveSave]);

  const handleResetProgress = useCallback(() => {
    updateActiveSave((prev) => ({
      ...DEFAULT_SAVE,
      selectedCharacter: prev.selectedCharacter,
      hardMode: prev.hardMode,
      touchMode: prev.touchMode,
      muted: prev.muted,
      musicEnabled: prev.musicEnabled,
      homeBgColor: prev.homeBgColor,
      homeBgScene: prev.homeBgScene,
      charBoxColor: prev.charBoxColor,
      levelBoxColor: prev.levelBoxColor,
      bgBoxColor: prev.bgBoxColor,
    }));
  }, [updateActiveSave]);

  const openLevelWithGate = useCallback((levelId: number) => {
    if (levelId === 95) {
      setLv95PwInput('');
      setLv95PwError(null);
      setLv95PwOpen(true);
      return;
    }
    setActiveLevelId(levelId);
    setGameState('PLAYING');
  }, []);

  const handleStartLevel = useCallback(
    (levelId: number) => {
      openLevelWithGate(levelId);
    },
    [openLevelWithGate]
  );

  const handleRecordClear = useCallback(
    (levelId: number, coinsCollected: number, timeMs: number) => {
      updateActiveSave((prev) => {
        const prevProg = prev.levels[levelId];
        const bestCoins = Math.max(prevProg?.coins ?? 0, coinsCollected);
        const bestTimeMs =
          prevProg?.bestTimeMs != null ? Math.min(prevProg.bestTimeMs, timeMs) : timeMs;
        return {
          ...prev,
          unlockedLevel: Math.min(100, Math.max(prev.unlockedLevel, levelId + 1)),
          levels: {
            ...prev.levels,
            [levelId]: {
              completed: true,
              coins: bestCoins,
              bestTimeMs,
              hardCompleted: prevProg?.hardCompleted || prev.hardMode,
            },
          },
        };
      });
    },
    [updateActiveSave]
  );

  const handleLevelComplete = useCallback(
    (levelId: number, coinsCollected: number, timeMs: number) => {
      handleRecordClear(levelId, coinsCollected, timeMs);

      if (levelId >= LEVELS.length) {
        setGameState('GAME_COMPLETE');
      } else {
        setGameState('LEVEL_CLEAR');
      }
    },
    [handleRecordClear]
  );

  const handleNextLevel = useCallback(() => {
    const nextId = Math.min(LEVELS.length, activeLevelId + 1);
    openLevelWithGate(nextId);
  }, [activeLevelId, openLevelWithGate]);

  const handleSubmitLv95Pw = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (lv95PwInput.trim() === '4444') {
        setLv95PwOpen(false);
        setLv95PwInput('');
        setLv95PwError(null);
        setActiveLevelId(95);
        setGameState('PLAYING');
      } else {
        setLv95PwError('Wrong PW. Try again.');
      }
    },
    [lv95PwInput]
  );

  const handleBackToMenu = useCallback(() => {
    setGameState('TITLE_MENU');
  }, []);

  const handleOpenHopAndKey = useCallback(() => {
    const arcadePrefs = loadArcadeSettings();
    calmMusic.sync(false, true);
    if (activeProfileKey) {
      updateActiveSave((prev) => ({
        ...prev,
        touchMode: arcadePrefs.touchMode,
        muted: arcadePrefs.muted,
      }));
    }
    setActiveView('HOP_AND_KEY');
  }, [activeProfileKey, updateActiveSave]);

  const handleOpenSudoku = useCallback(() => {
    setActiveView('SUDOKU');
  }, []);

  const handleOpenSeagull = useCallback(() => {
    setActiveView('SEAGULL');
  }, []);

  const handleOpenCrossword = useCallback(() => {
    setGamesPage(2);
    setActiveView('CROSSWORD');
  }, []);

  const handleOpenWordfind = useCallback(() => {
    setGamesPage(2);
    setActiveView('WORDFIND');
  }, []);

  const handleOpenHopBonus = useCallback(() => {
    calmMusic.sync(false, true);
    setGamesPage(2);
    setActiveView('HOP_BONUS');
  }, []);

  const handleOpenTicTacToe = useCallback(() => {
    setGamesPage(2);
    setActiveView('TIC_TAC_TOE');
  }, []);

  const handleOpenChess = useCallback(() => {
    setGamesPage(2);
    setActiveView('CHESS');
  }, []);

  const handleOpenCasinoGame = useCallback((game: CasinoGameId) => {
    setHubTab('casino');
    setActiveView(game);
  }, []);

  const handleBackToArcade = useCallback(() => {
    const arcadePrefs = loadArcadeSettings();
    arcadeMusic.sync(false, arcadePrefs.muted);
    calmMusic.sync(arcadePrefs.bgMusicEnabled, arcadePrefs.muted);
    sfx.muted = arcadePrefs.muted;
    setLv95PwOpen(false);
    setHubTab('games');
    setActiveView('ARCADE_HUB');
  }, []);

  const handleBackToCasino = useCallback(() => {
    const arcadePrefs = loadArcadeSettings();
    arcadeMusic.sync(false, arcadePrefs.muted);
    calmMusic.sync(arcadePrefs.bgMusicEnabled, arcadePrefs.muted);
    sfx.muted = arcadePrefs.muted;
    setHubTab('casino');
    setActiveView('ARCADE_HUB');
  }, []);

  if (activeView === 'ARCADE_HUB') {
    return (
      <ArcadeHub
        hubTab={hubTab}
        gamesPage={gamesPage}
        onChangeHubTab={setHubTab}
        onChangeGamesPage={setGamesPage}
        onPlayHopAndKey={handleOpenHopAndKey}
        onPlaySudoku={handleOpenSudoku}
        onPlaySeagull={handleOpenSeagull}
        onPlayCrossword={handleOpenCrossword}
        onPlayWordfind={handleOpenWordfind}
        onPlayHopBonus={handleOpenHopBonus}
        onPlayTicTacToe={handleOpenTicTacToe}
        onPlayChess={handleOpenChess}
        onPlayCasinoGame={handleOpenCasinoGame}
      />
    );
  }

  if (activeView === 'SUDOKU') {
    return <SudokuGame onBackToArcade={handleBackToArcade} />;
  }

  if (activeView === 'SEAGULL') {
    return <SeagullGame onBackToArcade={handleBackToArcade} />;
  }

  if (activeView === 'CROSSWORD') {
    return <CrosswordGame onBackToArcade={handleBackToArcade} />;
  }

  if (activeView === 'WORDFIND') {
    return <WordfindGame onBackToArcade={handleBackToArcade} />;
  }

  if (activeView === 'HOP_BONUS') {
    return <HopBonusHub onBackToArcade={handleBackToArcade} />;
  }

  if (activeView === 'TIC_TAC_TOE') {
    return <TicTacToeGame onBackToArcade={handleBackToArcade} />;
  }

  if (activeView === 'CHESS') {
    return <ChessGame onBackToArcade={handleBackToArcade} />;
  }

  if (activeView === 'ROULETTE') {
    return <RouletteGame onBackToCasino={handleBackToCasino} />;
  }

  if (activeView === 'BLACKJACK') {
    return <BlackjackGame onBackToCasino={handleBackToCasino} />;
  }

  if (activeView === 'SLOTS') {
    return <SlotsGame onBackToCasino={handleBackToCasino} />;
  }

  if (activeView === 'CRAPS') {
    return <CrapsGame onBackToCasino={handleBackToCasino} />;
  }

  if (activeView === 'POKER') {
    return <VideoPokerGame onBackToCasino={handleBackToCasino} />;
  }

  if (activeView === 'BACCARAT') {
    return <BaccaratGame onBackToCasino={handleBackToCasino} />;
  }

  const savedNicknames = Object.values(profiles).map((p) => p.nickname);

  if (gameState === 'SIGN_IN' || !activeProfile) {
    return (
      <SignInScreen
        savedNicknames={savedNicknames}
        onSignIn={handleSignIn}
        onBackToArcade={handleBackToArcade}
      />
    );
  }

  const currentLevel = LEVELS.find((l) => l.id === activeLevelId) ?? LEVELS[0];

  const pwModal = lv95PwOpen ? (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lv95-pw-title"
    >
      <form
        onSubmit={handleSubmitLv95Pw}
        className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 p-6 shadow-2xl flex flex-col gap-4"
      >
        <div className="flex items-center gap-2.5 text-amber-400">
          <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h2 id="lv95-pw-title" className="font-pixel text-base text-amber-400">
              Level 95 Locked
            </h2>
            <p className="text-xs text-slate-400">Enter PW to play Photosphere Gate</p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="lv95-pw-input" className="text-xs font-medium text-slate-300">
            PW
          </label>
          <input
            id="lv95-pw-input"
            type="password"
            inputMode="numeric"
            autoFocus
            maxLength={12}
            value={lv95PwInput}
            onChange={(e) => {
              setLv95PwInput(e.target.value);
              if (lv95PwError) setLv95PwError(null);
            }}
            placeholder="Enter PW"
            className="h-10 px-3 rounded-lg border border-slate-700 bg-slate-950 text-slate-100 text-sm tracking-widest focus:outline-none focus:border-amber-400"
          />
          {lv95PwError && (
            <p className="text-xs text-red-400">{lv95PwError}</p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setLv95PwOpen(false);
              setLv95PwInput('');
              setLv95PwError(null);
            }}
            className="flex-1 h-10 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 h-10 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold cursor-pointer"
          >
            Unlock Lv 95
          </button>
        </div>
      </form>
    </div>
  ) : null;

  if (gameState === 'TITLE_MENU') {
    return (
      <>
        <TitleScreen
          nickname={activeProfile.nickname}
          saveData={saveData}
          onSelectCharacter={handleSelectCharacter}
          onStartLevel={handleStartLevel}
          onToggleHardMode={handleToggleHardMode}
          onToggleTouchMode={handleToggleTouchMode}
          onToggleUnlockAll={handleToggleUnlockAll}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onChangeBgColor={handleChangeBgColor}
          onChangeBgScene={handleChangeBgScene}
          onChangeBoxColors={handleChangeBoxColors}
          onResetAppearance={handleResetAppearance}
          onResetProgress={handleResetProgress}
          onSignOut={handleSignOut}
          onBackToArcade={handleBackToArcade}
        />
        {pwModal}
      </>
    );
  }

  return (
    <>
      <GameView
        level={currentLevel}
        characterId={saveData.selectedCharacter}
        hardMode={saveData.hardMode}
        touchMode={saveData.touchMode}
        muted={saveData.muted}
        musicEnabled={saveData.musicEnabled}
        gameState={gameState}
        onSetGameState={setGameState}
        onSelectCharacter={handleSelectCharacter}
        onToggleTouchMode={handleToggleTouchMode}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onRecordClear={handleRecordClear}
        onLevelComplete={handleLevelComplete}
        onNextLevel={handleNextLevel}
        onBackToMenu={handleBackToMenu}
      />
      {pwModal}
    </>
  );
}
