export type RouletteColor = 'green' | 'red' | 'black';

export const WHEEL_NUMBERS: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const RED_NUMBERS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function getPocketColor(num: number): RouletteColor {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

export type RouletteBetKey =
  | `straight:${number}`
  | 'dozen:1'
  | 'dozen:2'
  | 'dozen:3'
  | 'col:1'
  | 'col:2'
  | 'col:3'
  | 'low'
  | 'even'
  | 'red'
  | 'black'
  | 'odd'
  | 'high';

export type RouletteBetsMap = Partial<Record<RouletteBetKey, number>>;

export interface BetEvaluation {
  winningKeys: RouletteBetKey[];
  totalStaked: number;
  totalReturn: number;
  netProfit: number;
}

export function getBetLabel(key: RouletteBetKey): string {
  if (key.startsWith('straight:')) return `#${key.slice(9)}`;
  switch (key) {
    case 'dozen:1':
      return '1st 12';
    case 'dozen:2':
      return '2nd 12';
    case 'dozen:3':
      return '3rd 12';
    case 'col:1':
      return 'Col 1';
    case 'col:2':
      return 'Col 2';
    case 'col:3':
      return 'Col 3';
    case 'low':
      return '1–18';
    case 'even':
      return 'Even';
    case 'red':
      return 'Red';
    case 'black':
      return 'Black';
    case 'odd':
      return 'Odd';
    case 'high':
      return '19–36';
    default:
      return String(key);
  }
}

export function isBetWinner(key: RouletteBetKey, landed: number): boolean {
  if (key.startsWith('straight:')) {
    return Number(key.slice(9)) === landed;
  }
  if (landed === 0) return false;

  switch (key) {
    case 'dozen:1':
      return landed >= 1 && landed <= 12;
    case 'dozen:2':
      return landed >= 13 && landed <= 24;
    case 'dozen:3':
      return landed >= 25 && landed <= 36;
    case 'col:1':
      return landed % 3 === 1;
    case 'col:2':
      return landed % 3 === 2;
    case 'col:3':
      return landed % 3 === 0;
    case 'low':
      return landed >= 1 && landed <= 18;
    case 'high':
      return landed >= 19 && landed <= 36;
    case 'even':
      return landed % 2 === 0;
    case 'odd':
      return landed % 2 === 1;
    case 'red':
      return getPocketColor(landed) === 'red';
    case 'black':
      return getPocketColor(landed) === 'black';
    default:
      return false;
  }
}

export function getBetMultiplier(key: RouletteBetKey): number {
  if (key.startsWith('straight:')) return 36;
  if (key.startsWith('dozen:') || key.startsWith('col:')) return 3;
  return 2;
}

export function evaluateRouletteRound(
  bets: RouletteBetsMap,
  landed: number
): BetEvaluation {
  const winningKeys: RouletteBetKey[] = [];
  let totalStaked = 0;
  let totalReturn = 0;

  for (const [rawKey, stake] of Object.entries(bets)) {
    const amount = stake ?? 0;
    if (amount <= 0) continue;
    const key = rawKey as RouletteBetKey;
    totalStaked += amount;
    if (isBetWinner(key, landed)) {
      winningKeys.push(key);
      totalReturn += amount * getBetMultiplier(key);
    }
  }

  return {
    winningKeys,
    totalStaked,
    totalReturn,
    netProfit: totalReturn - totalStaked,
  };
}

const ROULETTE_HISTORY_KEY = 'the_arcade_roulette_history_v1';

export function loadRouletteHistory(): number[] {
  try {
    const raw = localStorage.getItem(ROULETTE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 36)
      .slice(0, 14);
  } catch {
    return [];
  }
}

export function saveRouletteHistory(history: number[]): void {
  try {
    localStorage.setItem(ROULETTE_HISTORY_KEY, JSON.stringify(history.slice(0, 14)));
  } catch {
    // Ignore storage quota errors
  }
}
