const CASINO_BANKROLL_KEY = 'the_arcade_casino_bankroll_v1';
export const DEFAULT_CASINO_BANKROLL = 1000;

export function loadCasinoBankroll(): number {
  try {
    const raw = localStorage.getItem(CASINO_BANKROLL_KEY);
    if (!raw) return DEFAULT_CASINO_BANKROLL;
    const val = Number(JSON.parse(raw));
    if (Number.isFinite(val) && val >= 0) {
      return Math.floor(val);
    }
    return DEFAULT_CASINO_BANKROLL;
  } catch {
    return DEFAULT_CASINO_BANKROLL;
  }
}

export function saveCasinoBankroll(amount: number): void {
  try {
    const safe = Math.max(0, Math.floor(amount));
    localStorage.setItem(CASINO_BANKROLL_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatChips(amount: number): string {
  return `$${amount.toLocaleString('en-US')}`;
}
