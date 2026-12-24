import { ArrowRight, Coins, RotateCcw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { DEFAULT_CASINO_BANKROLL, formatChips } from '../engine/casinoBankroll';
import { getPocketColor, WHEEL_NUMBERS } from '../engine/rouletteEngine';
import { ArcadeTheme } from '../utils/arcadeSettings';

export type CasinoGameId =
  | 'ROULETTE'
  | 'BLACKJACK'
  | 'SLOTS'
  | 'CRAPS'
  | 'POKER'
  | 'BACCARAT';

interface CasinoHubGridProps {
  theme: ArcadeTheme;
  animated: boolean;
  bankroll: number;
  onRebuy: () => void;
  onSelectGame: (game: CasinoGameId) => void;
}

function RouletteThumbnail({ animated }: { animated: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const elapsedSec = animated ? (now - start) / 1000 : 0;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const w = 280;
        const h = 160;
        const cx = w / 2;
        const cy = h / 2;

        ctx.fillStyle = '#093422';
        ctx.fillRect(0, 0, w, h);

        ctx.beginPath();
        ctx.arc(cx, cy, 66, 0, Math.PI * 2);
        ctx.fillStyle = '#3B1A0E';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#C8A14B';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, 58, 0, Math.PI * 2);
        ctx.fillStyle = '#1C0D07';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#D4AF37';
        ctx.stroke();

        const wheelAngle = elapsedSec * 0.45;
        const slice = (Math.PI * 2) / WHEEL_NUMBERS.length;
        for (let i = 0; i < WHEEL_NUMBERS.length; i++) {
          const pocketColor = getPocketColor(WHEEL_NUMBERS[i]);
          const a0 = wheelAngle + i * slice - slice / 2;
          const a1 = a0 + slice;

          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a0) * 26, cy + Math.sin(a0) * 26);
          ctx.arc(cx, cy, 52, a0, a1);
          ctx.lineTo(cx + Math.cos(a1) * 26, cy + Math.sin(a1) * 26);
          ctx.arc(cx, cy, 26, a1, a0, true);
          ctx.closePath();

          ctx.fillStyle =
            pocketColor === 'green'
              ? '#0F6B3E'
              : pocketColor === 'red'
              ? '#991B1B'
              : '#111827';
          ctx.fill();
          ctx.strokeStyle = '#D4AF37';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }

        const ballAngle = -elapsedSec * 1.4;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ballAngle) * 55, cy + Math.sin(ballAngle) * 55, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#FAF3E0';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, Math.PI * 2);
        ctx.fillStyle = '#4A2111';
        ctx.fill();
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(wheelAngle);
        ctx.strokeStyle = '#E7C665';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-17, 0);
        ctx.lineTo(17, 0);
        ctx.moveTo(0, -17);
        ctx.lineTo(0, 17);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#F3D574';
        ctx.fill();
        ctx.restore();
      }
      if (animated) rafId = requestAnimationFrame(render);
    };

    if (animated) {
      rafId = requestAnimationFrame(render);
      return () => cancelAnimationFrame(rafId);
    }
    render(start);
    return undefined;
  }, [animated]);

  return <canvas ref={canvasRef} width={280} height={160} className="w-full h-full block" />;
}

function BlackjackThumbnail() {
  return (
    <svg viewBox="0 0 280 160" className="w-full h-full block" aria-hidden="true">
      <rect width="280" height="160" fill="#093422" />
      <path d="M24 20 Q140 120 256 20" fill="none" stroke="#D4AF37" strokeWidth="1.2" opacity="0.55" />
      <g transform="translate(82, 26) rotate(-10 30 45)">
        <rect width="60" height="90" rx="5" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.5" />
        <text x="8" y="19" fill="#1C1008" fontSize="14" fontWeight="800" fontFamily="Playfair Display, serif">A</text>
        <text x="9" y="31" fill="#1C1008" fontSize="11">♠</text>
        <text x="30" y="57" textAnchor="middle" fill="#1C1008" fontSize="30">♠</text>
      </g>
      <g transform="translate(132, 24) rotate(10 30 45)">
        <rect width="60" height="90" rx="5" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.5" />
        <text x="8" y="19" fill="#991B1B" fontSize="14" fontWeight="800" fontFamily="Playfair Display, serif">K</text>
        <text x="9" y="31" fill="#991B1B" fontSize="11">♥</text>
        <text x="30" y="57" textAnchor="middle" fill="#991B1B" fontSize="28">♥</text>
      </g>
    </svg>
  );
}

function SlotsThumbnail() {
  return (
    <svg viewBox="0 0 280 160" className="w-full h-full block" aria-hidden="true">
      <rect width="280" height="160" fill="#2A120A" />
      <path d="M214 96 L232 96 L232 42" fill="none" stroke="#D4AF37" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="232" cy="34" r="9" fill="#B91C1C" stroke="#F3D574" strokeWidth="1.8" />
      <rect x="46" y="22" width="170" height="114" rx="6" fill="#3B1A0E" stroke="#C8A14B" strokeWidth="2.5" />
      <rect x="60" y="30" width="142" height="18" rx="3" fill="#991B1B" stroke="#F3D574" strokeWidth="1" />
      <text x="131" y="43" textAnchor="middle" fill="#F3D574" fontSize="10" fontWeight="700" fontFamily="Playfair Display, serif" letterSpacing="2">
        JACKPOT
      </text>
      <rect x="58" y="56" width="146" height="58" rx="3" fill="#1C1008" stroke="#D4AF37" strokeWidth="1.6" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={65 + i * 46} y="62" width="39" height="46" rx="2" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1" />
          <text
            x={84.5 + i * 46}
            y="95"
            textAnchor="middle"
            fill={i === 1 ? '#991B1B' : '#B45309'}
            fontSize="30"
            fontWeight="800"
            fontFamily="Playfair Display, serif"
          >
            7
          </text>
        </g>
      ))}
    </svg>
  );
}

function CrapsThumbnail() {
  return (
    <svg viewBox="0 0 280 160" className="w-full h-full block" aria-hidden="true">
      <rect width="280" height="160" fill="#093422" />
      <rect x="20" y="20" width="240" height="120" rx="6" fill="none" stroke="#D4AF37" strokeWidth="1.5" opacity="0.65" />
      <text x="140" y="42" textAnchor="middle" fill="#F3D574" fontSize="11" fontWeight="700" fontFamily="Playfair Display, serif" letterSpacing="3">
        PASS LINE
      </text>
      <g transform="translate(82, 58) rotate(-14 24 24)">
        <rect width="48" height="48" rx="8" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="2" />
        <circle cx="13" cy="13" r="3.8" fill="#1C1008" />
        <circle cx="35" cy="13" r="3.8" fill="#1C1008" />
        <circle cx="24" cy="24" r="4" fill="#991B1B" />
        <circle cx="13" cy="35" r="3.8" fill="#1C1008" />
        <circle cx="35" cy="35" r="3.8" fill="#1C1008" />
      </g>
      <g transform="translate(148, 60) rotate(12 24 24)">
        <rect width="48" height="48" rx="8" fill="#991B1B" stroke="#F3D574" strokeWidth="1.8" />
        <circle cx="13" cy="12" r="3.6" fill="#FAF3E0" />
        <circle cx="13" cy="24" r="3.6" fill="#FAF3E0" />
        <circle cx="13" cy="36" r="3.6" fill="#FAF3E0" />
        <circle cx="35" cy="12" r="3.6" fill="#FAF3E0" />
        <circle cx="35" cy="24" r="3.6" fill="#FAF3E0" />
        <circle cx="35" cy="36" r="3.6" fill="#FAF3E0" />
      </g>
    </svg>
  );
}

function VideoPokerThumbnail() {
  const hand = [
    { rank: '10', suit: '♠', red: false },
    { rank: 'J', suit: '♠', red: false },
    { rank: 'Q', suit: '♠', red: false },
    { rank: 'K', suit: '♠', red: false },
    { rank: 'A', suit: '♠', red: false },
  ];
  return (
    <svg viewBox="0 0 280 160" className="w-full h-full block" aria-hidden="true">
      <rect width="280" height="160" fill="#1E1432" />
      <rect x="14" y="14" width="252" height="132" rx="4" fill="none" stroke="#D4AF37" strokeWidth="1.3" opacity="0.55" />
      {hand.map((c, idx) => (
        <g key={c.rank} transform={`translate(${24 + idx * 48}, 36)`}>
          <rect width="42" height="66" rx="4" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.4" />
          <text x="6" y="16" fill="#1C1008" fontSize="11" fontWeight="800" fontFamily="Playfair Display, serif">
            {c.rank}
          </text>
          <text x="21" y="47" textAnchor="middle" fill="#1C1008" fontSize="22">
            {c.suit}
          </text>
        </g>
      ))}
    </svg>
  );
}

function BaccaratThumbnail() {
  return (
    <svg viewBox="0 0 280 160" className="w-full h-full block" aria-hidden="true">
      <rect width="280" height="160" fill="#093422" />
      <rect x="20" y="20" width="240" height="34" rx="4" fill="rgba(7,38,26,0.65)" stroke="#D4AF37" strokeWidth="1.3" />
      <line x1="100" y1="20" x2="100" y2="54" stroke="#D4AF37" strokeWidth="1" />
      <line x1="180" y1="20" x2="180" y2="54" stroke="#D4AF37" strokeWidth="1" />
      <text x="60" y="41" textAnchor="middle" fill="#FAF3E0" fontSize="9.5" fontWeight="700" fontFamily="Playfair Display, serif">PLAYER</text>
      <text x="140" y="41" textAnchor="middle" fill="#F3D574" fontSize="9.5" fontWeight="700" fontFamily="Playfair Display, serif">TIE</text>
      <text x="220" y="41" textAnchor="middle" fill="#FAF3E0" fontSize="9.5" fontWeight="700" fontFamily="Playfair Display, serif">BANKER</text>

      <g transform="translate(64, 68) rotate(-6 26 32)">
        <rect width="50" height="66" rx="4" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.4" />
        <text x="7" y="17" fill="#991B1B" fontSize="12" fontWeight="800" fontFamily="Playfair Display, serif">9</text>
        <text x="25" y="46" textAnchor="middle" fill="#991B1B" fontSize="22">♦</text>
      </g>
      <g transform="translate(158, 68) rotate(6 26 32)">
        <rect width="50" height="66" rx="4" fill="#FAF3E0" stroke="#C8A14B" strokeWidth="1.4" />
        <text x="7" y="17" fill="#1C1008" fontSize="12" fontWeight="800" fontFamily="Playfair Display, serif">8</text>
        <text x="25" y="46" textAnchor="middle" fill="#1C1008" fontSize="22">♣</text>
      </g>
    </svg>
  );
}

const CASINO_CARDS: {
  id: CasinoGameId;
  title: string;
  subtitle: string;
}[] = [
  { id: 'ROULETTE', title: 'Roulette', subtitle: 'European 0–36 · Pays 35:1' },
  { id: 'BLACKJACK', title: 'Blackjack', subtitle: 'Beat the Dealer · Pays 3:2' },
  { id: 'SLOTS', title: '7-7-7 Slots', subtitle: '3-Reel Jackpot · Up to 50x' },
  { id: 'CRAPS', title: 'Craps', subtitle: 'Pass Line & Field · Pays 4:1' },
  { id: 'POKER', title: 'Video Poker', subtitle: 'Jacks or Better · Up to 250x' },
  { id: 'BACCARAT', title: 'Baccarat', subtitle: 'Player / Banker · Tie 8:1' },
];

export function CasinoHubGrid({
  theme,
  animated,
  bankroll,
  onRebuy,
  onSelectGame,
}: CasinoHubGridProps) {
  const isCasino = theme === 'casino';

  const renderPreview = (id: CasinoGameId) => {
    switch (id) {
      case 'ROULETTE':
        return <RouletteThumbnail animated={animated} />;
      case 'BLACKJACK':
        return <BlackjackThumbnail />;
      case 'SLOTS':
        return <SlotsThumbnail />;
      case 'CRAPS':
        return <CrapsThumbnail />;
      case 'POKER':
        return <VideoPokerThumbnail />;
      case 'BACCARAT':
        return <BaccaratThumbnail />;
    }
  };

  return (
    <div
      className={`relative z-10 w-full max-w-5xl flex flex-col gap-5 p-5 sm:p-6 ${
        isCasino
          ? 'border border-[#C8A14B]/50 bg-[#07261A]/80 backdrop-blur-[2px] shadow-[0_24px_60px_rgba(0,0,0,0.58)]'
          : 'border border-[#DDD6CA] bg-white/90 rounded-2xl shadow-sm'
      }`}
    >
      {/* Casino Floor Header Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 pb-3 border-b ${
          isCasino ? 'border-[#C8A14B]/40' : 'border-[#E6E0D6]'
        }`}
      >
        <div className="flex flex-col gap-0.5">
          <h1
            className={`text-xl sm:text-2xl ${
              isCasino
                ? 'font-casino font-bold tracking-wide text-[#F3D574]'
                : 'font-google-sans font-semibold text-[#1F2421]'
            }`}
          >
            Casino Parlour
          </h1>
          <p className={`text-xs ${isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'}`}>
            Six classic table &amp; floor games sharing one chip bankroll
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`flex items-center gap-2 text-sm tabular-nums ${
              isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
            }`}
          >
            <Coins className={`w-4 h-4 ${isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'}`} />
            <span className="font-semibold">Chips: {formatChips(bankroll)}</span>
          </div>

          {bankroll < 5 && (
            <button
              type="button"
              onClick={onRebuy}
              className={`h-8 px-3 text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                isCasino
                  ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] text-[#1C1008] font-semibold'
                  : 'rounded-lg bg-[#2D6A65] text-white font-medium'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rebuy {formatChips(DEFAULT_CASINO_BANKROLL)}</span>
            </button>
          )}
        </div>
      </div>

      {/* 6 Casino Games Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {CASINO_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectGame(card.id)}
            aria-label={`Play ${card.title}`}
            className={`group relative overflow-hidden text-left cursor-pointer flex flex-col transition-transform duration-150 hover:-translate-y-0.5 ${
              isCasino
                ? 'rounded-none border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/30 bg-[#1A0F0A] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
                : 'rounded-xl border border-[#DDD6CA] bg-white shadow-xs'
            }`}
          >
            <div className="relative w-full aspect-[7/4] overflow-hidden bg-[#093422]">
              {renderPreview(card.id)}
              <div
                className={`absolute inset-0 pointer-events-none ${
                  isCasino
                    ? 'bg-gradient-to-t from-[#140A06]/75 via-transparent to-transparent'
                    : 'bg-gradient-to-t from-slate-950/55 via-transparent to-transparent'
                }`}
              />
            </div>

            <div
              className={`px-4 py-3 flex items-center justify-between gap-3 ${
                isCasino ? 'bg-[#1A0F0A]' : 'bg-white'
              }`}
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  className={`text-sm sm:text-base leading-tight truncate ${
                    isCasino
                      ? 'font-casino font-bold tracking-wide text-[#FAF3E0]'
                      : 'font-google-sans font-semibold text-[#1F2421]'
                  }`}
                >
                  {card.title}
                </span>
                <span
                  className={`text-[11px] tabular-nums truncate ${
                    isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'
                  }`}
                >
                  {card.subtitle}
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  isCasino
                    ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] group-hover:from-[#F2D57B] group-hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60 shadow-sm'
                    : 'rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white font-medium'
                }`}
              >
                <span>Play</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
