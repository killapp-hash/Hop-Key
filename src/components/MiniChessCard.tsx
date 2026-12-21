import { ArrowRight } from 'lucide-react';
import { ChessPiece } from '../engine/chessEngine';
import { ArcadeTheme } from '../utils/arcadeSettings';
import { ChessPieceIcon } from './ChessPieceIcon';

interface MiniChessCardProps {
  onOpenChess: () => void;
  theme?: ArcadeTheme;
  className?: string;
}

// Crisp 4x4 mid-game corner preview showcasing light/dark squares and crisp Staunton pieces
const PREVIEW_GRID: (ChessPiece | null)[][] = [
  [{ color: 'b', type: 'r' }, null, { color: 'b', type: 'k' }, null],
  [null, { color: 'b', type: 'q' }, null, { color: 'b', type: 'p' }],
  [{ color: 'w', type: 'p' }, null, { color: 'w', type: 'n' }, null],
  [null, { color: 'w', type: 'q' }, null, { color: 'w', type: 'k' }],
];

export function MiniChessCard({
  onOpenChess,
  theme = 'classic',
  className = '',
}: MiniChessCardProps) {
  const isCasino = theme === 'casino';

  return (
    <button
      type="button"
      onClick={onOpenChess}
      aria-label="Play Chess"
      className={`group relative rounded-none overflow-hidden text-left cursor-pointer block p-2.5 select-none ${
        isCasino
          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 bg-[#2A1810] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
          : 'border border-[#DDD6CA] bg-[#F6F4EF] shadow-xs'
      } ${className}`}
    >
      {/* 4x4 Chess Board Preview */}
      <div
        className={`w-full h-full grid grid-cols-4 grid-rows-4 border-[1.5px] ${
          isCasino ? 'border-[#3D2314]' : 'border-[#3C453F]'
        }`}
        aria-hidden="true"
      >
        {PREVIEW_GRID.flatMap((row, r) =>
          row.map((piece, c) => {
            const isLight = (r + c) % 2 === 0;
            const bg = isCasino
              ? isLight
                ? 'bg-[#EFE0BF]'
                : 'bg-[#5B3620]'
              : isLight
              ? 'bg-[#F0ECE2]'
              : 'bg-[#5E7C76]';
            return (
              <div
                key={`${r}-${c}`}
                className={`flex items-center justify-center p-0.5 ${bg}`}
              >
                {piece && (
                  <ChessPieceIcon
                    color={piece.color}
                    type={piece.type}
                    className="w-[88%] h-[88%]"
                  />
                )}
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
          Chess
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
