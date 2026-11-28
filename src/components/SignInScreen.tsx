import { ChevronRight, Lock } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import {
  generatePinPassword,
  generateUniqueNickname,
  validateNickname,
} from '../utils/nicknames';
import { GameSceneBackdrop } from './GameSceneBackdrop';

interface SignInScreenProps {
  savedNicknames: string[];
  onSignIn: (nickname: string, password: string) => string | null;
}

export function SignInScreen({
  savedNicknames,
  onSignIn,
}: SignInScreenProps) {
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [showGeneratedPw, setShowGeneratedPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pwInputRef = useRef<HTMLInputElement | null>(null);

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
    <div className="min-h-dvh bg-orange-100 text-white flex flex-col justify-between items-start px-3 pt-4 pb-1 sm:px-4 sm:pt-6 sm:pb-1.5 relative overflow-hidden">
      <GameSceneBackdrop
        scene="canyon"
        characterId="businessman"
        tintColor="#f8fafc"
        hidePlayer
      />

      {/* Top Graffiti Logo (exact photo cutout without background or bubbles) */}
      <header className="relative z-10 w-full flex justify-center pt-1 sm:pt-2 pointer-events-none select-none">
        <img
          src="/assets/aistudio/hop_and_key_logo.png"
          alt="HOP AND KEY"
          className="w-full max-w-3xl h-auto select-none drop-shadow-[0_6px_12px_rgba(15,23,42,0.45)]"
        />
      </header>

      {/* Very Bottom Left Black Square Box */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 bg-black border border-neutral-800 rounded-none px-2.5 py-2 flex flex-col items-start gap-1.5 text-left max-w-full"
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
    </div>
  );
}
