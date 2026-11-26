import { useCallback, useEffect, useState } from 'react';
import { sfx } from './audio/sfx';
import { GameView } from './components/GameView';
import { SignInScreen } from './components/SignInScreen';
import { TitleScreen } from './components/TitleScreen';
import { LEVELS } from './data/levels';
import { CharacterId, GameState, HomeBgScene, SaveData } from './types/game';
import { containsProfanity } from './utils/nicknames';

const PROFILES_KEY = 'hop_and_key_profiles_v2';

interface ProfileEntry {
  nickname: string;
  data: SaveData;
}

type ProfilesStore = Record<string, ProfileEntry>;

const DEFAULT_SAVE: SaveData = {
  selectedCharacter: 'businessman',
  unlockedLevel: 1,
  unlockAll: false,
  hardMode: false,
  muted: false,
  homeBgColor: '#f8fafc',
  homeBgScene: 'none',
  charBoxColor: '#ffffff',
  levelBoxColor: '#ffffff',
  bgBoxColor: '#ffffff',
  levels: {},
};

function normalizeKey(nickname: string): string {
  return nickname.trim().toLowerCase();
}

function loadProfiles(): ProfilesStore {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ProfilesStore;
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: ProfilesStore = {};
    for (const [k, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry.nickname === 'string' &&
        !containsProfanity(entry.nickname) &&
        entry.data
      ) {
        normalized[k] = {
          nickname: entry.nickname,
          data: {
            selectedCharacter:
              entry.data.selectedCharacter &&
              ['businessman', 'mario', 'luigi', 'duck'].includes(entry.data.selectedCharacter)
                ? entry.data.selectedCharacter
                : 'businessman',
            unlockedLevel:
              typeof entry.data.unlockedLevel === 'number'
                ? Math.max(1, Math.min(40, entry.data.unlockedLevel))
                : 1,
            unlockAll: Boolean(entry.data.unlockAll),
            hardMode: Boolean(entry.data.hardMode),
            muted: Boolean(entry.data.muted),
            homeBgColor:
              typeof entry.data.homeBgColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(entry.data.homeBgColor)
                ? entry.data.homeBgColor
                : '#f8fafc',
            homeBgScene:
              entry.data.homeBgScene && ['none', 'meadow', 'canyon', 'frost', 'obsidian'].includes(entry.data.homeBgScene)
                ? entry.data.homeBgScene
                : 'none',
            charBoxColor:
              typeof entry.data.charBoxColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(entry.data.charBoxColor)
                ? entry.data.charBoxColor
                : '#ffffff',
            levelBoxColor:
              typeof entry.data.levelBoxColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(entry.data.levelBoxColor)
                ? entry.data.levelBoxColor
                : '#ffffff',
            bgBoxColor:
              typeof entry.data.bgBoxColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(entry.data.bgBoxColor)
                ? entry.data.bgBoxColor
                : '#ffffff',
            levels:
              entry.data.levels && typeof entry.data.levels === 'object'
                ? entry.data.levels
                : {},
          },
        };
      }
    }
    return normalized;
  } catch {
    return {};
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
  }, [saveData.muted]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore storage quota errors
    }
  }, [profiles]);

  const updateActiveSave = useCallback(
    (updater: (prev: SaveData) => SaveData) => {
      if (!activeProfileKey) return;
      setProfiles((prev) => {
        const current = prev[activeProfileKey];
        if (!current) return prev;
        return {
          ...prev,
          [activeProfileKey]: {
            ...current,
            data: updater(current.data),
          },
        };
      });
    },
    [activeProfileKey]
  );

  const handleSignIn = useCallback(
    (rawNickname: string, isNewMode: boolean): string | null => {
      const cleaned = rawNickname.trim().replace(/\s+/g, ' ');
      if (containsProfanity(cleaned)) {
        return 'Please choose a friendly nickname with no swear words.';
      }
      const key = normalizeKey(cleaned);

      if (isNewMode && profiles[key]) {
        return `Nickname "${profiles[key].nickname}" has already been used.`;
      }

      if (!profiles[key]) {
        setProfiles((prev) => ({
          ...prev,
          [key]: {
            nickname: cleaned,
            data: { ...DEFAULT_SAVE },
          },
        }));
      }

      setActiveProfileKey(key);
      setGameState('TITLE_MENU');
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

  const handleLevelComplete = useCallback(
    (levelId: number, coinsCollected: number, timeMs: number) => {
      updateActiveSave((prev) => {
        const prevProg = prev.levels[levelId];
        const bestCoins = Math.max(prevProg?.coins ?? 0, coinsCollected);
        const bestTimeMs =
          prevProg?.bestTimeMs != null ? Math.min(prevProg.bestTimeMs, timeMs) : timeMs;
        return {
          ...prev,
          unlockedLevel: Math.min(40, Math.max(prev.unlockedLevel, levelId + 1)),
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

      if (levelId >= LEVELS.length) {
        setGameState('GAME_COMPLETE');
      } else {
        setGameState('LEVEL_CLEAR');
      }
    },
    [updateActiveSave]
  );

  const handleNextLevel = useCallback(() => {
    const nextId = Math.min(LEVELS.length, activeLevelId + 1);
    setActiveLevelId(nextId);
    setGameState('PLAYING');
  }, [activeLevelId]);

  const handleBackToMenu = useCallback(() => {
    setGameState('TITLE_MENU');
  }, []);

  const existingNicknames = Object.values(profiles).map((p) => p.nickname);

  if (gameState === 'SIGN_IN' || !activeProfile) {
    return (
      <SignInScreen
        existingNicknames={existingNicknames}
        usedNicknames={existingNicknames}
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
      gameState={gameState}
      onSetGameState={setGameState}
      onSelectCharacter={handleSelectCharacter}
      onToggleMute={handleToggleMute}
      onLevelComplete={handleLevelComplete}
      onNextLevel={handleNextLevel}
      onBackToMenu={handleBackToMenu}
    />
  );
}
