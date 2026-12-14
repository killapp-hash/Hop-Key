import { useCallback, useEffect, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  DEFAULT_CASINO_BANKROLL,
  formatChips,
  loadCasinoBankroll,
  saveCasinoBankroll,
} from '../engine/casinoBankroll';
import { loadArcadeSettings, saveArcadeSettings } from '../utils/arcadeSettings';
import { CasinoShell } from './CasinoShell';

interface SlotsGameProps {
  onBackToCasino: () => void;
}

interface SlotSymbol {
  id: string;
  label: string;
  color: string;
  weight: number;
  threeMultiplier: number;
}

const SYMBOLS: readonly SlotSymbol[] = [
  { id: '7', label: '7', color: '#991B1B', weight: 2, threeMultiplier: 50 },
  { id: 'BAR', label: 'BAR', color: '#1C1008', weight: 3, threeMultiplier: 25 },
  { id: '♦', label: '♦', color: '#B45309', weight: 4, threeMultiplier: 15 },
  { id: '🔔', label: '★', color: '#D97706', weight: 5, threeMultiplier: 12 },
  { id: '♠', label: '♠', color: '#111827', weight: 6, threeMultiplier: 8 },
  { id: '🍒', label: '♣', color: '#065F46', weight: 7, threeMultiplier: 6 },
];

const WEIGHTED_POOL: SlotSymbol[] = SYMBOLS.flatMap((sym) =>
  Array.from({ length: sym.weight }, () => sym)
);

function pickRandomSymbol(): SlotSymbol {
  return WEIGHTED_POOL[Math.floor(Math.random() * WEIGHTED_POOL.length)];
}

const BET_AMOUNTS = [5, 10, 25, 50, 100] as const;

export function SlotsGame({ onBackToCasino }: SlotsGameProps) {
  const [settings, setSettings] = useState(() => loadArcadeSettings());
  const isCasino = settings.theme === 'casino';

  const [bankroll, setBankroll] = useState<number>(() => loadCasinoBankroll());
  const [bet, setBet] = useState<number>(25);
  const [reels, setReels] = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>([
    SYMBOLS[0],
    SYMBOLS[0],
    SYMBOLS[0],
  ]);
  const [spinningReels, setSpinningReels] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [statusText, setStatusText] = useState<string>('Pull the lever or press Spin Reels.');
  const [lastWin, setLastWin] = useState<number>(0);

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    sfx.muted = settings.muted;
  }, [settings.muted]);

  useEffect(() => {
    saveCasinoBankroll(bankroll);
  }, [bankroll]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearInterval(id));
    };
  }, []);

  const isSpinning = spinningReels[0] || spinningReels[1] || spinningReels[2];

  const toggleMute = useCallback(() => {
    const nextMuted = !settings.muted;
    sfx.muted = nextMuted;
    const updated = { ...settings, muted: nextMuted };
    saveArcadeSettings(updated);
    setSettings(updated);
  }, [settings]);

  const handleRebuy = useCallback(() => {
    if (isSpinning) return;
    sfx.coin();
    setBankroll(DEFAULT_CASINO_BANKROLL);
    setStatusText('Bankroll refilled to $1,000!');
  }, [isSpinning]);

  const handleSpin = useCallback(() => {
    if (isSpinning) return;
    const stake = Math.min(bet, bankroll);
    if (stake <= 0) return;

    timersRef.current.forEach((id) => window.clearInterval(id));
    timersRef.current = [];

    sfx.chipClick();
    setBankroll((prev) => prev - stake);
    setLastWin(0);
    setStatusText('Reels spinning...');
    setSpinningReels([true, true, true]);

    const targets: [SlotSymbol, SlotSymbol, SlotSymbol] = [
      pickRandomSymbol(),
      pickRandomSymbol(),
      pickRandomSymbol(),
    ];

    const startMs = performance.now();
    const stopTimes = [900, 1450, 2000];
    const stopped: [boolean, boolean, boolean] = [false, false, false];

    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - startMs;

      setReels((prev) => [
        elapsed >= stopTimes[0] ? targets[0] : pickRandomSymbol(),
        elapsed >= stopTimes[1] ? targets[1] : pickRandomSymbol(),
        elapsed >= stopTimes[2] ? targets[2] : pickRandomSymbol(),
      ]);

      for (let i = 0; i < 3; i++) {
        if (!stopped[i] && elapsed >= stopTimes[i]) {
          stopped[i] = true;
          sfx.slotTick();
          setSpinningReels([!stopped[0], !stopped[1], !stopped[2]]);
        }
      }

      if (elapsed >= stopTimes[2]) {
        window.clearInterval(intervalId);

        const [r0, r1, r2] = targets;
        let multiplier = 0;
        let msg = 'No match — spin again!';

        if (r0.id === r1.id && r1.id === r2.id) {
          multiplier = r0.threeMultiplier;
          msg = `${r0.label}-${r1.label}-${r2.label} Triple Match! Pays ${multiplier}x.`;
        } else {
          const sevens = [r0, r1, r2].filter((s) => s.id === '7').length;
          if (sevens === 2) {
            multiplier = 3;
            msg = 'Double Lucky 7s! Pays 3x.';
          } else if (r0.id === r1.id || r1.id === r2.id || r0.id === r2.id) {
            multiplier = 1.5;
            msg = 'Matched Pair! Pays 1.5x.';
          }
        }

        const payout = Math.floor(stake * multiplier);
        if (payout > 0) {
          sfx.rouletteWin();
          setBankroll((prev) => prev + payout);
        }
        setLastWin(payout);
        setStatusText(msg);
      }
    }, 85);

    timersRef.current.push(intervalId);
  }, [isSpinning, bet, bankroll]);

  return (
    <CasinoShell
      title="7-7-7 Slots"
      bankroll={bankroll}
      settings={settings}
      canRebuy={bankroll < 5 && !isSpinning}
      onRebuy={handleRebuy}
      onToggleMute={toggleMute}
      onBackToCasino={onBackToCasino}
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        <section
          className={`p-6 sm:p-8 flex flex-col items-center gap-6 ${
            isCasino
              ? 'bg-[#2B140C] border-2 border-[#C8A14B] rounded-none shadow-[0_22px_50px_rgba(0,0,0,0.55)]'
              : 'bg-slate-900 text-white border border-slate-700 rounded-2xl'
          }`}
        >
          {/* Marquee Crown */}
          <div className="w-full max-w-md py-2 px-4 bg-[#991B1B] border border-[#F3D574] text-center">
            <span className="font-casino font-bold text-lg tracking-[0.22em] text-[#F3D574]">
              JACKPOT 7·7·7
            </span>
          </div>

          {/* 3 Reel Windows */}
          <div className="w-full max-w-md p-4 bg-[#140A06] border-2 border-[#D4AF37] grid grid-cols-3 gap-3">
            {reels.map((sym, idx) => (
              <div
                key={idx}
                className={`h-28 sm:h-36 bg-[#FAF3E0] border-2 border-[#C8A14B] flex items-center justify-center transition-transform ${
                  spinningReels[idx] ? 'scale-[0.98]' : 'scale-100'
                }`}
              >
                <span
                  className="font-casino font-extrabold text-4xl sm:text-5xl leading-none select-none"
                  style={{ color: sym.color }}
                >
                  {sym.label}
                </span>
              </div>
            ))}
          </div>

          {/* Status Strip */}
          <div className="w-full max-w-md px-4 py-3 bg-[#1A0E08] border border-[#5D431E] flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm text-[#FAF3E0]">{statusText}</span>
            {lastWin > 0 && (
              <span className="text-sm font-bold text-[#F3D574] tabular-nums whitespace-nowrap">
                +{formatChips(lastWin)}
              </span>
            )}
          </div>

          {/* Bet & Spin Controls */}
          <div className="w-full max-w-md flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {BET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={isSpinning || bankroll < amt}
                  onClick={() => {
                    sfx.chipClick();
                    setBet(amt);
                  }}
                  className={`h-9 px-2.5 border text-xs font-bold tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isCasino ? 'rounded-sm' : 'rounded-lg'
                  } ${
                    bet === amt
                      ? 'bg-[#F3D574] border-[#FAF3E0] text-[#1C1008]'
                      : 'bg-[#1C1008] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                  }`}
                >
                  ${amt}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning || bankroll <= 0}
              className={`h-11 px-6 text-sm font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                isCasino
                  ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] border border-[#FCE79C]/60'
                  : 'rounded-lg bg-amber-400 text-slate-950'
              }`}
            >
              {isSpinning ? 'Spinning...' : 'Spin Reels'}
            </button>
          </div>
        </section>

        {/* Payout Table */}
        <section
          className={`p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums ${
            isCasino
              ? 'bg-[#1A0F0A]/90 border border-[#C8A14B]/50 text-[#FAF3E0]'
              : 'bg-white border border-[#DDD6CA] text-[#1F2421] rounded-xl'
          }`}
        >
          <span>7 · 7 · 7 = 50x</span>
          <span>BAR · BAR · BAR = 25x</span>
          <span>♦ · ♦ · ♦ = 15x</span>
          <span>★ · ★ · ★ = 12x</span>
          <span>♠ · ♠ · ♠ = 8x</span>
          <span>♣ · ♣ · ♣ = 6x</span>
          <span>Two 7s = 3x</span>
          <span>Any Pair = 1.5x</span>
        </section>
      </div>
    </CasinoShell>
  );
}
