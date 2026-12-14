import { ArrowRight } from 'lucide-react';
import { ArcadeTheme } from '../utils/arcadeSettings';

interface MiniWordfindCardProps {
  onOpenWordfind: () => void;
  theme?: ArcadeTheme;
  className?: string;
}

const PREVIEW_GRID = [
  ['P', 'L', 'A', 'Y', 'T', 'K', 'C', 'S'],
  ['I', 'Q', 'R', 'M', 'A', 'B', 'O', 'P'],
  ['X', 'G', 'A', 'M', 'E', 'Z', 'I', 'R'],
  ['E', 'F', 'U', 'N', 'W', 'V', 'N', 'I'],
  ['L', 'E', 'V', 'E', 'L', 'J', 'S', 'T'],
  ['B', 'O', 'N', 'U', 'S', 'D', 'H', 'E'],
  ['Q', 'U', 'E', 'S', 'T', 'P', 'K', 'M'],
  ['C', 'L', 'U', 'E', 'R', 'Y', 'W', 'N'],
];

function isHighlightedCell(r: number, c: number): 'play' | 'level' | 'coins' | null {
  // PLAY across row 0 cols 0..3
  if (r === 0 && c >= 0 && c <= 3) return 'play';
  // LEVEL across row 4 cols 0..4
  if (r === 4 && c >= 0 && c <= 4) return 'level';
  // COINS down col 6 rows 0..4
  if (c === 6 && r >= 0 && r <= 4) return 'coins';
  return null;
}

export function MiniWordfindCard({
  onOpenWordfind,
  theme = 'classic',
  className = '',
}: MiniWordfindCardProps) {
  const isCasino = theme === 'casino';

  return (
    <button
      type="button"
      onClick={onOpenWordfind}
      aria-label="Play Wordfind"
      className={`group relative rounded-none overflow-hidden text-left cursor-pointer block p-2.5 select-none ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 bg-[#2A1810] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] bg-[#F6F4EF] shadow-xs'
      } ${className}`}
    >
      {/* 8x8 Wordfind Preview Grid */}
      <div
        className={`w-full h-full grid grid-cols-8 border-[1.5px] p-1 ${
          isCasino
            ? 'border-[#3D2314] bg-[#FBF4E4]'
            : 'border-[#3C453F] bg-white'
        }`}
        aria-hidden="true"
      >
        {PREVIEW_GRID.map((row, r) =>
          row.map((letter, c) => {
            const hl = isHighlightedCell(r, c);
            let cellStyle = isCasino ? 'text-[#3D2314]' : 'text-[#2B332E]';
            if (hl === 'play') {
              cellStyle = isCasino
                ? 'bg-[#E5CE9A] text-[#1F120A] font-bold'
                : 'bg-[#CDE3DF] text-[#153935] font-bold';
            } else if (hl === 'level') {
              cellStyle = isCasino
                ? 'bg-[#D5E6C4] text-[#143018] font-bold'
                : 'bg-[#E5ECFA] text-[#1E3A6D] font-bold';
            } else if (hl === 'coins') {
              cellStyle = isCasino
                ? 'bg-[#F3D5B5] text-[#4E230B] font-bold'
                : 'bg-[#FCE8D5] text-[#69320C] font-bold';
            }

            return (
              <div
                key={`${r}-${c}`}
                className={`flex items-center justify-center text-[11px] sm:text-xs font-semibold leading-none rounded-[2px] ${cellStyle}`}
              >
                {letter}
              </div>
            );
          })
        )}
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
          Wordfind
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
