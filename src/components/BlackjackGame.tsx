import { useCallback, useEffect, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  blackjackHandValue,
  createShuffledDeck,
  isBlackjackNatural,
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

interface BlackjackGameProps {
  onBackToCasino: () => void;
}

type BjPhase = 'BETTING' | 'PLAYER_TURN' | 'SETTLED';

const BET_CHIPS = [5, 25, 100, 250] as const;

export function BlackjackGame({ onBackToCasino }: BlackjackGameProps) {
  const [settings, setSettings] = useState(() => loadArcadeSettings());
  const isCasino = settings.theme === 'casino';

  const [bankroll, setBankroll] = useState<number>(() => loadCasinoBankroll());
  const [phase, setPhase] = useState<BjPhase>('BETTING');
  const [betAmount, setBetAmount] = useState<number>(25);
  const [activeStake, setActiveStake] = useState<number>(0);

  const [deck, setDeck] = useState<PlayingCard[]>(() => createShuffledDeck(4));
  const [playerHand, setPlayerHand] = useState<PlayingCard[]>([]);
  const [dealerHand, setDealerHand] = useState<PlayingCard[]>([]);
  const [resultText, setResultText] = useState<string>('Choose your wager and click Deal.');
  const [payoutDelta, setPayoutDelta] = useState<number>(0);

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
    if (phase === 'PLAYER_TURN') return;
    sfx.coin();
    setBankroll(DEFAULT_CASINO_BANKROLL);
    setResultText('Bankroll refilled to $1,000. Place your bet!');
  }, [phase]);

  const ensureDeck = useCallback((current: PlayingCard[]): PlayingCard[] => {
    if (current.length < 24) return createShuffledDeck(4);
    return current;
  }, []);

  const settleRound = useCallback(
    (pHand: PlayingCard[], dHand: PlayingCard[], stake: number, isNaturalWin = false) => {
      const pVal = blackjackHandValue(pHand).total;
      const dVal = blackjackHandValue(dHand).total;

      let returnAmount = 0;
      let msg = '';

      if (isNaturalWin) {
        returnAmount = Math.floor(stake * 2.5);
        msg = `Blackjack! Natural 21 pays 3:2 (+${formatChips(returnAmount - stake)}).`;
        sfx.rouletteWin();
      } else if (pVal > 21) {
        returnAmount = 0;
        msg = `Player busts with ${pVal}. Dealer wins.`;
      } else if (dVal > 21) {
        returnAmount = stake * 2;
        msg = `Dealer busts with ${dVal}! You win ${formatChips(stake)}.`;
        sfx.rouletteWin();
      } else if (pVal > dVal) {
        returnAmount = stake * 2;
        msg = `You win ${pVal} to ${dVal} (+${formatChips(stake)}).`;
        sfx.rouletteWin();
      } else if (pVal < dVal) {
        returnAmount = 0;
        msg = `Dealer wins ${dVal} to ${pVal}.`;
      } else {
        returnAmount = stake;
        msg = `Push at ${pVal}. Wager returned.`;
        sfx.chipClick();
      }

      setBankroll((prev) => prev + returnAmount);
      setPayoutDelta(returnAmount);
      setResultText(msg);
      setPhase('SETTLED');
    },
    []
  );

  const handleDeal = useCallback(() => {
    if (phase === 'PLAYER_TURN') return;
    const stake = Math.min(betAmount, bankroll);
    if (stake <= 0) return;

    sfx.cardFlip();
    const fresh = ensureDeck(deck);
    const pHand = [fresh[0], fresh[2]];
    const dHand = [fresh[1], fresh[3]];
    const remaining = fresh.slice(4);

    setDeck(remaining);
    setBankroll((prev) => prev - stake);
    setActiveStake(stake);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setPayoutDelta(0);

    const pNat = isBlackjackNatural(pHand);
    const dNat = isBlackjackNatural(dHand);

    if (pNat || dNat) {
      if (pNat && dNat) {
        settleRound(pHand, dHand, stake, false);
      } else if (pNat) {
        settleRound(pHand, dHand, stake, true);
      } else {
        settleRound(pHand, dHand, stake, false);
      }
      return;
    }

    setResultText('Hit, Stand, or Double Down.');
    setPhase('PLAYER_TURN');
  }, [phase, betAmount, bankroll, ensureDeck, deck, settleRound]);

  const handleHit = useCallback(() => {
    if (phase !== 'PLAYER_TURN') return;
    sfx.cardFlip();
    const fresh = ensureDeck(deck);
    const nextCard = fresh[0];
    const nextPlayerHand = [...playerHand, nextCard];
    setDeck(fresh.slice(1));
    setPlayerHand(nextPlayerHand);

    const { total } = blackjackHandValue(nextPlayerHand);
    if (total >= 21) {
      if (total > 21) {
        settleRound(nextPlayerHand, dealerHand, activeStake, false);
      } else {
        // Auto-stand on 21 and let dealer draw
        let dHand = [...dealerHand];
        let cursor = 1;
        while (blackjackHandValue(dHand).total < 17 && cursor < fresh.length) {
          dHand = [...dHand, fresh[cursor]];
          cursor++;
        }
        setDeck(fresh.slice(cursor));
        setDealerHand(dHand);
        settleRound(nextPlayerHand, dHand, activeStake, false);
      }
    }
  }, [phase, ensureDeck, deck, playerHand, dealerHand, activeStake, settleRound]);

  const handleStand = useCallback(() => {
    if (phase !== 'PLAYER_TURN') return;
    sfx.cardFlip();
    const fresh = ensureDeck(deck);
    let dHand = [...dealerHand];
    let cursor = 0;
    while (blackjackHandValue(dHand).total < 17 && cursor < fresh.length) {
      dHand = [...dHand, fresh[cursor]];
      cursor++;
    }
    setDeck(fresh.slice(cursor));
    setDealerHand(dHand);
    settleRound(playerHand, dHand, activeStake, false);
  }, [phase, ensureDeck, deck, dealerHand, playerHand, activeStake, settleRound]);

  const handleDouble = useCallback(() => {
    if (phase !== 'PLAYER_TURN' || playerHand.length !== 2 || bankroll < activeStake) return;
    sfx.chipClick();
    sfx.cardFlip();

    const fresh = ensureDeck(deck);
    const nextPlayerHand = [...playerHand, fresh[0]];
    const doubledStake = activeStake * 2;
    setBankroll((prev) => prev - activeStake);
    setActiveStake(doubledStake);
    setPlayerHand(nextPlayerHand);

    if (blackjackHandValue(nextPlayerHand).total > 21) {
      setDeck(fresh.slice(1));
      settleRound(nextPlayerHand, dealerHand, doubledStake, false);
      return;
    }

    let dHand = [...dealerHand];
    let cursor = 1;
    while (blackjackHandValue(dHand).total < 17 && cursor < fresh.length) {
      dHand = [...dHand, fresh[cursor]];
      cursor++;
    }
    setDeck(fresh.slice(cursor));
    setDealerHand(dHand);
    settleRound(nextPlayerHand, dHand, doubledStake, false);
  }, [phase, playerHand, bankroll, activeStake, ensureDeck, deck, dealerHand, settleRound]);

  const playerScore = blackjackHandValue(playerHand);
  const dealerShownCards = phase === 'PLAYER_TURN' && dealerHand.length > 0 ? [dealerHand[0]] : dealerHand;
  const dealerScore = blackjackHandValue(dealerShownCards);

  return (
    <CasinoShell
      title="Blackjack"
      bankroll={bankroll}
      activeBet={phase === 'PLAYER_TURN' ? activeStake : 0}
      settings={settings}
      canRebuy={bankroll < 5 && phase !== 'PLAYER_TURN'}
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
        {/* Dealer Hand */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#F3D574]">
            <span>Dealer</span>
            {dealerHand.length > 0 && (
              <span className="tabular-nums">
                · {phase === 'PLAYER_TURN' ? `${dealerScore.total} + ?` : dealerScore.total}
              </span>
            )}
          </div>
          <div className="min-h-[112px] flex items-center justify-center gap-3">
            {dealerHand.length === 0 ? (
              <>
                <PlayingCardTile faceDown />
                <PlayingCardTile faceDown />
              </>
            ) : (
              dealerHand.map((c, idx) => (
                <PlayingCardTile
                  key={c.id}
                  card={c}
                  faceDown={phase === 'PLAYER_TURN' && idx === 1}
                />
              ))
            )}
          </div>
        </div>

        {/* Table Felt Banner */}
        <div
          className={`px-4 py-3 border text-center flex flex-wrap items-center justify-between gap-2 ${
            isCasino
              ? 'bg-[#1A0F0A]/90 border-[#C8A14B]/60 rounded-sm'
              : 'bg-slate-950/35 border-white/20 rounded-xl'
          }`}
        >
          <span className="text-xs sm:text-sm text-[#FAF3E0] font-medium">{resultText}</span>
          {phase === 'SETTLED' && (
            <span className="text-xs sm:text-sm font-bold text-[#F3D574] tabular-nums">
              Return: {formatChips(payoutDelta)}
            </span>
          )}
        </div>

        {/* Player Hand */}
        <div className="flex flex-col items-center gap-3">
          <div className="min-h-[112px] flex items-center justify-center gap-3">
            {playerHand.length === 0 ? (
              <div className="h-24 sm:h-28 px-6 border border-dashed border-[#D4AF37]/45 rounded-md flex items-center justify-center text-xs text-[#E7D8B9]/75">
                Player hand appears here
              </div>
            ) : (
              playerHand.map((c) => <PlayingCardTile key={c.id} card={c} />)
            )}
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#FAF3E0]">
            <span>Player</span>
            {playerHand.length > 0 && (
              <span className="tabular-nums text-[#F3D574]">
                · {playerScore.total}
                {playerScore.isSoft ? ' (Soft)' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Betting & Action Bar */}
        <div className="pt-4 border-t border-[#D4AF37]/30 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#E7D8B9] mr-1">Wager:</span>
            {BET_CHIPS.map((amt) => {
              const active = betAmount === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  disabled={phase === 'PLAYER_TURN' || bankroll < amt}
                  onClick={() => {
                    sfx.chipClick();
                    setBetAmount(amt);
                  }}
                  className={`h-9 px-3 border text-xs font-bold tabular-nums transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isCasino ? 'rounded-sm' : 'rounded-lg'
                  } ${
                    active
                      ? 'bg-[#F3D574] border-[#FAF3E0] text-[#1C1008]'
                      : 'bg-[#28160F] border-[#5D431E] text-[#FAF3E0] hover:bg-[#351D13]'
                  }`}
                >
                  ${amt}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {phase === 'PLAYER_TURN' ? (
              <>
                <button
                  type="button"
                  onClick={handleHit}
                  className={`h-10 px-5 text-sm font-semibold cursor-pointer ${
                    isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] text-[#1C1008] border border-[#FCE79C]/60'
                      : 'rounded-lg bg-amber-400 text-slate-950'
                  }`}
                >
                  Hit
                </button>
                <button
                  type="button"
                  onClick={handleStand}
                  className={`h-10 px-5 border text-sm font-semibold cursor-pointer ${
                    isCasino
                      ? 'rounded-sm bg-[#28160F] hover:bg-[#351D13] border-[#C8A14B] text-[#FAF3E0]'
                      : 'rounded-lg bg-white/15 hover:bg-white/25 border-white/30 text-white'
                  }`}
                >
                  Stand
                </button>
                <button
                  type="button"
                  onClick={handleDouble}
                  disabled={playerHand.length !== 2 || bankroll < activeStake}
                  className={`h-10 px-4 border disabled:opacity-40 text-xs sm:text-sm font-medium cursor-pointer disabled:cursor-not-allowed ${
                    isCasino
                      ? 'rounded-sm bg-[#28160F] hover:bg-[#351D13] border-[#5D431E] text-[#F3D574]'
                      : 'rounded-lg bg-white/10 hover:bg-white/20 border-white/25 text-white'
                  }`}
                >
                  Double Down
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleDeal}
                disabled={bankroll <= 0}
                className={`h-11 px-7 text-sm font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed ${
                  isCasino
                    ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] border border-[#FCE79C]/60'
                    : 'rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                Deal ({formatChips(Math.min(betAmount, bankroll))})
              </button>
            )}
          </div>
        </div>
      </div>
    </CasinoShell>
  );
}
