import { Sparkles, ArrowRight, UserCheck } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { CHARACTERS } from '../data/characters';
import { generateUniqueNickname, validateNickname } from '../utils/nicknames';
import { PixelSprite } from './PixelSprite';

interface SignInScreenProps {
  existingNicknames: string[];
  usedNicknames: string[];
  onSignIn: (nickname: string, isNewMode: boolean) => string | null;
}

export function SignInScreen({
  existingNicknames,
  usedNicknames,
  onSignIn,
}: SignInScreenProps) {
  const [mode, setMode] = useState<'signin' | 'new'>('signin');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNickname(nickname);
    if (!check.valid) {
      setError(check.error ?? 'Invalid nickname.');
      return;
    }

    const err = onSignIn(check.cleaned, mode === 'new');
    if (err) {
      setError(err);
    } else {
      setError(null);
    }
  };

  const handleGenerate = () => {
    const generated = generateUniqueNickname(usedNicknames);
    setNickname(generated);
    setMode('new');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md flex flex-col gap-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center">
            <PixelSprite character={CHARACTERS.businessman} scale={3} animate />
          </div>
          <div>
            <h1 className="font-pixel text-2xl text-slate-900 tracking-tight">
              Hop &amp; Key
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Sign in with your nickname to save and load your 40-level progress.
            </p>
          </div>
        </div>

        {/* Sign-In Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col gap-5">
          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`h-9 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('new');
                setError(null);
              }}
              className={`h-9 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'new'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Nickname
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="nickname-input" className="text-sm font-semibold text-slate-800">
                Nickname
              </label>
              <input
                id="nickname-input"
                type="text"
                value={nickname}
                onChange={(e) => {
                  setNickname(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Aaron"
                maxLength={18}
                autoFocus
                className="h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400"
              />
              <p className="text-xs text-slate-500">
                {mode === 'signin'
                  ? 'Enter your nickname to play and keep your progress.'
                  : 'Create a unique nickname. Already-used or inappropriate names are blocked.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleGenerate}
                className="h-10 px-4 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Generate Nickname</span>
              </button>

              <button
                type="submit"
                className="flex-1 h-10 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{mode === 'new' ? 'Create & Play' : 'Play Game'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Saved Profiles Quick-Pick */}
          {existingNicknames.length > 0 && (
            <div className="border-t border-slate-200 pt-4 flex flex-col gap-2">
              <div className="text-xs font-medium text-slate-500">
                Saved Players
              </div>
              <div className="flex flex-wrap gap-2">
                {existingNicknames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onSignIn(name, false)}
                    className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 hover:border-amber-300 text-slate-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
