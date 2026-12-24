export type ArcadeTheme = 'classic' | 'casino';
export type GamesLayoutMode = 'pages' | 'scroll' | 'single' | 'sets';

export interface ArcadeSettings {
  theme: ArcadeTheme;
  touchMode: boolean;
  bgColor: string;
  muted: boolean;
  bgMusicEnabled: boolean;
  animatedPreviews: boolean;
  gamesLayout: GamesLayoutMode;
}

// Update manually when releasing a new version
export const APP_VERSION = 'V. 1.2';

export const DEFAULT_ARCADE_BG = '#F6F4EF';
export const DEFAULT_CASINO_BG = '#0B3B28';

const ARCADE_SETTINGS_KEY = 'the_arcade_settings_v1';

const DEFAULT_SETTINGS: ArcadeSettings = {
  theme: 'casino',
  touchMode: false,
  bgColor: DEFAULT_CASINO_BG,
  muted: false,
  bgMusicEnabled: true,
  animatedPreviews: true,
  gamesLayout: 'pages',
};

export function loadArcadeSettings(): ArcadeSettings {
  try {
    const raw = localStorage.getItem(ARCADE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ArcadeSettings>;
    const theme: ArcadeTheme = parsed.theme === 'classic' ? 'classic' : 'casino';
    const gamesLayout: GamesLayoutMode =
      parsed.gamesLayout === 'scroll'
        ? 'scroll'
        : parsed.gamesLayout === 'single'
        ? 'single'
        : parsed.gamesLayout === 'sets'
        ? 'sets'
        : 'pages';
    return {
      theme,
      touchMode: Boolean(parsed.touchMode),
      bgColor:
        typeof parsed.bgColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.bgColor)
          ? parsed.bgColor
          : theme === 'casino'
          ? DEFAULT_CASINO_BG
          : DEFAULT_ARCADE_BG,
      muted: Boolean(parsed.muted),
      bgMusicEnabled:
        parsed.bgMusicEnabled !== undefined ? Boolean(parsed.bgMusicEnabled) : true,
      animatedPreviews:
        parsed.animatedPreviews !== undefined ? Boolean(parsed.animatedPreviews) : true,
      gamesLayout,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveArcadeSettings(settings: ArcadeSettings): void {
  try {
    localStorage.setItem(ARCADE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
