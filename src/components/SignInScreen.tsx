import { ChevronRight } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { generateUniqueNickname, validateNickname } from '../utils/nicknames';
import { GameSceneBackdrop } from './GameSceneBackdrop';

interface SignInScreenProps {
  usedNicknames: string[];
  onSignIn: (nickname: string, isNewMode: boolean) => string | null;
}

export function SignInScreen({
  usedNicknames,
  onSignIn,
}: SignInScreenProps) {
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNickname(nickname);
    if (!check.valid) {
      setError(check.error ?? 'Invalid nickname.');
      return;
    }

    const err = onSignIn(check.cleaned, false);
    if (err) {
      setError(err);
    } else {
      setError(null);
    }
  };

  const handleGenerate = () => {
    const generated = generateUniqueNickname(usedNicknames);
    setNickname(generated);
    setError(null);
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
        className="relative z-10 bg-black border border-neutral-800 rounded-none px-2.5 py-1.5 flex flex-col items-start gap-1 text-left"
      >
        {error && (
          <div
            role="alert"
            className="text-red-400 text-[10px] font-semibold leading-tight"
          >
            {error}
          </div>
        )}

        <div className="flex items-center gap-1.5">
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
              if (error) setError(null);
            }}
            placeholder="Aaron"
            maxLength={18}
            autoFocus
            className="w-28 sm:w-32 h-5 px-1 bg-transparent border-b border-white/85 focus:border-amber-400 text-white placeholder:text-neutral-500 text-[11px] focus:outline-none rounded-none"
          />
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
          If you don&apos;t have a nickname,{' '}
          <button
            type="button"
            onClick={handleGenerate}
            className="underline font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
          >
            generate one
          </button>
        </p>
      </form>
    </div>
  );
}
