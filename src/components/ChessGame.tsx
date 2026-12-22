import {
  ArrowLeft,
  ArrowUpDown,
  Bot,
  RefreshCw,
  RotateCcw,
  Undo2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  applyMove,
  ChessBotDifficulty,
  ChessColor,
  ChessMove,
  ChessState,
  createInitialChessState,
  evaluateChessStatus,
  getCapturedFromState,
  getLegalMovesFromSquare,
  getMoveBlockReason,
  pickChessBotMove,
  PromotionType,
  Square,
} from '../engine/chessEngine';
import { loadArcadeSettings } from '../utils/arcadeSettings';
import { ChessPieceIcon } from './ChessPieceIcon';

interface ChessGameProps {
  onBackToArcade: () => void;
}

type OpponentMode = 'bot' | 'local';

interface ChessScore {
  whiteWins: number;
  blackWins: number;
  draws: number;
}

const SCORE_KEY = 'the_arcade_chess_score_v1';
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PROMO_NAMES: Record<PromotionType, string> = {
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
};

function loadScore(): ChessScore {
  try {
    const raw = localStorage.getItem(SCORE_KEY);
    if (!raw) return { whiteWins: 0, blackWins: 0, draws: 0 };
    const parsed = JSON.parse(raw) as Partial<ChessScore>;
    return {
      whiteWins: typeof parsed.whiteWins === 'number' ? parsed.whiteWins : 0,
      blackWins: typeof parsed.blackWins === 'number' ? parsed.blackWins : 0,
      draws: typeof parsed.draws === 'number' ? parsed.draws : 0,
    };
  } catch {
    return { whiteWins: 0, blackWins: 0, draws: 0 };
  }
}

function saveScore(score: ChessScore) {
  try {
    localStorage.setItem(SCORE_KEY, JSON.stringify(score));
  } catch {
    // Ignore storage quota errors
  }
}

export function ChessGame({ onBackToArcade }: ChessGameProps) {
  const [arcadeSettings] = useState(() => loadArcadeSettings());
  const isCasino = arcadeSettings.theme === 'casino';

  const [mode, setMode] = useState<OpponentMode>('bot');
  const [difficulty, setDifficulty] = useState<ChessBotDifficulty>('medium');
  const [humanColor, setHumanColor] = useState<ChessColor>('w');
  const [flipped, setFlipped] = useState(false);

  const [gameState, setGameState] = useState<ChessState>(() => createInitialChessState());
  const [snapshots, setSnapshots] = useState<ChessState[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<ChessMove[] | null>(null);
  const [moveHint, setMoveHint] = useState<string | null>(null);
  const [hintAttacker, setHintAttacker] = useState<Square | null>(null);
  const [score, setScore] = useState<ChessScore>(() => loadScore());

  const roundRecordedRef = useRef(false);
  const moveListEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    sfx.muted = arcadeSettings.muted;
  }, [arcadeSettings.muted]);

  const status = useMemo(() => evaluateChessStatus(gameState), [gameState]);
  const captured = useMemo(() => getCapturedFromState(gameState), [gameState]);

  const botColor: ChessColor = humanColor === 'w' ? 'b' : 'w';
  const isBotTurn =
    mode === 'bot' && !status.isGameOver && !pendingPromotion && gameState.turn === botColor;

  const legalMovesForSelected = useMemo(() => {
    if (!selectedSquare || isBotTurn || status.isGameOver) return [];
    return getLegalMovesFromSquare(gameState, selectedSquare);
  }, [gameState, selectedSquare, isBotTurn, status.isGameOver]);

  // Auto-scroll move history
  useEffect(() => {
    moveListEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [gameState.history.length]);

  // Record finished match score once
  useEffect(() => {
    if (!status.isGameOver || roundRecordedRef.current) return;
    roundRecordedRef.current = true;

    if (status.winner) {
      if (mode === 'bot' && status.winner !== humanColor) sfx.hurt();
      else sfx.levelClear();
    } else {
      sfx.coin();
    }

    setScore((prev) => {
      const next: ChessScore = {
        whiteWins: prev.whiteWins + (status.winner === 'w' ? 1 : 0),
        blackWins: prev.blackWins + (status.winner === 'b' ? 1 : 0),
        draws: prev.draws + (status.isDraw ? 1 : 0),
      };
      saveScore(next);
      return next;
    });
  }, [status, mode, humanColor]);

  const commitMove = useCallback((move: ChessMove, prevState: ChessState) => {
    const nextState = applyMove(prevState, move);
    const nextStatus = evaluateChessStatus(nextState);

    if (!nextStatus.isGameOver) {
      if (nextStatus.inCheck) sfx.hurt();
      else if (move.captured) sfx.coin();
      else sfx.chipClick();
    }

    setSnapshots((prev) => [...prev, prevState]);
    setGameState(nextState);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setHintAttacker(null);
    if (move.promotion) {
      const teamLabel = move.piece.color === 'w' ? 'White' : 'Black';
      setMoveHint(`${teamLabel} pawn promoted to a ${teamLabel} ${PROMO_NAMES[move.promotion]}.`);
    } else {
      setMoveHint(null);
    }
  }, []);

  // Bot automatic move with natural thinking delay
  useEffect(() => {
    if (!isBotTurn) return;
    const currentSnapshot = gameState;
    const timer = window.setTimeout(() => {
      const botMove = pickChessBotMove(currentSnapshot, difficulty);
      if (botMove) {
        commitMove(botMove, currentSnapshot);
      }
    }, 420);
    return () => window.clearTimeout(timer);
  }, [isBotTurn, gameState, difficulty, commitMove]);

  const resetGame = useCallback((nextFlipped?: boolean) => {
    setGameState(createInitialChessState());
    setSnapshots([]);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setMoveHint(null);
    setHintAttacker(null);
    roundRecordedRef.current = false;
    if (typeof nextFlipped === 'boolean') setFlipped(nextFlipped);
  }, []);

  const handleUndo = useCallback(() => {
    if (snapshots.length === 0 || pendingPromotion) return;
    sfx.chipClick();
    roundRecordedRef.current = false;

    // In vs Bot mode, undo back to the human's turn when possible
    if (mode === 'bot' && gameState.turn === humanColor && snapshots.length >= 2) {
      const target = snapshots[snapshots.length - 2];
      setGameState(target);
      setSnapshots((prev) => prev.slice(0, -2));
    } else {
      const target = snapshots[snapshots.length - 1];
      setGameState(target);
      setSnapshots((prev) => prev.slice(0, -1));
    }
    setSelectedSquare(null);
    setPendingPromotion(null);
    setMoveHint(null);
    setHintAttacker(null);
  }, [snapshots, pendingPromotion, mode, gameState.turn, humanColor]);

  const handleSquareClick = (row: number, col: number) => {
    if (status.isGameOver || isBotTurn || pendingPromotion) return;

    const clickedPiece = gameState.board[row][col];

    // If a piece is already selected, check if clicked square is a legal destination
    if (selectedSquare) {
      const matchingMoves = legalMovesForSelected.filter(
        (m) => m.to.row === row && m.to.col === col
      );
      if (matchingMoves.length > 0) {
        if (matchingMoves.length > 1 && matchingMoves.every((m) => Boolean(m.promotion))) {
          setPendingPromotion(matchingMoves);
          return;
        }
        commitMove(matchingMoves[0], gameState);
        return;
      }

      // Allow castling by clicking King then own Rook on that side
      const selectedPiece = gameState.board[selectedSquare.row][selectedSquare.col];
      if (
        selectedPiece?.type === 'k' &&
        clickedPiece?.type === 'r' &&
        clickedPiece.color === gameState.turn &&
        selectedSquare.row === row
      ) {
        const castleMove =
          col === 7
            ? legalMovesForSelected.find((m) => m.isCastleKing)
            : col === 0
            ? legalMovesForSelected.find((m) => m.isCastleQueen)
            : undefined;
        if (castleMove) {
          commitMove(castleMove, gameState);
          return;
        }
      }

      // Clicking the same square again deselects
      if (selectedSquare.row === row && selectedSquare.col === col) {
        setSelectedSquare(null);
        setMoveHint(null);
        setHintAttacker(null);
        return;
      }

      // Explain why an attempted move is blocked (pin, check, castling, pawn rule)
      if (!clickedPiece || clickedPiece.color !== gameState.turn) {
        const explanation = getMoveBlockReason(gameState, selectedSquare, { row, col });
        if (explanation) {
          sfx.chipClick();
          setMoveHint(explanation.reason);
          setHintAttacker(explanation.attacker ?? null);
          return;
        }
      }
    }

    // Select own piece
    if (clickedPiece && clickedPiece.color === gameState.turn) {
      sfx.chipClick();
      setSelectedSquare({ row, col });
      setMoveHint(null);
      setHintAttacker(null);
    } else {
      setSelectedSquare(null);
      setMoveHint(null);
      setHintAttacker(null);
    }
  };

  const statusText = useMemo(() => {
    if (status.isCheckmate) {
      const winnerLabel = status.winner === 'w' ? 'White' : 'Black';
      if (mode === 'bot') {
        return status.winner === humanColor
          ? `Checkmate · You Win (${winnerLabel})!`
          : `Checkmate · Bot Wins (${winnerLabel})!`;
      }
      return `Checkmate · ${winnerLabel} Wins!`;
    }
    if (status.isStalemate) return 'Stalemate · Draw!';
    if (status.isInsufficientMaterial) return 'Draw · Insufficient Material';
    if (status.isFiftyMoveDraw) return 'Draw · 50-Move Rule';
    if (status.isThreefoldRepetition) return 'Draw · Threefold Repetition';

    const side = gameState.turn === 'w' ? 'White' : 'Black';
    if (isBotTurn) return `Bot (${side}) is thinking...`;
    if (status.inCheck) {
      return mode === 'bot' ? `Your Turn (${side}) · Check!` : `${side} to Move · Check!`;
    }
    return mode === 'bot' ? `Your Turn (${side})` : `${side} to Move`;
  }, [status, gameState.turn, mode, humanColor, isBotTurn]);

  // Format move history into pairs (1. e4 e5)
  const movePairs = useMemo(() => {
    const pairs: { num: number; white: string; black?: string }[] = [];
    for (let i = 0; i < gameState.history.length; i += 2) {
      pairs.push({
        num: i / 2 + 1,
        white: gameState.history[i].san,
        black: gameState.history[i + 1]?.san,
      });
    }
    return pairs;
  }, [gameState.history]);

  const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const pageClass = isCasino
    ? 'min-h-screen bg-[#0B3B28] text-[#FAF3E0] flex flex-col font-google-sans'
    : 'min-h-screen bg-[#F6F4EF] text-[#1F2421] flex flex-col font-google-sans';

  const headerClass = isCasino
    ? 'border-b border-[#C8A14B]/55 bg-[#080603]/95'
    : 'border-b border-[#E3DDD3] bg-[#F6F4EF]';

  const promoChoices: { type: PromotionType; label: string }[] = [
    { type: 'q', label: 'Queen' },
    { type: 'r', label: 'Rook' },
    { type: 'b', label: 'Bishop' },
    { type: 'n', label: 'Knight' },
  ];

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
              Chess
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm tabular-nums shrink-0">
            <span className={isCasino ? 'text-[#FAF3E0]' : 'text-[#2D6A65]'}>
              White: {score.whiteWins}
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className={isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'}>
              Draw: {score.draws}
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span className={isCasino ? 'text-[#F3D574]' : 'text-[#3C453F]'}>
              Black: {score.blackWins}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-5 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-6">
        {/* Board Column */}
        <div className="w-full max-w-[540px] flex flex-col gap-2.5 shrink-0">
          {/* Top Opponent Captured Bar */}
          <div
            className={`min-h-[28px] px-2 flex items-center justify-between gap-2 text-xs ${
              isCasino ? 'text-[#E7D8B9]' : 'text-[#4D554F]'
            }`}
          >
            <div className="flex items-center gap-1 flex-wrap">
              <span className="font-semibold mr-1">{flipped ? 'White' : 'Black'}</span>
              {(flipped ? captured.capturedByWhite : captured.capturedByBlack).map((t, i) => (
                <div key={`${t}-${i}`} className="w-4 h-4 shrink-0">
                  <ChessPieceIcon color={flipped ? 'b' : 'w'} type={t} />
                </div>
              ))}
            </div>
            {(flipped ? captured.advantage > 0 : captured.advantage < 0) && (
              <span className="font-semibold tabular-nums">
                +{Math.abs(captured.advantage)}
              </span>
            )}
          </div>

          {/* 8x8 Chess Board */}
          <div
            className={`relative w-full aspect-square grid grid-cols-8 grid-rows-8 border-2 select-none ${
              isCasino
                ? 'border-[#C8A14B] bg-[#2D1A0E] shadow-[0_22px_50px_rgba(0,0,0,0.58)]'
                : 'border-[#3C453F] bg-[#3C453F] rounded-lg overflow-hidden shadow-sm'
            }`}
            role="grid"
            aria-label="Chess board"
          >
            {rows.map((r, rIdx) =>
              cols.map((c, cIdx) => {
                const piece = gameState.board[r][c];
                const isLight = (r + c) % 2 === 0;
                const isSelected =
                  selectedSquare?.row === r && selectedSquare?.col === c;
                const isLastMoveSq =
                  (gameState.lastMove?.from.row === r &&
                    gameState.lastMove?.from.col === c) ||
                  (gameState.lastMove?.to.row === r &&
                    gameState.lastMove?.to.col === c);
                const legalTarget = legalMovesForSelected.find(
                  (m) => m.to.row === r && m.to.col === c
                );
                const isKingChecked =
                  status.inCheck &&
                  piece?.type === 'k' &&
                  piece.color === gameState.turn;
                const isHintAttacker =
                  hintAttacker?.row === r && hintAttacker?.col === c;

                let bg = isCasino
                  ? isLight
                    ? 'bg-[#EFE0BF]'
                    : 'bg-[#5B3620]'
                  : isLight
                  ? 'bg-[#F0ECE2]'
                  : 'bg-[#5E7C76]';

                if (isLastMoveSq) {
                  bg = isCasino
                    ? isLight
                      ? 'bg-[#E5CE7A]'
                      : 'bg-[#8F6E24]'
                    : isLight
                    ? 'bg-[#D6E5BE]'
                    : 'bg-[#6F8F5C]';
                }
                if (isSelected) {
                  bg = isCasino ? 'bg-[#D4A73D]' : 'bg-[#99C2BA]';
                }
                if (isKingChecked) {
                  bg = 'bg-[#B9382C]';
                }
                if (isHintAttacker) {
                  bg = 'bg-[#C4512D]';
                }

                const showRank = cIdx === 0;
                const showFile = rIdx === 7;
                const coordColor = isKingChecked
                  ? 'text-white/90'
                  : isCasino
                  ? isLight
                    ? 'text-[#5B3620]/80'
                    : 'text-[#EFE0BF]/80'
                  : isLight
                  ? 'text-[#4D635F]/85'
                  : 'text-[#F0ECE2]/85';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleSquareClick(r, c)}
                    aria-label={`${FILES[c]}${8 - r}${
                      piece
                        ? `, ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}`
                        : ''
                    }`}
                    className={`relative flex items-center justify-center p-[6%] transition-colors cursor-pointer ${bg}`}
                  >
                    {showRank && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-0.5 left-1 text-[10px] font-semibold leading-none pointer-events-none ${coordColor}`}
                      >
                        {8 - r}
                      </span>
                    )}
                    {showFile && (
                      <span
                        aria-hidden="true"
                        className={`absolute bottom-0.5 right-1 text-[10px] font-semibold leading-none pointer-events-none ${coordColor}`}
                      >
                        {FILES[c]}
                      </span>
                    )}

                    {piece && (
                      <ChessPieceIcon
                        color={piece.color}
                        type={piece.type}
                        className="w-full h-full relative z-10 pointer-events-none"
                      />
                    )}

                    {legalTarget && !piece && (
                      <span
                        aria-hidden="true"
                        className={`absolute w-[28%] h-[28%] rounded-full pointer-events-none z-20 ${
                          isCasino ? 'bg-[#1C1008]/40' : 'bg-[#1F2421]/30'
                        }`}
                      />
                    )}
                    {legalTarget && piece && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-[6%] rounded-full border-[3.5px] pointer-events-none z-20 ${
                          isCasino ? 'border-[#1C1008]/45' : 'border-[#1F2421]/40'
                        }`}
                      />
                    )}
                  </button>
                );
              })
            )}

            {/* Promotion Picker Overlay */}
            {pendingPromotion && (() => {
              const promoColor = pendingPromotion[0].piece.color;
              const promoColorLabel = promoColor === 'w' ? 'White' : 'Black';
              return (
                <div
                  className="absolute inset-0 z-30 bg-slate-950/65 flex items-center justify-center p-4"
                  role="dialog"
                  aria-modal="true"
                  aria-label={`Promote ${promoColorLabel} pawn`}
                >
                  <div
                    className={`p-4 border-2 flex flex-col items-center gap-3 ${
                      isCasino
                        ? 'bg-[#1A0F0A] border-[#C8A14B] text-[#FAF3E0]'
                        : 'bg-white border-[#DDD6CA] rounded-xl text-[#1F2421] shadow-xl'
                    }`}
                  >
                    <div className="text-center">
                      <span className="text-sm font-semibold block">
                        Promote {promoColorLabel} Pawn
                      </span>
                      <span
                        className={`text-xs ${
                          isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'
                        }`}
                      >
                        Pick a {promoColorLabel.toLowerCase()} piece for your team
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {promoChoices.map(({ type, label }) => {
                        const move = pendingPromotion.find((m) => m.promotion === type);
                        if (!move) return null;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => commitMove(move, gameState)}
                            aria-label={`Promote to ${promoColorLabel} ${label}`}
                            className={`w-14 h-14 p-1.5 border flex items-center justify-center transition-colors cursor-pointer ${
                              isCasino
                                ? 'rounded-sm border-[#C8A14B] bg-[#C8B28E] hover:bg-[#D8C4A3]'
                                : 'rounded-lg border-[#C8C0B2] bg-[#E5DFD3] hover:bg-[#D5E6E2]'
                            }`}
                          >
                            <ChessPieceIcon color={promoColor} type={type} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Bottom Player Captured Bar */}
          <div
            className={`min-h-[28px] px-2 flex items-center justify-between gap-2 text-xs ${
              isCasino ? 'text-[#E7D8B9]' : 'text-[#4D554F]'
            }`}
          >
            <div className="flex items-center gap-1 flex-wrap">
              <span className="font-semibold mr-1">{flipped ? 'Black' : 'White'}</span>
              {(flipped ? captured.capturedByBlack : captured.capturedByWhite).map((t, i) => (
                <div key={`${t}-${i}`} className="w-4 h-4 shrink-0">
                  <ChessPieceIcon color={flipped ? 'w' : 'b'} type={t} />
                </div>
              ))}
            </div>
            {(flipped ? captured.advantage < 0 : captured.advantage > 0) && (
              <span className="font-semibold tabular-nums">
                +{Math.abs(captured.advantage)}
              </span>
            )}
          </div>
        </div>

        {/* Controls & Move List Column */}
        <div className="w-full max-w-[540px] lg:max-w-[320px] flex flex-col gap-4 shrink-0">
          {/* Status Banner */}
          <div
            className={`px-4 py-3 border text-center flex flex-col gap-1 ${
              status.inCheck && !status.isCheckmate
                ? 'border-[#B9382C] bg-[#7A1E18] text-[#FAF3E0]'
                : isCasino
                ? 'border-[#C8A14B]/55 bg-[#07261A]/90 text-[#F3D574]'
                : 'border-[#DDD6CA] bg-white rounded-xl text-[#1F2421]'
            }`}
          >
            <span className="text-sm font-semibold">{statusText}</span>
            {moveHint && (
              <span
                className={`text-xs font-medium ${
                  status.inCheck && !status.isCheckmate
                    ? 'text-[#FDE68A]'
                    : isCasino
                    ? 'text-[#FAF3E0]'
                    : 'text-[#2D6A65]'
                }`}
              >
                {moveHint}
              </span>
            )}
          </div>

          {/* Settings Card */}
          <div
            className={`p-4 border flex flex-col gap-3 ${
              isCasino
                ? 'border-[#C8A14B]/45 bg-[#07261A]/85'
                : 'border-[#DDD6CA] bg-white rounded-xl'
            }`}
          >
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Game mode">
              <button
                type="button"
                onClick={() => {
                  setMode('bot');
                  resetGame(humanColor === 'b');
                }}
                className={`h-9 px-2.5 border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'bot'
                    ? isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                      : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                    : isCasino
                    ? 'rounded-sm bg-[#0B3B28] border-[#C8A14B]/40 text-[#E7D8B9]'
                    : 'rounded-lg bg-[#FAF8F4] border-[#DDD6CA] text-[#2A302B]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>vs Bot</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('local');
                  resetGame(false);
                }}
                className={`h-9 px-2.5 border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'local'
                    ? isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                      : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                    : isCasino
                    ? 'rounded-sm bg-[#0B3B28] border-[#C8A14B]/40 text-[#E7D8B9]'
                    : 'rounded-lg bg-[#FAF8F4] border-[#DDD6CA] text-[#2A302B]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>2 Players</span>
              </button>
            </div>

            {mode === 'bot' && (
              <>
                {/* Bot Difficulty */}
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Difficulty">
                  {(['easy', 'medium', 'hard'] as ChessBotDifficulty[]).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => {
                        setDifficulty(diff);
                        resetGame(humanColor === 'b');
                      }}
                      className={`h-8 border text-xs font-medium capitalize transition-colors cursor-pointer ${
                        difficulty === diff
                          ? isCasino
                            ? 'rounded-sm border-[#F3D574] bg-[#28160F] text-[#F3D574]'
                            : 'rounded-md border-[#2D6A65] bg-[#E8F3F1] text-[#153935]'
                          : isCasino
                          ? 'rounded-sm border-[#C8A14B]/35 bg-[#0B3B28] text-[#E7D8B9]'
                          : 'rounded-md border-[#DDD6CA] bg-white text-[#4D554F]'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>

                {/* Play As Side */}
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="Play as">
                  {(['w', 'b'] as ChessColor[]).map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => {
                        setHumanColor(color);
                        resetGame(color === 'b');
                      }}
                      className={`h-8 px-2 border text-xs font-medium transition-colors cursor-pointer ${
                        humanColor === color
                          ? isCasino
                            ? 'rounded-sm border-[#F3D574] bg-[#28160F] text-[#F3D574]'
                            : 'rounded-md border-[#2D6A65] bg-[#2D6A65] text-white'
                          : isCasino
                          ? 'rounded-sm border-[#C8A14B]/35 bg-[#0B3B28] text-[#E7D8B9]'
                          : 'rounded-md border-[#DDD6CA] bg-white text-[#4D554F]'
                      }`}
                    >
                      Play as {color === 'w' ? 'White' : 'Black'}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Utility Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={snapshots.length === 0 || isBotTurn || Boolean(pendingPromotion)}
                className={`h-9 px-3 border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                  isCasino
                    ? 'rounded-sm border-[#C8A14B]/45 bg-[#0B3B28] hover:bg-[#0D3826] text-[#E7D8B9]'
                    : 'rounded-lg border-[#DDD6CA] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#2A302B]'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className={`h-9 px-3 border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isCasino
                    ? 'rounded-sm border-[#C8A14B]/45 bg-[#0B3B28] hover:bg-[#0D3826] text-[#E7D8B9]'
                    : 'rounded-lg border-[#DDD6CA] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#2A302B]'
                }`}
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>Flip Board</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => resetGame()}
                className={`h-9 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isCasino
                    ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] border border-[#FCE79C]/60'
                    : 'rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>New Game</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const zero = { whiteWins: 0, blackWins: 0, draws: 0 };
                  setScore(zero);
                  saveScore(zero);
                }}
                className={`h-9 px-3 border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isCasino
                    ? 'rounded-sm border-[#C8A14B]/45 bg-[#0B3B28] hover:bg-[#0D3826] text-[#E7D8B9]'
                    : 'rounded-lg border-[#DDD6CA] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#4D554F]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Score</span>
              </button>
            </div>
          </div>

          {/* Move History */}
          <div
            className={`p-3.5 border flex flex-col gap-2 ${
              isCasino
                ? 'border-[#C8A14B]/45 bg-[#07261A]/85'
                : 'border-[#DDD6CA] bg-white rounded-xl'
            }`}
          >
            <div
              className={`text-xs font-semibold border-b pb-1.5 ${
                isCasino
                  ? 'border-[#C8A14B]/30 text-[#F3D574]'
                  : 'border-[#EAE4DA] text-[#1F2421]'
              }`}
            >
              Moves
            </div>
            <div className="h-[168px] overflow-y-auto overscroll-contain text-xs tabular-nums flex flex-col gap-1 pr-1">
              {movePairs.length === 0 ? (
                <p className={isCasino ? 'text-[#C8B898]' : 'text-[#6A726C]'}>
                  White moves first. Select a piece to see legal squares.
                </p>
              ) : (
                movePairs.map((pair) => (
                  <div
                    key={pair.num}
                    className={`grid grid-cols-[2rem_1fr_1fr] gap-2 px-1.5 py-0.5 ${
                      isCasino ? 'odd:bg-[#0B3B28]/70' : 'odd:bg-[#F6F4EF] rounded-xs'
                    }`}
                  >
                    <span className={isCasino ? 'text-[#C8B898]' : 'text-[#6A726C]'}>
                      {pair.num}.
                    </span>
                    <span className="font-medium">{pair.white}</span>
                    <span className="font-medium">{pair.black ?? ''}</span>
                  </div>
                ))
              )}
              <div ref={moveListEndRef} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
