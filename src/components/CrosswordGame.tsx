import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Delete,
  Eraser,
  Eye,
  Lightbulb,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  CROSSWORD_PUZZLES,
  CrosswordClue,
  CrosswordDirection,
  CrosswordPuzzle,
} from '../engine/crosswordEngine';
import { loadArcadeSettings } from '../utils/arcadeSettings';

interface CrosswordGameProps {
  onBackToArcade: () => void;
}

const SOLVED_KEY = 'the_arcade_crossword_solved_v1';

const QWERTY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

function loadSolvedMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SOLVED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSolvedMap(map: Record<string, number>) {
  try {
    localStorage.setItem(SOLVED_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function createEmptyGrid(size: number): string[][] {
  return Array.from({ length: size }, () => Array(size).fill(''));
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CrosswordGame({ onBackToArcade }: CrosswordGameProps) {
  const [arcadeSettings] = useState(() => loadArcadeSettings());
  const isCasino = arcadeSettings.theme === 'casino';

  const [puzzleId, setPuzzleId] = useState<string>(CROSSWORD_PUZZLES[0].id);
  const puzzle: CrosswordPuzzle = useMemo(
    () => CROSSWORD_PUZZLES.find((p) => p.id === puzzleId) ?? CROSSWORD_PUZZLES[0],
    [puzzleId]
  );

  const [entries, setEntries] = useState<string[][]>(() => createEmptyGrid(puzzle.size));
  const [revealedCells, setRevealedCells] = useState<Set<string>>(() => new Set());
  const [checkedErrors, setCheckedErrors] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<{ row: number; col: number }>({ row: 0, col: 0 });
  const [direction, setDirection] = useState<CrosswordDirection>('across');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [solvedBestTimes, setSolvedBestTimes] = useState<Record<string, number>>(() => loadSolvedMap());
  const solvedRecordedRef = useRef(false);

  useEffect(() => {
    sfx.muted = arcadeSettings.muted;
  }, [arcadeSettings.muted]);

  const clueForCell = useCallback(
    (row: number, col: number, dir: CrosswordDirection): CrosswordClue | null => {
      const list = dir === 'across' ? puzzle.across : puzzle.down;
      return list.find((cl) => cl.cells.some((cell) => cell.row === row && cell.col === col)) ?? null;
    },
    [puzzle]
  );

  const activeClue: CrosswordClue | null = useMemo(() => {
    return (
      clueForCell(selected.row, selected.col, direction) ??
      clueForCell(selected.row, selected.col, direction === 'across' ? 'down' : 'across')
    );
  }, [clueForCell, selected.row, selected.col, direction]);

  const isSolved = useMemo(() => {
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const sol = puzzle.solution[r][c];
        if (sol !== '#' && entries[r]?.[c] !== sol) {
          return false;
        }
      }
    }
    return true;
  }, [entries, puzzle]);

  const progressStats = useMemo(() => {
    let total = 0;
    let filled = 0;
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        if (puzzle.solution[r][c] !== '#') {
          total++;
          if (entries[r]?.[c]) filled++;
        }
      }
    }
    return { total, filled };
  }, [entries, puzzle]);

  useEffect(() => {
    if (isSolved) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSolved]);

  useEffect(() => {
    if (isSolved && !solvedRecordedRef.current) {
      solvedRecordedRef.current = true;
      sfx.levelClear();
      setSolvedBestTimes((prev) => {
        const existing = prev[puzzle.id];
        const nextBest = existing === undefined ? elapsedSec : Math.min(existing, elapsedSec);
        const updated = { ...prev, [puzzle.id]: nextBest };
        saveSolvedMap(updated);
        return updated;
      });
    }
  }, [isSolved, puzzle.id, elapsedSec]);

  const loadPuzzle = useCallback((nextId: string) => {
    const next = CROSSWORD_PUZZLES.find((p) => p.id === nextId) ?? CROSSWORD_PUZZLES[0];
    setPuzzleId(next.id);
    setEntries(createEmptyGrid(next.size));
    setRevealedCells(new Set());
    setCheckedErrors(new Set());
    setSelected({ row: next.across[0]?.row ?? 0, col: next.across[0]?.col ?? 0 });
    setDirection('across');
    setElapsedSec(0);
    solvedRecordedRef.current = false;
  }, []);

  const handleSelectCell = useCallback(
    (row: number, col: number) => {
      if (puzzle.solution[row][col] === '#') return;
      if (selected.row === row && selected.col === col) {
        const otherDir: CrosswordDirection = direction === 'across' ? 'down' : 'across';
        if (clueForCell(row, col, otherDir)) {
          setDirection(otherDir);
        }
      } else {
        setSelected({ row, col });
        if (!clueForCell(row, col, direction)) {
          const otherDir: CrosswordDirection = direction === 'across' ? 'down' : 'across';
          if (clueForCell(row, col, otherDir)) {
            setDirection(otherDir);
          }
        }
      }
    },
    [puzzle, selected, direction, clueForCell]
  );

  const handleSelectClue = useCallback((clue: CrosswordClue) => {
    setDirection(clue.direction);
    // Focus first empty cell in clue, or its start cell
    const firstEmpty = clue.cells.find((cell) => !entries[cell.row]?.[cell.col]);
    setSelected(firstEmpty ?? { row: clue.row, col: clue.col });
  }, [entries]);

  const inputLetter = useCallback(
    (letter: string) => {
      if (isSolved) return;
      const upper = letter.toUpperCase();
      if (!/^[A-Z]$/.test(upper)) return;
      const { row, col } = selected;
      if (puzzle.solution[row][col] === '#') return;

      setEntries((prev) => {
        const next = prev.map((r) => [...r]);
        next[row][col] = upper;
        return next;
      });
      setCheckedErrors((prev) => {
        const key = `${row}-${col}`;
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });

      // Advance along active clue
      if (activeClue) {
        const idx = activeClue.cells.findIndex((c) => c.row === row && c.col === col);
        if (idx >= 0 && idx + 1 < activeClue.cells.length) {
          const nextCell = activeClue.cells[idx + 1];
          setSelected({ row: nextCell.row, col: nextCell.col });
        }
      }
    },
    [isSolved, selected, puzzle, activeClue]
  );

  const handleBackspace = useCallback(() => {
    if (isSolved) return;
    const { row, col } = selected;
    const currentVal = entries[row]?.[col] ?? '';
    if (currentVal) {
      setEntries((prev) => {
        const next = prev.map((r) => [...r]);
        next[row][col] = '';
        return next;
      });
      setCheckedErrors((prev) => {
        const key = `${row}-${col}`;
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      return;
    }

    if (activeClue) {
      const idx = activeClue.cells.findIndex((c) => c.row === row && c.col === col);
      if (idx > 0) {
        const prevCell = activeClue.cells[idx - 1];
        setSelected({ row: prevCell.row, col: prevCell.col });
        setEntries((prev) => {
          const next = prev.map((r) => [...r]);
          next[prevCell.row][prevCell.col] = '';
          return next;
        });
      }
    }
  }, [isSolved, selected, entries, activeClue]);

  const moveSelection = useCallback(
    (dr: number, dc: number) => {
      let r = selected.row + dr;
      let c = selected.col + dc;
      while (r >= 0 && r < puzzle.size && c >= 0 && c < puzzle.size) {
        if (puzzle.solution[r][c] !== '#') {
          setSelected({ row: r, col: c });
          return;
        }
        r += dr;
        c += dc;
      }
    },
    [selected, puzzle]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setDirection('across');
        moveSelection(0, -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setDirection('across');
        moveSelection(0, 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setDirection('down');
        moveSelection(-1, 0);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setDirection('down');
        moveSelection(1, 0);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === ' ') {
        e.preventDefault();
        const otherDir: CrosswordDirection = direction === 'across' ? 'down' : 'across';
        if (clueForCell(selected.row, selected.col, otherDir)) {
          setDirection(otherDir);
        }
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        inputLetter(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveSelection, handleBackspace, inputLetter, direction, clueForCell, selected]);

  const handleCheckPuzzle = () => {
    const errors = new Set<string>();
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const val = entries[r][c];
        const sol = puzzle.solution[r][c];
        if (sol !== '#' && val && val !== sol) {
          errors.add(`${r}-${c}`);
        }
      }
    }
    setCheckedErrors(errors);
    if (errors.size === 0) sfx.coin();
    else sfx.hurt();
  };

  const handleRevealLetter = () => {
    if (isSolved) return;
    const { row, col } = selected;
    const sol = puzzle.solution[row][col];
    if (sol === '#') return;
    setEntries((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = sol;
      return next;
    });
    setRevealedCells((prev) => {
      const next = new Set(prev);
      next.add(`${row}-${col}`);
      return next;
    });
    setCheckedErrors((prev) => {
      const next = new Set(prev);
      next.delete(`${row}-${col}`);
      return next;
    });
    sfx.coin();
  };

  const handleRevealWord = () => {
    if (isSolved || !activeClue) return;
    setEntries((prev) => {
      const next = prev.map((r) => [...r]);
      for (const cell of activeClue.cells) {
        next[cell.row][cell.col] = puzzle.solution[cell.row][cell.col];
      }
      return next;
    });
    setRevealedCells((prev) => {
      const next = new Set(prev);
      for (const cell of activeClue.cells) {
        next.add(`${cell.row}-${cell.col}`);
      }
      return next;
    });
    setCheckedErrors((prev) => {
      const next = new Set(prev);
      for (const cell of activeClue.cells) {
        next.delete(`${cell.row}-${cell.col}`);
      }
      return next;
    });
    sfx.coin();
  };

  const handleClearGrid = () => {
    setEntries(createEmptyGrid(puzzle.size));
    setRevealedCells(new Set());
    setCheckedErrors(new Set());
    setElapsedSec(0);
    solvedRecordedRef.current = false;
  };

  const isClueComplete = (clue: CrosswordClue) =>
    clue.cells.every((cell) => Boolean(entries[cell.row]?.[cell.col]));

  const pageClass = isCasino
    ? 'min-h-screen bg-[#0B3B28] text-[#FAF3E0] flex flex-col font-google-sans'
    : 'min-h-screen bg-[#F6F4EF] text-[#1F2421] flex flex-col font-google-sans';

  const headerClass = isCasino
    ? 'border-b border-[#C8A14B]/55 bg-[#080603]/95'
    : 'border-b border-[#E3DDD3] bg-[#F6F4EF]';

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
              Crossword
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm tabular-nums shrink-0">
            <span className={isCasino ? 'text-[#E7D8B9]' : 'text-[#4D554F]'}>
              {progressStats.filled}/{progressStats.total} Letters
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className={isCasino ? 'text-[#F3D574] font-semibold' : 'text-[#2D6A65] font-semibold'}>
              {formatDuration(elapsedSec)}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
        {/* Puzzle Selector Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Choose crossword puzzle">
            {CROSSWORD_PUZZLES.map((item) => {
              const active = item.id === puzzle.id;
              const best = solvedBestTimes[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => loadPuzzle(item.id)}
                  className={`h-9 px-3 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm bg-[#07261A] border-[#C8A14B]/40 text-[#E7D8B9] hover:border-[#F3D574]'
                      : 'rounded-lg bg-white border-[#DDD6CA] text-[#2A302B] hover:bg-[#EFECE6]'
                  }`}
                >
                  <span>{item.title}</span>
                  {best !== undefined && (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCheckPuzzle}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/50 bg-[#07261A] hover:bg-[#0D3826] text-[#FAF3E0]'
                  : 'rounded-lg border-[#DDD6CA] bg-white hover:bg-[#EFECE6] text-[#1F2421]'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Check</span>
            </button>
            <button
              type="button"
              onClick={handleRevealLetter}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/50 bg-[#07261A] hover:bg-[#0D3826] text-[#FAF3E0]'
                  : 'rounded-lg border-[#DDD6CA] bg-white hover:bg-[#EFECE6] text-[#1F2421]'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>Hint Letter</span>
            </button>
            <button
              type="button"
              onClick={handleRevealWord}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/50 bg-[#07261A] hover:bg-[#0D3826] text-[#FAF3E0]'
                  : 'rounded-lg border-[#DDD6CA] bg-white hover:bg-[#EFECE6] text-[#1F2421]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Reveal Word</span>
            </button>
            <button
              type="button"
              onClick={handleClearGrid}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/50 bg-[#07261A] hover:bg-[#0D3826] text-[#FAF3E0]'
                  : 'rounded-lg border-[#DDD6CA] bg-white hover:bg-[#EFECE6] text-[#1F2421]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Play Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 items-start">
          {/* Left Column: Active Clue Banner + 9x9 Grid + Touch Keyboard */}
          <div className="flex flex-col items-center gap-4 w-full lg:w-auto">
            {/* Active Clue Bar */}
            <div
              className={`w-full max-w-[440px] px-4 py-3 border flex items-center justify-between gap-3 ${
                isCasino
                  ? 'border-[#C8A14B]/55 bg-[#07261A]/90 text-[#FAF3E0]'
                  : 'border-[#DDD6CA] bg-white rounded-xl text-[#1F2421]'
              }`}
            >
              {activeClue ? (
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold ${
                      isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'
                    }`}
                  >
                    {activeClue.number} {activeClue.direction === 'across' ? 'Across' : 'Down'} · {puzzle.themeLabel}
                  </div>
                  <div className="text-sm font-medium mt-0.5 leading-snug">
                    {activeClue.clue}
                  </div>
                </div>
              ) : (
                <div className="text-sm">Select any white square to begin.</div>
              )}
              <button
                type="button"
                onClick={() =>
                  setDirection((d) => (d === 'across' ? 'down' : 'across'))
                }
                className={`px-2.5 py-1.5 text-xs font-medium border shrink-0 cursor-pointer ${
                  isCasino
                    ? 'rounded-sm border-[#C8A14B]/50 bg-[#28160F] text-[#F3D574]'
                    : 'rounded-md border-[#DDD6CA] bg-[#FAF8F4] text-[#2A302B]'
                }`}
              >
                {direction === 'across' ? 'Across' : 'Down'}
              </button>
            </div>

            {/* 9x9 Grid */}
            <div
              className={`w-full max-w-[440px] aspect-square grid grid-cols-9 border-2 select-none ${
                isCasino
                  ? 'border-[#C8A14B] bg-[#18100A] shadow-[0_18px_40px_rgba(0,0,0,0.45)]'
                  : 'border-[#272B28] bg-[#272B28] shadow-sm'
              }`}
            >
              {puzzle.solution.map((rowStr, r) =>
                rowStr.split('').map((solCh, c) => {
                  const isBlock = solCh === '#';
                  const cellKey = `${r}-${c}`;
                  const num = puzzle.cellNumbers[r][c];
                  const isSel = selected.row === r && selected.col === c;
                  const inActiveWord =
                    activeClue?.cells.some((cell) => cell.row === r && cell.col === c) ?? false;
                  const isError = checkedErrors.has(cellKey);
                  const isRevealed = revealedCells.has(cellKey);
                  const value = entries[r]?.[c] ?? '';

                  if (isBlock) {
                    return (
                      <div
                        key={cellKey}
                        className={
                          isCasino
                            ? 'bg-[#170F0A] border border-[#3D2314]/70'
                            : 'bg-[#222724] border border-[#333A35]/70'
                        }
                      />
                    );
                  }

                  let bg = isCasino ? 'bg-[#FBF4E4]' : 'bg-white';
                  if (isSel) bg = isCasino ? 'bg-[#E5CE9A]' : 'bg-[#CDE3DF]';
                  else if (inActiveWord) bg = isCasino ? 'bg-[#F2E6CB]' : 'bg-[#ECF4F2]';

                  return (
                    <button
                      key={cellKey}
                      type="button"
                      onClick={() => handleSelectCell(r, c)}
                      aria-label={`Row ${r + 1} Column ${c + 1}${num ? ` Clue ${num}` : ''}`}
                      className={`relative flex items-center justify-center border cursor-pointer focus:outline-none ${
                        isCasino ? 'border-[#CBB68E]' : 'border-[#D4CEC2]'
                      } ${bg}`}
                    >
                      {num > 0 && (
                        <span
                          className={`absolute top-[2px] left-[3px] text-[10px] leading-none font-semibold ${
                            isCasino ? 'text-[#6A4A23]' : 'text-[#5A655E]'
                          }`}
                        >
                          {num}
                        </span>
                      )}
                      <span
                        className={`text-lg sm:text-xl font-bold leading-none ${
                          isError
                            ? 'text-red-600'
                            : isRevealed
                            ? isCasino
                              ? 'text-[#8C5B12]'
                              : 'text-[#2D6A65]'
                            : isCasino
                            ? 'text-[#1F120A]'
                            : 'text-[#1F2421]'
                        }`}
                      >
                        {value}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Victory Banner */}
            {isSolved && (
              <div
                className={`w-full max-w-[440px] px-4 py-3 border flex items-center justify-between gap-3 ${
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
                    <div className="text-sm font-semibold">Puzzle Solved!</div>
                    <div className="text-xs opacity-80">
                      Finished {puzzle.title} in {formatDuration(elapsedSec)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const idx = CROSSWORD_PUZZLES.findIndex((p) => p.id === puzzle.id);
                    const next = CROSSWORD_PUZZLES[(idx + 1) % CROSSWORD_PUZZLES.length];
                    loadPuzzle(next.id);
                  }}
                  className={`h-9 px-3 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] text-[#1C1008]'
                      : 'rounded-lg bg-[#2D6A65] text-white'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Next Puzzle</span>
                </button>
              </div>
            )}

            {/* On-Screen Touch Keyboard (great for Tablet & mobile) */}
            <div className="w-full max-w-[440px] flex flex-col gap-1.5 select-none">
              {QWERTY_ROWS.map((rowKeys, rowIdx) => (
                <div key={rowIdx} className="flex items-center justify-center gap-1">
                  {rowKeys.map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => inputLetter(k)}
                      className={`flex-1 min-w-0 h-11 border text-sm font-semibold transition-colors cursor-pointer ${
                        isCasino
                          ? 'rounded-sm border-[#C8A14B]/45 bg-[#07261A] hover:bg-[#103D2B] active:bg-[#E7C665] active:text-[#1C1008] text-[#FAF3E0]'
                          : 'rounded-lg border-[#D8D1C6] bg-white hover:bg-[#EFECE6] active:bg-[#2D6A65] active:text-white text-[#1F2421]'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                  {rowIdx === 2 && (
                    <button
                      type="button"
                      onClick={handleBackspace}
                      aria-label="Backspace"
                      className={`px-3 h-11 border text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                        isCasino
                          ? 'rounded-sm border-[#C8A14B]/55 bg-[#28160F] hover:bg-[#3A2116] text-[#F3D574]'
                          : 'rounded-lg border-[#D8D1C6] bg-[#EFECE6] hover:bg-[#E2DDD3] text-[#1F2421]'
                      }`}
                    >
                      <Delete className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Across & Down Clues */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 sm:p-5 border ${
              isCasino
                ? 'border-[#C8A14B]/45 bg-[#07261A]/85 text-[#FAF3E0]'
                : 'border-[#DDD6CA] bg-white rounded-xl text-[#1F2421]'
            }`}
          >
            <div>
              <h2
                className={`text-sm font-semibold pb-2 mb-2 border-b ${
                  isCasino
                    ? 'font-casino tracking-wide text-[#F3D574] border-[#C8A14B]/35'
                    : 'text-[#1F2421] border-[#E6E0D6]'
                }`}
              >
                Across
              </h2>
              <ul className="flex flex-col gap-1">
                {puzzle.across.map((cl) => {
                  const isActive =
                    activeClue?.number === cl.number && activeClue?.direction === 'across';
                  const done = isClueComplete(cl);
                  return (
                    <li key={`a-${cl.number}`}>
                      <button
                        type="button"
                        onClick={() => handleSelectClue(cl)}
                        className={`w-full text-left px-2.5 py-2 text-xs sm:text-sm transition-colors cursor-pointer flex items-start gap-2 ${
                          isActive
                            ? isCasino
                              ? 'bg-[#C8A14B]/25 text-[#FAF3E0] font-medium'
                              : 'bg-[#E6F1EF] text-[#1F2421] font-medium rounded-lg'
                            : isCasino
                            ? 'hover:bg-white/5 text-[#E7D8B9]'
                            : 'hover:bg-[#F6F4EF] text-[#353D37] rounded-lg'
                        } ${done ? 'opacity-60' : ''}`}
                      >
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'
                          }`}
                        >
                          {cl.number}.
                        </span>
                        <span className={done ? 'line-through' : ''}>{cl.clue}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <h2
                className={`text-sm font-semibold pb-2 mb-2 border-b ${
                  isCasino
                    ? 'font-casino tracking-wide text-[#F3D574] border-[#C8A14B]/35'
                    : 'text-[#1F2421] border-[#E6E0D6]'
                }`}
              >
                Down
              </h2>
              <ul className="flex flex-col gap-1">
                {puzzle.down.map((cl) => {
                  const isActive =
                    activeClue?.number === cl.number && activeClue?.direction === 'down';
                  const done = isClueComplete(cl);
                  return (
                    <li key={`d-${cl.number}`}>
                      <button
                        type="button"
                        onClick={() => handleSelectClue(cl)}
                        className={`w-full text-left px-2.5 py-2 text-xs sm:text-sm transition-colors cursor-pointer flex items-start gap-2 ${
                          isActive
                            ? isCasino
                              ? 'bg-[#C8A14B]/25 text-[#FAF3E0] font-medium'
                              : 'bg-[#E6F1EF] text-[#1F2421] font-medium rounded-lg'
                            : isCasino
                            ? 'hover:bg-white/5 text-[#E7D8B9]'
                            : 'hover:bg-[#F6F4EF] text-[#353D37] rounded-lg'
                        } ${done ? 'opacity-60' : ''}`}
                      >
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${
                            isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'
                          }`}
                        >
                          {cl.number}.
                        </span>
                        <span className={done ? 'line-through' : ''}>{cl.clue}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
