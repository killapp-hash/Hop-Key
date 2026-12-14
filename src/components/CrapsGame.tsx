import { RotateCcw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  DEFAULT_CASINO_BANKROLL,
  formatChips,
  loadCasinoBankroll,
  saveCasinoBankroll,
} from '../engine/casinoBankroll';
import { loadArcadeSettings, saveArcadeSettings } from '../utils/arcadeSettings';
import { CasinoShell } from './CasinoShell';

interface CrapsGameProps {
  onBackToCasino: () => void;
}

type CrapsBetType = 'pass' | 'dontPass' | 'field' | 'any7';

const PIPS_LAYOUT: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [28, 50],
    [28, 76],
    [72, 24],
    [72, 50],
    [72, 76],
  ],
};

function DieFace({ value, crimson = false }: { value: number; crimson?: boolean }) {
  const pips = PIPS_LAYOUT[value] ?? PIPS_LAYOUT[1];
  return (
    <svg
      viewBox="0 0 100 100"
      className="w-20 h-20 sm:w-24 sm:h-24 drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]"
      aria-label={`Die showing ${value}`}
    >
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="16"
        fill={crimson ? '#991B1B' : '#FAF3E0'}
        stroke={crimson ? '#F3D574' : '#C8A14B'}
        strokeWidth="4"
      />
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r="8.5"
          fill={crimson ? '#FAF3E0' : value === 1 ? '#991B1B' : '#1C1008'}
        />
      ))}
    </svg>
  );
}

const CHIP_VALUES = [5, 25, 100] as const;

export function CrapsGame({ onBackToCasino }: CrapsGameProps) {
  const [settings, setSettings] = useState(() => loadArcadeSettings());
  const isCasino = settings.theme === 'casino';

  const [bankroll, setBankroll] = useState<number>(() => loadCasinoBankroll());
  const [chip, setChip] = useState<number>(25);
  const [bets, setBets] = useState<Partial<Record<CrapsBetType, number>>>({});
  const [point, setPoint] = useState<number | null>(null);
  const [dice, setDice] = useState<[number, number]>([5, 6]);
  const [rolling, setRolling] = useState(false);
  const [message, setMessage] = useState<string>('Come-out roll: place chips on Pass Line, Field, or Any 7.');

  useEffect(() => {
    sfx.muted = settings.muted;
  }, [settings.muted]);

  useEffect(() => {
    saveCasinoBankroll(bankroll);
  }, [bankroll]);

  const totalBet = useMemo(
    () => Object.values(bets).reduce<number>((sum, v) => sum + (v ?? 0), 0),
    [bets]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !settings.muted;
    sfx.muted = nextMuted;
    const updated = { ...settings, muted: nextMuted };
    saveArcadeSettings(updated);
    setSettings(updated);
  }, [settings]);

  const handleRebuy = useCallback(() => {
    if (rolling) return;
    sfx.coin();
    setBankroll(DEFAULT_CASINO_BANKROLL);
    setMessage('Bankroll refilled to $1,000!');
  }, [rolling]);

  const addBet = useCallback(
    (type: CrapsBetType) => {
      if (rolling) return;
      // During Point phase, Pass / Don't Pass line bets stay locked until resolved
      if (point !== null && (type === 'pass' || type === 'dontPass')) return;
      const stake = Math.min(chip, bankroll);
      if (stake <= 0) return;

      sfx.chipClick();
      setBankroll((prev) => prev - stake);
      setBets((prev) => ({
        ...prev,
        [type]: (prev[type] ?? 0) + stake,
      }));
    },
    [rolling, point, chip, bankroll]
  );

  const clearSideBets = useCallback(() => {
    if (rolling) return;
    let refund = 0;
    const kept: Partial<Record<CrapsBetType, number>> = {};
    for (const [k, v] of Object.entries(bets) as [CrapsBetType, number][]) {
      if (point !== null && (k === 'pass' || k === 'dontPass')) {
        kept[k] = v;
      } else {
        refund += v ?? 0;
      }
    }
    if (refund <= 0) return;
    sfx.chipClick();
    setBankroll((prev) => prev + refund);
    setBets(kept);
  }, [rolling, bets, point]);

  const handleRoll = useCallback(() => {
    if (rolling || totalBet <= 0) return;
    setRolling(true);
    sfx.diceRoll();

    let ticks = 0;
    const anim = window.setInterval(() => {
      ticks++;
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      setDice([d1, d2]);

      if (ticks >= 8) {
        window.clearInterval(anim);
        const total = d1 + d2;
        const notes: string[] = [];
        let payout = 0;
        const nextBets: Partial<Record<CrapsBetType, number>> = { ...bets };
        let nextPoint = point;

        // 1. One-roll Field bet (2,3,4,9,10,11,12; 2 & 12 pay 2:1)
        const fieldStake = nextBets.field ?? 0;
        if (fieldStake > 0) {
          delete nextBets.field;
          if ([2, 3, 4, 9, 10, 11, 12].includes(total)) {
            const mult = total === 2 || total === 12 ? 3 : 2;
            const ret = fieldStake * mult;
            payout += ret;
            notes.push(`Field wins +${formatChips(ret - fieldStake)}`);
          } else {
            notes.push('Field loses');
          }
        }

        // 2. One-roll Any 7 bet (pays 4:1)
        const any7Stake = nextBets.any7 ?? 0;
        if (any7Stake > 0) {
          delete nextBets.any7;
          if (total === 7) {
            const ret = any7Stake * 5;
            payout += ret;
            notes.push(`Any 7 hits (+${formatChips(ret - any7Stake)})`);
          } else {
            notes.push('Any 7 misses');
          }
        }

        // 3. Pass / Don't Pass Line evaluation
        const passStake = nextBets.pass ?? 0;
        const dontStake = nextBets.dontPass ?? 0;

        if (nextPoint === null) {
          if (total === 7 || total === 11) {
            if (passStake > 0) {
              payout += passStake * 2;
              delete nextBets.pass;
              notes.push(`Natural ${total}! Pass Line wins +${formatChips(passStake)}`);
            }
            if (dontStake > 0) {
              delete nextBets.dontPass;
              notes.push("Don't Pass loses");
            }
          } else if (total === 2 || total === 3 || total === 12) {
            if (passStake > 0) {
              delete nextBets.pass;
              notes.push(`Craps ${total} — Pass Line loses`);
            }
            if (dontStake > 0) {
              if (total === 12) {
                payout += dontStake;
                notes.push("Bar 12 — Don't Pass pushes");
              } else {
                payout += dontStake * 2;
                notes.push(`Don't Pass wins +${formatChips(dontStake)}`);
              }
              delete nextBets.dontPass;
            }
          } else {
            nextPoint = total;
            notes.push(`Point is ON at ${total}`);
          }
        } else {
          if (total === nextPoint) {
            if (passStake > 0) {
              payout += passStake * 2;
              delete nextBets.pass;
              notes.push(`Point ${total} made! Pass Line wins +${formatChips(passStake)}`);
            }
            if (dontStake > 0) {
              delete nextBets.dontPass;
              notes.push("Don't Pass loses");
            }
            nextPoint = null;
          } else if (total === 7) {
            if (passStake > 0) {
              delete nextBets.pass;
              notes.push('Seven-out — Pass Line loses');
            }
            if (dontStake > 0) {
              payout += dontStake * 2;
              delete nextBets.dontPass;
              notes.push(`Seven-out! Don't Pass wins +${formatChips(dontStake)}`);
            }
            nextPoint = null;
          } else {
            notes.push(`Rolled ${total} (Point remains ${nextPoint})`);
          }
        }

        if (payout > 0) {
          sfx.rouletteWin();
          setBankroll((prev) => prev + payout);
        }
        setBets(nextBets);
        setPoint(nextPoint);
        setMessage(`Rolled ${d1} + ${d2} = ${total}. ${notes.join(' · ')}`);
        setRolling(false);
      }
    }, 65);
  }, [rolling, totalBet, bets, point]);

  const betZones: {
    key: CrapsBetType;
    title: string;
    detail: string;
    locked?: boolean;
  }[] = [
    {
      key: 'pass',
      title: 'PASS LINE',
      detail: 'Win 7/11 come-out or make Point · 1:1',
      locked: point !== null,
    },
    {
      key: 'dontPass',
      title: "DON'T PASS",
      detail: 'Win 2/3 or seven-out (Bar 12) · 1:1',
      locked: point !== null,
    },
    {
      key: 'field',
      title: 'FIELD (2·3·4·9·10·11·12)',
      detail: 'One-roll bet · 2 & 12 pay 2:1',
    },
    {
      key: 'any7',
      title: 'ANY SEVEN',
      detail: 'One-roll bet · Pays 4:1',
    },
  ];

  return (
    <CasinoShell
      title="Craps"
      bankroll={bankroll}
      activeBet={totalBet}
      settings={settings}
      canRebuy={bankroll === 0 && totalBet === 0 && !rolling}
      onRebuy={handleRebuy}
      onToggleMute={toggleMute}
      onBackToCasino={onBackToCasino}
    >
      <div
        className={`max-w-4xl mx-auto p-5 sm:p-8 flex flex-col gap-6 ${
          isCasino
            ? 'bg-[#082E1F]/95 border-2 border-[#C8A14B] rounded-none shadow-[0_20px_48px_rgba(0,0,0,0.5)]'
            : 'bg-[#16423B] text-white border border-[#2D6A65] rounded-2xl'
        }`}
      >
        {/* Point Puck & Numbers Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#D4AF37]/30">
          <div className="flex items-center gap-2.5">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold tracking-wider border ${
                point !== null
                  ? 'bg-[#FAF3E0] text-[#1C1008] border-[#C8A14B]'
                  : 'bg-[#111827] text-[#FAF3E0] border-[#D4AF37]'
              }`}
            >
              {point !== null ? `ON · POINT ${point}` : 'OFF · COME OUT'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {[4, 5, 6, 8, 9, 10].map((num) => (
              <span
                key={num}
                className={`w-9 h-9 flex items-center justify-center text-sm font-bold tabular-nums border ${
                  point === num
                    ? 'bg-[#F3D574] text-[#1C1008] border-[#FAF3E0]'
                    : 'bg-[#07261A]/70 text-[#E7D8B9] border-[#D4AF37]/45'
                }`}
              >
                {num}
              </span>
            ))}
          </div>
        </div>

        {/* Dice Center Stage */}
        <div className="flex flex-col items-center gap-4 py-2">
          <div className="flex items-center gap-6">
            <DieFace value={dice[0]} />
            <DieFace value={dice[1]} crimson />
          </div>
          <div className="px-4 py-2.5 bg-[#1A0F0A]/90 border border-[#C8A14B]/60 text-center text-xs sm:text-sm text-[#FAF3E0]">
            {message}
          </div>
        </div>

        {/* Craps Betting Felt Boxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {betZones.map((zone) => {
            const staked = bets[zone.key] ?? 0;
            return (
              <button
                key={zone.key}
                type="button"
                disabled={rolling || zone.locked}
                onClick={() => addBet(zone.key)}
                className={`relative p-4 border text-left transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
                  staked > 0
                    ? 'bg-[#0C3F2C] border-[#F3D574] ring-1 ring-[#F3D574]'
                    : 'bg-[#07261A]/65 hover:bg-[#0C3F2C] border-[#D4AF37]/65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-casino font-bold text-sm tracking-wider text-[#F3D574]">
                    {zone.title}
                  </span>
                  {staked > 0 && (
                    <span className="px-2 py-0.5 bg-[#F3D574] text-[#1C1008] text-xs font-bold tabular-nums rounded-sm">
                      {formatChips(staked)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#D8C59B] mt-1">{zone.detail}</p>
              </button>
            );
          })}
        </div>

        {/* Chip Tray & Roll Button */}
        <div className="pt-4 border-t border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {CHIP_VALUES.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={rolling || bankroll < amt}
                onClick={() => {
                  sfx.chipClick();
                  setChip(amt);
                }}
                className={`h-9 px-3 border text-xs font-bold tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  isCasino ? 'rounded-sm' : 'rounded-lg'
                } ${
                  chip === amt
                    ? 'bg-[#F3D574] border-[#FAF3E0] text-[#1C1008]'
                    : 'bg-[#28160F] border-[#5D431E] text-[#FAF3E0] hover:bg-[#351D13]'
                }`}
              >
                ${amt}
              </button>
            ))}

            <button
              type="button"
              onClick={clearSideBets}
              disabled={rolling || totalBet === 0}
              className={`h-9 px-3 border disabled:opacity-40 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed ${
                isCasino
                  ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                  : 'rounded-lg border-white/25 bg-white/10 text-white'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleRoll}
            disabled={rolling || totalBet <= 0}
            className={`h-11 px-7 text-sm font-bold disabled:opacity-40 flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed ${
              isCasino
                ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] border border-[#FCE79C]/60'
                : 'rounded-lg bg-amber-400 text-slate-950'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{rolling ? 'Rolling...' : 'Roll Dice'}</span>
          </button>
        </div>
      </div>
    </CasinoShell>
  );
}
