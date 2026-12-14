import { ArrowRight } from 'lucide-react';
import { ArcadeTheme } from '../utils/arcadeSettings';

interface MiniTicTacToeCardProps {
  onOpenTicTacToe: () => void;
  theme?: ArcadeTheme;
  className?: string;
}

const PREVIEW_CELLS: ('X' | 'O' | null)[] = [
  'X', null, 'O',
  null, 'X', 'O',
  null, null, 'X',
];

export function MiniTicTacToeCard({
  onOpenTicTacToe,
  theme = 'classic',
  className = '',
}: MiniTicTacToeCardProps) {
  const isCasino = theme === 'casino';

  return (
    <button
      type="button"
      onClick={onOpenTicTacToe}
      aria-label="Play Tic Tac Toe"
      className={`group relative rounded-none overflow-hidden text-left cursor-pointer block p-2.5 select-none ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 bg-[#2A1810] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] bg-[#F6F4EF] shadow-xs'
      } ${className}`}
    >
      {/* 3x3 Tic Tac Toe Board Preview */}
      <div
        className={`w-full h-full grid grid-cols-3 grid-rows-3 border-[1.5px] ${
          isCasino
            ? 'border-[#3D2314] bg-[#3D2314] gap-[1.5px]'
            : 'border-[#3C453F] bg-[#3C453F] gap-[1.5px]'
        }`}
        aria-hidden="true"
      >
        {PREVIEW_CELLS.map((val, idx) => {
          const isWinCell = idx === 0 || idx === 4 || idx === 8;
          const cellBg = isWinCell
            ? isCasino
              ? 'bg-[#E5CE9A]'
              : 'bg-[#D3E5E1]'
            : isCasino
            ? 'bg-[#FBF4E4]'
            : 'bg-white';

          return (
            <div
              key={idx}
              className={`flex items-center justify-center ${cellBg}`}
            >
              {val === 'X' && (
                <span
                  className={`text-2xl sm:text-3xl font-extrabold leading-none ${
                    isCasino ? 'text-[#8C1D18]' : 'text-[#2D6A65]'
                  }`}
                >
                  X
                </span>
              )}
              {val === 'O' && (
                <span
                  className={`text-2xl sm:text-3xl font-extrabold leading-none ${
                    isCasino ? 'text-[#B57B14]' : 'text-[#C25E28]'
                  }`}
                >
                  O
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div
        className={`absolute inset-0 pointer-events-none ${
          isCasino
            ? 'bg-gradient-to-t from-[#140A06]/85 via-transparent to-transparent'
            : 'bg-gradient-to-t from-slate-950/65 via-transparent to-transparent'
        }`}
      />

      <div className="absolute inset-x-0 bottom-0 px-3.5 py-2.5 flex items-end justify-between gap-2">
        <span
          className={`text-xs sm:text-sm leading-tight whitespace-nowrap ${
            isCasino
              ? 'font-casino font-bold tracking-wide text-[#FAF3E0]'
              : 'font-google-sans font-medium text-white'
          }`}
        >
          Tic Tac Toe
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
            isCasino
              ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] group-hover:from-[#F2D57B] group-hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60 shadow-sm'
              : 'rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white font-medium'
          }`}
        >
          <span>Play</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </button>
  );
}
