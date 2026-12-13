import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eraser,
  Eye,
  Lightbulb,
  Pencil,
  RefreshCw,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildRevealExplanations,
  explainSingleCell,
  findConflicts,
  generateSudoku,
  SudokuDifficulty,
  SudokuPuzzle,
  SudokuStepExplanation,
} from '../engine/sudokuEngine';
import { loadArcadeSettings } from '../utils/arcadeSettings';

interface SudokuGameProps {
  onBackToArcade: () => void;
}

interface DifficultyStats {
  solved: number;
  bestTimeSec: number | null;
}

type SudokuStatsStore = Record<SudokuDifficulty, DifficultyStats>;

const STATS_KEY = 'the_arcade_sudoku_stats_v1';

const DEFAULT_STATS: SudokuStatsStore = {
  easy: { solved: 0, bestTimeSec: null },
  medium: { solved: 0, bestTimeSec: null },
  hard: { solved: 0, bestTimeSec: null },
  impossible: { solved: 0, bestTimeSec: null },
};

const DIFFICULTIES: { id: SudokuDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'impossible', label: 'Impossible' },
];

function loadStats(): SudokuStatsStore {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<SudokuStatsStore>;
    return {
      easy: parsed.easy ?? { solved: 0, bestTimeSec: null },
      medium: parsed.medium ?? { solved: 0, bestTimeSec: null },
      hard: parsed.hard ?? { solved: 0, bestTimeSec: null },
      impossible: parsed.impossible ?? { solved: 0, bestTimeSec: null },
    };
  } catch {
    return DEFAULT_STATS;
  }
}

function saveStats(store: SudokuStatsStore) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface HistorySnapshot {
  board: number[];
  notes: number[][];
}

export function SudokuGame({ onBackToArcade }: SudokuGameProps) {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('easy');
  const [puzzleData, setPuzzleData] = useState<SudokuPuzzle>(() => generateSudoku('easy'));
  const [board, setBoard] = useState<number[]>(() => [...puzzleData.puzzle]);
  const [notes, setNotes] = useState<number[][]>(() =>
    Array.from({ length: 81 }, () => [])
  );
  const [revealedCells, setRevealedCells] = useState<Set<number>>(() => new Set());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [explanations, setExplanations] = useState<SudokuStepExplanation[]>([]);
  const [fullAnswerRevealed, setFullAnswerRevealed] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stats, setStats] = useState<SudokuStatsStore>(() => loadStats());
  const solvedRecordedRef = useRef(false);
  const [arcadeSettings] = useState(() => loadArcadeSettings());
  const isCasino = arcadeSettings.theme === 'casino';

  const conflicts = useMemo(() => findConflicts(board), [board]);

  const isSolvedCleanly = useMemo(() => {
    if (fullAnswerRevealed) return false;
    for (let i = 0; i < 81; i++) {
      if (board[i] !== puzzleData.solution[i]) return false;
    }
    return true;
  }, [board, puzzleData.solution, fullAnswerRevealed]);

  // Timer tick while actively playing
  useEffect(() => {
    if (isSolvedCleanly || fullAnswerRevealed) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isSolvedCleanly, fullAnswerRevealed]);

  // Record solve stats once when solved
  useEffect(() => {
    if (isSolvedCleanly && !solvedRecordedRef.current) {
      solvedRecordedRef.current = true;
      setStats((prev) => {
        const curr = prev[difficulty];
        const nextBest =
          curr.bestTimeSec === null ? elapsedSec : Math.min(curr.bestTimeSec, elapsedSec);
        const updated: SudokuStatsStore = {
          ...prev,
          [difficulty]: {
            solved: curr.solved + 1,
            bestTimeSec: nextBest,
          },
        };
        saveStats(updated);
        return updated;
      });
    }
  }, [isSolvedCleanly, difficulty, elapsedSec]);

  const startNewGame = useCallback((nextDiff: SudokuDifficulty) => {
    const fresh = generateSudoku(nextDiff);
    setDifficulty(nextDiff);
    setPuzzleData(fresh);
    setBoard([...fresh.puzzle]);
    setNotes(Array.from({ length: 81 }, () => []));
    setRevealedCells(new Set());
    setSelectedIdx(null);
    setHistory([]);
    setExplanations([]);
    setFullAnswerRevealed(false);
    setElapsedSec(0);
    solvedRecordedRef.current = false;
  }, []);

  const pushHistory = useCallback((currBoard: number[], currNotes: number[][]) => {
    setHistory((prev) => [
      ...prev.slice(-39),
      {
        board: [...currBoard],
        notes: currNotes.map((arr) => [...arr]),
      },
    ]);
  }, []);

  const enterDigit = useCallback(
    (digit: number) => {
      if (selectedIdx === null || fullAnswerRevealed || isSolvedCleanly) return;
      if (puzzleData.puzzle[selectedIdx] !== 0) return;

      if (notesMode) {
        pushHistory(board, notes);
        setNotes((prev) => {
          const next = prev.map((arr) => [...arr]);
          const cellNotes = next[selectedIdx];
          if (cellNotes.includes(digit)) {
            next[selectedIdx] = cellNotes.filter((d) => d !== digit);
          } else {
            next[selectedIdx] = [...cellNotes, digit].sort((a, b) => a - b);
          }
          return next;
        });
        return;
      }

      if (board[selectedIdx] === digit) return;
      pushHistory(board, notes);

      const nextBoard = [...board];
      nextBoard[selectedIdx] = digit;
      setBoard(nextBoard);

      // Clear matching pencil notes in same row, column, and 3x3 box
      const r = Math.floor(selectedIdx / 9);
      const c = selectedIdx % 9;
      const br = Math.floor(r / 3) * 3;
      const bc = Math.floor(c / 3) * 3;
      setNotes((prev) =>
        prev.map((cellNotes, idx) => {
          if (idx === selectedIdx) return [];
          const rr = Math.floor(idx / 9);
          const cc = idx % 9;
          const sameBox = rr >= br && rr < br + 3 && cc >= bc && cc < bc + 3;
          if (rr === r || cc === c || sameBox) {
            return cellNotes.filter((d) => d !== digit);
          }
          return cellNotes;
        })
      );
    },
    [selectedIdx, fullAnswerRevealed, isSolvedCleanly, puzzleData.puzzle, notesMode, board, notes, pushHistory]
  );

  const eraseCell = useCallback(() => {
    if (selectedIdx === null || fullAnswerRevealed || isSolvedCleanly) return;
    if (puzzleData.puzzle[selectedIdx] !== 0) return;
    if (board[selectedIdx] === 0 && notes[selectedIdx].length === 0) return;

    pushHistory(board, notes);
    const nextBoard = [...board];
    nextBoard[selectedIdx] = 0;
    setBoard(nextBoard);
    setNotes((prev) => prev.map((arr, idx) => (idx === selectedIdx ? [] : arr)));
  }, [selectedIdx, fullAnswerRevealed, isSolvedCleanly, puzzleData.puzzle, board, notes, pushHistory]);

  const handleUndo = useCallback(() => {
    if (history.length === 0 || fullAnswerRevealed || isSolvedCleanly) return;
    const last = history[history.length - 1];
    setBoard(last.board);
    setNotes(last.notes);
    setHistory((prev) => prev.slice(0, -1));
  }, [history, fullAnswerRevealed, isSolvedCleanly]);

  const handleRevealCell = useCallback(() => {
    if (fullAnswerRevealed || isSolvedCleanly) return;

    let targetIdx = selectedIdx;
    if (
      targetIdx === null ||
      puzzleData.puzzle[targetIdx] !== 0 ||
      board[targetIdx] === puzzleData.solution[targetIdx]
    ) {
      // Pick first empty or incorrect cell if none selected
      targetIdx = board.findIndex((val, i) => val !== puzzleData.solution[i]);
    }
    if (targetIdx === -1) return;

    const r = Math.floor(targetIdx / 9);
    const c = targetIdx % 9;
    const workBoard = board.map((v, i) => (v === puzzleData.solution[i] ? v : 0));
    const step = explainSingleCell(workBoard, puzzleData.solution, r, c);

    pushHistory(board, notes);
    const nextBoard = [...board];
    nextBoard[targetIdx] = puzzleData.solution[targetIdx];
    setBoard(nextBoard);
    setSelectedIdx(targetIdx);
    setRevealedCells((prev) => {
      const next = new Set(prev);
      next.add(targetIdx);
      return next;
    });
    setNotes((prev) => prev.map((arr, i) => (i === targetIdx ? [] : arr)));
    setExplanations((prev) => [
      step,
      ...prev.filter((e) => !(e.row === step.row && e.col === step.col)),
    ]);
  }, [selectedIdx, fullAnswerRevealed, isSolvedCleanly, puzzleData, board, notes, pushHistory]);

  const handleRevealFullAnswer = useCallback(() => {
    if (fullAnswerRevealed) return;
    const steps = buildRevealExplanations(board, puzzleData.solution);
    const newlyRevealed = new Set(revealedCells);
    for (let i = 0; i < 81; i++) {
      if (puzzleData.puzzle[i] === 0 && board[i] !== puzzleData.solution[i]) {
        newlyRevealed.add(i);
      }
    }
    setRevealedCells(newlyRevealed);
    setBoard([...puzzleData.solution]);
    setNotes(Array.from({ length: 81 }, () => []));
    setExplanations(steps);
    setFullAnswerRevealed(true);
    if (steps.length > 0) {
      setSelectedIdx(steps[0].row * 9 + steps[0].col);
    }
  }, [fullAnswerRevealed, board, puzzleData, revealedCells]);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        enterDigit(Number(e.key));
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        eraseCell();
        return;
      }
      if (e.key.toLowerCase() === 'n') {
        setNotesMode((v) => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        setSelectedIdx((curr) => {
          if (curr === null) return 0;
          const r = Math.floor(curr / 9);
          const c = curr % 9;
          if (e.key === 'ArrowUp') return ((r + 8) % 9) * 9 + c;
          if (e.key === 'ArrowDown') return ((r + 1) % 9) * 9 + c;
          if (e.key === 'ArrowLeft') return r * 9 + ((c + 8) % 9);
          return r * 9 + ((c + 1) % 9);
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enterDigit, eraseCell, handleUndo]);

  const digitCounts = useMemo(() => {
    const counts = new Array<number>(10).fill(0);
    for (const v of board) {
      if (v >= 1 && v <= 9) counts[v]++;
    }
    return counts;
  }, [board]);

  const emptyRemaining = useMemo(
    () => board.filter((v) => v === 0).length,
    [board]
  );

  const selectedRow = selectedIdx !== null ? Math.floor(selectedIdx / 9) : -1;
  const selectedCol = selectedIdx !== null ? selectedIdx % 9 : -1;
  const selectedBox =
    selectedIdx !== null ? Math.floor(selectedRow / 3) * 3 + Math.floor(selectedCol / 3) : -1;

  const selectedExplanation = useMemo(() => {
    if (selectedIdx === null) return null;
    return (
      explanations.find((e) => e.row * 9 + e.col === selectedIdx) ?? null
    );
  }, [selectedIdx, explanations]);

  const casinoBgStyle = isCasino
    ? {
        backgroundColor: arcadeSettings.bgColor,
        backgroundImage:
          'radial-gradient(circle at 50% 25%, rgba(212, 175, 55, 0.10), transparent 58%), radial-gradient(circle at 50% 50%, transparent 40%, rgba(10, 6, 4, 0.48) 100%)',
      }
    : undefined;

  return (
    <div
      className={`min-h-screen font-google-sans flex flex-col ${
        isCasino ? 'text-[#FAF3E0]' : 'bg-[#F6F4EF] text-[#1F2421]'
      }`}
      style={casinoBgStyle}
    >
      {/* Top Bar */}
      <header
        className={`border-b ${
          isCasino
            ? 'bg-[#160B07]/75 border-[#C8A14B]/45 backdrop-blur-xs'
            : 'bg-[#F6F4EF]/95 border-[#E3DDD3]'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToArcade}
              className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCasino
                  ? 'rounded-sm border-[#C8A14B]/60 bg-[#28160F] hover:bg-[#351D13] text-[#F3D574]'
                  : 'rounded-lg border-[#D8D1C6] bg-white hover:bg-[#FAF8F4] text-[#2A302B]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>THE ARCADE</span>
            </button>

            <h1
              className={`text-xl tracking-tight whitespace-nowrap ${
                isCasino
                  ? 'font-casino font-bold tracking-wide text-[#F3D574]'
                  : 'font-google-sans font-semibold text-[#1F2421]'
              }`}
            >
              Sudoku
            </h1>
          </div>

          <div
            className={`hidden sm:flex items-center gap-3 text-xs tabular-nums ${
              isCasino ? 'text-[#D8C59B]' : 'text-[#545D57]'
            }`}
          >
            <span
              className={`capitalize font-medium ${
                isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
              }`}
            >
              {difficulty}
            </span>
            <span aria-hidden="true">·</span>
            <span>Time: {formatDuration(elapsedSec)}</span>
            <span aria-hidden="true">·</span>
            <span>Solved: {stats[difficulty].solved}</span>
          </div>

          <button
            type="button"
            onClick={() => startNewGame(difficulty)}
            className={`h-10 px-4 text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCasino
                ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60'
                : 'rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white font-medium'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>New Puzzle</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col gap-6">
        {/* Difficulty Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className={`flex flex-wrap items-center gap-1 p-1 border ${
              isCasino
                ? 'rounded-sm bg-[#1A0F0A]/90 border-[#C8A14B]/50'
                : 'rounded-xl bg-[#EAE5DC] border-[#DDD6CA]'
            }`}
            role="tablist"
            aria-label="Sudoku Difficulty"
          >
            {DIFFICULTIES.map((d) => {
              const active = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => startNewGame(d.id)}
                  className={`px-4 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isCasino ? 'rounded-sm' : 'rounded-lg'
                  } ${
                    active
                      ? isCasino
                        ? 'bg-gradient-to-b from-[#E7C665] to-[#B88928] text-[#1C1008] font-semibold shadow-xs'
                        : 'bg-[#2D6A65] text-white shadow-xs'
                      : isCasino
                      ? 'text-[#D8C59B] hover:text-[#FAF3E0] hover:bg-[#28160F]'
                      : 'text-[#4D554F] hover:text-[#1F2421] hover:bg-white/60'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <div
            className={`text-xs flex items-center gap-3 tabular-nums ${
              isCasino ? 'text-[#E7D8B9]' : 'text-[#545D57]'
            }`}
          >
            <span>Clues: {puzzleData.clueCount}/81</span>
            <span aria-hidden="true">·</span>
            <span>Empty: {emptyRemaining}</span>
            {stats[difficulty].bestTimeSec !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>Best: {formatDuration(stats[difficulty].bestTimeSec!)}</span>
              </>
            )}
          </div>
        </div>

        {/* Main 2-Column Play Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 9x9 Grid & Input Controls */}
          <section className="lg:col-span-7 flex flex-col gap-4">
            <div
              className={`p-3 sm:p-5 flex flex-col gap-4 ${
                isCasino
                  ? 'bg-[#1A0F0A]/95 rounded-none border-2 border-[#C8A14B] shadow-[0_18px_42px_rgba(0,0,0,0.45)]'
                  : 'bg-white rounded-2xl border border-[#DDD6CA]'
              }`}
            >
              {/* 9x9 Board */}
              <div
                className={`w-full max-w-[520px] mx-auto aspect-square grid grid-cols-9 border-2 overflow-hidden select-none ${
                  isCasino
                    ? 'border-[#3D2314] rounded-none bg-[#FBF4E4]'
                    : 'border-[#3C453F] rounded-lg'
                }`}
                role="grid"
                aria-label="9 by 9 Sudoku board"
              >
                {board.map((val, idx) => {
                  const r = Math.floor(idx / 9);
                  const c = idx % 9;
                  const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
                  const isClue = puzzleData.puzzle[idx] !== 0;
                  const isRevealed = revealedCells.has(idx);
                  const isSelected = selectedIdx === idx;
                  const isConflict = conflicts.has(idx);
                  const inSameGroup =
                    selectedIdx !== null &&
                    (r === selectedRow || c === selectedCol || box === selectedBox);

                  let bgClass = isCasino ? 'bg-[#FBF4E4]' : 'bg-white';
                  if (isSelected) bgClass = isCasino ? 'bg-[#E5CE9A]' : 'bg-[#D3E5E1]';
                  else if (isConflict) bgClass = 'bg-[#FCEBEB]';
                  else if (isRevealed) bgClass = isCasino ? 'bg-[#ECE0C4]' : 'bg-[#EDF5F2]';
                  else if (inSameGroup) bgClass = isCasino ? 'bg-[#F0E3C8]' : 'bg-[#F5F2EB]';
                  else if (isClue) bgClass = isCasino ? 'bg-[#F6ECDA]' : 'bg-[#FAF8F4]';

                  const rightBorder =
                    c === 8
                      ? ''
                      : c === 2 || c === 5
                      ? isCasino
                        ? 'border-r-2 border-r-[#3D2314]'
                        : 'border-r-2 border-r-[#3C453F]'
                      : isCasino
                      ? 'border-r border-r-[#D4C29E]'
                      : 'border-r border-r-[#DDD6CA]';
                  const bottomBorder =
                    r === 8
                      ? ''
                      : r === 2 || r === 5
                      ? isCasino
                        ? 'border-b-2 border-b-[#3D2314]'
                        : 'border-b-2 border-b-[#3C453F]'
                      : isCasino
                      ? 'border-b border-b-[#D4C29E]'
                      : 'border-b border-b-[#DDD6CA]';

                  const textColor = isConflict
                    ? 'text-[#B42318] font-semibold'
                    : isClue
                    ? isCasino
                      ? 'text-[#24140D] font-semibold'
                      : 'text-[#1F2421] font-semibold'
                    : isRevealed
                    ? isCasino
                      ? 'text-[#74480B] font-semibold'
                      : 'text-[#205953] font-semibold'
                    : isCasino
                    ? 'text-[#966111] font-semibold'
                    : 'text-[#2D6A65] font-medium';

                  const cellNotes = notes[idx];

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      aria-label={`Row ${r + 1} Column ${c + 1}${val ? `, value ${val}` : ', empty'}`}
                      className={`relative aspect-square flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                        isCasino ? 'focus-visible:ring-[#B88928]' : 'focus-visible:ring-[#2D6A65]'
                      } ${bgClass} ${rightBorder} ${bottomBorder}`}
                    >
                      {val !== 0 ? (
                        <span className={`text-lg sm:text-2xl tabular-nums leading-none ${textColor}`}>
                          {val}
                        </span>
                      ) : cellNotes.length > 0 ? (
                        <div className="grid grid-cols-3 w-full h-full p-0.5 text-[9px] sm:text-[10px] leading-none text-[#5E6660] tabular-nums">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                            <span
                              key={d}
                              className="flex items-center justify-center"
                            >
                              {cellNotes.includes(d) ? d : ''}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Legend + Conflict Notice */}
              <div
                className={`max-w-[520px] w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-xs ${
                  isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span>Clue: Dark</span>
                  <span aria-hidden="true">·</span>
                  <span className={isCasino ? 'text-[#E7C665] font-medium' : 'text-[#2D6A65] font-medium'}>
                    Entry: {isCasino ? 'Brass' : 'Pine'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={isCasino ? 'text-[#F3D574] font-semibold' : 'text-[#205953] font-semibold'}>
                    Revealed: Tinted
                  </span>
                </div>
                {conflicts.size > 0 && (
                  <span className="text-[#F87171] font-medium">
                    Duplicate digit conflict detected
                  </span>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="max-w-[520px] w-full mx-auto flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNotesMode((v) => !v)}
                    aria-pressed={notesMode}
                    className={`h-10 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      isCasino ? 'rounded-sm' : 'rounded-lg'
                    } ${
                      notesMode
                        ? isCasino
                          ? 'bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                          : 'bg-[#2D6A65] border-[#2D6A65] text-white'
                        : isCasino
                        ? 'bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                        : 'bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Notes: {notesMode ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={eraseCell}
                    className={`h-10 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      isCasino
                        ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                        : 'rounded-lg border-[#D8D1C6] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#2A302B]'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Erase</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={history.length === 0 || fullAnswerRevealed || isSolvedCleanly}
                    className={`h-10 px-3 border disabled:opacity-45 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                      isCasino
                        ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                        : 'rounded-lg border-[#D8D1C6] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#2A302B]'
                    }`}
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRevealCell}
                    disabled={fullAnswerRevealed || isSolvedCleanly}
                    className={`h-10 px-3 border disabled:opacity-45 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                      isCasino
                        ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#FAF3E0]'
                        : 'rounded-lg border-[#D8D1C6] bg-white hover:bg-[#EFECE6] text-[#2A302B]'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-[#D97706]" />
                    <span>Reveal Cell</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRevealFullAnswer}
                    disabled={fullAnswerRevealed || isSolvedCleanly}
                    className={`h-10 px-3.5 disabled:opacity-45 text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                      isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60'
                        : 'rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white font-medium'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Reveal Answer</span>
                  </button>
                </div>
              </div>

              {/* Number Pad 1-9 */}
              <div className="max-w-[520px] w-full mx-auto grid grid-cols-9 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                  const placedCount = digitCounts[d];
                  const complete = placedCount >= 9;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => enterDigit(d)}
                      disabled={fullAnswerRevealed || isSolvedCleanly}
                      className={`h-12 sm:h-14 border flex flex-col items-center justify-center transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isCasino ? 'rounded-sm' : 'rounded-xl'
                      } ${
                        complete
                          ? isCasino
                            ? 'bg-[#140B07] border-[#3F2D14] text-[#786850]'
                            : 'bg-[#F3F0EA] border-[#E3DDD3] text-[#7D857F]'
                          : isCasino
                          ? 'bg-[#28160F] hover:bg-[#3A2116] border-[#6E5123] text-[#FAF3E0]'
                          : 'bg-[#FAF8F4] hover:bg-[#E8F0EE] border-[#D8D1C6] text-[#1F2421]'
                      }`}
                    >
                      <span className="text-base sm:text-lg font-semibold tabular-nums leading-none">
                        {d}
                      </span>
                      <span
                        className={`text-[10px] tabular-nums mt-0.5 ${
                          isCasino ? 'text-[#C8B898]' : 'text-[#6B736D]'
                        }`}
                      >
                        {Math.max(0, 9 - placedCount)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right: Explanations, Hints & Status */}
          <aside className="lg:col-span-5 flex flex-col gap-4">
            {/* Victory Banner */}
            {isSolvedCleanly && (
              <div
                className={`p-6 flex flex-col gap-3 ${
                  isCasino
                    ? 'bg-[#1A0F0A]/95 rounded-none border-2 border-[#C8A14B]'
                    : 'bg-white rounded-2xl border border-[#2D6A65]/40'
                }`}
              >
                <div
                  className={`flex items-center gap-2.5 ${
                    isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <h2
                    className={`text-lg ${
                      isCasino
                        ? 'font-casino font-bold text-[#FAF3E0]'
                        : 'font-google-sans font-semibold text-[#1F2421]'
                    }`}
                  >
                    Puzzle Solved
                  </h2>
                </div>
                <p
                  className={`text-sm leading-relaxed tabular-nums ${
                    isCasino ? 'text-[#E7D8B9]' : 'text-[#4D554F]'
                  }`}
                >
                  You completed this <span className="capitalize font-medium">{difficulty}</span>{' '}
                  Sudoku in <strong>{formatDuration(elapsedSec)}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => startNewGame(difficulty)}
                  className={`h-10 px-4 text-sm transition-colors self-start cursor-pointer ${
                    isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60'
                      : 'rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white font-medium'
                  }`}
                >
                  Play Another Puzzle
                </button>
              </div>
            )}

            {/* Explanations Panel */}
            <div
              className={`p-5 sm:p-6 flex flex-col gap-4 ${
                isCasino
                  ? 'bg-[#1A0F0A]/95 rounded-none border-2 border-[#C8A14B] shadow-[0_18px_42px_rgba(0,0,0,0.45)]'
                  : 'bg-white rounded-2xl border border-[#DDD6CA]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen
                    className={`w-4 h-4 ${isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'}`}
                  />
                  <h2
                    className={`text-base sm:text-lg ${
                      isCasino
                        ? 'font-casino font-bold text-[#F3D574]'
                        : 'font-google-sans font-semibold text-[#1F2421]'
                    }`}
                  >
                    {fullAnswerRevealed
                      ? 'Answer & Explanations'
                      : explanations.length > 0
                      ? 'Step Explanations'
                      : 'How to Play'}
                  </h2>
                </div>
                {explanations.length > 0 && (
                  <span
                    className={`text-xs tabular-nums ${
                      isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'
                    }`}
                  >
                    {explanations.length} {explanations.length === 1 ? 'step' : 'steps'}
                  </span>
                )}
              </div>

              {selectedExplanation && (
                <div
                  className={`p-3.5 border flex flex-col gap-1 ${
                    isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#C8A14B]/60'
                      : 'rounded-xl bg-[#EDF5F2] border-[#C6DDD6]'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between text-xs font-semibold tabular-nums ${
                      isCasino ? 'text-[#F3D574]' : 'text-[#205953]'
                    }`}
                  >
                    <span>
                      Selected: R{selectedExplanation.row + 1}C{selectedExplanation.col + 1} ={' '}
                      {selectedExplanation.digit}
                    </span>
                    <span>{selectedExplanation.technique}</span>
                  </div>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed ${
                      isCasino ? 'text-[#FAF3E0]' : 'text-[#243633]'
                    }`}
                  >
                    {selectedExplanation.explanation}
                  </p>
                </div>
              )}

              {explanations.length === 0 ? (
                <p
                  className={`text-sm leading-relaxed ${
                    isCasino ? 'text-[#D8C59B]' : 'text-[#5C645E]'
                  }`}
                >
                  Press{' '}
                  <strong className={isCasino ? 'font-semibold text-[#FAF3E0]' : 'font-medium text-[#1F2421]'}>
                    Reveal Cell
                  </strong>{' '}
                  or{' '}
                  <strong className={isCasino ? 'font-semibold text-[#FAF3E0]' : 'font-medium text-[#1F2421]'}>
                    Reveal Answer
                  </strong>{' '}
                  to see the answer and explanations.
                </p>
              ) : (
                <>
                  <div className="max-h-[420px] overflow-y-auto pr-1 flex flex-col gap-2.5">
                    {explanations.map((step, i) => {
                      const stepIdx = step.row * 9 + step.col;
                      const isCurrent = selectedIdx === stepIdx;
                      return (
                        <button
                          key={`${step.row}-${step.col}`}
                          type="button"
                          onClick={() => setSelectedIdx(stepIdx)}
                          className={`text-left p-3 border transition-colors cursor-pointer flex flex-col gap-1 ${
                            isCasino ? 'rounded-sm' : 'rounded-xl'
                          } ${
                            isCurrent
                              ? isCasino
                                ? 'bg-[#351D13] border-[#E7C665]'
                                : 'bg-[#E8F1EE] border-[#2D6A65]'
                              : isCasino
                              ? 'bg-[#28160F] hover:bg-[#351D13] border-[#5D431E]'
                              : 'bg-[#FAF8F4] hover:bg-[#F2EFE8] border-[#E6E0D6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                            <span
                              className={`font-semibold ${
                                isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
                              }`}
                            >
                              {i + 1}. Row {step.row + 1}, Col {step.col + 1} → {step.digit}
                            </span>
                            <span
                              className={`font-medium ${
                                isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'
                              }`}
                            >
                              {step.technique}
                            </span>
                          </div>
                          <p
                            className={`text-xs leading-relaxed ${
                              isCasino ? 'text-[#D8C59B]' : 'text-[#4D554F]'
                            }`}
                          >
                            {step.explanation}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {fullAnswerRevealed && (
                    <div
                      className={`pt-2 border-t flex items-center justify-between gap-3 ${
                        isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
                      }`}
                    >
                      <span
                        className={`text-xs ${isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'}`}
                      >
                        Click any step above to highlight its square.
                      </span>
                      <button
                        type="button"
                        onClick={() => startNewGame(difficulty)}
                        className={`h-9 px-3.5 text-xs whitespace-nowrap cursor-pointer ${
                          isCasino
                            ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60'
                            : 'rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white font-medium'
                        }`}
                      >
                        Try New Puzzle
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
