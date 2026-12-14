export type Suit = '♠' | '♥' | '♦' | '♣';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
}

const SUITS: readonly Suit[] = ['♠', '♥', '♦', '♣'];
const RANKS: readonly Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function isRedSuit(suit: Suit): boolean {
  return suit === '♥' || suit === '♦';
}

export function createShuffledDeck(numDecks = 1): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (let d = 0; d < numDecks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({ id: `${d}-${rank}${suit}`, suit, rank });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

// Blackjack helpers
export function blackjackHandValue(cards: PlayingCard[]): { total: number; isSoft: boolean } {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.rank === 'A') {
      aces++;
      total += 11;
    } else if (['K', 'Q', 'J', '10'].includes(card.rank)) {
      total += 10;
    } else {
      total += Number(card.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, isSoft: aces > 0 };
}

export function isBlackjackNatural(cards: PlayingCard[]): boolean {
  return cards.length === 2 && blackjackHandValue(cards).total === 21;
}

// Video Poker (Jacks or Better) evaluator
export interface PokerEvaluation {
  label: string;
  multiplier: number;
}

function rankNumericValue(rank: Rank): number {
  switch (rank) {
    case 'A':
      return 14;
    case 'K':
      return 13;
    case 'Q':
      return 12;
    case 'J':
      return 11;
    default:
      return Number(rank);
  }
}

export function evaluateJacksOrBetter(cards: PlayingCard[]): PokerEvaluation {
  if (cards.length !== 5) return { label: 'No Winning Hand', multiplier: 0 };

  const values = cards.map((c) => rankNumericValue(c.rank)).sort((a, b) => a - b);
  const suits = new Set(cards.map((c) => c.suit));
  const isFlush = suits.size === 1;

  const isWheel =
    values[0] === 2 &&
    values[1] === 3 &&
    values[2] === 4 &&
    values[3] === 5 &&
    values[4] === 14;
  const isNormalStraight =
    new Set(values).size === 5 && values[4] - values[0] === 4;
  const isStraight = isWheel || isNormalStraight;

  const countsMap = new Map<number, number>();
  for (const v of values) {
    countsMap.set(v, (countsMap.get(v) ?? 0) + 1);
  }
  const counts = Array.from(countsMap.values()).sort((a, b) => b - a);

  if (isFlush && isStraight) {
    if (values[0] === 10 && values[4] === 14) {
      return { label: 'Royal Flush', multiplier: 250 };
    }
    return { label: 'Straight Flush', multiplier: 50 };
  }
  if (counts[0] === 4) {
    return { label: 'Four of a Kind', multiplier: 25 };
  }
  if (counts[0] === 3 && counts[1] === 2) {
    return { label: 'Full House', multiplier: 9 };
  }
  if (isFlush) {
    return { label: 'Flush', multiplier: 6 };
  }
  if (isStraight) {
    return { label: 'Straight', multiplier: 4 };
  }
  if (counts[0] === 3) {
    return { label: 'Three of a Kind', multiplier: 3 };
  }
  if (counts[0] === 2 && counts[1] === 2) {
    return { label: 'Two Pair', multiplier: 2 };
  }
  if (counts[0] === 2) {
    for (const [val, cnt] of countsMap.entries()) {
      if (cnt === 2 && val >= 11) {
        return { label: 'Jacks or Better', multiplier: 1 };
      }
    }
  }
  return { label: 'High Card', multiplier: 0 };
}

// Baccarat helpers
export function baccaratCardPoints(card: PlayingCard): number {
  if (card.rank === 'A') return 1;
  if (['10', 'J', 'Q', 'K'].includes(card.rank)) return 0;
  return Number(card.rank);
}

export function baccaratHandTotal(cards: PlayingCard[]): number {
  return cards.reduce((sum, c) => sum + baccaratCardPoints(c), 0) % 10;
}

export function shouldBankerDrawThird(
  bankerTotal: number,
  playerThirdPoints: number | null
): boolean {
  if (playerThirdPoints === null) {
    return bankerTotal <= 5;
  }
  if (bankerTotal <= 2) return true;
  if (bankerTotal === 3) return playerThirdPoints !== 8;
  if (bankerTotal === 4) return playerThirdPoints >= 2 && playerThirdPoints <= 7;
  if (bankerTotal === 5) return playerThirdPoints >= 4 && playerThirdPoints <= 7;
  if (bankerTotal === 6) return playerThirdPoints === 6 || playerThirdPoints === 7;
  return false;
}
