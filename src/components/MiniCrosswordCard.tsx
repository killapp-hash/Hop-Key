import { ArrowRight } from 'lucide-react';
import { getCrosswordPuzzle } from '../engine/crosswordEngine';
import { ArcadeTheme } from '../utils/arcadeSettings';

interface MiniCrosswordCardProps {
  onOpenCrossword: () => void;
  theme?: ArcadeTheme;
  className?: string;
}

const PREVIEW_PUZZLE = getCrosswordPuzzle('arcade-parlor');
const PREVIEW_HIGHLIGHT_ROW = 2; // SHARE

export function MiniCrosswordCard({
  onOpenCrossword,
  theme = 'classic',
  className = '',
}: MiniCrosswordCardProps) {
  const isCasino = theme === 'casino';

  return (
    <button
      type="button"
      onClick={onOpenCrossword}
      aria-label="Play Crossword"
      className={`group relative rounded-none overflow-hidden text-left cursor-pointer block p-2.5 select-none ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 bg-[#2A1810] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] bg-[#F6F4EF] shadow-xs'
      } ${className}`}
    >
      {/* 9x9 Crossword Preview Grid */}
      <div
        className={`w-full h-full grid grid-cols-9 border-[1.5px] ${
          isCasino
            ? 'border-[#3D2314] bg-[#24140D]'
            : 'border-[#272B28] bg-[#272B28]'
        }`}
        aria-hidden="true"
      >
        {PREVIEW_PUZZLE.solution.map((rowStr, r) =>
          rowStr.split('').map((ch, c) => {
            const isBlock = ch === '#';
            const num = PREVIEW_PUZZLE.cellNumbers[r][c];
            const isHighlightedRow = r === PREVIEW_HIGHLIGHT_ROW && c <= 4;
            const isFocusCell = r === PREVIEW_HIGHLIGHT_ROW && c === 3;
            const showLetter =
              !isBlock && (r === 0 || (r === 2 && c <= 3) || (c === 0 && r <= 3) || r === 4);

            if (isBlock) {
              return (
                <div
                  key={`${r}-${c}`}
                  className={
                    isCasino
                      ? 'bg-[#1D110A] border border-[#3D2314]/60'
                      : 'bg-[#222724] border border-[#333A35]/60'
                  }
                />
              );
            }

            let cellBg = isCasino ? 'bg-[#FBF4E4]' : 'bg-white';
            if (isFocusCell) cellBg = isCasino ? 'bg-[#E5CE9A]' : 'bg-[#CDE3DF]';
            else if (isHighlightedRow) cellBg = isCasino ? 'bg-[#F0E3C8]' : 'bg-[#ECF4F2]';

            return (
              <div
                key={`${r}-${c}`}
                className={`relative flex items-center justify-center border-[0.5px] ${
                  isCasino ? 'border-[#CBB68E]' : 'border-[#D4CEC2]'
                } ${cellBg}`}
              >
                {num > 0 && (
                  <span
                    className={`absolute top-[1px] left-[2px] text-[7px] sm:text-[8px] leading-none font-semibold ${
                      isCasino ? 'text-[#6A4A23]' : 'text-[#5A655E]'
                    }`}
                  >
                    {num}
                  </span>
                )}
                <span
                  className={`text-[10px] sm:text-xs font-bold leading-none ${
                    isCasino ? 'text-[#24140D]' : 'text-[#1F2421]'
                  }`}
                >
                  {showLetter ? ch : ''}
                </span>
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
          Crossword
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
