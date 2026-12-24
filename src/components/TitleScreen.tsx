import {
  Check,
  ChevronLeft,
  Image,
  Lock,
  LogOut,
  Music,
  Palette,
  Play,
  RotateCcw,
  Smartphone,
  Timer,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import { CHARACTER_LIST, CHARACTERS } from '../data/characters';
import { LEVELS } from '../data/levels';
import { CharacterId, HomeBgScene, SaveData } from '../types/game';
import { hexToRgba, isDarkHex } from '../utils/colors';
import { GameSceneBackdrop } from './GameSceneBackdrop';
import { PixelSprite } from './PixelSprite';

interface TitleScreenProps {
  nickname: string;
  saveData: SaveData;
  onSelectCharacter: (id: CharacterId) => void;
  onStartLevel: (levelId: number) => void;
  onToggleHardMode: () => void;
  onToggleTouchMode: () => void;
  onToggleUnlockAll: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeBgColor: (color: string) => void;
  onChangeBgScene: (scene: HomeBgScene) => void;
  onChangeBoxColors: (colors: {
    charBoxColor?: string;
    levelBoxColor?: string;
    bgBoxColor?: string;
  }) => void;
  onResetAppearance: () => void;
  onResetProgress: () => void;
  onSignOut: () => void;
  onBackToArcade?: () => void;
}

const COLOR_PRESETS = [
  { label: 'Default Light', hex: '#f8fafc' },
  { label: 'Sky Blue', hex: '#dbeafe' },
  { label: 'Meadow Mint', hex: '#dcfce7' },
  { label: 'Warm Sand', hex: '#fef3c7' },
  { label: 'Soft Rose', hex: '#ffe4e6' },
  { label: 'Lavender', hex: '#ede9fe' },
];

const SCENE_OPTIONS: { id: HomeBgScene; label: string }[] = [
  { id: 'none', label: 'Color Only' },
  { id: 'meadow', label: 'City' },
  { id: 'canyon', label: 'Sunbaked Canyon' },
  { id: 'frost', label: 'Frost Cavern' },
  { id: 'obsidian', label: 'Obsidian Keep' },
  { id: 'jungle', label: 'Emerald Jungle' },
  { id: 'reef', label: 'Sunken Reef' },
  { id: 'citadel', label: 'Cloud Citadel' },
  { id: 'void', label: 'Starlight Void' },
  { id: 'reactor', label: 'Cyber Reactor' },
  { id: 'solar', label: 'Solar Core' },
];

export function TitleScreen({
  nickname,
  saveData,
  onSelectCharacter,
  onStartLevel,
  onToggleHardMode,
  onToggleTouchMode,
  onToggleUnlockAll,
  onToggleMute,
  onToggleMusic,
  onChangeBgColor,
  onChangeBgScene,
  onChangeBoxColors,
  onResetAppearance,
  onResetProgress,
  onSignOut,
  onBackToArcade,
}: TitleScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const selectedChar = CHARACTERS[saveData.selectedCharacter] ?? CHARACTERS.businessman;
  const completedCount = Object.values(saveData.levels).filter((l) => l.completed).length;
  const nextPlayableLevel = Math.min(100, saveData.unlockedLevel);

  const hasSceneBg = saveData.homeBgScene !== 'none';
  const sceneIsDark =
    saveData.homeBgScene === 'frost' ||
    saveData.homeBgScene === 'obsidian' ||
    saveData.homeBgScene === 'reef' ||
    saveData.homeBgScene === 'void' ||
    saveData.homeBgScene === 'reactor' ||
    saveData.homeBgScene === 'solar';

  const charDark = hasSceneBg ? sceneIsDark : isDarkHex(saveData.charBoxColor);
  const levelDark = hasSceneBg ? sceneIsDark : isDarkHex(saveData.levelBoxColor);
  const bgBoxDark = hasSceneBg ? sceneIsDark : isDarkHex(saveData.bgBoxColor);

  const scenePanelStyle = (customHex: string) => {
    if (!hasSceneBg) return { backgroundColor: hexToRgba(customHex, 0.94) };
    const isDefaultWhite = customHex.toLowerCase() === '#ffffff';
    if (!isDefaultWhite) return { backgroundColor: hexToRgba(customHex, 0.45) };
    return {
      backgroundColor: sceneIsDark ? 'rgba(15, 23, 42, 0.48)' : 'rgba(255, 255, 255, 0.48)',
    };
  };

  const charTileBg = hasSceneBg
    ? sceneIsDark
      ? 'rgba(15, 23, 42, 0.35)'
      : 'rgba(255, 255, 255, 0.35)'
    : charDark
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(15,23,42,0.035)';

  const levelTileBg = hasSceneBg
    ? sceneIsDark
      ? 'rgba(15, 23, 42, 0.35)'
      : 'rgba(255, 255, 255, 0.35)'
    : levelDark
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(15,23,42,0.035)';

  const bgInnerBg = hasSceneBg
    ? sceneIsDark
      ? 'rgba(15, 23, 42, 0.35)'
      : 'rgba(255, 255, 255, 0.35)'
    : bgBoxDark
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(15,23,42,0.035)';

  return (
    <div
      className="min-h-screen text-slate-900 flex flex-col relative transition-colors duration-200"
      style={{ backgroundColor: saveData.homeBgColor }}
    >
      <GameSceneBackdrop
        scene={saveData.homeBgScene}
        characterId={saveData.selectedCharacter}
        tintColor={saveData.homeBgColor}
      />

      {/* Top Bar */}
      <header
        className={`relative z-10 backdrop-blur-sm border-b transition-colors ${
          hasSceneBg
            ? sceneIsDark
              ? 'bg-slate-950/50 border-white/15 text-white'
              : 'bg-white/55 border-white/50 text-slate-900'
            : 'border-slate-200/90 bg-white/95 text-slate-900'
        }`}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                hasSceneBg
                  ? sceneIsDark
                    ? 'bg-slate-900/50 border-white/20'
                    : 'bg-white/60 border-white/60'
                  : 'bg-slate-100 border-slate-200'
              }`}
            >
              <PixelSprite character={selectedChar} scale={2} animate={false} />
            </div>
            <h1 className="font-pixel text-lg sm:text-xl tracking-tight whitespace-nowrap shrink-0">
              Hop &amp; Key
            </h1>
          </div>

          <div className="flex items-center gap-2 text-sm tabular-nums opacity-90">
            <span className="font-semibold">{nickname}</span>
            <span aria-hidden="true">·</span>
            <span>{completedCount}/100 Cleared</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {onBackToArcade && (
              <button
                type="button"
                onClick={onBackToArcade}
                className={`h-10 px-3 rounded-lg border text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hasSceneBg
                    ? sceneIsDark
                      ? 'bg-slate-900/45 border-white/20 text-white hover:bg-slate-900/65'
                      : 'bg-white/50 border-white/60 text-slate-900 hover:bg-white/75'
                    : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>THE ARCADE</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className={`h-10 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hasSceneBg
                  ? sceneIsDark
                    ? 'bg-slate-900/45 border-white/20 text-white hover:bg-slate-900/65'
                    : 'bg-white/50 border-white/60 text-slate-900 hover:bg-white/75'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
              }`}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Switch Player</span>
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              aria-pressed={saveData.musicEnabled}
              aria-label={saveData.musicEnabled ? 'Turn arcade music off' : 'Turn arcade music on'}
              className={`h-10 px-3 rounded-lg border flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hasSceneBg
                  ? sceneIsDark
                    ? 'bg-slate-900/45 border-white/20 text-white hover:bg-slate-900/65'
                    : 'bg-white/50 border-white/60 text-slate-900 hover:bg-white/75'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Music className={`w-4 h-4 ${saveData.musicEnabled ? '' : 'opacity-45'}`} />
              <span className="hidden sm:inline">
                Music: {saveData.musicEnabled ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={saveData.muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className={`h-10 px-3 rounded-lg border flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                hasSceneBg
                  ? sceneIsDark
                    ? 'bg-slate-900/45 border-white/20 text-white hover:bg-slate-900/65'
                    : 'bg-white/50 border-white/60 text-slate-900 hover:bg-white/75'
                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
              }`}
            >
              {saveData.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{saveData.muted ? 'Muted' : 'Sound On'}</span>
            </button>

            <button
              type="button"
              onClick={() => onStartLevel(nextPlayableLevel)}
              className="h-10 px-5 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play Level {nextPlayableLevel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-5">
        {/* Select Character */}
        <section
          className={`backdrop-blur-sm border rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4 transition-colors ${
            charDark
              ? 'border-white/20 text-white'
              : hasSceneBg
              ? 'border-white/55 text-slate-900'
              : 'border-slate-200 text-slate-900'
          }`}
          style={scenePanelStyle(saveData.charBoxColor)}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-pixel text-base sm:text-lg">
              Select Character
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleTouchMode}
                aria-pressed={saveData.touchMode}
                className={`h-10 px-4 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  saveData.touchMode
                    ? 'bg-amber-500/90 border-amber-500 text-slate-950'
                    : charDark
                    ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                    : hasSceneBg
                    ? 'bg-white/45 border-white/60 text-slate-900 hover:bg-white/65'
                    : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Touchscreen (8-Way): {saveData.touchMode ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleHardMode}
                aria-pressed={saveData.hardMode}
                className={`h-10 px-4 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  saveData.hardMode
                    ? 'bg-red-600/90 border-red-500 text-white'
                    : charDark
                    ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                    : hasSceneBg
                    ? 'bg-white/45 border-white/60 text-slate-900 hover:bg-white/65'
                    : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Timer className="w-4 h-4" />
                <span>Hard Mode (15s): {saveData.hardMode ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {CHARACTER_LIST.map((char) => {
              const active = saveData.selectedCharacter === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => onSelectCharacter(char.id)}
                  style={active ? undefined : { backgroundColor: charTileBg }}
                  className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-400/35 border-amber-500 ring-2 ring-amber-400'
                      : charDark
                      ? 'border-white/20 hover:border-white/40 text-white'
                      : hasSceneBg
                      ? 'border-white/55 hover:border-white text-slate-900'
                      : 'border-slate-300/80 hover:border-slate-400 text-slate-800'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-lg border flex items-center justify-center ${
                      charDark
                        ? 'bg-slate-900/45 border-white/20'
                        : hasSceneBg
                        ? 'bg-white/55 border-white/60'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <PixelSprite character={char} scale={2} animate={active} />
                  </div>
                  <span className="font-pixel text-xs text-center whitespace-nowrap">
                    {char.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Select Level — Just Heading + Numbers */}
        <section
          className={`backdrop-blur-sm border rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4 transition-colors ${
            levelDark
              ? 'border-white/20 text-white'
              : hasSceneBg
              ? 'border-white/55 text-slate-900'
              : 'border-slate-200 text-slate-900'
          }`}
          style={scenePanelStyle(saveData.levelBoxColor)}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-pixel text-base sm:text-lg">
              Select Level
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleUnlockAll}
                className={`h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  saveData.unlockAll
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-800'
                    : levelDark
                    ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                    : hasSceneBg
                    ? 'bg-white/45 border-white/60 text-slate-900 hover:bg-white/65'
                    : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Unlock className="w-3.5 h-3.5" />
                <span className={saveData.unlockAll && levelDark ? 'text-emerald-200' : ''}>
                  {saveData.unlockAll ? 'All Unlocked' : 'Unlock All'}
                </span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    levelDark
                      ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                      : hasSceneBg
                      ? 'bg-white/45 border-white/60 text-slate-900 hover:bg-white/65'
                      : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="h-9 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Confirm Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2.5">
            {LEVELS.map((lvl) => {
              const unlocked = saveData.unlockAll || lvl.id <= saveData.unlockedLevel;
              const completed = saveData.levels[lvl.id]?.completed ?? false;

              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked && !completed}
                  onClick={() => onStartLevel(lvl.id)}
                  aria-label={lvl.isBonus ? `Level ${lvl.id} Bonus` : `Level ${lvl.id}`}
                  style={unlocked && !completed ? { backgroundColor: levelTileBg } : undefined}
                  className={`relative h-12 rounded-xl border font-pixel text-base tabular-nums flex items-center justify-center transition-colors ${
                    lvl.isBonus && !completed && unlocked ? 'ring-2 ring-amber-400/80' : ''
                  } ${
                    completed
                      ? levelDark
                        ? 'bg-emerald-500/70 border-emerald-400 text-white hover:bg-emerald-500/85 cursor-pointer'
                        : 'bg-emerald-500/80 border-emerald-600 text-white hover:bg-emerald-500/90 cursor-pointer'
                      : unlocked
                      ? levelDark
                        ? 'border-white/25 text-white hover:border-amber-400 cursor-pointer'
                        : hasSceneBg
                        ? 'border-white/60 text-slate-900 hover:border-amber-500 hover:bg-amber-200/45 cursor-pointer'
                        : 'border-slate-300/90 text-slate-900 hover:border-amber-500 hover:bg-amber-50 cursor-pointer'
                      : levelDark
                      ? 'bg-black/25 border-white/10 text-white/35 cursor-not-allowed'
                      : hasSceneBg
                      ? 'bg-white/20 border-white/30 text-slate-700/45 cursor-not-allowed'
                      : 'bg-slate-100/70 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span>{lvl.id}</span>
                  {lvl.isBonus && (
                    <span className="absolute -bottom-1 px-1 rounded bg-amber-400 text-slate-950 text-[8px] font-bold leading-tight uppercase">
                      Bonus
                    </span>
                  )}
                  {lvl.id === 95 && (
                    <Lock className="w-3 h-3 absolute top-1 left-1 opacity-75" aria-hidden="true" />
                  )}
                  {completed && (
                    <Check className="w-3 h-3 absolute top-1 right-1 opacity-80" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Background Customization */}
        <section
          className={`backdrop-blur-sm border rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4 transition-colors ${
            bgBoxDark
              ? 'border-white/20 text-white'
              : hasSceneBg
              ? 'border-white/55 text-slate-900'
              : 'border-slate-200 text-slate-900'
          }`}
          style={scenePanelStyle(saveData.bgBoxColor)}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 opacity-75" />
              <h2 className="font-pixel text-sm sm:text-base">
                Background
              </h2>
            </div>

            <button
              type="button"
              onClick={onResetAppearance}
              className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                bgBoxDark
                  ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                  : hasSceneBg
                  ? 'bg-white/45 border-white/60 text-slate-900 hover:bg-white/65'
                  : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Colours</span>
            </button>
          </div>

          {/* Page & Box Color Pickers */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium opacity-75">Page:</span>
            {COLOR_PRESETS.map((c) => {
              const selected = saveData.homeBgColor.toLowerCase() === c.hex.toLowerCase();
              return (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  aria-label={c.label}
                  onClick={() => onChangeBgColor(c.hex)}
                  className={`w-7 h-7 rounded-lg border transition-transform cursor-pointer ${
                    selected
                      ? 'border-slate-900 ring-2 ring-amber-400 scale-105'
                      : 'border-slate-300 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}

            <label
              style={{ backgroundColor: bgInnerBg }}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                bgBoxDark
                  ? 'border-white/20 text-white'
                  : hasSceneBg
                  ? 'border-white/60 text-slate-900'
                  : 'border-slate-300 text-slate-700'
              }`}
              title="Pick custom page background colour"
            >
              <input
                type="color"
                value={saveData.homeBgColor}
                onChange={(e) => onChangeBgColor(e.target.value)}
                className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
              />
              <span>Page Colour</span>
            </label>

            <label
              style={{ backgroundColor: bgInnerBg }}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                bgBoxDark
                  ? 'border-white/20 text-white'
                  : hasSceneBg
                  ? 'border-white/60 text-slate-900'
                  : 'border-slate-300 text-slate-700'
              }`}
              title="Customise Select Character box colour"
            >
              <input
                type="color"
                value={saveData.charBoxColor}
                onChange={(e) => onChangeBoxColors({ charBoxColor: e.target.value })}
                className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
              />
              <span>Character Boxes</span>
            </label>

            <label
              style={{ backgroundColor: bgInnerBg }}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                bgBoxDark
                  ? 'border-white/20 text-white'
                  : hasSceneBg
                  ? 'border-white/60 text-slate-900'
                  : 'border-slate-300 text-slate-700'
              }`}
              title="Customise Select Level box colour"
            >
              <input
                type="color"
                value={saveData.levelBoxColor}
                onChange={(e) => onChangeBoxColors({ levelBoxColor: e.target.value })}
                className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
              />
              <span>Level Boxes</span>
            </label>

            <label
              style={{ backgroundColor: bgInnerBg }}
              className={`h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                bgBoxDark
                  ? 'border-white/20 text-white'
                  : hasSceneBg
                  ? 'border-white/60 text-slate-900'
                  : 'border-slate-300 text-slate-700'
              }`}
              title="Customise Background box colour"
            >
              <input
                type="color"
                value={saveData.bgBoxColor}
                onChange={(e) => onChangeBoxColors({ bgBoxColor: e.target.value })}
                className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
              />
              <span>Background Box</span>
            </label>
          </div>

          {/* Game Screen Background Selector */}
          <div
            className={`flex flex-wrap items-center gap-2 pt-3 border-t ${
              bgBoxDark
                ? 'border-white/15'
                : hasSceneBg
                ? 'border-white/40'
                : 'border-slate-200/80'
            }`}
          >
            <span className="text-xs font-medium opacity-75 flex items-center gap-1.5 mr-1">
              <Image className="w-3.5 h-3.5" />
              <span>Game Screen:</span>
            </span>

            {SCENE_OPTIONS.map((opt) => {
              const active = saveData.homeBgScene === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeBgScene(opt.id)}
                  style={active ? undefined : { backgroundColor: bgInnerBg }}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-amber-500/90 border-amber-500 text-slate-950 font-semibold'
                      : bgBoxDark
                      ? 'border-white/20 text-white hover:border-white/40'
                      : hasSceneBg
                      ? 'border-white/60 text-slate-900 hover:border-white'
                      : 'border-slate-300 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
