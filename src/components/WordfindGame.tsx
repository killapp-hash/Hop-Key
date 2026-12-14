import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
} from 'lucide-react';
import { PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  generateWordfind,
  getSnappedLineCells,
  WORDFIND_THEMES,
  WordfindDifficulty,
  WordfindPuzzle,
} from '../engine/wordfindEngine';
import { loadArcadeSettings } from '../utils/arcadeSettings';

interface WordfindGameProps {
  onBackToArcade: () => void;
}

const SOLVED_COUNT_KEY = 'the_arcade_wordfind_solved_v1';

const DIFFICULTIES: { id: WordfindDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy (10×10)' },
  { id: 'classic', label: 'Classic (12×12)' },
  { id: 'challenge', label: 'Challenge (14×14)' },
];

const FOUND_PALETTE_CLASSIC = [
  'bg-emerald-200 text-emerald-950',
  'bg-sky-200 text-sky-950',
  'bg-amber-200 text-amber-950',
  'bg-rose-200 text-rose-950',
  'bg-violet-200 text-violet-950',
  'bg-teal-200 text-teal-950',
];

const FOUND_PALETTE_CASINO = [
  'bg-[#E5CE9A] text-[#1F120A]',
  'bg-[#C8E4C0] text-[#102C14]',
  'bg-[#F3D2B2] text-[#3F1D08]',
  'bg-[#D2E2F3] text-[#11243E]',
  'bg-[#E6D4EF] text-[#2F163C]',
  'bg-[#F2C7C7] text-[#3E1212]',
];

function loadSolvedCount(): number {
  try {
    const raw = localStorage.getItem(SOLVED_COUNT_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveSolvedCount(count: number) {
  try {
    localStorage.setItem(SOLVED_COUNT_KEY, String(count));
  } catch {
    // Ignore storage quota errors
  }
}

export function WordfindGame({ onBackToArcade }: WordfindGameProps) {
  const [arcadeSettings] = useState(() => loadArcadeSettings());
  const isCasino = arcadeSettings.theme === 'casino';

  const [themeId, setThemeId] = useState<string>(WORDFIND_THEMES[0].id);
  const [difficulty, setDifficulty] = useState<WordfindDifficulty>('easy');
  const [puzzle, setPuzzle] = useState<WordfindPuzzle>(() =>
    generateWordfind(WORDFIND_THEMES[0].id, 'easy')
  );
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [dragStart, setDragStart] = useState<{ row: number; col: number } | null>(null);
  const [dragEnd, setDragEnd] = useState<{ row: number; col: number } | null>(null);
  const [tapAnchor, setTapAnchor] = useState<{ row: number; col: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hintInfo, setHintInfo] = useState<{
    word: string;
    row: number;
    col: number;
    directionLabel: string;
  } | null>(null);
  const [solvedCount, setSolvedCount] = useState<number>(() => loadSolvedCount());
  const solvedRecordedRef = useRef(false);

  useEffect(() => {
    sfx.muted = arcadeSettings.muted;
  }, [arcadeSettings.muted]);

  const startNewPuzzle = useCallback(
    (nextTheme: string, nextDiff: WordfindDifficulty) => {
      setThemeId(nextTheme);
      setDifficulty(nextDiff);
      setPuzzle(generateWordfind(nextTheme, nextDiff));
      setFoundWords([]);
      setDragStart(null);
      setDragEnd(null);
      setTapAnchor(null);
      setIsDragging(false);
      setHintInfo(null);
      solvedRecordedRef.current = false;
    },
    []
  );

  const isVictory =
    puzzle.placements.length > 0 && foundWords.length === puzzle.placements.length;

  useEffect(() => {
    if (isVictory && !solvedRecordedRef.current) {
      solvedRecordedRef.current = true;
      sfx.levelClear();
      setSolvedCount((prev) => {
        const next = prev + 1;
        saveSolvedCount(next);
        return next;
      });
    }
  }, [isVictory]);

  const activeSelectionCells = useMemo(() => {
    if (dragStart && dragEnd) {
      return getSnappedLineCells(
        dragStart.row,
        dragStart.col,
        dragEnd.row,
        dragEnd.col,
        puzzle.size
      );
    }
    if (tapAnchor) {
      return [tapAnchor];
    }
    return [];
  }, [dragStart, dragEnd, tapAnchor, puzzle.size]);

  const activeSelectionSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of activeSelectionCells) {
      set.add(`${c.row}-${c.col}`);
    }
    return set;
  }, [activeSelectionCells]);

  const foundCellColorMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const placement of puzzle.placements) {
      if (!foundWords.includes(placement.word)) continue;
      for (const cell of placement.cells) {
        map.set(`${cell.row}-${cell.col}`, placement.colorIndex);
      }
    }
    return map;
  }, [puzzle.placements, foundWords]);

  const tryCommitSelection = useCallback(
    (cells: { row: number; col: number }[]) => {
      if (cells.length < 2) return false;
      const forward = cells.map((c) => puzzle.grid[c.row][c.col]).join('');
      const backward = [...forward].reverse().join('');

      const match = puzzle.placements.find((p) => {
        if (foundWords.includes(p.word)) return false;
        return p.word === forward || p.word === backward;
      });

      if (match) {
        sfx.coin();
        setFoundWords((prev) => [...prev, match.word]);
        setHintInfo((prev) => (prev?.word === match.word ? null : prev));
        return true;
      }
      return false;
    },
    [puzzle, foundWords]
  );

  const handleCellPointerDown = (row: number, col: number, e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ row, col });
    setDragEnd({ row, col });
  };

  const updatePointerTarget = useCallback((clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    const cellEl = el?.closest('[data-wf-row][data-wf-col]') as HTMLElement | null;
    if (!cellEl) return;
    const r = Number(cellEl.dataset.wfRow);
    const c = Number(cellEl.dataset.wfCol);
    if (Number.isInteger(r) && Number.isInteger(c)) {
      setDragEnd((prev) => (prev?.row === r && prev?.col === c ? prev : { row: r, col: c }));
    }
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const onPointerMove = (e: PointerEvent) => {
      updatePointerTarget(e.clientX, e.clientY);
    };

    const onPointerUp = () => {
      setIsDragging(false);
      if (dragStart && dragEnd) {
        const sameCell = dragStart.row === dragEnd.row && dragStart.col === dragEnd.col;
        if (sameCell) {
          // Tap-to-tap support: tap start cell, then tap end cell!
          if (!tapAnchor) {
            setTapAnchor(dragStart);
          } else if (tapAnchor.row === dragStart.row && tapAnchor.col === dragStart.col) {
            setTapAnchor(null);
          } else {
            const cells = getSnappedLineCells(
              tapAnchor.row,
              tapAnchor.col,
              dragStart.row,
              dragStart.col,
              puzzle.size
            );
            tryCommitSelection(cells);
            setTapAnchor(null);
          }
        } else {
          const cells = getSnappedLineCells(
            dragStart.row,
            dragStart.col,
            dragEnd.row,
            dragEnd.col,
            puzzle.size
          );
          tryCommitSelection(cells);
          setTapAnchor(null);
        }
      }
      setDragStart(null);
      setDragEnd(null);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [isDragging, dragStart, dragEnd, tapAnchor, puzzle.size, tryCommitSelection, updatePointerTarget]);

  const handleHint = () => {
    if (isVictory) return;
    const remaining = puzzle.placements.filter((p) => !foundWords.includes(p.word));
    if (remaining.length === 0) return;
    const target = remaining[0];
    setHintInfo({
      word: target.word,
      row: target.row,
      col: target.col,
      directionLabel: target.directionLabel,
    });
    sfx.coin();
  };

  const activeWordPreview = activeSelectionCells
    .map((c) => puzzle.grid[c.row][c.col])
    .join('');

  const pageClass = isCasino
    ? 'min-h-screen bg-[#0B3B28] text-[#FAF3E0] flex flex-col font-google-sans'
    : 'min-h-screen bg-[#F6F4EF] text-[#1F2421] flex flex-col font-google-sans';

  const headerClass = isCasino
    ? 'border-b border-[#C8A14B]/55 bg-[#080603]/95'
    : 'border-b border-[#E3DDD3] bg-[#F6F4EF]';

  const palette = isCasino ? FOUND_PALETTE_CASINO : FOUND_PALETTE_CLASSIC;

  return (
    <div className={pageClass}>
      <header className={headerClass}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToArcade}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/60 bg-[#28160F] hover:bg-[#351D13] text-[#F3D574]'
                  : 'rounded-lg border-[#D8D1C6] bg-white hover:bg-[#EFECE6] text-[#2A302B]'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Games</span>
            </button>
            <h1
              className={`text-base sm:text-lg truncate ${
                isCasino
                  ? 'font-casino font-bold tracking-wide text-[#F3D574]'
                  : 'font-google-sans font-semibold text-[#1F2421]'
              }`}
            >
              Wordfind
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm tabular-nums shrink-0">
            <span className={isCasino ? 'text-[#F3D574] font-semibold' : 'text-[#2D6A65] font-semibold'}>
              {foundWords.length}/{puzzle.placements.length} Found
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className={isCasino ? 'text-[#E7D8B9]' : 'text-[#4D554F]'}>
              Solved: {solvedCount}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
        {/* Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Wordfind theme">
            {WORDFIND_THEMES.map((t) => {
              const active = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => startNewPuzzle(t.id, difficulty)}
                  className={`h-9 px-3 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm bg-[#07261A] border-[#C8A14B]/40 text-[#E7D8B9] hover:border-[#F3D574]'
                      : 'rounded-lg bg-white border-[#DDD6CA] text-[#2A302B] hover:bg-[#EFECE6]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="Grid size">
              {DIFFICULTIES.map((d) => {
                const active = d.id === difficulty;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => startNewPuzzle(themeId, d.id)}
                    className={`h-9 px-2.5 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? isCasino
                          ? 'rounded-sm border-[#F3D574] bg-[#28160F] text-[#F3D574]'
                          : 'rounded-lg border-[#2D6A65] bg-[#E8F3F1] text-[#153935]'
                        : isCasino
                        ? 'rounded-sm border-[#C8A14B]/40 bg-[#07261A] text-[#E7D8B9]'
                        : 'rounded-lg border-[#DDD6CA] bg-white text-[#4D554F]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleHint}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/50 bg-[#07261A] hover:bg-[#0D3826] text-[#FAF3E0]'
                  : 'rounded-lg border-[#DDD6CA] bg-white hover:bg-[#EFECE6] text-[#1F2421]'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Hint</span>
            </button>

            <button
              type="button"
              onClick={() => startNewPuzzle(themeId, difficulty)}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/50 bg-[#07261A] hover:bg-[#0D3826] text-[#FAF3E0]'
                  : 'rounded-lg border-[#DDD6CA] bg-white hover:bg-[#EFECE6] text-[#1F2421]'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>New Puzzle</span>
            </button>
          </div>
        </div>

        {/* Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6 items-start">
          {/* Letter Search Grid */}
          <div className="flex flex-col items-center gap-3 w-full">
            <div className="w-full max-w-[540px] flex items-center justify-between text-xs min-h-[24px]">
              <span className={isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'}>
                Drag across letters or tap first then last letter
              </span>
              {activeWordPreview.length > 0 && (
                <span
                  className={`font-semibold tracking-widest uppercase ${
                    isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'
                  }`}
                >
                  {activeWordPreview}
                </span>
              )}
            </div>

            <div
              className={`w-full max-w-[540px] aspect-square grid gap-1 p-2.5 border-2 touch-none select-none ${
                isCasino
                  ? 'border-[#C8A14B] bg-[#FBF4E4] shadow-[0_18px_40px_rgba(0,0,0,0.48)]'
                  : 'border-[#3C453F] bg-white rounded-xl shadow-sm'
              }`}
              style={{
                gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              }}
            >
              {puzzle.grid.map((row, r) =>
                row.map((letter, c) => {
                  const key = `${r}-${c}`;
                  const isActive = activeSelectionSet.has(key);
                  const foundColorIdx = foundCellColorMap.get(key);
                  const isHintStart =
                    hintInfo && hintInfo.row === r && hintInfo.col === c;

                  let cellClass = isCasino
                    ? 'bg-[#F5EBD6] text-[#24140D] hover:bg-[#EDE0C2]'
                    : 'bg-[#FAF8F4] text-[#1F2421] hover:bg-[#EFECE6]';

                  if (isActive) {
                    cellClass = isCasino
                      ? 'bg-[#C8962E] text-[#140A06] scale-[1.03]'
                      : 'bg-[#2D6A65] text-white scale-[1.03]';
                  } else if (foundColorIdx !== undefined) {
                    cellClass = palette[foundColorIdx % palette.length];
                  } else if (isHintStart) {
                    cellClass = isCasino
                      ? 'bg-[#F3D574] text-[#1C1008] ring-2 ring-[#9C6F17]'
                      : 'bg-amber-200 text-amber-950 ring-2 ring-amber-500';
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      data-wf-row={r}
                      data-wf-col={c}
                      onPointerDown={(e) => handleCellPointerDown(r, c, e)}
                      aria-label={`Row ${r + 1} Column ${c + 1} Letter ${letter}`}
                      className={`flex items-center justify-center rounded-[4px] font-bold transition-transform duration-100 cursor-pointer ${
                        puzzle.size >= 14
                          ? 'text-sm sm:text-base'
                          : puzzle.size >= 12
                          ? 'text-base sm:text-lg'
                          : 'text-lg sm:text-xl'
                      } ${cellClass}`}
                    >
                      {letter}
                    </button>
                  );
                })
              )}
            </div>

            {hintInfo && !isVictory && (
              <div
                className={`w-full max-w-[540px] px-4 py-2.5 border text-xs sm:text-sm flex items-center justify-between gap-3 ${
                  isCasino
                    ? 'border-[#C8A14B]/55 bg-[#07261A] text-[#FAF3E0]'
                    : 'border-amber-300 bg-amber-50 rounded-lg text-amber-950'
                }`}
              >
                <span>
                  Hint for <strong>{hintInfo.word}</strong>: starts at Row {hintInfo.row + 1}, Column{' '}
                  {hintInfo.col + 1} ({hintInfo.directionLabel})
                </span>
              </div>
            )}

            {isVictory && (
              <div
                className={`w-full max-w-[540px] px-4 py-3 border flex items-center justify-between gap-3 ${
                  isCasino
                    ? 'border-[#F3D574] bg-[#07261A] text-[#FAF3E0]'
                    : 'border-[#2D6A65] bg-[#E8F3F1] rounded-xl text-[#1F2421]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 ${isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'}`}
                  />
                  <div>
                    <div className="text-sm font-semibold">All Words Found!</div>
                    <div className="text-xs opacity-80">
                      Completed {puzzle.themeLabel} ({puzzle.placements.length} words)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => startNewPuzzle(themeId, difficulty)}
                  className={`h-9 px-3 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] text-[#1C1008]'
                      : 'rounded-lg bg-[#2D6A65] text-white'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
              </div>
            )}
          </div>

          {/* Word Bank */}
          <aside
            className={`p-4 sm:p-5 border ${
              isCasino
                ? 'border-[#C8A14B]/45 bg-[#07261A]/85 text-[#FAF3E0]'
                : 'border-[#DDD6CA] bg-white rounded-xl text-[#1F2421]'
            }`}
          >
            <h2
              className={`text-sm font-semibold pb-2 mb-3 border-b ${
                isCasino
                  ? 'font-casino tracking-wide text-[#F3D574] border-[#C8A14B]/35'
                  : 'text-[#1F2421] border-[#E6E0D6]'
              }`}
            >
              Word List · {puzzle.themeLabel}
            </h2>
            <ul className="grid grid-cols-2 lg:grid-cols-1 gap-2">
              {puzzle.placements.map((p) => {
                const isFound = foundWords.includes(p.word);
                return (
                  <li
                    key={p.word}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm transition-opacity ${
                      isFound
                        ? isCasino
                          ? 'bg-[#C8A14B]/20 text-[#F3D574] opacity-75'
                          : 'bg-[#E8F3F1] text-[#2D6A65] rounded-md opacity-80'
                        : isCasino
                        ? 'text-[#FAF3E0]'
                        : 'text-[#1F2421]'
                    }`}
                  >
                    <span className={`font-medium tracking-wide ${isFound ? 'line-through' : ''}`}>
                      {p.word}
                    </span>
                    {isFound && <Check className="w-4 h-4 shrink-0" />}
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </main>
    </div>
  );
}
