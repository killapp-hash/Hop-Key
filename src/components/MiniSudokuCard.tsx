import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';
import { generateSudoku } from '../engine/sudokuEngine';
import { ArcadeTheme } from '../utils/arcadeSettings';

interface MiniSudokuCardProps {
  onOpenFullSudoku: () => void;
  theme?: ArcadeTheme;
  className?: string;
}

export function MiniSudokuCard({
  onOpenFullSudoku,
  theme = 'classic',
  className = '',
}: MiniSudokuCardProps) {
  const isCasino = theme === 'casino';
  const { puzzle, previewBoard, selectedIdx } = useMemo(() => {
    const generated = generateSudoku('easy');
    const board = [...generated.puzzle];
    // Fill a few cells so the preview looks like an active Sudoku screen
    let filled = 0;
    let focusIdx = 40;
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0 && filled < 9 && (i * 7) % 5 === 0) {
        board[i] = generated.solution[i];
        focusIdx = i;
        filled++;
      }
    }
    return {
      puzzle: generated.puzzle,
      previewBoard: board,
      selectedIdx: focusIdx,
    };
  }, []);

  const selectedRow = Math.floor(selectedIdx / 9);
  const selectedCol = selectedIdx % 9;
  const selectedBox = Math.floor(selectedRow / 3) * 3 + Math.floor(selectedCol / 3);

  return (
    <button
      type="button"
      onClick={onOpenFullSudoku}
      aria-label="Play Sudoku"
      className={`group relative rounded-none overflow-hidden text-left cursor-pointer block p-2.5 select-none ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 bg-[#2A1810] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] bg-[#F6F4EF] shadow-xs'
      } ${className}`}
    >
      {/* 9x9 Sudoku Screen Preview */}
      <div
        className={`w-full h-full grid grid-cols-9 border-[1.5px] ${
          isCasino
            ? 'border-[#3D2314] bg-[#F4EBD9]'
            : 'border-[#3C453F] bg-white'
        }`}
        aria-hidden="true"
      >
        {previewBoard.map((val, idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
          const isClue = puzzle[idx] !== 0;
          const isSelected = idx === selectedIdx;
          const inSameGroup = r === selectedRow || c === selectedCol || box === selectedBox;

          let bgClass = isCasino ? 'bg-[#FBF4E4]' : 'bg-white';
          if (isSelected) bgClass = isCasino ? 'bg-[#E5CE9A]' : 'bg-[#D3E5E1]';
          else if (inSameGroup) bgClass = isCasino ? 'bg-[#F0E3C8]' : 'bg-[#F5F2EB]';
          else if (isClue) bgClass = isCasino ? 'bg-[#F6ECDA]' : 'bg-[#FAF8F4]';

          const rightBorder =
            c === 8
              ? ''
              : c === 2 || c === 5
              ? isCasino
                ? 'border-r-[1.5px] border-r-[#3D2314]'
                : 'border-r-[1.5px] border-r-[#3C453F]'
              : isCasino
              ? 'border-r border-r-[#D4C29E]'
              : 'border-r border-r-[#DDD6CA]';
          const bottomBorder =
            r === 8
              ? ''
              : r === 2 || r === 5
              ? isCasino
                ? 'border-b-[1.5px] border-b-[#3D2314]'
                : 'border-b-[1.5px] border-b-[#3C453F]'
              : isCasino
              ? 'border-b border-b-[#D4C29E]'
              : 'border-b border-b-[#DDD6CA]';

          const textColor = isClue
            ? isCasino
              ? 'text-[#24140D] font-semibold'
              : 'text-[#1F2421] font-semibold'
            : isCasino
            ? 'text-[#8C5B12] font-semibold'
            : 'text-[#2D6A65] font-medium';

          return (
            <div
              key={idx}
              className={`flex items-center justify-center text-xs sm:text-sm leading-none tabular-nums ${bgClass} ${rightBorder} ${bottomBorder} ${textColor}`}
            >
              {val !== 0 ? val : ''}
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
          Sudoku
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
