import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Music,
  Palette,
  RotateCcw,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { calmMusic } from '../audio/calmMusic';
import { sfx } from '../audio/sfx';
import {
  DEFAULT_CASINO_BANKROLL,
  loadCasinoBankroll,
  saveCasinoBankroll,
} from '../engine/casinoBankroll';
import {
  BoltBlock,
  buildBoltBlocks,
  CITY_TILE_W,
  drawFlatCeruleanSea,
  drawLightningBolt,
  drawPixelCity,
  drawPixelCloud,
  drawPixelMatrix,
  drawPixelRain,
  drawStormSky,
  SEAGULL_FRAMES,
  SEAGULL_PALETTE,
} from '../engine/seagullArt';
import {
  APP_VERSION,
  ArcadeSettings,
  ArcadeTheme,
  DEFAULT_ARCADE_BG,
  DEFAULT_CASINO_BG,
  loadArcadeSettings,
  saveArcadeSettings,
} from '../utils/arcadeSettings';
import { isDarkHex } from '../utils/colors';
import { CasinoGameId, CasinoHubGrid } from './CasinoHubGrid';
import { CasinoTableBackdrop } from './CasinoTableBackdrop';
import { MiniChessCard } from './MiniChessCard';
import { MiniCrosswordCard } from './MiniCrosswordCard';
import { MiniHopAndKeyCard } from './MiniHopAndKeyCard';
import { MiniHopBonusCard } from './MiniHopBonusCard';
import { MiniSudokuCard } from './MiniSudokuCard';
import { MiniTicTacToeCard } from './MiniTicTacToeCard';
import { MiniWordfindCard } from './MiniWordfindCard';

export type HubTab = 'games' | 'casino';
export type GamesPage = 1 | 2;

const BG_COLOR_PRESETS = [
  { label: 'Warm Paper', hex: '#F6F4EF' },
  { label: 'Sky Blue', hex: '#DBEAFE' },
  { label: 'Arcade Midnight', hex: '#11162B' },
  { label: 'Casino Felt', hex: '#0B3B28' },
  { label: 'Burgundy Velvet', hex: '#3B0D16' },
  { label: 'Mahogany Parlour', hex: '#24140D' },
];

interface ArcadeHubProps {
  hubTab: HubTab;
  gamesPage: GamesPage;
  onChangeHubTab: (tab: HubTab) => void;
  onChangeGamesPage: (page: GamesPage) => void;
  onPlayHopAndKey: () => void;
  onPlaySudoku: () => void;
  onPlaySeagull: () => void;
  onPlayCrossword: () => void;
  onPlayWordfind: () => void;
  onPlayHopBonus: () => void;
  onPlayTicTacToe: () => void;
  onPlayChess: () => void;
  onPlayCasinoGame: (game: CasinoGameId) => void;
}

const PREVIEW_W = 180;
const PREVIEW_H = 320;
const PREVIEW_SEA_Y = PREVIEW_H - 28;

function detectTabletOrIpad(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent ?? '';
  const isIpad =
    /iPad/i.test(ua) ||
    (/Macintosh/i.test(ua) &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1);
  if (isIpad) return true;

  const isAndroidTablet = (/Android/i.test(ua) && !/Mobile/i.test(ua)) || /Tablet/i.test(ua);
  if (isAndroidTablet) return true;

  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  const maxDim = Math.max(window.innerWidth, window.innerHeight);
  return isCoarsePointer && minDim >= 600 && maxDim <= 1400;
}

export function ArcadeHub({
  hubTab,
  gamesPage,
  onChangeHubTab,
  onChangeGamesPage,
  onPlayHopAndKey,
  onPlaySudoku,
  onPlaySeagull,
  onPlayCrossword,
  onPlayWordfind,
  onPlayHopBonus,
  onPlayTicTacToe,
  onPlayChess,
  onPlayCasinoGame,
}: ArcadeHubProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ArcadeSettings>(() => loadArcadeSettings());
  const [casinoBankroll, setCasinoBankroll] = useState<number>(() => loadCasinoBankroll());
  const [isTabletOrIpad, setIsTabletOrIpad] = useState<boolean>(() => detectTabletOrIpad());

  useEffect(() => {
    const updateDevice = () => setIsTabletOrIpad(detectTabletOrIpad());
    window.addEventListener('resize', updateDevice);
    window.addEventListener('orientationchange', updateDevice);
    return () => {
      window.removeEventListener('resize', updateDevice);
      window.removeEventListener('orientationchange', updateDevice);
    };
  }, []);

  useEffect(() => {
    if (hubTab === 'casino') {
      setCasinoBankroll(loadCasinoBankroll());
    }
  }, [hubTab]);

  const handleCasinoRebuy = () => {
    sfx.coin();
    saveCasinoBankroll(DEFAULT_CASINO_BANKROLL);
    setCasinoBankroll(DEFAULT_CASINO_BANKROLL);
  };

  const updateSettings = (patch: Partial<ArcadeSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveArcadeSettings(next);
      sfx.muted = next.muted;
      calmMusic.sync(next.bgMusicEnabled, next.muted);
      if (next.bgMusicEnabled && !next.muted) {
        calmMusic.unlockFromGesture();
      }
      return next;
    });
  };

  const switchTheme = (nextTheme: ArcadeTheme) => {
    if (nextTheme === settings.theme) return;
    updateSettings({
      theme: nextTheme,
      bgColor: nextTheme === 'casino' ? DEFAULT_CASINO_BG : DEFAULT_ARCADE_BG,
    });
  };

  useEffect(() => {
    sfx.muted = settings.muted;
  }, [settings.muted]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  useEffect(() => {
    if (settingsOpen || hubTab !== 'games' || settings.gamesLayout !== 'pages') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && gamesPage !== 1) {
        sfx.chipClick();
        onChangeGamesPage(1);
      } else if (e.key === 'ArrowRight' && gamesPage !== 2) {
        sfx.chipClick();
        onChangeGamesPage(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, hubTab, settings.gamesLayout, gamesPage, onChangeGamesPage]);

  useEffect(() => {
    if (
      hubTab !== 'games' ||
      ((settings.gamesLayout === 'pages' || settings.gamesLayout === 'sets') && gamesPage !== 2) ||
      settings.gamesLayout === 'single'
    ) {
      return undefined;
    }
    let rafId = 0;
    const start = performance.now();

    const clouds = [
      { x: -18, y: 16, w: 96, h: 22, isStorm: true },
      { x: 92, y: 26, w: 102, h: 24, isStorm: true },
      { x: 20, y: 50, w: 88, h: 20, isStorm: false },
      { x: 118, y: 46, w: 94, h: 21, isStorm: true },
    ];

    const boltSlots = [
      { x: 26, y: 37, phaseOffset: 0.0 },
      { x: 142, y: 49, phaseOffset: 0.35 },
      { x: 160, y: 66, phaseOffset: 0.7 },
      { x: 48, y: 37, phaseOffset: 1.05 },
      { x: 118, y: 49, phaseOffset: 1.4 },
    ];
    const cachedBolts = new Map<number, { cycle: number; blocks: BoltBlock[] }>();

    const render = (now: number) => {
      const elapsedSec = settings.animatedPreviews ? (now - start) / 1000 : 0;
      const canvas = previewCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;

        const activeBolts: BoltBlock[][] = [];
        let flash = 0;
        const period = 1.8;
        boltSlots.forEach((slot, idx) => {
          const t = elapsedSec + slot.phaseOffset;
          const cycle = Math.floor(t / period);
          const inCycle = t - cycle * period;
          if (inCycle < 0.42) {
            const cached = cachedBolts.get(idx);
            if (!cached || cached.cycle !== cycle) {
              cachedBolts.set(idx, {
                cycle,
                blocks: buildBoltBlocks(slot.x, slot.y, PREVIEW_SEA_Y),
              });
            }
            const entry = cachedBolts.get(idx);
            if (entry) activeBolts.push(entry.blocks);
            flash = Math.max(flash, (0.42 - inCycle) * 1.1);
          }
        });

        const cityOffset = (elapsedSec * 12) % CITY_TILE_W;
        drawStormSky(ctx, PREVIEW_W, PREVIEW_SEA_Y, flash);
        drawPixelCity(ctx, PREVIEW_W, PREVIEW_SEA_Y, cityOffset, elapsedSec);
        drawPixelRain(ctx, PREVIEW_W, PREVIEW_SEA_Y, settings.animatedPreviews ? now : start);
        for (const blocks of activeBolts) {
          drawLightningBolt(ctx, blocks);
        }
        for (const c of clouds) {
          drawPixelCloud(ctx, c, flash > 0.15);
        }
        drawFlatCeruleanSea(ctx, PREVIEW_W, PREVIEW_H, PREVIEW_SEA_Y, cityOffset);

        const wingStep = Math.floor(elapsedSec * 7) % 3;
        const frameIdx = wingStep === 0 ? 0 : wingStep === 1 ? 1 : 2;
        const birdY = Math.round(PREVIEW_H * 0.53 + Math.sin(elapsedSec * 3.2) * 5);
        drawPixelMatrix(
          ctx,
          SEAGULL_FRAMES[frameIdx],
          SEAGULL_PALETTE,
          Math.round(PREVIEW_W * 0.36),
          birdY
        );
      }
      if (settings.animatedPreviews) {
        rafId = requestAnimationFrame(render);
      }
    };

    if (settings.animatedPreviews) {
      rafId = requestAnimationFrame(render);
      return () => cancelAnimationFrame(rafId);
    }
    render(start);
    return undefined;
  }, [settings.animatedPreviews, settings.gamesLayout, hubTab, gamesPage]);

  const isCasino = settings.theme === 'casino';
  const darkBg = isDarkHex(settings.bgColor);

  const pageAtmosphereStyle = isCasino
    ? {
        backgroundColor: settings.bgColor,
        backgroundImage:
          'radial-gradient(circle at 50% 30%, rgba(212, 175, 55, 0.12), transparent 58%), radial-gradient(circle at 50% 50%, transparent 40%, rgba(10, 6, 4, 0.52) 100%)',
      }
    : { backgroundColor: settings.bgColor };

  const isGamesScroll = hubTab === 'games' && settings.gamesLayout === 'scroll';

  return (
    <div
      className={`${
        isGamesScroll
          ? 'h-dvh overflow-hidden'
          : hubTab === 'games'
          ? 'min-h-screen lg:h-dvh lg:overflow-hidden'
          : 'min-h-screen'
      } flex flex-col transition-colors duration-200 font-google-sans ${
        darkBg ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
      }`}
      style={pageAtmosphereStyle}
    >
      {/* Full-Width Top Bar */}
      <header
        className={`border-b transition-colors duration-200 ${
          isCasino
            ? 'border-[#C8A14B]/55 bg-[#080603]/95'
            : darkBg
            ? 'border-white/15 bg-slate-950/60'
            : 'border-[#E3DDD3]'
        }`}
      >
        <div
          className={`w-full flex items-center justify-between ${
            settings.gamesLayout === 'sets' ? 'px-3 sm:px-10 gap-3 sm:gap-6' : 'px-6 sm:px-10 gap-6'
          } ${isCasino ? 'h-[74px]' : 'h-14'}`}
        >
          {isCasino ? (
            <div
              className="flex flex-col items-center justify-center shrink-0 select-none"
              aria-label="THE ARCADE"
            >
              <span className="font-casino font-bold text-[10px] leading-none tracking-[0.42em] text-[#F3D574] pl-[0.42em] mb-0.5">
                THE
              </span>
              <img
                src="/assets/aistudio/image_002c882d.png"
                alt="ARCADE"
                referrerPolicy="no-referrer"
                className="h-9 sm:h-11 w-auto max-w-[42vw] sm:max-w-[55vw] object-contain block"
              />
            </div>
          ) : (
            <span
              className={`font-google-sans font-medium text-base tracking-tight whitespace-nowrap shrink-0 ${
                darkBg ? 'text-white' : 'text-[#1F2421]'
              }`}
            >
              THE ARCADE
            </span>
          )}

          <nav
            aria-label="Primary"
            className={`flex items-center ${
              settings.gamesLayout === 'sets' ? 'gap-3 sm:gap-6' : 'gap-6'
            }`}
          >
            {settings.gamesLayout === 'sets' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onChangeHubTab('games');
                    onChangeGamesPage(1);
                  }}
                  className={`text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                    hubTab === 'games' && gamesPage === 1
                      ? isCasino
                        ? 'font-casino tracking-wider text-[#F3D574] border-[#F3D574]'
                        : darkBg
                        ? 'font-google-sans text-white border-sky-400'
                        : 'font-google-sans text-[#1F2421] border-[#2D6A65]'
                      : isCasino
                      ? 'font-casino tracking-wider text-[#E7D8B9] hover:text-[#F3D574] border-transparent'
                      : darkBg
                      ? 'font-google-sans text-slate-300 hover:text-white border-transparent'
                      : 'font-google-sans text-[#4D554F] hover:text-[#1F2421] border-transparent'
                  }`}
                >
                  Games | Set 1
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onChangeHubTab('games');
                    onChangeGamesPage(2);
                  }}
                  className={`text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                    hubTab === 'games' && gamesPage === 2
                      ? isCasino
                        ? 'font-casino tracking-wider text-[#F3D574] border-[#F3D574]'
                        : darkBg
                        ? 'font-google-sans text-white border-sky-400'
                        : 'font-google-sans text-[#1F2421] border-[#2D6A65]'
                      : isCasino
                      ? 'font-casino tracking-wider text-[#E7D8B9] hover:text-[#F3D574] border-transparent'
                      : darkBg
                      ? 'font-google-sans text-slate-300 hover:text-white border-transparent'
                      : 'font-google-sans text-[#4D554F] hover:text-[#1F2421] border-transparent'
                  }`}
                >
                  Games | Set 2
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onChangeHubTab('games')}
                className={`text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                  hubTab === 'games'
                    ? isCasino
                      ? 'font-casino tracking-wider text-[#F3D574] border-[#F3D574]'
                      : darkBg
                      ? 'font-google-sans text-white border-sky-400'
                      : 'font-google-sans text-[#1F2421] border-[#2D6A65]'
                    : isCasino
                    ? 'font-casino tracking-wider text-[#E7D8B9] hover:text-[#F3D574] border-transparent'
                    : darkBg
                    ? 'font-google-sans text-slate-300 hover:text-white border-transparent'
                    : 'font-google-sans text-[#4D554F] hover:text-[#1F2421] border-transparent'
                }`}
              >
                Games
              </button>
            )}

            <button
              type="button"
              onClick={() => onChangeHubTab('casino')}
              className={`${
                settings.gamesLayout === 'sets' ? 'text-[11px] sm:text-xs' : 'text-xs'
              } font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                hubTab === 'casino'
                  ? isCasino
                    ? 'font-casino tracking-wider text-[#F3D574] border-[#F3D574]'
                    : darkBg
                    ? 'font-google-sans text-white border-amber-400'
                    : 'font-google-sans text-[#1F2421] border-[#2D6A65]'
                  : isCasino
                  ? 'font-casino tracking-wider text-[#E7D8B9] hover:text-[#F3D574] border-transparent'
                  : darkBg
                  ? 'font-google-sans text-slate-300 hover:text-white border-transparent'
                  : 'font-google-sans text-[#4D554F] hover:text-[#1F2421] border-transparent'
              }`}
            >
              Casino
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`${
                settings.gamesLayout === 'sets' ? 'text-[11px] sm:text-xs' : 'text-xs'
              } font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 border-transparent ${
                isCasino
                  ? 'font-casino tracking-wider text-[#E7D8B9] hover:text-[#F3D574]'
                  : darkBg
                  ? 'font-google-sans text-slate-300 hover:text-white'
                  : 'font-google-sans text-[#4D554F] hover:text-[#1F2421]'
              }`}
            >
              Settings
            </button>
          </nav>
        </div>
      </header>

      <main
        id="games"
        className={`relative flex-1 min-h-0 w-full px-2 sm:px-6 md:px-10 flex justify-center items-center overflow-hidden ${
          isCasino && !isGamesScroll ? 'py-4' : 'py-4 sm:py-6'
        }`}
      >
        {hubTab === 'games' ? (
          <>
            {isCasino && !isTabletOrIpad && (
              <CasinoTableBackdrop animated={settings.animatedPreviews} />
            )}

            <div
              className={`relative z-10 flex flex-col items-center w-full max-w-7xl ${
                isGamesScroll ? 'h-full justify-center' : 'justify-center'
              }`}
            >
              {isGamesScroll ? (
                /* Scrollable Games Box Only — header and casino table backdrop stay fixed */
                <div
                  className={`w-fit max-w-full max-h-full overflow-y-auto overscroll-contain flex flex-col items-center gap-6 ${
                    isCasino
                      ? 'p-4 sm:p-5 border border-[#C8A14B]/45 bg-[#07261A]/80 shadow-[0_24px_60px_rgba(0,0,0,0.58)]'
                      : 'px-2 py-2'
                  }`}
                >
                  {/* Set 1: 6 Games (3x2 on computers & tablets) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4 justify-items-center shrink-0">
                    <MiniHopAndKeyCard
                      onPlayHopAndKey={onPlayHopAndKey}
                      animated={settings.animatedPreviews}
                      theme={settings.theme}
                      className="w-[152px] sm:w-[196px] lg:w-[min(238px,calc((100dvh_-_184px)/2))] aspect-square shrink-0"
                    />
                    <MiniSudokuCard
                      onOpenFullSudoku={onPlaySudoku}
                      theme={settings.theme}
                      className="w-[152px] sm:w-[196px] lg:w-[min(238px,calc((100dvh_-_184px)/2))] aspect-square shrink-0"
                    />
                    <MiniWordfindCard
                      onOpenWordfind={onPlayWordfind}
                      theme={settings.theme}
                      className="w-[152px] sm:w-[196px] lg:w-[min(238px,calc((100dvh_-_184px)/2))] aspect-square shrink-0"
                    />
                    <MiniCrosswordCard
                      onOpenCrossword={onPlayCrossword}
                      theme={settings.theme}
                      className="w-[152px] sm:w-[196px] lg:w-[min(238px,calc((100dvh_-_184px)/2))] aspect-square shrink-0"
                    />
                    <MiniTicTacToeCard
                      onOpenTicTacToe={onPlayTicTacToe}
                      theme={settings.theme}
                      className="w-[152px] sm:w-[196px] lg:w-[min(238px,calc((100dvh_-_184px)/2))] aspect-square shrink-0"
                    />
                    <MiniHopBonusCard
                      onOpenHopBonus={onPlayHopBonus}
                      animated={settings.animatedPreviews}
                      theme={settings.theme}
                      className="w-[152px] sm:w-[196px] lg:w-[min(238px,calc((100dvh_-_184px)/2))] aspect-square shrink-0"
                    />
                  </div>

                  {/* Divider inside scrollable games frame */}
                  <div
                    className={`w-full border-t ${
                      isCasino ? 'border-[#C8A14B]/30' : darkBg ? 'border-white/15' : 'border-[#DDD6CA]'
                    }`}
                  />

                  {/* Set 2: Chess, Seagull Skies, NZ Driving Simulator */}
                  <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-4 shrink-0 [--set2-h:280px] sm:[--set2-h:300px] lg:[--set2-h:min(calc(100dvh_-_190px),calc((100vw_-_200px)/2.30),380px)]">
                    <MiniChessCard
                      onOpenChess={onPlayChess}
                      theme={settings.theme}
                      className="h-[var(--set2-h)] aspect-square shrink-0"
                    />

                    <button
                      type="button"
                      onClick={onPlaySeagull}
                      aria-label="Play Seagull Skies"
                      className={`group relative h-[var(--set2-h)] aspect-[9/16] rounded-none overflow-hidden bg-[#1e293b] text-left cursor-pointer block shrink-0 ${
                        isCasino
                          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 shadow-[0_14px_34px_rgba(0,0,0,0.48)]'
                          : 'border border-[#DDD6CA] shadow-xs'
                      }`}
                    >
                      <canvas
                        ref={previewCanvasRef}
                        width={PREVIEW_W}
                        height={PREVIEW_H}
                        className="w-full h-full block [image-rendering:pixelated]"
                      />
                      <div
                        className={`absolute inset-0 pointer-events-none ${
                          isCasino
                            ? 'bg-gradient-to-t from-[#140A06]/85 via-transparent to-transparent'
                            : 'bg-gradient-to-t from-slate-950/75 via-transparent to-transparent'
                        }`}
                      />
                      <div className="absolute inset-x-0 bottom-0 px-3 py-3 flex items-end justify-between gap-2">
                        <span
                          className={`text-xs leading-tight ${
                            isCasino ? 'font-casino font-bold text-[#FAF3E0]' : 'font-google-sans font-medium text-white'
                          }`}
                        >
                          Seagull Skies
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                            isCasino
                              ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] group-hover:from-[#F2D57B] group-hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60 shadow-sm'
                              : 'rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white font-medium'
                          }`}
                        >
                          <span>Play</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </button>

                    <a
                      href="https://ai.studio/apps/a9a50a14-62f6-4efd-a269-e46e3e2e567f?fullscreenApplet=true"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Play NZ Driving Simulator"
                      className={`group relative h-[var(--set2-h)] aspect-[510/692] rounded-none overflow-hidden bg-[#0f172a] text-left cursor-pointer block shrink-0 ${
                        isCasino
                          ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 shadow-[0_14px_34px_rgba(0,0,0,0.48)]'
                          : 'border border-[#DDD6CA] shadow-xs'
                      }`}
                    >
                      <img
                        src="/assets/aistudio/_____2026-12-12_214635_2a7812ab.png"
                        alt="NZ Driving Simulator"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover block"
                      />
                      <div
                        className={`absolute inset-0 pointer-events-none ${
                          isCasino
                            ? 'bg-gradient-to-t from-[#140A06]/85 via-transparent to-transparent'
                            : 'bg-gradient-to-t from-slate-950/75 via-transparent to-transparent'
                        }`}
                      />
                      <div className="absolute inset-x-0 bottom-0 px-3 py-3 flex items-end justify-between gap-2">
                        <span
                          className={`text-xs leading-tight ${
                            isCasino ? 'font-casino font-bold text-[#FAF3E0]' : 'font-google-sans font-medium text-white'
                          }`}
                        >
                          NZ Driving Sim
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                            isCasino
                              ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] group-hover:from-[#F2D57B] group-hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60 shadow-sm'
                              : 'rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white font-medium'
                          }`}
                        >
                          <span>Play</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 sm:gap-4 md:gap-5 w-full max-w-full">
                  {settings.gamesLayout === 'pages' && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.chipClick();
                        onChangeGamesPage(1);
                      }}
                      disabled={gamesPage === 1}
                      aria-label="Previous games"
                      className={`w-9 h-12 sm:w-11 sm:h-16 border flex items-center justify-center transition-colors shrink-0 ${
                        gamesPage === 1 ? 'opacity-30 cursor-default' : 'cursor-pointer'
                      } ${
                        isCasino
                          ? 'rounded-sm border-[#C8A14B]/55 bg-[#07261A]/90 text-[#F3D574] enabled:hover:bg-[#0D3826] enabled:hover:border-[#F3D574] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
                          : darkBg
                          ? 'rounded-xl border-white/15 bg-slate-900/80 text-white enabled:hover:bg-slate-800'
                          : 'rounded-xl border-[#DDD6CA] bg-white/95 text-[#1F2421] enabled:hover:bg-white shadow-xs'
                      }`}
                    >
                      <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                    </button>
                  )}

                  {(settings.gamesLayout === 'single' || gamesPage === 1) && (
                    /* Set 1 Showcase: H&K, Sudoku, Wordfind, Crossword, TTT, H&K Bonus (3x2 grid, zero scroll on computers) */
                    <div
                      className={`min-w-0 max-lg:max-h-[calc(100dvh_-_6.5rem)] max-lg:overflow-y-auto overscroll-contain grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4 justify-items-center ${
                        isCasino
                          ? 'p-3.5 sm:p-5 border border-[#C8A14B]/45 bg-[#07261A]/80 shadow-[0_24px_60px_rgba(0,0,0,0.58)]'
                          : ''
                      }`}
                    >
                      <MiniHopAndKeyCard
                        onPlayHopAndKey={onPlayHopAndKey}
                        animated={settings.animatedPreviews}
                        theme={settings.theme}
                        className="w-[146px] sm:w-[192px] lg:w-[min(242px,calc((100dvh_-_176px)/2))] aspect-square shrink-0"
                      />
                      <MiniSudokuCard
                        onOpenFullSudoku={onPlaySudoku}
                        theme={settings.theme}
                        className="w-[146px] sm:w-[192px] lg:w-[min(242px,calc((100dvh_-_176px)/2))] aspect-square shrink-0"
                      />
                      <MiniWordfindCard
                        onOpenWordfind={onPlayWordfind}
                        theme={settings.theme}
                        className="w-[146px] sm:w-[192px] lg:w-[min(242px,calc((100dvh_-_176px)/2))] aspect-square shrink-0"
                      />
                      <MiniCrosswordCard
                        onOpenCrossword={onPlayCrossword}
                        theme={settings.theme}
                        className="w-[146px] sm:w-[192px] lg:w-[min(242px,calc((100dvh_-_176px)/2))] aspect-square shrink-0"
                      />
                      <MiniTicTacToeCard
                        onOpenTicTacToe={onPlayTicTacToe}
                        theme={settings.theme}
                        className="w-[146px] sm:w-[192px] lg:w-[min(242px,calc((100dvh_-_176px)/2))] aspect-square shrink-0"
                      />
                      <MiniHopBonusCard
                        onOpenHopBonus={onPlayHopBonus}
                        animated={settings.animatedPreviews}
                        theme={settings.theme}
                        className="w-[146px] sm:w-[192px] lg:w-[min(242px,calc((100dvh_-_176px)/2))] aspect-square shrink-0"
                      />
                    </div>
                  )}

                  {(settings.gamesLayout === 'pages' || settings.gamesLayout === 'sets') &&
                    gamesPage === 2 && (
                      /* Set 2 Showcase: Chess, Seagull Skies, NZ Driving Simulator (single row, zero scroll on computers) */
                      <div
                        className={`min-w-0 max-lg:max-h-[calc(100dvh_-_6.5rem)] max-lg:overflow-y-auto overscroll-contain flex flex-wrap lg:flex-nowrap items-center justify-center gap-4 sm:gap-5 [--set2-h:270px] sm:[--set2-h:300px] lg:[--set2-h:min(calc(100dvh_-_176px),calc((100vw_-_310px)/2.30),420px)] ${
                          isCasino
                            ? 'p-3.5 sm:p-5 border border-[#C8A14B]/45 bg-[#07261A]/80 shadow-[0_24px_60px_rgba(0,0,0,0.58)]'
                            : ''
                        }`}
                      >
                        <MiniChessCard
                          onOpenChess={onPlayChess}
                          theme={settings.theme}
                          className="h-[var(--set2-h)] aspect-square shrink-0"
                        />

                        <button
                          type="button"
                          onClick={onPlaySeagull}
                          aria-label="Play Seagull Skies"
                          className={`group relative h-[var(--set2-h)] aspect-[9/16] rounded-none overflow-hidden bg-[#1e293b] text-left cursor-pointer block shrink-0 ${
                            isCasino
                              ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 shadow-[0_14px_34px_rgba(0,0,0,0.48)]'
                              : 'border border-[#DDD6CA] shadow-xs'
                          }`}
                        >
                          <canvas
                            ref={previewCanvasRef}
                            width={PREVIEW_W}
                            height={PREVIEW_H}
                            className="w-full h-full block [image-rendering:pixelated]"
                          />

                          <div
                            className={`absolute inset-0 pointer-events-none ${
                              isCasino
                                ? 'bg-gradient-to-t from-[#140A06]/85 via-transparent to-transparent'
                                : 'bg-gradient-to-t from-slate-950/75 via-transparent to-transparent'
                            }`}
                          />

                          <div className="absolute inset-x-0 bottom-0 px-3 sm:px-3.5 py-3 flex items-end justify-between gap-2">
                            <span
                              className={`text-xs sm:text-sm leading-tight ${
                                isCasino
                                  ? 'font-casino font-bold tracking-wide text-[#FAF3E0]'
                                  : 'font-google-sans font-medium text-white'
                              }`}
                            >
                              Seagull Skies
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                                isCasino
                                  ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] group-hover:from-[#F2D57B] group-hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60 shadow-sm'
                                  : 'rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white font-medium'
                              }`}
                            >
                              <span>Play</span>
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          </div>
                        </button>

                        <a
                          href="https://ai.studio/apps/a9a50a14-62f6-4efd-a269-e46e3e2e567f?fullscreenApplet=true"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Play NZ Driving Simulator"
                          className={`group relative h-[var(--set2-h)] aspect-[510/692] rounded-none overflow-hidden bg-[#0f172a] text-left cursor-pointer block shrink-0 ${
                            isCasino
                              ? 'border-2 border-[#C8A14B] ring-1 ring-inset ring-[#F3D574]/35 shadow-[0_14px_34px_rgba(0,0,0,0.48)]'
                              : 'border border-[#DDD6CA] shadow-xs'
                          }`}
                        >
                          <img
                            src="/assets/aistudio/_____2026-12-12_214635_2a7812ab.png"
                            alt="NZ Driving Simulator"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover block"
                          />

                          <div
                            className={`absolute inset-0 pointer-events-none ${
                              isCasino
                                ? 'bg-gradient-to-t from-[#140A06]/85 via-transparent to-transparent'
                                : 'bg-gradient-to-t from-slate-950/75 via-transparent to-transparent'
                            }`}
                          />

                          <div className="absolute inset-x-0 bottom-0 px-3 sm:px-4 py-3 flex items-end justify-between gap-2">
                            <span
                              className={`text-xs sm:text-sm leading-tight ${
                                isCasino
                                  ? 'font-casino font-bold tracking-wide text-[#FAF3E0]'
                                  : 'font-google-sans font-medium text-white'
                              }`}
                            >
                              NZ Driving Sim
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                                isCasino
                                  ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] group-hover:from-[#F2D57B] group-hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60 shadow-sm'
                                  : 'rounded-md bg-[#2D6A65] group-hover:bg-[#235450] text-white font-medium'
                              }`}
                            >
                              <span>Play</span>
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          </div>
                        </a>
                      </div>
                    )}

                  {settings.gamesLayout === 'pages' && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.chipClick();
                        onChangeGamesPage(2);
                      }}
                      disabled={gamesPage === 2}
                      aria-label="Next games"
                      className={`w-9 h-12 sm:w-11 sm:h-16 border flex items-center justify-center transition-colors shrink-0 ${
                        gamesPage === 2 ? 'opacity-30 cursor-default' : 'cursor-pointer'
                      } ${
                        isCasino
                          ? 'rounded-sm border-[#C8A14B]/55 bg-[#07261A]/90 text-[#F3D574] enabled:hover:bg-[#0D3826] enabled:hover:border-[#F3D574] shadow-[0_12px_28px_rgba(0,0,0,0.45)]'
                          : darkBg
                          ? 'rounded-xl border-white/15 bg-slate-900/80 text-white enabled:hover:bg-slate-800'
                          : 'rounded-xl border-[#DDD6CA] bg-white/95 text-[#1F2421] enabled:hover:bg-white shadow-xs'
                      }`}
                    >
                      <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <CasinoTableBackdrop animated={settings.animatedPreviews} />
            <CasinoHubGrid
              theme={settings.theme}
              animated={settings.animatedPreviews}
              bankroll={casinoBankroll}
              onRebuy={handleCasinoRebuy}
              onSelectGame={onPlayCasinoGame}
            />
          </>
        )}
      </main>

      {/* Arcade Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="arcade-settings-title"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className={`w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 flex flex-col gap-5 transition-colors ${
              isCasino
                ? 'bg-[#1A0F0A] text-[#FAF3E0] border-2 border-[#C8A14B] rounded-none shadow-[0_24px_60px_rgba(0,0,0,0.75)]'
                : 'bg-white text-[#1F2421] border border-[#DDD6CA] rounded-2xl shadow-xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`flex items-center justify-between gap-4 border-b pb-3 ${
                isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
              }`}
            >
              <h2
                id="arcade-settings-title"
                className={`font-semibold text-base ${
                  isCasino
                    ? 'font-casino tracking-wide text-[#F3D574]'
                    : 'font-google-sans text-[#1F2421]'
                }`}
              >
                {isCasino ? '♠ Parlour Settings' : 'Settings'}
              </h2>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className={`w-8 h-8 flex items-center justify-center transition-colors cursor-pointer ${
                  isCasino
                    ? 'rounded-sm hover:bg-[#2B1810] text-[#D8C59B] hover:text-[#F3D574]'
                    : 'rounded-lg hover:bg-[#F3EFE8] text-[#4D554F] hover:text-[#1F2421]'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Theme Selector */}
            <div className="flex flex-col gap-2.5">
              <div
                className={`flex items-center gap-2 text-sm font-medium ${
                  isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
                }`}
              >
                <Sparkles
                  className={`w-4 h-4 ${isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'}`}
                />
                <span>Theme</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => switchTheme('classic')}
                  aria-pressed={settings.theme === 'classic'}
                  className={`h-10 px-3 border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    settings.theme === 'classic'
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                  }`}
                >
                  <span>Classic</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchTheme('casino')}
                  aria-pressed={settings.theme === 'casino'}
                  className={`h-10 px-3 border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    settings.theme === 'casino'
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold font-casino tracking-wide'
                      : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6] font-casino'
                  }`}
                >
                  <span>♠ Old-Timey Casino</span>
                </button>
              </div>
            </div>

            {/* Games Navigation Layout Selector */}
            <div
              className={`flex flex-col gap-2.5 pt-4 border-t ${
                isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
              }`}
            >
              <div
                className={`flex items-center gap-2 text-sm font-medium ${
                  isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
                }`}
              >
                <LayoutGrid
                  className={`w-4 h-4 ${isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'}`}
                />
                <span>More Games Browsing</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => updateSettings({ gamesLayout: 'pages' })}
                  aria-pressed={settings.gamesLayout === 'pages'}
                  className={`h-10 px-3 border text-xs font-medium flex items-center justify-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    settings.gamesLayout === 'pages'
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                  }`}
                >
                  <span>Arrows (&lt; &gt;)</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateSettings({ gamesLayout: 'scroll' })}
                  aria-pressed={settings.gamesLayout === 'scroll'}
                  className={`h-10 px-3 border text-xs font-medium flex items-center justify-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    settings.gamesLayout === 'scroll'
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                  }`}
                >
                  <span>Scroll Down</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ gamesLayout: 'single' });
                    onChangeGamesPage(1);
                  }}
                  aria-pressed={settings.gamesLayout === 'single'}
                  className={`h-10 px-3 border text-xs font-medium flex items-center justify-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    settings.gamesLayout === 'single'
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                  }`}
                >
                  <span>No 2nd Page</span>
                </button>

                <button
                  type="button"
                  onClick={() => updateSettings({ gamesLayout: 'sets' })}
                  aria-pressed={settings.gamesLayout === 'sets'}
                  className={`h-10 px-3 border text-xs font-medium flex items-center justify-center whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    settings.gamesLayout === 'sets'
                      ? isCasino
                        ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                        : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                      : isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                  }`}
                >
                  <span>Games | Set 1 &amp; 2</span>
                </button>
              </div>
            </div>

            {/* Touchscreen Mode Toggle */}
            <div
              className={`flex items-center justify-between gap-4 pt-4 border-t ${
                isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 border flex items-center justify-center shrink-0 ${
                    isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7C665]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#E3DDD3] text-[#2D6A65]'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="flex flex-col">
                  <span
                    className={`text-sm font-medium ${
                      isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
                    }`}
                  >
                    Touchscreen Mode
                  </span>
                  <span className={`text-xs ${isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'}`}>
                    Show on-screen touch controls in games
                  </span>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.touchMode}
                onClick={() => updateSettings({ touchMode: !settings.touchMode })}
                className={`h-9 px-3.5 border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.touchMode
                    ? isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                      : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                    : isCasino
                    ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                    : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                }`}
              >
                {settings.touchMode ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Background Colour Selector */}
            <div
              className={`flex flex-col gap-3 pt-4 border-t ${
                isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`flex items-center gap-2 text-sm font-medium ${
                    isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
                  }`}
                >
                  <Palette
                    className={`w-4 h-4 ${isCasino ? 'text-[#E7C665]' : 'text-[#2D6A65]'}`}
                  />
                  <span>Background Colour</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      bgColor: isCasino ? DEFAULT_CASINO_BG : DEFAULT_ARCADE_BG,
                    })
                  }
                  className={`h-7 px-2.5 border text-[11px] font-medium flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                    isCasino
                      ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                      : 'rounded-md border-[#D8D1C6] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#2A302B]'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {BG_COLOR_PRESETS.map((preset) => {
                  const selected =
                    settings.bgColor.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.label}
                      aria-label={preset.label}
                      onClick={() => updateSettings({ bgColor: preset.hex })}
                      className={`w-8 h-8 border flex items-center justify-center transition-transform cursor-pointer ${
                        isCasino ? 'rounded-sm' : 'rounded-lg'
                      } ${
                        selected
                          ? isCasino
                            ? 'border-[#F3D574] ring-2 ring-[#C8A14B] scale-105'
                            : 'border-[#1F2421] ring-2 ring-[#2D6A65] scale-105'
                          : isCasino
                          ? 'border-[#5D431E] hover:scale-105'
                          : 'border-[#D8D1C6] hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    >
                      {selected && (
                        <Check
                          className={`w-3.5 h-3.5 ${
                            isDarkHex(preset.hex) ? 'text-white' : 'text-[#1F2421]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}

                <label
                  className={`h-8 px-2.5 border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                    isCasino
                      ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                      : 'rounded-lg border-[#D8D1C6] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#2A302B]'
                  }`}
                  title="Pick custom background colour"
                >
                  <input
                    type="color"
                    value={settings.bgColor}
                    onChange={(e) => updateSettings({ bgColor: e.target.value })}
                    className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
                  />
                  <span>Custom</span>
                </label>
              </div>
            </div>

            {/* Sound Effects Toggle */}
            <div
              className={`flex items-center justify-between gap-4 pt-4 border-t ${
                isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 border flex items-center justify-center shrink-0 ${
                    isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7C665]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#E3DDD3] text-[#2D6A65]'
                  }`}
                >
                  {settings.muted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </div>
                <div className="flex flex-col">
                  <span
                    className={`text-sm font-medium ${
                      isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
                    }`}
                  >
                    Sound Effects
                  </span>
                  <span className={`text-xs ${isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'}`}>
                    Arcade game sound &amp; chimes
                  </span>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={!settings.muted}
                onClick={() => updateSettings({ muted: !settings.muted })}
                className={`h-9 px-3.5 border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !settings.muted
                    ? isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                      : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                    : isCasino
                    ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                    : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                }`}
              >
                {settings.muted ? 'Muted' : 'ON'}
              </button>
            </div>

            {/* Calm Background Music Toggle */}
            <div
              className={`flex items-center justify-between gap-4 pt-4 border-t ${
                isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 border flex items-center justify-center shrink-0 ${
                    isCasino
                      ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7C665]'
                      : 'rounded-lg bg-[#FAF8F4] border-[#E3DDD3] text-[#2D6A65]'
                  }`}
                >
                  <Music className="w-4 h-4" />
                </div>
                <div className="flex flex-col">
                  <span
                    className={`text-sm font-medium ${
                      isCasino ? 'text-[#FAF3E0]' : 'text-[#1F2421]'
                    }`}
                  >
                    Background Music
                  </span>
                  <span className={`text-xs ${isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'}`}>
                    Calm ambient music across the arcade
                  </span>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.bgMusicEnabled}
                onClick={() => updateSettings({ bgMusicEnabled: !settings.bgMusicEnabled })}
                className={`h-9 px-3.5 border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.bgMusicEnabled
                    ? isCasino
                      ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] border-[#FCE79C]/60 text-[#1C1008] font-semibold'
                      : 'rounded-lg bg-[#2D6A65] border-[#2D6A65] text-white'
                    : isCasino
                    ? 'rounded-sm bg-[#28160F] border-[#5D431E] text-[#E7D8B9] hover:bg-[#351D13]'
                    : 'rounded-lg bg-[#FAF8F4] border-[#D8D1C6] text-[#2A302B] hover:bg-[#EFECE6]'
                }`}
              >
                {settings.bgMusicEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div
              className={`pt-4 border-t flex items-center justify-between gap-4 ${
                isCasino ? 'border-[#5D431E]' : 'border-[#E6E0D6]'
              }`}
            >
              <span
                className={`text-xs tabular-nums ${
                  isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'
                }`}
              >
                Version {APP_VERSION}
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className={`h-9 px-4 text-xs transition-colors cursor-pointer ${
                  isCasino
                    ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] font-semibold border border-[#FCE79C]/60'
                    : 'rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white font-medium'
                }`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
