export type CharacterId = 'businessman' | 'mario' | 'luigi' | 'duck';

export type WorldId = 1 | 2 | 3 | 4;

export type GameState =
  | 'SIGN_IN'
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'TIME_UP'
  | 'LEVEL_CLEAR'
  | 'GAME_COMPLETE';

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  tagline: string;
  perkLabel: string;
  accentColor: string;
  jumpPitch: number;
  // Subtle physics flavor while keeping every single level 100% clearable by all characters
  speedMult: number;
  jumpMult: number;
  glideGravityMult: number; // < 1 when holding jump while falling (e.g. chicken flutter)
  palette: Record<string, string>;
  frames: {
    idle: string[];
    run1: string[];
    run2: string[];
    jump: string[];
    fall: string[];
  };
}

export interface MovingPlatformDef {
  x: number; // tile x
  y: number; // tile y
  w: number; // width in tiles
  axis: 'x' | 'y' | 'xy';
  range: number; // travel distance in tiles (+direction, or x delta for 'xy')
  rangeY?: number; // vertical travel distance in tiles for 'xy' diagonal platforms
  speed: number; // tiles per second
}

export interface LevelDef {
  id: number; // 1..40
  world: WorldId;
  name: string;
  hint?: string;
  grid: string[]; // 15 rows x 24 cols
  movingPlatforms?: MovingPlatformDef[];
}

export interface LevelProgress {
  completed: boolean;
  coins: number; // 0..3
  bestTimeMs: number | null;
  hardCompleted?: boolean;
}

export type HomeBgScene = 'none' | 'meadow' | 'canyon' | 'frost' | 'obsidian';

export interface SaveData {
  selectedCharacter: CharacterId;
  unlockedLevel: number; // 1..40
  unlockAll: boolean;
  hardMode: boolean;
  muted: boolean;
  homeBgColor: string;
  homeBgScene: HomeBgScene;
  charBoxColor: string;
  levelBoxColor: string;
  bgBoxColor: string;
  levels: Record<number, LevelProgress>;
}
