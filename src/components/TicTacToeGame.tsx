import { ArrowLeft, Bot, RefreshCw, RotateCcw, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { loadArcadeSettings } from '../utils/arcadeSettings';

interface TicTacToeGameProps {
  onBackToArcade: () => void;
}

type Mark = 'X' | 'O';
type Cell = Mark | null;
type OpponentMode = 'bot' | 'local';
type BotDifficulty = 'easy' | 'medium' | 'unbeatable';

interface ScoreRecord {
  xWins: number;
  oWins: number;
  ties: number;
}

const SCORE_KEY = 'the_arcade_tictactoe_score_v1';

const WIN_LINES: [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function loadScore(): ScoreRecord {
  try {
    const raw = localStorage.getItem(SCORE_KEY);
    if (!raw) return { xWins: 0, oWins: 0, ties: 0 };
    const parsed = JSON.parse(raw) as Partial<ScoreRecord>;
    return {
      xWins: typeof parsed.xWins === 'number' ? parsed.xWins : 0,
      oWins: typeof parsed.oWins === 'number' ? parsed.oWins : 0,
      ties: typeof parsed.ties === 'number' ? parsed.ties : 0,
    };
  } catch {
    return { xWins: 0, oWins: 0, ties: 0 };
  }
}

function saveScore(score: ScoreRecord) {
  try {
    localStorage.setItem(SCORE_KEY, JSON.stringify(score));
  } catch {
    // Ignore storage quota errors
  }
}

function evaluateBoard(board: Cell[]): { winner: Mark | null; line: number[] | null; isDraw: boolean } {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c], isDraw: false };
    }
  }
  const isDraw = board.every((cell) => cell !== null);
  return { winner: null, line: null, isDraw };
}

function minimax(board: Cell[], isMaximizing: boolean, botMark: Mark, humanMark: Mark, depth: number): number {
  const res = evaluateBoard(board);
  if (res.winner === botMark) return 10 - depth;
  if (res.winner === humanMark) return depth - 10;
  if (res.isDraw) return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = botMark;
        best = Math.max(best, minimax(board, false, botMark, humanMark, depth + 1));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = humanMark;
        best = Math.min(best, minimax(board, true, botMark, humanMark, depth + 1));
        board[i] = null;
      }
    }
    return best;
  }
}

function pickBotMove(board: Cell[], botMark: Mark, difficulty: BotDifficulty): number | null {
  const emptyIndices = board
    .map((v, idx) => (v === null ? idx : -1))
    .filter((idx) => idx >= 0);
  if (emptyIndices.length === 0) return null;

  const humanMark: Mark = botMark === 'X' ? 'O' : 'X';

  if (difficulty === 'easy') {
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }

  if (difficulty === 'medium' && Math.random() < 0.35) {
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }

  // Optimal Minimax move
  let bestScore = -Infinity;
  let bestMoves: number[] = [];
  for (const idx of emptyIndices) {
    const copy = [...board];
    copy[idx] = botMark;
    const score = minimax(copy, false, botMark, humanMark, 0);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [idx];
    } else if (score === bestScore) {
      bestMoves.push(idx);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

export function TicTacToeGame({ onBackToArcade }: TicTacToeGameProps) {
  const [arcadeSettings] = useState(() => loadArcadeSettings());
  const isCasino = arcadeSettings.theme === 'casino';

  const [mode, setMode] = useState<OpponentMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [humanMark, setHumanMark] = useState<Mark>('X');
  const [board, setBoard] = useState<Cell[]>(() => Array(9).fill(null));
  const [turn, setTurn] = useState<Mark>('X');
  const [score, setScore] = useState<ScoreRecord>(() => loadScore());
  const roundRecordedRef = useRef(false);

  useEffect(() => {
    sfx.muted = arcadeSettings.muted;
  }, [arcadeSettings.muted]);

  const outcome = useMemo(() => evaluateBoard(board), [board]);
  const roundOver = Boolean(outcome.winner || outcome.isDraw);
  const botMark: Mark = humanMark === 'X' ? 'O' : 'X';
  const isBotTurn = mode === 'bot' && !roundOver && turn === botMark;

  // Record round outcome once
  useEffect(() => {
    if (!roundOver || roundRecordedRef.current) return;
    roundRecordedRef.current = true;

    if (outcome.winner === 'X') {
      if (mode === 'bot' && humanMark !== 'X') sfx.hurt();
      else sfx.levelClear();
    } else if (outcome.winner === 'O') {
      if (mode === 'bot' && humanMark !== 'O') sfx.hurt();
      else sfx.levelClear();
    } else {
      sfx.coin();
    }

    setScore((prev) => {
      const next: ScoreRecord = {
        xWins: prev.xWins + (outcome.winner === 'X' ? 1 : 0),
        oWins: prev.oWins + (outcome.winner === 'O' ? 1 : 0),
        ties: prev.ties + (outcome.isDraw ? 1 : 0),
      };
      saveScore(next);
      return next;
    });
  }, [roundOver, outcome, mode, humanMark]);

  // Bot turn automation with natural 420ms delay
  useEffect(() => {
    if (!isBotTurn) return;
    const timer = window.setTimeout(() => {
      const move = pickBotMove(board, botMark, difficulty);
      if (move !== null) {
        sfx.chipClick();
        setBoard((prev) => {
          if (prev[move] !== null) return prev;
          const next = [...prev];
          next[move] = botMark;
          return next;
        });
        setTurn(humanMark);
      }
    }, 420);
    return () => window.clearTimeout(timer);
  }, [isBotTurn, board, botMark, humanMark, difficulty]);

  const resetRound = useCallback(() => {
    setBoard(Array(9).fill(null));
    setTurn('X');
    roundRecordedRef.current = false;
  }, []);

  const handleCellClick = (idx: number) => {
    if (roundOver || isBotTurn || board[idx] !== null) return;
    sfx.chipClick();
    setBoard((prev) => {
      const next = [...prev];
      next[idx] = turn;
      return next;
    });
    setTurn((t) => (t === 'X' ? 'O' : 'X'));
  };

  const statusText = useMemo(() => {
    if (outcome.winner) {
      if (mode === 'bot') {
        return outcome.winner === humanMark ? 'You Win!' : 'Bot Wins!';
      }
      return `Player ${outcome.winner} Wins!`;
    }
    if (outcome.isDraw) return 'Draw Game!';
    if (isBotTurn) return `Bot (${botMark}) is thinking...`;
    if (mode === 'bot') return `Your Turn (${humanMark})`;
    return `Player ${turn}’s Turn`;
  }, [outcome, mode, humanMark, botMark, isBotTurn, turn]);

  const pageClass = isCasino
    ? 'min-h-screen bg-[#0B3B28] text-[#FAF3E0] flex flex-col font-google-sans'
    : 'min-h-screen bg-[#F6F4EF] text-[#1F2421] flex flex-col font-google-sans';

  const headerClass = isCasino
    ? 'border-b border-[#C8A14B]/55 bg-[#080603]/95'
    : 'border-b border-[#E3DDD3] bg-[#F6F4EF]';

  return (
    <div className={pageClass}>
      <header className={headerClass}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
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
              Tic Tac Toe
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm tabular-nums shrink-0">
            <span className={isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'}>X: {score.xWins}</span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className={isCasino ? 'text-[#E7D8B9]' : 'text-[#5E6660]'}>Ties: {score.ties}</span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className={isCasino ? 'text-[#F3D574]' : 'text-[#C25E28]'}>O: {score.oWins}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col items-center justify-center gap-6">
        {/* Controls Strip */}
        <div className="w-full max-w-md flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5" role="group" aria-label="Game mode">
              <button
                type="button"
                onClick={() => {
                  setMode('bot');
                  resetRound();
                }}
                className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'bot'
                    ? isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                      : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                    : isCasino
                    ? 'rounded-sm bg-[#07261A] border-[#C8A14B]/40 text-[#E7D8B9]'
                    : 'rounded-lg bg-white border-[#DDD6CA] text-[#2A302B]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>vs Bot</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('local');
                  resetRound();
                }}
                className={`h-9 px-3 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'local'
                    ? isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                      : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                    : isCasino
                    ? 'rounded-sm bg-[#07261A] border-[#C8A14B]/40 text-[#E7D8B9]'
                    : 'rounded-lg bg-white border-[#DDD6CA] text-[#2A302B]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>2 Players</span>
              </button>
            </div>

            {mode === 'bot' && (
              <div className="flex items-center gap-1" role="group" aria-label="Bot difficulty">
                {(['easy', 'medium', 'unbeatable'] as BotDifficulty[]).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => {
                      setDifficulty(diff);
                      resetRound();
                    }}
                    className={`h-9 px-2.5 border text-xs font-medium capitalize transition-colors cursor-pointer ${
                      difficulty === diff
                        ? isCasino
                          ? 'rounded-sm border-[#F3D574] bg-[#28160F] text-[#F3D574]'
                          : 'rounded-lg border-[#2D6A65] bg-[#E8F3F1] text-[#153935]'
                        : isCasino
                        ? 'rounded-sm border-[#C8A14B]/40 bg-[#07261A] text-[#E7D8B9]'
                        : 'rounded-lg border-[#DDD6CA] bg-white text-[#4D554F]'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            )}
          </div>

          {mode === 'bot' && (
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className={isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'}>
                Play as:
              </span>
              <div className="flex items-center gap-1.5">
                {(['X', 'O'] as Mark[]).map((mark) => (
                  <button
                    key={mark}
                    type="button"
                    onClick={() => {
                      setHumanMark(mark);
                      resetRound();
                    }}
                    className={`h-8 px-3 border text-xs font-semibold transition-colors cursor-pointer ${
                      humanMark === mark
                        ? isCasino
                          ? 'rounded-sm border-[#F3D574] bg-[#28160F] text-[#F3D574]'
                          : 'rounded-md border-[#2D6A65] bg-[#2D6A65] text-white'
                        : isCasino
                        ? 'rounded-sm border-[#C8A14B]/40 bg-[#07261A] text-[#E7D8B9]'
                        : 'rounded-md border-[#DDD6CA] bg-white text-[#4D554F]'
                    }`}
                  >
                    {mark} {mark === 'X' ? '(First)' : '(Second)'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Status Banner */}
        <div
          className={`w-full max-w-md px-4 py-3 border text-center text-sm sm:text-base font-semibold ${
            isCasino
              ? 'border-[#C8A14B]/55 bg-[#07261A]/90 text-[#F3D574]'
              : 'border-[#DDD6CA] bg-white rounded-xl text-[#1F2421]'
          }`}
        >
          {statusText}
        </div>

        {/* 3x3 Board */}
        <div
          className={`w-full max-w-[360px] aspect-square grid grid-cols-3 grid-rows-3 border-2 select-none ${
            isCasino
              ? 'border-[#C8A14B] bg-[#3D2314] gap-[3px] shadow-[0_20px_45px_rgba(0,0,0,0.5)]'
              : 'border-[#3C453F] bg-[#3C453F] gap-[3px] rounded-xl overflow-hidden shadow-sm'
          }`}
        >
          {board.map((val, idx) => {
            const isWinCell = outcome.line?.includes(idx) ?? false;
            const canClick = !roundOver && !isBotTurn && val === null;

            const bg = isWinCell
              ? isCasino
                ? 'bg-[#E5CE9A]'
                : 'bg-[#D3E5E1]'
              : isCasino
              ? 'bg-[#FBF4E4] hover:bg-[#F3E8CE]'
              : 'bg-white hover:bg-[#FAF8F4]';

            return (
              <button
                key={idx}
                type="button"
                disabled={!canClick}
                onClick={() => handleCellClick(idx)}
                aria-label={`Square ${idx + 1}${val ? `, ${val}` : ''}`}
                className={`flex items-center justify-center transition-colors ${
                  canClick ? 'cursor-pointer' : 'cursor-default'
                } ${bg}`}
              >
                {val === 'X' && (
                  <span
                    className={`text-5xl sm:text-6xl font-extrabold leading-none ${
                      isCasino ? 'text-[#8C1D18]' : 'text-[#2D6A65]'
                    }`}
                  >
                    X
                  </span>
                )}
                {val === 'O' && (
                  <span
                    className={`text-5xl sm:text-6xl font-extrabold leading-none ${
                      isCasino ? 'text-[#B57B14]' : 'text-[#C25E28]'
                    }`}
                  >
                    O
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={resetRound}
            className={`h-10 px-4 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              isCasino
                ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] border border-[#FCE79C]/60'
                : 'rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>{roundOver ? 'Play Again' : 'Restart Round'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const zero = { xWins: 0, oWins: 0, ties: 0 };
              setScore(zero);
              saveScore(zero);
              resetRound();
            }}
            className={`h-10 px-3.5 border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              isCasino
                ? 'rounded-sm border-[#C8A14B]/45 bg-[#07261A] hover:bg-[#0D3826] text-[#E7D8B9]'
                : 'rounded-lg border-[#DDD6CA] bg-white hover:bg-[#EFECE6] text-[#4D554F]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Score</span>
          </button>
        </div>
      </main>
    </div>
  );
}
