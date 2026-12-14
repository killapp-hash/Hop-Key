import { useCallback, useEffect, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  createShuffledDeck,
  evaluateJacksOrBetter,
  PlayingCard,
} from '../engine/cardGamesEngine';
import {
  DEFAULT_CASINO_BANKROLL,
  formatChips,
  loadCasinoBankroll,
  saveCasinoBankroll,
} from '../engine/casinoBankroll';
import { loadArcadeSettings, saveArcadeSettings } from '../utils/arcadeSettings';
import { CasinoShell, PlayingCardTile } from './CasinoShell';

interface VideoPokerGameProps {
  onBackToCasino: () => void;
}

type PokerPhase = 'BETTING' | 'HOLDING' | 'SETTLED';

const PAYTABLE = [
  { hand: 'Royal Flush', mult: 250 },
  { hand: 'Straight Flush', mult: 50 },
  { hand: 'Four of a Kind', mult: 25 },
  { hand: 'Full House', mult: 9 },
  { hand: 'Flush', mult: 6 },
  { hand: 'Straight', mult: 4 },
  { hand: 'Three of a Kind', mult: 3 },
  { hand: 'Two Pair', mult: 2 },
  { hand: 'Jacks or Better', mult: 1 },
] as const;

const BET_STAKES = [5, 10, 25, 50, 100] as const;

export function VideoPokerGame({ onBackToCasino }: VideoPokerGameProps) {
  const [settings, setSettings] = useState(() => loadArcadeSettings());
  const isCasino = settings.theme === 'casino';

  const [bankroll, setBankroll] = useState<number>(() => loadCasinoBankroll());
  const [betAmount, setBetAmount] = useState<number>(25);
  const [activeStake, setActiveStake] = useState<number>(0);
  const [phase, setPhase] = useState<PokerPhase>('BETTING');

  const [deck, setDeck] = useState<PlayingCard[]>([]);
  const [hand, setHand] = useState<PlayingCard[]>([]);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [resultMsg, setResultMsg] = useState<string>('Select your wager and click Deal.');
  const [highlightedHand, setHighlightedHand] = useState<string | null>(null);

  useEffect(() => {
    sfx.muted = settings.muted;
  }, [settings.muted]);

  useEffect(() => {
    saveCasinoBankroll(bankroll);
  }, [bankroll]);

  const toggleMute = useCallback(() => {
    const nextMuted = !settings.muted;
    sfx.muted = nextMuted;
    const updated = { ...settings, muted: nextMuted };
    saveArcadeSettings(updated);
    setSettings(updated);
  }, [settings]);

  const handleRebuy = useCallback(() => {
    if (phase === 'HOLDING') return;
    sfx.coin();
    setBankroll(DEFAULT_CASINO_BANKROLL);
    setResultMsg('Bankroll refilled to $1,000!');
  }, [phase]);

  const handleDeal = useCallback(() => {
    if (phase === 'HOLDING') return;
    const stake = Math.min(betAmount, bankroll);
    if (stake <= 0) return;

    sfx.cardFlip();
    const fresh = createShuffledDeck(1);
    const dealt = fresh.slice(0, 5);
    setDeck(fresh.slice(5));
    setHand(dealt);
    setHeld([false, false, false, false, false]);
    setBankroll((prev) => prev - stake);
    setActiveStake(stake);
    setHighlightedHand(null);
    setResultMsg('Tap cards you want to HOLD, then click Draw.');
    setPhase('HOLDING');
  }, [phase, betAmount, bankroll]);

  const toggleHold = useCallback(
    (idx: number) => {
      if (phase !== 'HOLDING') return;
      sfx.chipClick();
      setHeld((prev) => prev.map((v, i) => (i === idx ? !v : v)));
    },
    [phase]
  );

  const handleDraw = useCallback(() => {
    if (phase !== 'HOLDING') return;
    sfx.cardFlip();

    let cursor = 0;
    const finalHand = hand.map((card, i) => {
      if (held[i]) return card;
      const replacement = deck[cursor];
      cursor++;
      return replacement ?? card;
    });

    const evalRes = evaluateJacksOrBetter(finalHand);
    const payout = evalRes.multiplier > 0 ? activeStake * evalRes.multiplier : 0;

    setHand(finalHand);
    if (payout > 0) {
      sfx.rouletteWin();
      setBankroll((prev) => prev + payout);
      setHighlightedHand(evalRes.label);
      setResultMsg(`${evalRes.label}! Won ${formatChips(payout)}.`);
    } else {
      setHighlightedHand(null);
      setResultMsg(`${evalRes.label} — try another hand.`);
    }
    setActiveStake(0);
    setPhase('SETTLED');
  }, [phase, hand, held, deck, activeStake]);

  return (
    <CasinoShell
      title="Video Poker"
      bankroll={bankroll}
      activeBet={phase === 'HOLDING' ? activeStake : 0}
      settings={settings}
      canRebuy={bankroll < 5 && phase !== 'HOLDING'}
      onRebuy={handleRebuy}
      onToggleMute={toggleMute}
      onBackToCasino={onBackToCasino}
    >
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        {/* Jacks or Better Paytable */}
        <section
          className={`p-4 grid grid-cols-3 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs tabular-nums ${
            isCasino
              ? 'bg-[#1A0F0A]/95 border-2 border-[#C8A14B] text-[#FAF3E0]'
              : 'bg-slate-900 text-white border border-slate-700 rounded-xl'
          }`}
        >
          {PAYTABLE.map((row) => {
            const active = highlightedHand === row.hand;
            return (
              <div
                key={row.hand}
                className={`flex items-center justify-between px-2 py-1 ${
                  active ? 'bg-[#F3D574] text-[#1C1008] font-bold' : ''
                }`}
              >
                <span className="truncate">{row.hand}</span>
                <span className={active ? 'text-[#1C1008]' : 'text-[#F3D574]'}>{row.mult}x</span>
              </div>
            );
          })}
        </section>

        {/* Poker Table & Cards */}
        <section
          className={`p-5 sm:p-8 flex flex-col items-center gap-6 ${
            isCasino
              ? 'bg-[#082E1F]/95 border-2 border-[#C8A14B] rounded-none shadow-[0_20px_48px_rgba(0,0,0,0.5)]'
              : 'bg-[#16423B] text-white border border-[#2D6A65] rounded-2xl'
          }`}
        >
          <div className="min-h-[128px] flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            {hand.length === 0 ? (
              Array.from({ length: 5 }).map((_, i) => <PlayingCardTile key={i} faceDown />)
            ) : (
              hand.map((card, idx) => (
                <PlayingCardTile
                  key={card.id}
                  card={card}
                  held={held[idx]}
                  disabled={phase !== 'HOLDING'}
                  onClick={() => toggleHold(idx)}
                />
              ))
            )}
          </div>

          <div className="w-full px-4 py-3 bg-[#1A0F0A]/90 border border-[#C8A14B]/60 text-center text-xs sm:text-sm text-[#FAF3E0]">
            {resultMsg}
          </div>

          <div className="w-full pt-3 border-t border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#E7D8B9] mr-1">Bet:</span>
              {BET_STAKES.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={phase === 'HOLDING' || bankroll < amt}
                  onClick={() => {
                    sfx.chipClick();
                    setBetAmount(amt);
                  }}
                  className={`h-9 px-3 border text-xs font-bold tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isCasino ? 'rounded-sm' : 'rounded-lg'
                  } ${
                    betAmount === amt
                      ? 'bg-[#F3D574] border-[#FAF3E0] text-[#1C1008]'
                      : 'bg-[#28160F] border-[#5D431E] text-[#FAF3E0] hover:bg-[#351D13]'
                  }`}
                >
                  ${amt}
                </button>
              ))}
            </div>

            {phase === 'HOLDING' ? (
              <button
                type="button"
                onClick={handleDraw}
                className={`h-11 px-7 text-sm font-bold cursor-pointer ${
                  isCasino
                    ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] border border-[#FCE79C]/60'
                    : 'rounded-lg bg-amber-400 text-slate-950'
                }`}
              >
                Draw Cards
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDeal}
                disabled={bankroll <= 0}
                className={`h-11 px-7 text-sm font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                  isCasino
                    ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] border border-[#FCE79C]/60'
                    : 'rounded-lg bg-amber-400 text-slate-950'
                }`}
              >
                Deal ({formatChips(Math.min(betAmount, bankroll))})
              </button>
            )}
          </div>
        </section>
      </div>
    </CasinoShell>
  );
}
