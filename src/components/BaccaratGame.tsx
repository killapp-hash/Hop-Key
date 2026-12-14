import { useCallback, useEffect, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  baccaratCardPoints,
  baccaratHandTotal,
  createShuffledDeck,
  PlayingCard,
  shouldBankerDrawThird,
} from '../engine/cardGamesEngine';
import {
  DEFAULT_CASINO_BANKROLL,
  formatChips,
  loadCasinoBankroll,
  saveCasinoBankroll,
} from '../engine/casinoBankroll';
import { loadArcadeSettings, saveArcadeSettings } from '../utils/arcadeSettings';
import { CasinoShell, PlayingCardTile } from './CasinoShell';

interface BaccaratGameProps {
  onBackToCasino: () => void;
}

type BaccaratSpot = 'player' | 'banker' | 'tie';

const BET_STAKES = [10, 25, 100, 250] as const;

export function BaccaratGame({ onBackToCasino }: BaccaratGameProps) {
  const [settings, setSettings] = useState(() => loadArcadeSettings());
  const isCasino = settings.theme === 'casino';

  const [bankroll, setBankroll] = useState<number>(() => loadCasinoBankroll());
  const [selectedSpot, setSelectedSpot] = useState<BaccaratSpot>('player');
  const [betAmount, setBetAmount] = useState<number>(25);

  const [shoe, setShoe] = useState<PlayingCard[]>(() => createShuffledDeck(6));
  const [playerCards, setPlayerCards] = useState<PlayingCard[]>([]);
  const [bankerCards, setBankerCards] = useState<PlayingCard[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('Choose Player, Banker, or Tie and click Deal.');
  const [lastReturn, setLastReturn] = useState<number>(0);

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
    sfx.coin();
    setBankroll(DEFAULT_CASINO_BANKROLL);
    setStatusMsg('Bankroll refilled to $1,000!');
  }, []);

  const handleDeal = useCallback(() => {
    const stake = Math.min(betAmount, bankroll);
    if (stake <= 0) return;

    sfx.cardFlip();
    const activeShoe = shoe.length < 12 ? createShuffledDeck(6) : shoe;
    const pCards: PlayingCard[] = [activeShoe[0], activeShoe[2]];
    const bCards: PlayingCard[] = [activeShoe[1], activeShoe[3]];
    let cursor = 4;

    const pInitial = baccaratHandTotal(pCards);
    const bInitial = baccaratHandTotal(bCards);
    const natural = pInitial >= 8 || bInitial >= 8;

    if (!natural) {
      let playerThirdPts: number | null = null;
      if (pInitial <= 5) {
        const third = activeShoe[cursor++];
        pCards.push(third);
        playerThirdPts = baccaratCardPoints(third);
      }
      if (shouldBankerDrawThird(bInitial, playerThirdPts)) {
        bCards.push(activeShoe[cursor++]);
      }
    }

    setShoe(activeShoe.slice(cursor));
    setPlayerCards(pCards);
    setBankerCards(bCards);

    const pFinal = baccaratHandTotal(pCards);
    const bFinal = baccaratHandTotal(bCards);
    const winner: BaccaratSpot =
      pFinal > bFinal ? 'player' : bFinal > pFinal ? 'banker' : 'tie';

    let payout = 0;
    if (winner === selectedSpot) {
      if (selectedSpot === 'player') payout = stake * 2;
      else if (selectedSpot === 'banker') payout = stake + Math.floor(stake * 0.95);
      else payout = stake * 9; // Tie pays 8:1 + stake
    } else if (winner === 'tie' && (selectedSpot === 'player' || selectedSpot === 'banker')) {
      payout = stake; // Tie pushes Player/Banker bets
    }

    const netDelta = payout - stake;
    setBankroll((prev) => prev + netDelta);
    setLastReturn(payout);

    if (payout > stake) {
      sfx.rouletteWin();
    } else if (payout === stake) {
      sfx.chipClick();
    }

    const winnerLabel =
      winner === 'player'
        ? `Player wins ${pFinal} to ${bFinal}`
        : winner === 'banker'
        ? `Banker wins ${bFinal} to ${pFinal}`
        : `Tie at ${pFinal}`;

    if (payout > stake) {
      setStatusMsg(`${winnerLabel}! Won ${formatChips(payout - stake)}.`);
    } else if (payout === stake) {
      setStatusMsg(`${winnerLabel}. Wager pushed.`);
    } else {
      setStatusMsg(`${winnerLabel}. House collects.`);
    }
  }, [betAmount, bankroll, shoe, selectedSpot]);

  const pTotal = playerCards.length > 0 ? baccaratHandTotal(playerCards) : null;
  const bTotal = bankerCards.length > 0 ? baccaratHandTotal(bankerCards) : null;

  return (
    <CasinoShell
      title="Baccarat"
      bankroll={bankroll}
      settings={settings}
      canRebuy={bankroll < 5}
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
        {/* Two Hands Display */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 bg-[#07261A]/65 border border-[#D4AF37]/45 flex flex-col items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[#FAF3E0]">
              <span>Player</span>
              {pTotal !== null && (
                <span className="text-[#F3D574] tabular-nums">· Total {pTotal}</span>
              )}
            </div>
            <div className="min-h-[112px] flex items-center justify-center gap-2.5">
              {playerCards.length === 0 ? (
                <>
                  <PlayingCardTile faceDown />
                  <PlayingCardTile faceDown />
                </>
              ) : (
                playerCards.map((c) => <PlayingCardTile key={c.id} card={c} />)
              )}
            </div>
          </div>

          <div className="p-4 bg-[#07261A]/65 border border-[#D4AF37]/45 flex flex-col items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[#FAF3E0]">
              <span>Banker</span>
              {bTotal !== null && (
                <span className="text-[#F3D574] tabular-nums">· Total {bTotal}</span>
              )}
            </div>
            <div className="min-h-[112px] flex items-center justify-center gap-2.5">
              {bankerCards.length === 0 ? (
                <>
                  <PlayingCardTile faceDown />
                  <PlayingCardTile faceDown />
                </>
              ) : (
                bankerCards.map((c) => <PlayingCardTile key={c.id} card={c} />)
              )}
            </div>
          </div>
        </div>

        {/* Status Readout */}
        <div className="px-4 py-3 bg-[#1A0F0A]/90 border border-[#C8A14B]/60 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#FAF3E0]">
          <span>{statusMsg}</span>
          {playerCards.length > 0 && (
            <span className="font-bold text-[#F3D574] tabular-nums">
              Return: {formatChips(lastReturn)}
            </span>
          )}
        </div>

        {/* Player / Tie / Banker Bet Selector */}
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { id: 'player', label: 'PLAYER', odds: 'Pays 1:1' },
              { id: 'tie', label: 'TIE', odds: 'Pays 8:1' },
              { id: 'banker', label: 'BANKER', odds: 'Pays 0.95:1' },
            ] as const
          ).map((spot) => {
            const active = selectedSpot === spot.id;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => {
                  sfx.chipClick();
                  setSelectedSpot(spot.id);
                }}
                className={`p-3.5 border text-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0C3F2C] border-[#F3D574] ring-2 ring-[#F3D574]'
                    : 'bg-[#07261A]/60 hover:bg-[#0C3F2C] border-[#D4AF37]/60'
                }`}
              >
                <div className="font-casino font-bold text-sm sm:text-base tracking-wider text-[#F3D574]">
                  {spot.label}
                </div>
                <div className="text-[11px] text-[#D8C59B] mt-0.5">{spot.odds}</div>
              </button>
            );
          })}
        </div>

        {/* Stake & Deal Controls */}
        <div className="pt-3 border-t border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#E7D8B9] mr-1">Wager:</span>
            {BET_STAKES.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={bankroll < amt}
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
        </div>
      </div>
    </CasinoShell>
  );
}
