import { ChevronLeft, ChevronRight, Image, Lock } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import { HomeBgScene } from '../types/game';
import {
  generatePinPassword,
  generateUniqueNickname,
  validateNickname,
} from '../utils/nicknames';
import { GameSceneBackdrop } from './GameSceneBackdrop';

const HOME_SCENE_KEY = 'hop_and_key_signin_scene_v1';

const HOME_SCENES: { id: Exclude<HomeBgScene, 'none'>; label: string }[] = [
  { id: 'meadow', label: 'World 1: City' },
  { id: 'canyon', label: 'World 2: Sunbaked Canyon' },
  { id: 'frost', label: 'World 3: Frost Cavern' },
  { id: 'obsidian', label: 'World 4: Obsidian Keep' },
  { id: 'jungle', label: 'World 5: Emerald Jungle' },
  { id: 'reef', label: 'World 6: Sunken Reef' },
  { id: 'citadel', label: 'World 7: Cloud Citadel' },
  { id: 'void', label: 'World 8: Starlight Void' },
  { id: 'reactor', label: 'World 9: Cyber Reactor' },
  { id: 'solar', label: 'World 10: Solar Core' },
];

function loadInitialScene(): Exclude<HomeBgScene, 'none'> {
  try {
    const saved = localStorage.getItem(HOME_SCENE_KEY);
    if (saved && HOME_SCENES.some((s) => s.id === saved)) {
      return saved as Exclude<HomeBgScene, 'none'>;
    }
  } catch {
    // Ignore storage errors
  }
  return 'meadow';
}

interface SignInScreenProps {
  savedNicknames: string[];
  onSignIn: (nickname: string, password: string) => string | null;
  onBackToArcade?: () => void;
}

export function SignInScreen({
  savedNicknames,
  onSignIn,
  onBackToArcade,
}: SignInScreenProps) {
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [showGeneratedPw, setShowGeneratedPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bgScene, setBgScene] = useState<Exclude<HomeBgScene, 'none'>>(() => loadInitialScene());
  const pwInputRef = useRef<HTMLInputElement | null>(null);

  const isDarkBg =
    bgScene === 'frost' ||
    bgScene === 'obsidian' ||
    bgScene === 'reef' ||
    bgScene === 'void' ||
    bgScene === 'reactor' ||
    bgScene === 'solar';

  const updateBgScene = (next: Exclude<HomeBgScene, 'none'>) => {
    setBgScene(next);
    try {
      localStorage.setItem(HOME_SCENE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const stepBgScene = (delta: -1 | 1) => {
    const idx = HOME_SCENES.findIndex((s) => s.id === bgScene);
    const nextIdx = (idx + delta + HOME_SCENES.length) % HOME_SCENES.length;
    updateBgScene(HOME_SCENES[nextIdx].id);
  };

  const normalizedInput = nickname.trim().replace(/\s+/g, ' ').toLowerCase();
  const isExistingSaved = savedNicknames.some(
    (name) => name.trim().replace(/\s+/g, ' ').toLowerCase() === normalizedInput
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNickname(nickname);
    if (!check.valid) {
      setError(check.error ?? 'Invalid nickname.');
      return;
    }

    if (!password.trim()) {
      setError(
        isExistingSaved
          ? `Enter PW for ${check.cleaned}.`
          : 'Enter a PW or click generate one.'
      );
      pwInputRef.current?.focus();
      return;
    }

    const err = onSignIn(check.cleaned, password);
    if (err) {
      setError(err);
    } else {
      setError(null);
    }
  };

  const handleGenerate = () => {
    const generatedName = generateUniqueNickname(savedNicknames);
    const generatedPw = generatePinPassword();
    setNickname(generatedName);
    setPassword(generatedPw);
    setShowGeneratedPw(true);
    setError(null);
  };

  const handleGeneratePwOnly = () => {
    setPassword(generatePinPassword());
    setShowGeneratedPw(true);
    setError(null);
  };

  const handlePickSaved = (name: string) => {
    setNickname(name);
    setPassword('');
    setShowGeneratedPw(false);
    setError(null);
    setTimeout(() => pwInputRef.current?.focus(), 0);
  };

  return (
    <div
      className={`min-h-dvh ${
        isDarkBg ? 'bg-slate-950' : 'bg-orange-100'
      } text-white flex flex-col justify-between items-start px-3 pt-4 pb-1 sm:px-4 sm:pt-6 sm:pb-1.5 relative overflow-hidden`}
    >
      <GameSceneBackdrop
        scene={bgScene}
        characterId="businessman"
        tintColor="#f8fafc"
        hidePlayer
      />

      {onBackToArcade && (
        <button
          type="button"
          onClick={onBackToArcade}
          className="absolute top-3 left-3 z-20 px-2.5 py-1.5 bg-black/80 hover:bg-black text-white border border-neutral-700 text-xs font-google-sans font-medium flex items-center gap-1 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>THE ARCADE</span>
        </button>
      )}

      {/* Top Pixel Title */}
      <header className="relative z-10 w-full flex justify-center pt-3 sm:pt-5 pointer-events-none select-none">
        <h1
          className={`font-pixel font-normal text-4xl sm:text-6xl md:text-7xl tracking-normal text-center whitespace-nowrap transition-colors ${
            isDarkBg ? 'text-white' : 'text-black'
          }`}
        >
          HOP &amp; KEY
        </h1>
      </header>

      <div className="relative z-10 w-full flex flex-wrap items-end justify-between gap-2">
        {/* Very Bottom Left Black Square Box */}
        <form
          onSubmit={handleSubmit}
          className="bg-black border border-neutral-800 rounded-none px-2.5 py-2 flex flex-col items-start gap-1.5 text-left max-w-full"
        >
        {savedNicknames.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[9px] text-neutral-400 mr-0.5">
              Saved Nicknames:
            </span>
            {savedNicknames.map((name) => {
              const selected =
                name.trim().replace(/\s+/g, ' ').toLowerCase() === normalizedInput;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => handlePickSaved(name)}
                  className={`px-1.5 py-0.5 rounded-none border text-[10px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-neutral-800 text-amber-300'
                      : 'border-neutral-700 bg-neutral-900 text-neutral-200 hover:border-neutral-500'
                  }`}
                >
                  <Lock className="w-2.5 h-2.5 text-amber-400" />
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="text-red-400 text-[10px] font-semibold leading-tight"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <label
            htmlFor="nickname-input"
            className="text-[11px] font-semibold text-white whitespace-nowrap shrink-0"
          >
            Nickname:
          </label>
          <input
            id="nickname-input"
            type="text"
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              setShowGeneratedPw(false);
              if (error) setError(null);
            }}
            placeholder="Aaron"
            maxLength={18}
            autoFocus
            className="w-24 sm:w-28 h-5 px-1 bg-transparent border-b border-white/85 focus:border-amber-400 text-white placeholder:text-neutral-500 text-[11px] focus:outline-none rounded-none"
          />

          <label
            htmlFor="pw-input"
            className="text-[11px] font-semibold text-white whitespace-nowrap shrink-0 ml-1"
          >
            PW:
          </label>
          <input
            ref={pwInputRef}
            id="pw-input"
            type={showGeneratedPw && !isExistingSaved ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            placeholder="••••"
            maxLength={18}
            className="w-14 sm:w-16 h-5 px-1 bg-transparent border-b border-white/85 focus:border-amber-400 text-white placeholder:text-neutral-500 text-[11px] focus:outline-none rounded-none"
          />

          {!isExistingSaved && (
            <button
              type="button"
              onClick={handleGeneratePwOnly}
              className="h-5 px-1 border border-neutral-700 bg-neutral-900 hover:border-amber-400 text-[9px] text-neutral-300 hover:text-amber-200 rounded-none whitespace-nowrap cursor-pointer"
              title="Generate a random PW"
            >
              gen PW
            </button>
          )}

          <button
            type="submit"
            aria-label="Play game"
            className="h-5 px-1 text-amber-300 hover:text-amber-200 text-[11px] font-bold flex items-center gap-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Play</span>
            <ChevronRight className="w-3 h-3 stroke-[2.5]" />
          </button>
        </div>

        <p className="text-[9px] text-neutral-300 leading-tight text-left">
          {showGeneratedPw && !isExistingSaved && password ? (
            <span>
              Generated PW: <strong className="text-amber-300">{password}</strong> (save this) ·{' '}
            </span>
          ) : (
            <span>If you don&apos;t have a nickname, </span>
          )}
          <button
            type="button"
            onClick={handleGenerate}
            className="underline font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
          >
            {showGeneratedPw && !isExistingSaved ? 'generate new' : 'generate one'}
          </button>
        </p>
        </form>

        {/* Bottom Right Black Square Background Switcher */}
        <div className="bg-black border border-neutral-800 rounded-none px-2 py-1.5 flex items-center gap-1.5 max-w-full">
          <Image className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
          <label htmlFor="home-bg-select" className="text-[10px] font-semibold text-neutral-300 whitespace-nowrap">
            BG:
          </label>
          <button
            type="button"
            onClick={() => stepBgScene(-1)}
            aria-label="Previous background"
            className="w-5 h-5 border border-neutral-700 bg-neutral-900 hover:border-amber-400 text-neutral-200 flex items-center justify-center rounded-none cursor-pointer"
          >
            <ChevronLeft className="w-3 h-3" />
          </button>
          <select
            id="home-bg-select"
            value={bgScene}
            onChange={(e) => updateBgScene(e.target.value as Exclude<HomeBgScene, 'none'>)}
            aria-label="Choose homepage background"
            className="h-5 px-1 bg-neutral-900 border border-neutral-700 focus:border-amber-400 text-white text-[10px] rounded-none focus:outline-none cursor-pointer"
          >
            {HOME_SCENES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => stepBgScene(1)}
            aria-label="Next background"
            className="w-5 h-5 border border-neutral-700 bg-neutral-900 hover:border-amber-400 text-neutral-200 flex items-center justify-center rounded-none cursor-pointer"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
