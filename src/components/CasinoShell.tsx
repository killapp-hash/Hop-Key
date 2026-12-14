import { ArrowLeft, Coins, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ReactNode } from 'react';
import { DEFAULT_CASINO_BANKROLL, formatChips } from '../engine/casinoBankroll';
import { isRedSuit, PlayingCard } from '../engine/cardGamesEngine';
import { ArcadeSettings } from '../utils/arcadeSettings';

interface CasinoShellProps {
  title: string;
  bankroll: number;
  activeBet?: number;
  settings: ArcadeSettings;
  canRebuy?: boolean;
  onRebuy: () => void;
  onToggleMute: () => void;
  onBackToCasino: () => void;
  children: ReactNode;
}

export function CasinoShell({
  title,
  bankroll,
  activeBet = 0,
  settings,
  canRebuy = bankroll < 5 && activeBet === 0,
  onRebuy,
  onToggleMute,
  onBackToCasino,
  children,
}: CasinoShellProps) {
  const isCasino = settings.theme === 'casino';

  return (
    <div
      className={`min-h-screen font-google-sans flex flex-col ${
        isCasino ? 'bg-[#0B3B28] text-[#FAF3E0]' : 'bg-[#F6F4EF] text-[#1F2421]'
      }`}
      style={
        isCasino
          ? {
              backgroundColor: settings.bgColor,
              backgroundImage:
                'radial-gradient(circle at 50% 25%, rgba(212, 175, 55, 0.11), transparent 58%), radial-gradient(circle at 50% 50%, transparent 40%, rgba(10, 6, 4, 0.48) 100%)',
            }
          : undefined
      }
    >
      <header
        className={`border-b ${
          isCasino
            ? 'bg-[#080603]/95 border-[#C8A14B]/55'
            : 'bg-[#F6F4EF]/95 border-[#E3DDD3]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToCasino}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/60 bg-[#28160F] hover:bg-[#351D13] text-[#F3D574]'
                  : 'rounded-lg border-[#D8D1C6] bg-white hover:bg-[#FAF8F4] text-[#2A302B]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Casino</span>
            </button>

            <h1
              className={`text-xl tracking-tight whitespace-nowrap truncate ${
                isCasino
                  ? 'font-casino font-bold tracking-wide text-[#F3D574]'
                  : 'font-google-sans font-semibold text-[#1F2421]'
              }`}
            >
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`flex items-center gap-2 text-xs sm:text-sm tabular-nums ${
                isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
              }`}
            >
              <Coins className={`w-4 h-4 ${isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'}`} />
              <span className="font-semibold">Chips: {formatChips(bankroll)}</span>
              {activeBet > 0 && (
                <>
                  <span aria-hidden="true" className="opacity-50">
                    ·
                  </span>
                  <span className={isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'}>
                    Bet: {formatChips(activeBet)}
                  </span>
                </>
              )}
            </div>

            {canRebuy && (
              <button
                type="button"
                onClick={onRebuy}
                className={`h-9 px-3 text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  isCasino
                    ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] text-[#1C1008] font-semibold'
                    : 'rounded-lg bg-[#2D6A65] text-white font-medium'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Rebuy {formatChips(DEFAULT_CASINO_BANKROLL)}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={settings.muted ? 'Unmute sound' : 'Mute sound'}
              className={`w-9 h-9 border flex items-center justify-center transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7C665]'
                  : 'rounded-lg border-[#D8D1C6] bg-white hover:bg-[#FAF8F4] text-[#2A302B]'
              }`}
            >
              {settings.muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6">{children}</main>
    </div>
  );
}

interface PlayingCardTileProps {
  card?: PlayingCard;
  faceDown?: boolean;
  held?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

export function PlayingCardTile({
  card,
  faceDown = false,
  held = false,
  onClick,
  disabled = false,
}: PlayingCardTileProps) {
  const red = card ? isRedSuit(card.suit) : false;

  const content = faceDown || !card ? (
    <div className="w-full h-full rounded-md bg-[#FAF3E0] p-1.5 border border-[#C8A14B] shadow-md">
      <div className="w-full h-full rounded-sm bg-[#881337] border border-[#D4AF37] flex items-center justify-center">
        <div className="w-6 h-8 rotate-45 border border-[#F3D574]/80" />
      </div>
    </div>
  ) : (
    <div
      className={`w-full h-full rounded-md bg-[#FAF3E0] border-2 p-1.5 sm:p-2 flex flex-col justify-between shadow-md select-none ${
        held ? 'border-[#F3D574] ring-2 ring-[#F3D574]' : 'border-[#C8A14B]'
      } ${red ? 'text-[#991B1B]' : 'text-[#1C1008]'}`}
    >
      <div className="flex flex-col items-start leading-none">
        <span className="font-casino font-bold text-sm sm:text-base tabular-nums">
          {card.rank}
        </span>
        <span className="text-xs sm:text-sm">{card.suit}</span>
      </div>
      <div className="flex items-center justify-center text-2xl sm:text-3xl leading-none">
        {card.suit}
      </div>
      <div className="flex flex-col items-end leading-none rotate-180">
        <span className="font-casino font-bold text-sm sm:text-base tabular-nums">
          {card.rank}
        </span>
        <span className="text-xs sm:text-sm">{card.suit}</span>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="relative w-16 h-24 sm:w-20 sm:h-28 text-left transition-transform hover:-translate-y-1 cursor-pointer disabled:cursor-default disabled:hover:translate-y-0"
      >
        {content}
        {held && (
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-sm bg-[#F3D574] text-[#1C1008] text-[10px] font-bold tracking-wider border border-[#8C5E14] shadow-xs">
            HOLD
          </span>
        )}
      </button>
    );
  }

  return <div className="w-16 h-24 sm:w-20 sm:h-28">{content}</div>;
}
