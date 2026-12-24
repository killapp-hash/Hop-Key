export type WordfindDifficulty = 'easy' | 'classic' | 'challenge';

export interface WordfindTheme {
  id: string;
  label: string;
  words: string[];
}

export interface WordPlacement {
  word: string;
  row: number;
  col: number;
  dr: number;
  dc: number;
  cells: { row: number; col: number }[];
  directionLabel: string;
  colorIndex: number;
}

export interface WordfindPuzzle {
  themeId: string;
  themeLabel: string;
  difficulty: WordfindDifficulty;
  size: number;
  grid: string[][];
  placements: WordPlacement[];
}

export const WORDFIND_THEMES: WordfindTheme[] = [
  {
    id: 'animals',
    label: 'Wildlife',
    words: [
      'FALCON', 'OTTER', 'PANTHER', 'DOLPHIN', 'BADGER', 'KOALA',
      'GIRAFFE', 'PENGUIN', 'TIGER', 'ZEBRA', 'MOOSE', 'EAGLE',
      'WHALE', 'PANDA', 'FOX', 'SEAL',
    ],
  },
  {
    id: 'ocean',
    label: 'Ocean & Coast',
    words: [
      'HARBOUR', 'CORAL', 'ISLAND', 'SEAGULL', 'CURRENT', 'ANCHOR',
      'BEACH', 'TIDE', 'SHELL', 'REEF', 'MARINA', 'OCEAN',
      'LIGHTHOUSE', 'KELP', 'WAVE', 'BOAT',
    ],
  },
  {
    id: 'space',
    label: 'Cosmos',
    words: [
      'GALAXY', 'NEBULA', 'COMET', 'PLANET', 'ORBIT', 'METEOR',
      'SATURN', 'QUASAR', 'ECLIPSE', 'STARLIGHT', 'LUNAR', 'SOLAR',
      'COSMOS', 'ROCKET', 'VENUS', 'MARS',
    ],
  },
  {
    id: 'cities',
    label: 'Travel',
    words: [
      'PASSPORT', 'RAILWAY', 'STATION', 'COMPASS', 'AVENUE', 'BRIDGE',
      'AIRPORT', 'HARBOUR', 'TRAM', 'SUBWAY', 'HOTEL', 'TICKET',
      'MAP', 'PLAZA', 'ROUTE', 'FERRY',
    ],
  },
  {
    id: 'kitchen',
    label: 'Kitchen',
    words: [
      'ESPRESSO', 'BAKER', 'MUFFIN', 'SKILLET', 'ROAST', 'PASTRY',
      'GINGER', 'HONEY', 'CREAM', 'BREAD', 'KETTLES', 'BISCUIT',
      'SAUCE', 'LEMON', 'SUGAR', 'TOAST',
    ],
  },
  {
    id: 'arcade',
    label: 'Arcade',
    words: [
      'JOYSTICK', 'LEVEL', 'PIXEL', 'HIGHSCORE', 'PLAYER', 'BONUS',
      'SPRING', 'COINS', 'PUZZLE', 'QUEST', 'PORTAL', 'TROPHY',
      'ARCADE', 'SPRITE', 'SCREEN', 'WIN',
    ],
  },
];

const DIRECTIONS_EASY: [number, number, string][] = [
  [0, 1, 'Horizontal →'],
  [1, 0, 'Vertical ↓'],
  [1, 1, 'Diagonal ↘'],
];

const DIRECTIONS_ALL: [number, number, string][] = [
  [0, 1, 'Horizontal →'],
  [0, -1, 'Horizontal ←'],
  [1, 0, 'Vertical ↓'],
  [-1, 0, 'Vertical ↑'],
  [1, 1, 'Diagonal ↘'],
  [-1, -1, 'Diagonal ↖'],
  [1, -1, 'Diagonal ↙'],
  [-1, 1, 'Diagonal ↗'],
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateWordfind(
  themeId: string,
  difficulty: WordfindDifficulty
): WordfindPuzzle {
  const theme = WORDFIND_THEMES.find((t) => t.id === themeId) ?? WORDFIND_THEMES[0];
  const size = difficulty === 'easy' ? 10 : difficulty === 'classic' ? 12 : 14;
  const wordCount = difficulty === 'easy' ? 8 : difficulty === 'classic' ? 10 : 12;
  const dirs = difficulty === 'easy' ? DIRECTIONS_EASY : DIRECTIONS_ALL;

  const eligible = theme.words.filter((w) => w.length <= size);
  const chosen = shuffle(eligible)
    .slice(0, wordCount)
    .sort((a, b) => b.length - a.length);

  for (let attempt = 0; attempt < 40; attempt++) {
    const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
    const placements: WordPlacement[] = [];
    let allPlaced = true;

    for (let wIdx = 0; wIdx < chosen.length; wIdx++) {
      const word = chosen[wIdx];
      const candidates: {
        row: number;
        col: number;
        dr: number;
        dc: number;
        dirLabel: string;
        overlaps: number;
      }[] = [];

      for (const [dr, dc, dirLabel] of dirs) {
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            const endR = r + dr * (word.length - 1);
            const endC = c + dc * (word.length - 1);
            if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;

            let fits = true;
            let overlaps = 0;
            for (let k = 0; k < word.length; k++) {
              const rr = r + dr * k;
              const cc = c + dc * k;
              const existing = grid[rr][cc];
              if (existing !== '' && existing !== word[k]) {
                fits = false;
                break;
              }
              if (existing === word[k]) overlaps++;
            }
            if (fits) {
              candidates.push({ row: r, col: c, dr, dc, dirLabel, overlaps });
            }
          }
        }
      }

      if (candidates.length === 0) {
        allPlaced = false;
        break;
      }

      // Slightly prefer candidates with 1+ intersection while preserving variety
      const overlapping = candidates.filter((c) => c.overlaps > 0);
      const pool =
        overlapping.length > 0 && Math.random() < 0.7 ? overlapping : candidates;
      const pick = pool[Math.floor(Math.random() * pool.length)];

      const cells: { row: number; col: number }[] = [];
      for (let k = 0; k < word.length; k++) {
        const rr = pick.row + pick.dr * k;
        const cc = pick.col + pick.dc * k;
        grid[rr][cc] = word[k];
        cells.push({ row: rr, col: cc });
      }

      placements.push({
        word,
        row: pick.row,
        col: pick.col,
        dr: pick.dr,
        dc: pick.dc,
        cells,
        directionLabel: pick.dirLabel,
        colorIndex: wIdx,
      });
    }

    if (allPlaced) {
      const fillerAlphabet = 'EEEEEEEEEEEEAAAAAAAIIIIIIIINNNNNNNNOOOOOOORRRRRRRTTTTTTTSSSSLLLLCCCCUUUUUDDDDMMMPPBBGGHHFFVVWWYYKJXQZ';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (grid[r][c] === '') {
            grid[r][c] = fillerAlphabet[Math.floor(Math.random() * fillerAlphabet.length)];
          }
        }
      }
      placements.sort((a, b) => a.word.localeCompare(b.word));
      return {
        themeId: theme.id,
        themeLabel: theme.label,
        difficulty,
        size,
        grid,
        placements,
      };
    }
  }

  // Deterministic horizontal/vertical fallback if random layout ever fails
  const fallbackGrid: string[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (__, c) =>
      String.fromCharCode(65 + ((r * 7 + c * 11) % 26))
    )
  );
  const fallbackPlacements: WordPlacement[] = [];
  const sliceWords = chosen.slice(0, Math.min(chosen.length, size));
  sliceWords.forEach((word, idx) => {
    const cells: { row: number; col: number }[] = [];
    for (let c = 0; c < word.length; c++) {
      fallbackGrid[idx][c] = word[c];
      cells.push({ row: idx, col: c });
    }
    fallbackPlacements.push({
      word,
      row: idx,
      col: 0,
      dr: 0,
      dc: 1,
      cells,
      directionLabel: 'Horizontal →',
      colorIndex: idx,
    });
  });

  return {
    themeId: theme.id,
    themeLabel: theme.label,
    difficulty,
    size,
    grid: fallbackGrid,
    placements: fallbackPlacements.sort((a, b) => a.word.localeCompare(b.word)),
  };
}

/**
 * Snaps (endRow, endCol) onto the closest valid 8-direction straight ray from (startRow, startCol)
 * and returns every cell along that snapped segment.
 */
export function getSnappedLineCells(
  startRow: number,
  startCol: number,
  endRow: number,
  endCol: number,
  size: number
): { row: number; col: number }[] {
  const drRaw = endRow - startRow;
  const dcRaw = endCol - startCol;

  if (drRaw === 0 && dcRaw === 0) {
    return [{ row: startRow, col: startCol }];
  }

  const absR = Math.abs(drRaw);
  const absC = Math.abs(dcRaw);
  let stepR = 0;
  let stepC = 0;
  let steps = 0;

  if (absR > absC * 2) {
    stepR = Math.sign(drRaw);
    stepC = 0;
    steps = absR;
  } else if (absC > absR * 2) {
    stepR = 0;
    stepC = Math.sign(dcRaw);
    steps = absC;
  } else {
    stepR = Math.sign(drRaw);
    stepC = Math.sign(dcRaw);
    steps = Math.max(absR, absC);
  }

  const cells: { row: number; col: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const r = startRow + stepR * i;
    const c = startCol + stepC * i;
    if (r < 0 || r >= size || c < 0 || c >= size) break;
    cells.push({ row: r, col: c });
  }
  return cells;
}
