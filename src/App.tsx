import { useCallback, useEffect, useState } from 'react';
import { arcadeMusic } from './audio/music';
import { sfx } from './audio/sfx';
import { GameView } from './components/GameView';
import { SignInScreen } from './components/SignInScreen';
import { TitleScreen } from './components/TitleScreen';
import { LEVELS } from './data/levels';
import { CharacterId, GameState, HomeBgScene, SaveData } from './types/game';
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
  const [gameState, setGameState] = useState<GameState>('SIGN_IN');
  const [activeLevelId, setActiveLevelId] = useState<number>(1);

  const activeProfile = activeProfileKey ? profiles[activeProfileKey] : null;
  const saveData: SaveData = activeProfile?.data ?? DEFAULT_SAVE;

  useEffect(() => {
    sfx.muted = saveData.muted;
    arcadeMusic.sync(Boolean(activeProfile) && saveData.musicEnabled, saveData.muted);
  }, [activeProfile, saveData.muted, saveData.musicEnabled]);

  useEffect(() => {
    const unlock = () => {
      arcadeMusic.unlockFromGesture();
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
        setProfiles((prev) => {
          const next: ProfilesStore = {
            ...prev,
            [key]: {
              nickname: cleaned,
              passwordHash: hashPassword(key, pw),
              data: { ...DEFAULT_SAVE },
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

  const handleToggleUnlockAll = useCallback(() => {
    updateActiveSave((prev) => ({ ...prev, unlockAll: !prev.unlockAll }));
  }, [updateActiveSave]);

  const handleToggleMute = useCallback(() => {
    updateActiveSave((prev) => ({ ...prev, muted: !prev.muted }));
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
      muted: prev.muted,
      musicEnabled: prev.musicEnabled,
      homeBgColor: prev.homeBgColor,
      homeBgScene: prev.homeBgScene,
      charBoxColor: prev.charBoxColor,
      levelBoxColor: prev.levelBoxColor,
      bgBoxColor: prev.bgBoxColor,
    }));
  }, [updateActiveSave]);

  const handleStartLevel = useCallback((levelId: number) => {
    setActiveLevelId(levelId);
    setGameState('PLAYING');
  }, []);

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
    setActiveLevelId(nextId);
    setGameState('PLAYING');
  }, [activeLevelId]);

  const handleBackToMenu = useCallback(() => {
    setGameState('TITLE_MENU');
  }, []);

  const savedNicknames = Object.values(profiles).map((p) => p.nickname);

  if (gameState === 'SIGN_IN' || !activeProfile) {
    return (
      <SignInScreen
        savedNicknames={savedNicknames}
        onSignIn={handleSignIn}
      />
    );
  }

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleScreen
        nickname={activeProfile.nickname}
        saveData={saveData}
        onSelectCharacter={handleSelectCharacter}
        onStartLevel={handleStartLevel}
        onToggleHardMode={handleToggleHardMode}
        onToggleUnlockAll={handleToggleUnlockAll}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
        onChangeBgColor={handleChangeBgColor}
        onChangeBgScene={handleChangeBgScene}
        onChangeBoxColors={handleChangeBoxColors}
        onResetAppearance={handleResetAppearance}
        onResetProgress={handleResetProgress}
        onSignOut={handleSignOut}
      />
    );
  }

  const currentLevel = LEVELS.find((l) => l.id === activeLevelId) ?? LEVELS[0];

  return (
    <GameView
      level={currentLevel}
      characterId={saveData.selectedCharacter}
      hardMode={saveData.hardMode}
      muted={saveData.muted}
      musicEnabled={saveData.musicEnabled}
      gameState={gameState}
      onSetGameState={setGameState}
      onSelectCharacter={handleSelectCharacter}
      onToggleMute={handleToggleMute}
      onToggleMusic={handleToggleMusic}
      onRecordClear={handleRecordClear}
      onLevelComplete={handleLevelComplete}
      onNextLevel={handleNextLevel}
      onBackToMenu={handleBackToMenu}
    />
  );
}
