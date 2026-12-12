import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';
import { generateSudoku } from '../engine/sudokuEngine';

interface MiniSudokuCardProps {
  onOpenFullSudoku: () => void;
  className?: string;
}

export function MiniSudokuCard({ onOpenFullSudoku, className = '' }: MiniSudokuCardProps) {
  const { puzzle, previewBoard, selectedIdx } = useMemo(() => {
    const generated = generateSudoku('easy');
    const board = [...generated.puzzle];
    // Fill a few cells in pine green so the preview looks like an active Sudoku screen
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

  const selectedValue = previewBoard[selectedIdx];
  const selectedRow = Math.floor(selectedIdx / 9);
  const selectedCol = selectedIdx % 9;
  const selectedBox = Math.floor(selectedRow / 3) * 3 + Math.floor(selectedCol / 3);

  return (
    <button
      type="button"
      onClick={onOpenFullSudoku}
      aria-label="Play Sudoku"
      className={`group relative rounded-none overflow-hidden border border-[#DDD6CA] bg-[#F6F4EF] text-left shadow-xs cursor-pointer block p-2.5 select-none ${className}`}
    >
      {/* 9x9 Sudoku Screen Preview */}
      <div
        className="w-full h-full grid grid-cols-9 border-[1.5px] border-[#3C453F] bg-white"
        aria-hidden="true"
      >
        {previewBoard.map((val, idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
          const isClue = puzzle[idx] !== 0;
          const isSelected = idx === selectedIdx;
          const inSameGroup = r === selectedRow || c === selectedCol || box === selectedBox;
          const sameNumber = selectedValue !== 0 && val === selectedValue && !isSelected;

          let bgClass = 'bg-white';
          if (isSelected) bgClass = 'bg-[#D3E5E1]';
          else if (sameNumber) bgClass = 'bg-[#E5EFEA]';
          else if (inSameGroup) bgClass = 'bg-[#F5F2EB]';
          else if (isClue) bgClass = 'bg-[#FAF8F4]';

          const rightBorder =
            c === 8
              ? ''
              : c === 2 || c === 5
              ? 'border-r-[1.5px] border-r-[#3C453F]'
              : 'border-r border-r-[#DDD6CA]';
          const bottomBorder =
            r === 8
              ? ''
              : r === 2 || r === 5
              ? 'border-b-[1.5px] border-b-[#3C453F]'
              : 'border-b border-b-[#DDD6CA]';

          const textColor = isClue
            ? 'text-[#1F2421] font-semibold'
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

      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent pointer-events-none" />

      <div className="absolute inset-x-0 bottom-0 px-3.5 py-2.5 flex items-end justify-between gap-2">
        <span className="font-google-sans font-medium text-xs sm:text-sm text-white leading-tight whitespace-nowrap">
          Sudoku
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white text-[11px] font-medium transition-colors whitespace-nowrap shrink-0">
          <span>Play</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </button>
  );
}
