export type ChessColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionType = 'q' | 'r' | 'b' | 'n';

export interface ChessPiece {
  color: ChessColor;
  type: PieceType;
}

export type Board = (ChessPiece | null)[][]; // [row][col], row 0 = rank 8 (Black back rank), row 7 = rank 1 (White back rank)

export interface Square {
  row: number;
  col: number;
}

export interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export interface ChessMove {
  from: Square;
  to: Square;
  piece: ChessPiece;
  captured?: ChessPiece;
  promotion?: PromotionType;
  isEnPassant?: boolean;
  isCastleKing?: boolean;
  isCastleQueen?: boolean;
  san?: string;
}

export interface ChessState {
  board: Board;
  turn: ChessColor;
  castling: CastlingRights;
  enPassantTarget: Square | null;
  halfMoveClock: number;
  fullMoveNumber: number;
  lastMove: ChessMove | null;
  history: { san: string; color: ChessColor; from: Square; to: Square }[];
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  positionCounts: Record<string, number>;
}

export type ChessBotDifficulty = 'easy' | 'medium' | 'hard';

export interface ChessStatus {
  inCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isInsufficientMaterial: boolean;
  isFiftyMoveDraw: boolean;
  isThreefoldRepetition: boolean;
  isDraw: boolean;
  isGameOver: boolean;
  winner: ChessColor | null;
  reason:
    | 'checkmate'
    | 'stalemate'
    | 'insufficient'
    | 'fifty-move'
    | 'repetition'
    | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function opponent(color: ChessColor): ChessColor {
  return color === 'w' ? 'b' : 'w';
}

export function squareToAlgebraic(sq: Square): string {
  return `${FILES[sq.col]}${8 - sq.row}`;
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function positionKey(
  board: Board,
  turn: ChessColor,
  castling: CastlingRights,
  enPassantTarget: Square | null
): string {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) {
        empty++;
      } else {
        if (empty > 0) {
          out += empty;
          empty = 0;
        }
        out += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (empty > 0) out += empty;
    if (r < 7) out += '/';
  }
  const cStr =
    `${castling.wK ? 'K' : ''}${castling.wQ ? 'Q' : ''}${castling.bK ? 'k' : ''}${castling.bQ ? 'q' : ''}` ||
    '-';
  const epStr = enPassantTarget ? squareToAlgebraic(enPassantTarget) : '-';
  return `${out} ${turn} ${cStr} ${epStr}`;
}

export function createInitialChessState(): ChessState {
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: Board = Array.from({ length: 8 }, () => Array<ChessPiece | null>(8).fill(null));

  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRank[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRank[c] };
  }

  const castling: CastlingRights = { wK: true, wQ: true, bK: true, bQ: true };
  const key = positionKey(board, 'w', castling, null);

  return {
    board,
    turn: 'w',
    castling,
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
    lastMove: null,
    history: [],
    capturedByWhite: [],
    capturedByBlack: [],
    positionCounts: { [key]: 1 },
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function findKing(board: Board, color: ChessColor): Square | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') {
        return { row: r, col: c };
      }
    }
  }
  return null;
}

export function isSquareAttacked(board: Board, target: Square, byColor: ChessColor): boolean {
  const { row: tr, col: tc } = target;

  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1; // Pawns of byColor sit one row "behind" target
  const pr = tr + pawnDir;
  if (inBounds(pr, tc - 1)) {
    const p = board[pr][tc - 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }
  if (inBounds(pr, tc + 1)) {
    const p = board[pr][tc + 1];
    if (p && p.color === byColor && p.type === 'p') return true;
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = tr + dr;
    const nc = tc + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = tr + dr;
      const kc = tc + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Diagonal rays (bishop / queen)
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Straight rays (rook / queen)
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function findAttackingSquare(
  board: Board,
  target: Square,
  byColor: ChessColor
): Square | null {
  const { row: tr, col: tc } = target;

  // Pawn attacks
  const pawnDir = byColor === 'w' ? 1 : -1;
  const pr = tr + pawnDir;
  for (const dc of [-1, 1]) {
    if (inBounds(pr, tc + dc)) {
      const p = board[pr][tc + dc];
      if (p && p.color === byColor && p.type === 'p') {
        return { row: pr, col: tc + dc };
      }
    }
  }

  // Knight attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = tr + dr;
    const nc = tc + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === 'n') {
        return { row: nr, col: nc };
      }
    }
  }

  // Diagonal rays (bishop / queen)
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) {
          return { row: r, col: c };
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Straight rays (rook / queen)
  const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of orthoDirs) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) {
          return { row: r, col: c };
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = tr + dr;
      const kc = tc + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === byColor && p.type === 'k') {
          return { row: kr, col: kc };
        }
      }
    }
  }

  return null;
}

export function isInCheck(board: Board, color: ChessColor): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king, opponent(color));
}

export interface MoveBlockExplanation {
  reason: string;
  attacker?: Square;
}

export function getMoveBlockReason(
  state: ChessState,
  from: Square,
  to: Square
): MoveBlockExplanation | null {
  const piece = state.board[from.row][from.col];
  if (!piece || piece.color !== state.turn) return null;

  const pseudo = generatePseudoMoves(state, state.turn).filter(
    (m) => m.from.row === from.row && m.from.col === from.col
  );
  const matchedPseudo = pseudo.find((m) => m.to.row === to.row && m.to.col === to.col);

  if (matchedPseudo) {
    const nextBoard = applyMoveToBoard(state.board, matchedPseudo);
    const king = findKing(nextBoard, state.turn);
    if (king) {
      const attacker = findAttackingSquare(nextBoard, king, opponent(state.turn)) ?? undefined;
      if (isInCheck(state.board, state.turn)) {
        return {
          reason: 'Your King is in check — block, capture, or move the King.',
          attacker,
        };
      }
      return {
        reason:
          piece.type === 'k'
            ? 'Your King cannot move into check.'
            : 'Pinned — moving there exposes your King to check.',
        attacker,
      };
    }
  }

  // Helpful feedback for common castling & pawn direction rules
  const target = state.board[to.row][to.col];
  if (piece.type === 'k' && Math.abs(to.col - from.col) === 2 && to.row === from.row) {
    if (isInCheck(state.board, state.turn)) {
      const king = findKing(state.board, state.turn);
      const attacker = king
        ? findAttackingSquare(state.board, king, opponent(state.turn)) ?? undefined
        : undefined;
      return { reason: 'You cannot castle while in check.', attacker };
    }
    const isKingSide = to.col > from.col;
    const canRight =
      state.turn === 'w'
        ? isKingSide
          ? state.castling.wK
          : state.castling.wQ
        : isKingSide
        ? state.castling.bK
        : state.castling.bQ;
    if (!canRight) {
      return { reason: 'Castling is no longer available on that side.' };
    }
    const passCol = isKingSide ? 5 : 3;
    const attacker = findAttackingSquare(
      state.board,
      { row: from.row, col: passCol },
      opponent(state.turn)
    );
    if (attacker) {
      return { reason: 'Cannot castle through an attacked square.', attacker };
    }
  }

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const dr = to.row - from.row;
    const dc = to.col - from.col;
    if (dr === dir && dc === 0 && target && target.color !== piece.color) {
      return { reason: 'Pawns capture diagonally, not straight ahead.' };
    }
    if (dr === -dir && Math.abs(dc) <= 1) {
      return { reason: 'Pawns can only move forward.' };
    }
  }

  return null;
}

function generatePseudoMoves(state: ChessState, color: ChessColor): ChessMove[] {
  const moves: ChessMove[] = [];
  const { board, castling, enPassantTarget } = state;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.color !== color) continue;
      const from: Square = { row: r, col: c };

      if (piece.type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const promoRow = color === 'w' ? 0 : 7;

        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n'] as PromotionType[]) {
              moves.push({ from, to: { row: r1, col: c }, piece, promotion: promo });
            }
          } else {
            moves.push({ from, to: { row: r1, col: c }, piece });
            const r2 = r + dir * 2;
            if (r === startRow && !board[r2][c]) {
              moves.push({ from, to: { row: r2, col: c }, piece });
            }
          }
        }

        // Diagonal captures + en passant
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          if (target && target.color !== color) {
            if (r1 === promoRow) {
              for (const promo of ['q', 'r', 'b', 'n'] as PromotionType[]) {
                moves.push({
                  from,
                  to: { row: r1, col: nc },
                  piece,
                  captured: target,
                  promotion: promo,
                });
              }
            } else {
              moves.push({ from, to: { row: r1, col: nc }, piece, captured: target });
            }
          } else if (
            enPassantTarget &&
            enPassantTarget.row === r1 &&
            enPassantTarget.col === nc
          ) {
            const epPawn = board[r][nc];
            if (epPawn && epPawn.color !== color && epPawn.type === 'p') {
              moves.push({
                from,
                to: { row: r1, col: nc },
                piece,
                captured: epPawn,
                isEnPassant: true,
              });
            }
          }
        }
      } else if (piece.type === 'n') {
        const offsets = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ];
        for (const [dr, dc] of offsets) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = board[nr][nc];
          if (!target || target.color !== color) {
            moves.push({ from, to: { row: nr, col: nc }, piece, captured: target ?? undefined });
          }
        }
      } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
        const dirs: [number, number][] = [];
        if (piece.type === 'b' || piece.type === 'q') {
          dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        }
        if (piece.type === 'r' || piece.type === 'q') {
          dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        }
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = board[nr][nc];
            if (!target) {
              moves.push({ from, to: { row: nr, col: nc }, piece });
            } else {
              if (target.color !== color) {
                moves.push({ from, to: { row: nr, col: nc }, piece, captured: target });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = board[nr][nc];
            if (!target || target.color !== color) {
              moves.push({ from, to: { row: nr, col: nc }, piece, captured: target ?? undefined });
            }
          }
        }

        // Castling
        const backRow = color === 'w' ? 7 : 0;
        if (r === backRow && c === 4 && !isSquareAttacked(board, from, opponent(color))) {
          const canKing = color === 'w' ? castling.wK : castling.bK;
          const canQueen = color === 'w' ? castling.wQ : castling.bQ;

          if (
            canKing &&
            !board[backRow][5] &&
            !board[backRow][6] &&
            board[backRow][7]?.color === color &&
            board[backRow][7]?.type === 'r' &&
            !isSquareAttacked(board, { row: backRow, col: 5 }, opponent(color)) &&
            !isSquareAttacked(board, { row: backRow, col: 6 }, opponent(color))
          ) {
            moves.push({
              from,
              to: { row: backRow, col: 6 },
              piece,
              isCastleKing: true,
            });
          }

          if (
            canQueen &&
            !board[backRow][3] &&
            !board[backRow][2] &&
            !board[backRow][1] &&
            board[backRow][0]?.color === color &&
            board[backRow][0]?.type === 'r' &&
            !isSquareAttacked(board, { row: backRow, col: 3 }, opponent(color)) &&
            !isSquareAttacked(board, { row: backRow, col: 2 }, opponent(color))
          ) {
            moves.push({
              from,
              to: { row: backRow, col: 2 },
              piece,
              isCastleQueen: true,
            });
          }
        }
      }
    }
  }

  return moves;
}

function applyMoveToBoard(board: Board, move: ChessMove): Board {
  const next = cloneBoard(board);
  next[move.from.row][move.from.col] = null;

  if (move.isEnPassant) {
    next[move.from.row][move.to.col] = null;
  }

  next[move.to.row][move.to.col] = move.promotion
    ? { color: move.piece.color, type: move.promotion }
    : { ...move.piece };

  if (move.isCastleKing) {
    const r = move.from.row;
    next[r][5] = next[r][7];
    next[r][7] = null;
  } else if (move.isCastleQueen) {
    const r = move.from.row;
    next[r][3] = next[r][0];
    next[r][0] = null;
  }

  return next;
}

export function getLegalMoves(state: ChessState, color: ChessColor = state.turn): ChessMove[] {
  const pseudo = generatePseudoMoves(state, color);
  return pseudo.filter((move) => {
    const nextBoard = applyMoveToBoard(state.board, move);
    return !isInCheck(nextBoard, color);
  });
}

export function getLegalMovesFromSquare(state: ChessState, sq: Square): ChessMove[] {
  return getLegalMoves(state, state.turn).filter(
    (m) => m.from.row === sq.row && m.from.col === sq.col
  );
}

function buildSan(
  state: ChessState,
  move: ChessMove,
  allLegal: ChessMove[],
  nextBoard: Board
): string {
  if (move.isCastleKing) {
    const oppCheck = isInCheck(nextBoard, opponent(move.piece.color));
    return `O-O${oppCheck ? '+' : ''}`;
  }
  if (move.isCastleQueen) {
    const oppCheck = isInCheck(nextBoard, opponent(move.piece.color));
    return `O-O-O${oppCheck ? '+' : ''}`;
  }

  const pieceChar = move.piece.type === 'p' ? '' : move.piece.type.toUpperCase();
  let disambig = '';
  if (move.piece.type !== 'p') {
    const others = allLegal.filter(
      (m) =>
        m.piece.type === move.piece.type &&
        m.to.row === move.to.row &&
        m.to.col === move.to.col &&
        (m.from.row !== move.from.row || m.from.col !== move.from.col)
    );
    if (others.length > 0) {
      const sameFile = others.some((m) => m.from.col === move.from.col);
      const sameRank = others.some((m) => m.from.row === move.from.row);
      if (!sameFile) {
        disambig = FILES[move.from.col];
      } else if (!sameRank) {
        disambig = String(8 - move.from.row);
      } else {
        disambig = squareToAlgebraic(move.from);
      }
    }
  } else if (move.captured) {
    disambig = FILES[move.from.col];
  }

  const captureStr = move.captured ? 'x' : '';
  const targetStr = squareToAlgebraic(move.to);
  const promoStr = move.promotion ? `=${move.promotion.toUpperCase()}` : '';

  return `${pieceChar}${disambig}${captureStr}${targetStr}${promoStr}`;
}

export function applyMove(state: ChessState, move: ChessMove): ChessState {
  const nextBoard = applyMoveToBoard(state.board, move);
  const nextTurn = opponent(state.turn);

  const castling: CastlingRights = { ...state.castling };
  // Moving king or rook revokes castling rights
  if (move.piece.type === 'k') {
    if (move.piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (move.from.row === 7 && move.from.col === 7) castling.wK = false;
  if (move.from.row === 7 && move.from.col === 0) castling.wQ = false;
  if (move.from.row === 0 && move.from.col === 7) castling.bK = false;
  if (move.from.row === 0 && move.from.col === 0) castling.bQ = false;
  // Capturing rook revokes castling rights
  if (move.to.row === 7 && move.to.col === 7) castling.wK = false;
  if (move.to.row === 7 && move.to.col === 0) castling.wQ = false;
  if (move.to.row === 0 && move.to.col === 7) castling.bK = false;
  if (move.to.row === 0 && move.to.col === 0) castling.bQ = false;

  let enPassantTarget: Square | null = null;
  if (move.piece.type === 'p' && Math.abs(move.to.row - move.from.row) === 2) {
    enPassantTarget = {
      row: (move.from.row + move.to.row) / 2,
      col: move.from.col,
    };
  }

  const halfMoveClock =
    move.piece.type === 'p' || move.captured ? 0 : state.halfMoveClock + 1;
  const fullMoveNumber =
    state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber;

  const key = positionKey(nextBoard, nextTurn, castling, enPassantTarget);
  const positionCounts = {
    ...state.positionCounts,
    [key]: (state.positionCounts[key] ?? 0) + 1,
  };

  // Compute SAN including check / checkmate suffix
  const allLegal = getLegalMoves(state, state.turn);
  let san = buildSan(state, move, allLegal, nextBoard);

  const capturedOrder: Record<PieceType, number> = { q: 0, r: 1, b: 2, n: 3, p: 4, k: 5 };
  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  if (move.captured) {
    if (state.turn === 'w') {
      capturedByWhite.push(move.captured.type);
      capturedByWhite.sort((a, b) => capturedOrder[a] - capturedOrder[b]);
    } else {
      capturedByBlack.push(move.captured.type);
      capturedByBlack.sort((a, b) => capturedOrder[a] - capturedOrder[b]);
    }
  }

  const tentativeState: ChessState = {
    board: nextBoard,
    turn: nextTurn,
    castling,
    enPassantTarget,
    halfMoveClock,
    fullMoveNumber,
    lastMove: null,
    history: state.history,
    capturedByWhite,
    capturedByBlack,
    positionCounts,
  };

  const oppLegal = getLegalMoves(tentativeState, nextTurn);
  const oppCheck = isInCheck(nextBoard, nextTurn);
  if (oppCheck && oppLegal.length === 0) {
    san = `${san.replace(/\+$/, '')}#`;
  } else if (oppCheck && !san.endsWith('+')) {
    san = `${san}+`;
  }

  const recordedMove: ChessMove = { ...move, san };
  return {
    ...tentativeState,
    lastMove: recordedMove,
    history: [
      ...state.history,
      { san, color: state.turn, from: move.from, to: move.to },
    ],
  };
}

function hasInsufficientMaterial(board: Board): boolean {
  const minorPieces: { color: ChessColor; type: PieceType; squareColor: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'k') continue;
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
      minorPieces.push({ color: p.color, type: p.type, squareColor: (r + c) % 2 });
    }
  }
  if (minorPieces.length <= 1) return true; // K vs K, K+B vs K, K+N vs K
  if (
    minorPieces.length === 2 &&
    minorPieces[0].type === 'b' &&
    minorPieces[1].type === 'b' &&
    minorPieces[0].color !== minorPieces[1].color &&
    minorPieces[0].squareColor === minorPieces[1].squareColor
  ) {
    return true; // K+B vs K+B same color
  }
  return false;
}

export function evaluateChessStatus(state: ChessState): ChessStatus {
  const legal = getLegalMoves(state, state.turn);
  const inCheck = isInCheck(state.board, state.turn);

  if (legal.length === 0) {
    if (inCheck) {
      return {
        inCheck: true,
        isCheckmate: true,
        isStalemate: false,
        isInsufficientMaterial: false,
        isFiftyMoveDraw: false,
        isThreefoldRepetition: false,
        isDraw: false,
        isGameOver: true,
        winner: opponent(state.turn),
        reason: 'checkmate',
      };
    }
    return {
      inCheck: false,
      isCheckmate: false,
      isStalemate: true,
      isInsufficientMaterial: false,
      isFiftyMoveDraw: false,
      isThreefoldRepetition: false,
      isDraw: true,
      isGameOver: true,
      winner: null,
      reason: 'stalemate',
    };
  }

  const insufficient = hasInsufficientMaterial(state.board);
  const fiftyMove = state.halfMoveClock >= 100;
  const key = positionKey(state.board, state.turn, state.castling, state.enPassantTarget);
  const threefold = (state.positionCounts[key] ?? 0) >= 3;

  if (insufficient || fiftyMove || threefold) {
    return {
      inCheck,
      isCheckmate: false,
      isStalemate: false,
      isInsufficientMaterial: insufficient,
      isFiftyMoveDraw: fiftyMove,
      isThreefoldRepetition: threefold,
      isDraw: true,
      isGameOver: true,
      winner: null,
      reason: insufficient ? 'insufficient' : fiftyMove ? 'fifty-move' : 'repetition',
    };
  }

  return {
    inCheck,
    isCheckmate: false,
    isStalemate: false,
    isInsufficientMaterial: false,
    isFiftyMoveDraw: false,
    isThreefoldRepetition: false,
    isDraw: false,
    isGameOver: false,
    winner: null,
    reason: null,
  };
}

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function getCapturedPieces(board: Board): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  advantage: number; // positive = white ahead, negative = black ahead
} {
  const startCounts: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const whiteCounts: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const blackCounts: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };

  let whiteMat = 0;
  let blackMat = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.color === 'w') {
        whiteCounts[p.type]++;
        whiteMat += PIECE_VALUES[p.type];
      } else {
        blackCounts[p.type]++;
        blackMat += PIECE_VALUES[p.type];
      }
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const t of order) {
    const missingBlack = Math.max(0, startCounts[t] - blackCounts[t]);
    const missingWhite = Math.max(0, startCounts[t] - whiteCounts[t]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(t);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(t);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    advantage: whiteMat - blackMat,
  };
}

export function getCapturedFromState(state: ChessState): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  advantage: number;
} {
  let whiteMat = 0;
  let blackMat = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      if (p.color === 'w') whiteMat += PIECE_VALUES[p.type];
      else blackMat += PIECE_VALUES[p.type];
    }
  }
  return {
    capturedByWhite: state.capturedByWhite,
    capturedByBlack: state.capturedByBlack,
    advantage: whiteMat - blackMat,
  };
}

// ---------- AI Bot (Alpha-Beta Minimax with Piece-Square Tables) ----------

const EVAL_VALUE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const PST_MAP: Record<PieceType, number[][]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_PST,
};

function evaluateBoardForWhite(board: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const pstRow = p.color === 'w' ? r : 7 - r;
      const val = EVAL_VALUE[p.type] + PST_MAP[p.type][pstRow][c];
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function orderMoves(moves: ChessMove[]): ChessMove[] {
  return [...moves].sort((a, b) => {
    const scoreMove = (m: ChessMove) => {
      let s = 0;
      if (m.captured) s += 10 * EVAL_VALUE[m.captured.type] - EVAL_VALUE[m.piece.type];
      if (m.promotion) s += EVAL_VALUE[m.promotion];
      if (m.isCastleKing || m.isCastleQueen) s += 40;
      return s;
    };
    return scoreMove(b) - scoreMove(a);
  });
}

function quickApply(state: ChessState, move: ChessMove): ChessState {
  const nextBoard = applyMoveToBoard(state.board, move);
  const castling: CastlingRights = { ...state.castling };
  if (move.piece.type === 'k') {
    if (move.piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (move.from.row === 7 && move.from.col === 7) castling.wK = false;
  if (move.from.row === 7 && move.from.col === 0) castling.wQ = false;
  if (move.from.row === 0 && move.from.col === 7) castling.bK = false;
  if (move.from.row === 0 && move.from.col === 0) castling.bQ = false;
  if (move.to.row === 7 && move.to.col === 7) castling.wK = false;
  if (move.to.row === 7 && move.to.col === 0) castling.wQ = false;
  if (move.to.row === 0 && move.to.col === 7) castling.bK = false;
  if (move.to.row === 0 && move.to.col === 0) castling.bQ = false;

  const enPassantTarget =
    move.piece.type === 'p' && Math.abs(move.to.row - move.from.row) === 2
      ? { row: (move.from.row + move.to.row) / 2, col: move.from.col }
      : null;

  return {
    ...state,
    board: nextBoard,
    turn: opponent(state.turn),
    castling,
    enPassantTarget,
  };
}

function searchAlphaBeta(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  const legal = getLegalMoves(state, state.turn);
  if (legal.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return state.turn === 'w' ? -99999 - depth : 99999 + depth;
    }
    return 0;
  }
  if (depth === 0) {
    return evaluateBoardForWhite(state.board);
  }

  const ordered = orderMoves(legal);
  if (maximizingWhite) {
    let best = -Infinity;
    for (const m of ordered) {
      const val = searchAlphaBeta(quickApply(state, m), depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of ordered) {
      const val = searchAlphaBeta(quickApply(state, m), depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickChessBotMove(
  state: ChessState,
  difficulty: ChessBotDifficulty
): ChessMove | null {
  const legal = getLegalMoves(state, state.turn);
  if (legal.length === 0) return null;

  if (difficulty === 'easy') {
    const captures = legal.filter((m) => m.captured);
    if (captures.length > 0 && Math.random() < 0.35) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return legal[Math.floor(Math.random() * legal.length)];
  }

  const maximizingWhite = state.turn === 'w';
  const depth = difficulty === 'hard' ? 3 : 2;
  const ordered = orderMoves(legal);

  const scored: { move: ChessMove; score: number }[] = [];
  let alpha = -Infinity;
  let beta = Infinity;

  for (const m of ordered) {
    const score = searchAlphaBeta(
      quickApply(state, m),
      depth - 1,
      difficulty === 'hard' ? alpha : -Infinity,
      difficulty === 'hard' ? beta : Infinity,
      !maximizingWhite
    );
    scored.push({ move: m, score });
    if (difficulty === 'hard') {
      if (maximizingWhite && score > alpha) alpha = score;
      if (!maximizingWhite && score < beta) beta = score;
    }
  }

  scored.sort((a, b) => (maximizingWhite ? b.score - a.score : a.score - b.score));
  const bestScore = scored[0].score;

  if (difficulty === 'medium') {
    const topBand = scored.filter((s) => Math.abs(s.score - bestScore) <= 45);
    return topBand[Math.floor(Math.random() * Math.min(topBand.length, 3))].move;
  }

  const ties = scored.filter((s) => s.score === bestScore);
  return ties[Math.floor(Math.random() * ties.length)].move;
}
