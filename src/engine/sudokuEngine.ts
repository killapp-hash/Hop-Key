export type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'impossible';

export interface SudokuStepExplanation {
  row: number; // 0..8
  col: number; // 0..8
  digit: number; // 1..9
  technique: string;
  explanation: string;
}

export interface SudokuPuzzle {
  difficulty: SudokuDifficulty;
  puzzle: number[]; // 81 length, 0 = empty
  solution: number[]; // 81 length, 1..9
  clueCount: number;
}

const TARGET_CLUES: Record<SudokuDifficulty, number> = {
  easy: 39,
  medium: 32,
  hard: 26,
  impossible: 21,
};

function shuffled<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function boxIndex(r: number, c: number): number {
  return Math.floor(r / 3) * 3 + Math.floor(c / 3) + 1;
}

export function getCandidates(board: number[], row: number, col: number): number[] {
  if (board[row * 9 + col] !== 0) return [];
  const used = new Set<number>();
  for (let i = 0; i < 9; i++) {
    const rVal = board[row * 9 + i];
    if (rVal) used.add(rVal);
    const cVal = board[i * 9 + col];
    if (cVal) used.add(cVal);
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      const bVal = board[(br + dr) * 9 + (bc + dc)];
      if (bVal) used.add(bVal);
    }
  }
  const res: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (!used.has(d)) res.push(d);
  }
  return res;
}

function findBestEmptyCell(board: number[]): { idx: number; candidates: number[] } | null {
  let bestIdx = -1;
  let bestCands: number[] = [];
  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) continue;
    const r = Math.floor(i / 9);
    const c = i % 9;
    const cands = getCandidates(board, r, c);
    if (cands.length === 0) return { idx: i, candidates: [] };
    if (bestIdx === -1 || cands.length < bestCands.length) {
      bestIdx = i;
      bestCands = cands;
      if (bestCands.length === 1) break;
    }
  }
  return bestIdx === -1 ? null : { idx: bestIdx, candidates: bestCands };
}

function fillFullGrid(board: number[]): boolean {
  const next = findBestEmptyCell(board);
  if (!next) return true;
  if (next.candidates.length === 0) return false;
  for (const d of shuffled(next.candidates)) {
    board[next.idx] = d;
    if (fillFullGrid(board)) return true;
    board[next.idx] = 0;
  }
  return false;
}

export function countSolutions(board: number[], limit = 2): number {
  const work = [...board];
  let count = 0;

  function search() {
    if (count >= limit) return;
    const next = findBestEmptyCell(work);
    if (!next) {
      count++;
      return;
    }
    if (next.candidates.length === 0) return;
    for (const d of next.candidates) {
      work[next.idx] = d;
      search();
      work[next.idx] = 0;
      if (count >= limit) return;
    }
  }

  search();
  return count;
}

export function generateSudoku(difficulty: SudokuDifficulty): SudokuPuzzle {
  const solution = new Array<number>(81).fill(0);
  fillFullGrid(solution);

  const puzzle = [...solution];
  const target = TARGET_CLUES[difficulty];
  let clues = 81;

  // Symmetric pair removal first for clean visual balance, then singletons if needed
  const pairs: [number, number][] = [];
  for (let i = 0; i < 40; i++) {
    pairs.push([i, 80 - i]);
  }
  for (const [a, b] of shuffled(pairs)) {
    if (clues <= target) break;
    const va = puzzle[a];
    const vb = puzzle[b];
    if (va === 0 || vb === 0) continue;
    puzzle[a] = 0;
    puzzle[b] = 0;
    if (clues - 2 >= target && countSolutions(puzzle, 2) === 1) {
      clues -= 2;
    } else {
      puzzle[a] = va;
      puzzle[b] = vb;
    }
  }

  // Center cell (index 40) + single-cell pass to hit tighter targets like hard/impossible
  if (clues > target) {
    for (const idx of shuffled(Array.from({ length: 81 }, (_, i) => i))) {
      if (clues <= target) break;
      if (puzzle[idx] === 0) continue;
      const saved = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle, 2) === 1) {
        clues--;
      } else {
        puzzle[idx] = saved;
      }
    }
  }

  return {
    difficulty,
    puzzle,
    solution,
    clueCount: clues,
  };
}

function formatBlockers(
  board: number[],
  row: number,
  col: number,
  digit: number
): string {
  const peers = new Set<string>();
  for (let c = 0; c < 9; c++) {
    if (board[row * 9 + c] !== 0) peers.add(`R${row + 1}C${c + 1}=${board[row * 9 + c]}`);
  }
  for (let r = 0; r < 9; r++) {
    if (board[r * 9 + col] !== 0) peers.add(`R${r + 1}C${col + 1}=${board[r * 9 + col]}`);
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      const rr = br + dr;
      const cc = bc + dc;
      const v = board[rr * 9 + cc];
      if (v !== 0) peers.add(`R${rr + 1}C${cc + 1}=${v}`);
    }
  }
  const sample = Array.from(peers).slice(0, 5).join(', ');
  return sample
    ? `Seen digits (${sample}${peers.size > 5 ? ', …' : ''}) leave ${digit} as the only valid choice.`
    : `${digit} is the only valid candidate here.`;
}

export function explainSingleCell(
  board: number[],
  solution: number[],
  row: number,
  col: number
): SudokuStepExplanation {
  const idx = row * 9 + col;
  const digit = solution[idx];
  const cellLabel = `R${row + 1}C${col + 1}`;
  const bIdx = boxIndex(row, col);

  // 1. Check Last Remaining in Row, Column, or Box (Full House)
  let rowEmpty = 0;
  for (let c = 0; c < 9; c++) if (board[row * 9 + c] === 0) rowEmpty++;
  if (rowEmpty === 1) {
    return {
      row,
      col,
      digit,
      technique: 'Last in Row',
      explanation: `${cellLabel} is the final empty cell in Row ${row + 1}, so ${digit} is the only missing digit.`,
    };
  }

  let colEmpty = 0;
  for (let r = 0; r < 9; r++) if (board[r * 9 + col] === 0) colEmpty++;
  if (colEmpty === 1) {
    return {
      row,
      col,
      digit,
      technique: 'Last in Column',
      explanation: `${cellLabel} is the final empty cell in Column ${col + 1}, so ${digit} must go here.`,
    };
  }

  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  let boxEmpty = 0;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      if (board[(br + dr) * 9 + (bc + dc)] === 0) boxEmpty++;
    }
  }
  if (boxEmpty === 1) {
    return {
      row,
      col,
      digit,
      technique: 'Last in Box',
      explanation: `${cellLabel} is the only open square left in Box ${bIdx}, completing it with ${digit}.`,
    };
  }

  // 2. Naked Single
  const cands = getCandidates(board, row, col);
  if (cands.length === 1 && cands[0] === digit) {
    return {
      row,
      col,
      digit,
      technique: 'Naked Single',
      explanation: `For ${cellLabel}, every other digit 1–9 is already used in Row ${row + 1}, Column ${col + 1}, or Box ${bIdx}. Only ${digit} fits.`,
    };
  }

  // 3. Hidden Single in Box
  const boxPossible: number[] = [];
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      const rr = br + dr;
      const cc = bc + dc;
      if (board[rr * 9 + cc] === 0 && getCandidates(board, rr, cc).includes(digit)) {
        boxPossible.push(rr * 9 + cc);
      }
    }
  }
  if (boxPossible.length === 1 && boxPossible[0] === idx) {
    return {
      row,
      col,
      digit,
      technique: 'Hidden Single (Box)',
      explanation: `Inside Box ${bIdx}, other empty cells are blocked from taking ${digit} by neighboring rows/columns, leaving ${cellLabel} as the sole valid spot.`,
    };
  }

  // 4. Hidden Single in Row
  const rowPossible: number[] = [];
  for (let c = 0; c < 9; c++) {
    if (board[row * 9 + c] === 0 && getCandidates(board, row, c).includes(digit)) {
      rowPossible.push(c);
    }
  }
  if (rowPossible.length === 1 && rowPossible[0] === col) {
    return {
      row,
      col,
      digit,
      technique: 'Hidden Single (Row)',
      explanation: `Across Row ${row + 1}, ${cellLabel} is the only empty cell where ${digit} is not blocked by a column or box.`,
    };
  }

  // 5. Hidden Single in Column
  const colPossible: number[] = [];
  for (let r = 0; r < 9; r++) {
    if (board[r * 9 + col] === 0 && getCandidates(board, r, col).includes(digit)) {
      colPossible.push(r);
    }
  }
  if (colPossible.length === 1 && colPossible[0] === row) {
    return {
      row,
      col,
      digit,
      technique: 'Hidden Single (Column)',
      explanation: `Down Column ${col + 1}, ${cellLabel} is the only cell where ${digit} remains unblocked.`,
    };
  }

  // 6. Advanced candidate / uniqueness deduction (e.g. Hard / Impossible)
  return {
    row,
    col,
    digit,
    technique: 'Chain Deduction',
    explanation: `At ${cellLabel}, candidates are [${cands.join(', ')}]. ${formatBlockers(board, row, col, digit)} Following the unique solution chain locks ${digit} here.`,
  };
}

/**
 * Produces an ordered, step-by-step explanation trace for all cells that differ
 * from the solved grid (empty cells or incorrect entries).
 */
export function buildRevealExplanations(
  currentBoard: number[],
  solution: number[]
): SudokuStepExplanation[] {
  // Start from current valid entries; clear any wrong entries so deduction trace is sound
  const work = currentBoard.map((val, idx) => (val === solution[idx] ? val : 0));
  const steps: SudokuStepExplanation[] = [];

  while (true) {
    let placed = false;

    // Pass 1: Look for Last in Unit or Naked Singles first (clearest human order)
    for (let i = 0; i < 81; i++) {
      if (work[i] !== 0) continue;
      const r = Math.floor(i / 9);
      const c = i % 9;
      const cands = getCandidates(work, r, c);
      if (cands.length === 1) {
        const exp = explainSingleCell(work, solution, r, c);
        steps.push(exp);
        work[i] = solution[i];
        placed = true;
        break;
      }
    }
    if (placed) continue;

    // Pass 2: Look for Hidden Singles in Boxes / Rows / Columns
    for (let i = 0; i < 81; i++) {
      if (work[i] !== 0) continue;
      const r = Math.floor(i / 9);
      const c = i % 9;
      const exp = explainSingleCell(work, solution, r, c);
      if (exp.technique.startsWith('Hidden Single')) {
        steps.push(exp);
        work[i] = solution[i];
        placed = true;
        break;
      }
    }
    if (placed) continue;

    // Pass 3: Remaining cell with fewest candidates (advanced deduction)
    const best = findBestEmptyCell(work);
    if (!best) break;
    const r = Math.floor(best.idx / 9);
    const c = best.idx % 9;
    steps.push(explainSingleCell(work, solution, r, c));
    work[best.idx] = solution[best.idx];
  }

  return steps;
}

export function findConflicts(board: number[]): Set<number> {
  const conflicts = new Set<number>();

  // Rows
  for (let r = 0; r < 9; r++) {
    const seen = new Map<number, number[]>();
    for (let c = 0; c < 9; c++) {
      const idx = r * 9 + c;
      const v = board[idx];
      if (!v) continue;
      const list = seen.get(v) ?? [];
      list.push(idx);
      seen.set(v, list);
    }
    for (const idxs of seen.values()) {
      if (idxs.length > 1) idxs.forEach((i) => conflicts.add(i));
    }
  }

  // Columns
  for (let c = 0; c < 9; c++) {
    const seen = new Map<number, number[]>();
    for (let r = 0; r < 9; r++) {
      const idx = r * 9 + c;
      const v = board[idx];
      if (!v) continue;
      const list = seen.get(v) ?? [];
      list.push(idx);
      seen.set(v, list);
    }
    for (const idxs of seen.values()) {
      if (idxs.length > 1) idxs.forEach((i) => conflicts.add(i));
    }
  }

  // 3x3 Boxes
  for (let br = 0; br < 9; br += 3) {
    for (let bc = 0; bc < 9; bc += 3) {
      const seen = new Map<number, number[]>();
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const idx = (br + dr) * 9 + (bc + dc);
          const v = board[idx];
          if (!v) continue;
          const list = seen.get(v) ?? [];
          list.push(idx);
          seen.set(v, list);
        }
      }
      for (const idxs of seen.values()) {
        if (idxs.length > 1) idxs.forEach((i) => conflicts.add(i));
      }
    }
  }

  return conflicts;
}
