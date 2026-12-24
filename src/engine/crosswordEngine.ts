export type CrosswordDirection = 'across' | 'down';

export interface CrosswordClue {
  number: number;
  direction: CrosswordDirection;
  row: number;
  col: number;
  answer: string;
  clue: string;
  cells: { row: number; col: number }[];
}

export interface CrosswordPuzzle {
  id: string;
  title: string;
  themeLabel: string;
  difficulty: 'Easy' | 'Standard' | 'Tricky';
  size: number;
  solution: string[]; // size rows, '#' = block, 'A'..'Z' = letter
  cellNumbers: number[][]; // 0 if unnumbered, else 1..N
  across: CrosswordClue[];
  down: CrosswordClue[];
}

interface RawCrosswordDef {
  id: string;
  title: string;
  themeLabel: string;
  difficulty: 'Easy' | 'Standard' | 'Tricky';
  grid: string[];
  acrossClues: Record<string, string>;
  downClues: Record<string, string>;
}

const RAW_PUZZLES: RawCrosswordDef[] = [
  {
    id: 'arcade-parlor',
    title: 'Arcade Classics',
    themeLabel: 'Games & Puzzles',
    difficulty: 'Easy',
    grid: [
      'CHEAT#PEN',
      'A#R#R#L#E',
      'SHARE#ART',
      'H###A#Y#S',
      '#PLATE###',
      'T#I####R#',
      'WIN#PIXEL',
      'I#E####A#',
      'N###GOLD#',
    ],
    acrossClues: {
      CHEAT: 'Secret button code that unlocks extra lives',
      PEN: 'Ink tool for filling in a puzzle book',
      SHARE: 'Split your high score screenshot with friends',
      ART: 'Pixel sprites and scenic backdrops',
      PLATE: 'Armour disc or dinnerware piece',
      WIN: 'Claim first place on the leaderboard',
      PIXEL: 'Tiny coloured square on a retro screen',
      GOLD: 'Shining yellow metal in arcade coins',
    },
    downClues: {
      CASH: 'Coins and notes spent at the token booth',
      ERA: 'Golden age of classic cabinets',
      TREAT: 'Sweet reward after clearing a tough stage',
      PLAY: 'Press Start to begin the game',
      NETS: 'Tennis courts and arcade hoops both use them',
      LINE: 'Row of bricks cleared in a block puzzle',
      TWIN: 'Two-player co-op sibling',
      READ: 'Study the clues before guessing',
    },
  },
  {
    id: 'ocean-coast',
    title: 'Ocean & Coast',
    themeLabel: 'Sea & Shore',
    difficulty: 'Easy',
    grid: [
      'COAST#SEA',
      'R#R#U#H#C',
      'OCEAN#OAR',
      'P###E#P#E',
      '#SHADE###',
      'C#O####F#',
      'ROW#SHELL',
      'A#L####A#',
      'B###BOAT#',
    ],
    acrossClues: {
      COAST: 'Where land meets the rolling surf',
      SEA: 'Salty expanse navigated by gulls',
      OCEAN: 'Vast body of water like the Pacific',
      OAR: 'Wooden paddle for a rowboat',
      SHADE: 'Cool relief beneath a beach umbrella',
      ROW: 'Pull the oars through calm bay water',
      SHELL: 'Spiral treasure found along the tide line',
      BOAT: 'Craft moored beside the pier',
    },
    downClues: {
      CROP: 'Harvested field of grain or fruit',
      ARE: 'Plural form of is',
      TUNED: 'Adjusted an instrument to exact pitch',
      SHOP: 'Harbour boutique selling souvenirs',
      ACRE: 'Measure of coastal farmland',
      HOWL: 'Sound of winter gale winds offshore',
      CRAB: 'Sideways-scuttling tidepool crustacean',
      FLAT: 'Calm, unrippled water on a windless day',
    },
  },
  {
    id: 'travel-cities',
    title: 'Travel & Cities',
    themeLabel: 'Voyage & Transit',
    difficulty: 'Standard',
    grid: [
      'STEAM#CAB',
      'H#V#U#R#E',
      'ITEMS#ACE',
      'P###I#M#F',
      '#PLACE###',
      'T#A####O#',
      'RUN#DRIVE',
      'A#E####E#',
      'M###TOUR#',
    ],
    acrossClues: {
      STEAM: 'Vapour powering classic locomotives',
      CAB: 'Hailed city ride with a yellow light',
      ITEMS: 'Checklist entries packed in a suitcase',
      ACE: 'Top pilot or seasoned traveller',
      PLACE: 'Destination pinned on a travel map',
      RUN: 'Dash across the terminal to catch a gate',
      DRIVE: 'Scenic coastal road trip by car',
      TOUR: 'Guided sightseeing loop around town',
    },
    downClues: {
      SHIP: 'Ocean liner crossing the Atlantic',
      EVE: 'Evening just before a big departure',
      MUSIC: 'Street band melody in a plaza',
      CRAM: 'Pack extra jumpers into a tight bag',
      BEEF: 'Savoury roast served on a dining car',
      LANE: 'Marked highway strip for traffic',
      TRAM: 'Streetcar gliding along steel rails',
      OVER: 'Above the skyline from a window seat',
    },
  },
  {
    id: 'kitchen-cafe',
    title: 'Kitchen & Café',
    themeLabel: 'Baking & Bistro',
    difficulty: 'Standard',
    grid: [
      'BREAD#TEA',
      'A#V#A#R#R',
      'KNELT#OAT',
      'E###E#T#S',
      '#ROAST###',
      'S#V####M#',
      'PIE#SUGAR',
      'I#N####D#',
      'N###CAKE#',
    ],
    acrossClues: {
      BREAD: 'Freshly baked sourdough loaf',
      TEA: 'Steeped afternoon drink with lemon',
      KNELT: 'Bent down to check the lower oven shelf',
      OAT: 'Hearty grain rolled into morning porridge',
      ROAST: 'Slow-cooked Sunday dinner or coffee batch',
      PIE: 'Flaky crust dessert sliced at a diner',
      SUGAR: 'Sweetener stirred into café lattes',
      CAKE: 'Frosted layer treat for celebrations',
    },
    downClues: {
      BAKE: 'Cook pastries inside a warm oven',
      EVE: 'Quiet night before a holiday feast',
      DATES: 'Sweet chewy fruits from palm trees',
      TROT: 'Brisk pace between bistro tables',
      ARTS: 'Culinary and pastry crafts (plural)',
      OVEN: 'Heated kitchen appliance for bread',
      SPIN: 'Whirl cream inside a mixing bowl',
      MADE: 'Prepared from scratch by hand',
    },
  },
  {
    id: 'night-sky',
    title: 'Night Sky',
    themeLabel: 'Cosmos & Stars',
    difficulty: 'Tricky',
    grid: [
      'COMET#ORB',
      'A#A#O#D#I',
      'LUNAR#EAR',
      'M###C#S#D',
      '#NIGHT###',
      'S#R####S#',
      'TWO#PLUTO',
      'A#N####U#',
      'R###MOON#',
    ],
    acrossClues: {
      COMET: 'Icy celestial traveller with a bright tail',
      ORB: 'Glowing spherical planet or moon',
      LUNAR: 'Relating to Earth’s natural satellite',
      EAR: 'Organ tuned to night crickets and wind',
      NIGHT: 'Dark stargazing hours from dusk to dawn',
      TWO: 'Number of moons orbiting Mars',
      PLUTO: 'Distant dwarf planet in the Kuiper Belt',
      MOON: 'Silver crescent rising above the trees',
    },
    downClues: {
      CALM: 'Still, cloudless evening for telescope viewing',
      MAN: 'Figure once imagined on the lunar surface',
      TORCH: 'Handheld beacon along a dark trail',
      ODES: 'Poems written in praise of the stars',
      BIRD: 'Nocturnal owl gliding in silence',
      IRON: 'Heavy metallic element forged in supernovae',
      STAR: 'Distant sun shimmering in a constellation',
      STUN: 'Leave stargazers in awe with a meteor shower',
    },
  },
];

function buildPuzzle(def: RawCrosswordDef): CrosswordPuzzle {
  const size = def.grid.length;
  const cellNumbers: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  const across: CrosswordClue[] = [];
  const down: CrosswordClue[] = [];
  let nextNumber = 1;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (def.grid[r][c] === '#') continue;

      const startsAcross =
        (c === 0 || def.grid[r][c - 1] === '#') &&
        c + 1 < size &&
        def.grid[r][c + 1] !== '#';
      const startsDown =
        (r === 0 || def.grid[r - 1][c] === '#') &&
        r + 1 < size &&
        def.grid[r + 1][c] !== '#';

      if (!startsAcross && !startsDown) continue;

      const num = nextNumber++;
      cellNumbers[r][c] = num;

      if (startsAcross) {
        let answer = '';
        const cells: { row: number; col: number }[] = [];
        let cc = c;
        while (cc < size && def.grid[r][cc] !== '#') {
          answer += def.grid[r][cc];
          cells.push({ row: r, col: cc });
          cc++;
        }
        across.push({
          number: num,
          direction: 'across',
          row: r,
          col: c,
          answer,
          clue: def.acrossClues[answer] ?? `Across word (${answer.length})`,
          cells,
        });
      }

      if (startsDown) {
        let answer = '';
        const cells: { row: number; col: number }[] = [];
        let rr = r;
        while (rr < size && def.grid[rr][c] !== '#') {
          answer += def.grid[rr][c];
          cells.push({ row: rr, col: c });
          rr++;
        }
        down.push({
          number: num,
          direction: 'down',
          row: r,
          col: c,
          answer,
          clue: def.downClues[answer] ?? `Down word (${answer.length})`,
          cells,
        });
      }
    }
  }

  return {
    id: def.id,
    title: def.title,
    themeLabel: def.themeLabel,
    difficulty: def.difficulty,
    size,
    solution: def.grid,
    cellNumbers,
    across,
    down,
  };
}

export const CROSSWORD_PUZZLES: CrosswordPuzzle[] = RAW_PUZZLES.map(buildPuzzle);

export function getCrosswordPuzzle(id: string): CrosswordPuzzle {
  return CROSSWORD_PUZZLES.find((p) => p.id === id) ?? CROSSWORD_PUZZLES[0];
}
