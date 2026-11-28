// Profanity filter & family-friendly unique nickname generator

const BLOCKED_WORDS = [
  'fuck', 'fuvk', 'fvck', 'fuk', 'fucc', 'fuxk', 'phuck', 'phuk',
  'shit', 'shyt', 'shat', 'bullshit', 'dipshit', 'shithead',
  'bitch', 'biatch', 'btch', 'asshole', 'bastard', 'cunt', 'cvnt',
  'dick', 'dik', 'd1ck', 'dickhead', 'cock', 'pussy', 'whore', 'slut',
  'fag', 'faggot', 'nigger', 'nigga', 'niga', 'retard', 'twat', 'wanker',
  'bollocks', 'prick', 'piss', 'crap', 'damn', 'hell', 'suck', 'boob',
  'penis', 'vagina', 'porn', 'sex', 'nazi', 'hitler', 'kys', 'kill',
  'arse', 'shag', 'tosser', 'douche', 'motherfucker', 'jackass', 'dumbass',
  'tit', 'tits', 'cum', 'jizz', 'jerkoff', 'skank', 'chink', 'spic',
  'kike', 'tranny', 'dyke', 'wtf', 'stfu', 'azz',
];

const BLOCKED_PATTERNS = [
  /(?:f|ph)+[uv\*]+(?:c|v|x|k)*k+/,
  /s+h+[iy]+t+/,
  /b+[iy]+t+c+h+/,
  /c+[uv]+n+t+/,
  /d+[iy]+c*k+/,
  /n+[iy]+g+[ae]+r*/,
];

function normalizeForFilter(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/!/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/@/g, 'a')
    .replace(/5/g, 's')
    .replace(/\$/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z]/g, '');
}

export function containsProfanity(raw: string): boolean {
  const lower = raw.toLowerCase();
  const collapsed = normalizeForFilter(raw);
  const deduped = collapsed.replace(/(.)\1+/g, '$1');

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(collapsed) || pattern.test(deduped)) {
      return true;
    }
  }

  // Word-boundary check on original lowercase tokens for short words like "hell" or "sex"
  const tokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const word of BLOCKED_WORDS) {
    if (word.length <= 4) {
      if (
        tokens.some(
          (t) =>
            t === word ||
            normalizeForFilter(t) === word ||
            normalizeForFilter(t).replace(/(.)\1+/g, '$1') === word
        )
      ) {
        return true;
      }
      if (!['hell', 'sex', 'tit', 'cum', 'fuk', 'dik'].includes(word)) {
        if (collapsed.includes(word) || deduped.includes(word)) return true;
      }
    } else {
      if (collapsed.includes(word) || deduped.includes(word)) return true;
    }
  }
  return false;
}

export function validateNickname(raw: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2) {
    return { valid: false, cleaned, error: 'Nickname must be at least 2 characters.' };
  }
  if (cleaned.length > 18) {
    return { valid: false, cleaned, error: 'Nickname must be 18 characters or fewer.' };
  }
  if (!/^[a-zA-Z0-9 _-]+$/.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Use only letters, numbers, spaces, hyphens, or underscores.',
    };
  }
  if (containsProfanity(cleaned)) {
    return {
      valid: false,
      cleaned,
      error: 'Please choose a friendly nickname with no swear words.',
    };
  }
  return { valid: true, cleaned };
}

const ADJECTIVES = [
  'Sunny',
  'Pixel',
  'Swift',
  'Bouncy',
  'Golden',
  'Clever',
  'Happy',
  'Nimble',
  'Lucky',
  'Dash',
  'Bright',
  'Springy',
  'Cosy',
  'Jolly',
  'Brisk',
  'Mighty',
];

const NOUNS = [
  'Hopper',
  'Kangaroo',
  'Chicken',
  'Frog',
  'Tabby',
  'Duck',
  'Fox',
  'Otter',
  'Badger',
  'Puffin',
  'Robin',
  'Runner',
  'Jumper',
  'Panda',
  'Koala',
  'Sparrow',
];

export function generateUniqueNickname(usedNicknames: string[]): string {
  const usedSet = new Set(usedNicknames.map((n) => n.trim().toLowerCase()));

  // Try clean Adjective + Noun pairs first
  for (let attempt = 0; attempt < 60; attempt++) {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const candidate = `${adj}${noun}`;
    if (!usedSet.has(candidate.toLowerCase()) && !containsProfanity(candidate)) {
      return candidate;
    }
  }

  // Fallback with 2-digit suffix
  for (let attempt = 0; attempt < 200; attempt++) {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const num = Math.floor(10 + Math.random() * 90);
    const candidate = `${adj}${noun}${num}`;
    if (!usedSet.has(candidate.toLowerCase()) && !containsProfanity(candidate)) {
      return candidate;
    }
  }

  return `Player${Math.floor(1000 + Math.random() * 9000)}`;
}

export function generatePinPassword(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function hashPassword(normalizedKey: string, pw: string): string {
  const input = `hk_v1:${normalizedKey}:${pw.trim()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let round = 0; round < 64; round++) {
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 ^= ch + round;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch ^ (h1 >>> 13);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}
