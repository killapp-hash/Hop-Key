import { ArrowDown, ArrowLeft, ArrowUp, Camera, Download, Maximize2, Minimize2, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import { loadArcadeSettings, saveArcadeSettings } from '../utils/arcadeSettings';

interface SeagullGameProps {
  onBackToArcade: () => void;
}

type RunPhase = 'READY' | 'PLAYING' | 'GAME_OVER';

interface CloudObj {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  isStorm: boolean;
  passed: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface GameWorld {
  phase: RunPhase;
  birdY: number;
  birdVy: number;
  wingPhase: number;
  flapTimer: number;
  score: number;
  elapsedSec: number;
  thunderCycleSec: number; // 0..3.0s global thunder interval
  thunderFlash: number;
  spawnTimer: number;
  nextCloudId: number;
  clouds: CloudObj[];
  particles: Particle[];
  boltPaths: Map<number, BoltBlock[]>;
  deathReason: string;
  waveOffset: number;
  cityOffset: number;
}

// Native low-res pixel-art vertical buffer; width adapts dynamically to viewport aspect for crisp fullscreen
const DEFAULT_CANVAS_W = 360;
const CANVAS_H = 220;
const SEA_Y = CANVAS_H - 18;
const BIRD_R = 5;
const GRAVITY = 320;
const FLAP_VEL = -124;
const THUNDER_INTERVAL = 3.0;
const THUNDER_WARN_AT = 2.4; // 0.6s warning before strike
const THUNDER_ACTIVE_SEC = 0.36;
const BEST_KEY = 'the_arcade_seagull_best_v1';

function getBirdX(canvasW: number): number {
  return Math.round(Math.min(110, Math.max(56, canvasW * 0.2)));
}

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Ignore storage errors
  }
}

function createInitialWorld(): GameWorld {
  return {
    phase: 'READY',
    birdY: Math.round(CANVAS_H * 0.56),
    birdVy: 0,
    wingPhase: 0,
    flapTimer: 0,
    score: 0,
    elapsedSec: 0,
    thunderCycleSec: 0,
    thunderFlash: 0,
    spawnTimer: 0.4,
    nextCloudId: 1,
    clouds: [],
    particles: [],
    boltPaths: new Map(),
    deathReason: '',
    waveOffset: 0,
    cityOffset: 0,
  };
}

class SeagullAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  flap() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  point() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.setValueAtTime(783.99, now + 0.05);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  thunder() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.42);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.16));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + 0.4);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  hit() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.24);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  shutter() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.06);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.015));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }
}

export function SeagullGame({ onBackToArcade }: SeagullGameProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWRef = useRef<number>(DEFAULT_CANVAS_W);
  const worldRef = useRef<GameWorld>(createInitialWorld());
  const audioRef = useRef<SeagullAudio>(new SeagullAudio());
  const downHeldRef = useRef(false);

  const [phase, setPhase] = useState<RunPhase>('READY');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => loadBestScore());
  const [deathReason, setDeathReason] = useState('');
  const [muted, setMuted] = useState(() => {
    const initial = loadArcadeSettings().muted;
    audioRef.current.muted = initial;
    return initial;
  });
  const [touchMode] = useState(() => loadArcadeSettings().touchMode);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const snapTimerRef = useRef<number | null>(null);

  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;

  // Keep native pixel buffer aspect matched to viewport so pixels stay square while filling 100% fullscreen
  useEffect(() => {
    const syncSize = () => {
      const stage = stageRef.current;
      const canvas = canvasRef.current;
      if (!stage || !canvas) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const aspect = rect.width / rect.height;
      const targetW = Math.max(240, Math.min(900, Math.round(CANVAS_H * aspect)));
      if (canvas.width !== targetW || canvas.height !== CANVAS_H) {
        canvas.width = targetW;
        canvas.height = CANVAS_H;
      }
      canvasWRef.current = targetW;
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', syncSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      rootRef.current?.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current.muted = next;
      const current = loadArcadeSettings();
      saveArcadeSettings({ ...current, muted: next });
      return next;
    });
  }, []);

  const triggerDownload = useCallback((url: string, scoreVal: number) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `seagull-skies-score-${scoreVal}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const takeScreenshot = useCallback(() => {
    const src = canvasRef.current;
    if (!src || src.width <= 0 || src.height <= 0) return;

    // 4x nearest-neighbor upscale so downloaded pixel art stays razor sharp
    const scale = 4;
    const out = document.createElement('canvas');
    out.width = src.width * scale;
    out.height = src.height * scale;
    const outCtx = out.getContext('2d');
    if (!outCtx) return;
    outCtx.imageSmoothingEnabled = false;
    outCtx.drawImage(src, 0, 0, out.width, out.height);

    const url = out.toDataURL('image/png');
    audioRef.current.shutter();
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 150);

    setSnapshotUrl(url);
    if (snapTimerRef.current) {
      window.clearTimeout(snapTimerRef.current);
    }
    snapTimerRef.current = window.setTimeout(() => {
      setSnapshotUrl(null);
      snapTimerRef.current = null;
    }, 5500);

    triggerDownload(url, worldRef.current.score);
  }, [triggerDownload]);

  useEffect(() => {
    return () => {
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    };
  }, []);

  const spawnBurst = (w: GameWorld, x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 25 + Math.random() * 55;
      w.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        life: 0.3 + Math.random() * 0.28,
        maxLife: 0.58,
        color,
        size: Math.random() > 0.45 ? 2 : 1,
      });
    }
  };

  const endRun = useCallback((w: GameWorld, reason: string, burstColor: string) => {
    if (w.phase === 'GAME_OVER') return;
    w.phase = 'GAME_OVER';
    w.deathReason = reason;
    audioRef.current.hit();
    spawnBurst(w, getBirdX(canvasWRef.current), w.birdY, burstColor, 16);
    setPhase('GAME_OVER');
    setDeathReason(reason);
    setScore(w.score);
    if (w.score > bestScoreRef.current) {
      bestScoreRef.current = w.score;
      setBestScore(w.score);
      saveBestScore(w.score);
    }
  }, []);

  const restartAndFlap = useCallback((startImmediately = true) => {
    const fresh = createInitialWorld();
    if (startImmediately) {
      fresh.phase = 'PLAYING';
      fresh.birdVy = FLAP_VEL;
      fresh.flapTimer = 0.22;
      audioRef.current.flap();
    }
    worldRef.current = fresh;
    setPhase(fresh.phase);
    setScore(0);
    setDeathReason('');
  }, []);

  const triggerFlap = useCallback(() => {
    const w = worldRef.current;
    const birdX = getBirdX(canvasWRef.current);
    if (w.phase === 'READY') {
      w.phase = 'PLAYING';
      w.birdVy = FLAP_VEL;
      w.flapTimer = 0.22;
      setPhase('PLAYING');
      audioRef.current.flap();
      spawnBurst(w, birdX - 4, w.birdY + 3, '#ffffff', 4);
      return;
    }
    if (w.phase === 'PLAYING') {
      w.birdVy = FLAP_VEL;
      w.flapTimer = 0.22;
      audioRef.current.flap();
      spawnBurst(w, birdX - 4, w.birdY + 3, '#f8fafc', 3);
    }
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === ' ' || e.code === 'Space' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        if (worldRef.current.phase === 'GAME_OVER') {
          restartAndFlap(true);
        } else {
          triggerFlap();
        }
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        downHeldRef.current = true;
      } else if (k === 'r') {
        restartAndFlap(false);
      } else if (k === 'c') {
        e.preventDefault();
        takeScreenshot();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowdown' || k === 's') {
        downHeldRef.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [triggerFlap, restartAndFlap, takeScreenshot]);

  // Main 60Hz game & pixel-art render loop
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    let acc = 0;
    const DT = 1 / 60;

    const step = (w: GameWorld, dt: number) => {
      const canvasW = canvasWRef.current;
      const birdX = getBirdX(canvasW);

      w.waveOffset = (w.waveOffset + dt * 24) % 16;
      w.cityOffset = (w.cityOffset + dt * (w.phase === 'PLAYING' ? 14 : 6)) % CITY_TILE_W;
      w.wingPhase += dt * (w.flapTimer > 0 ? 16 : 6);
      if (w.flapTimer > 0) w.flapTimer = Math.max(0, w.flapTimer - dt);
      if (w.thunderFlash > 0) w.thunderFlash = Math.max(0, w.thunderFlash - dt * 3.2);

      // Update pixel particles
      for (let i = w.particles.length - 1; i >= 0; i--) {
        const p = w.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 110 * dt;
        p.life -= dt;
        if (p.life <= 0) w.particles.splice(i, 1);
      }

      if (w.phase === 'READY') {
        w.birdY = CANVAS_H * 0.56 + Math.sin(performance.now() * 0.0035) * 4;
        return;
      }

      if (w.phase !== 'PLAYING') {
        return;
      }

      w.elapsedSec += dt;

      // Global 3-second thunder cadence for storm clouds
      const prevCycle = w.thunderCycleSec;
      w.thunderCycleSec += dt;
      if (w.thunderCycleSec >= THUNDER_INTERVAL) {
        w.thunderCycleSec -= THUNDER_INTERVAL;
        const hasVisibleStorm = w.clouds.some(
          (c) => c.isStorm && c.x + c.w > 0 && c.x < canvasW
        );
        if (hasVisibleStorm) {
          w.thunderFlash = 0.65;
          audioRef.current.thunder();
          w.boltPaths.clear();
          for (const c of w.clouds) {
            if (c.isStorm && c.x + c.w > 0 && c.x < canvasW) {
              const cx = c.x + c.w * 0.5;
              const cy = c.y + c.h - 1;
              w.boltPaths.set(c.id, buildBoltBlocks(cx, cy, SEA_Y));
              spawnBurst(w, cx, SEA_Y - 1, '#fef08a', 5);
            }
          }
        }
      } else if (prevCycle < THUNDER_ACTIVE_SEC && w.thunderCycleSec >= THUNDER_ACTIVE_SEC) {
        w.boltPaths.clear();
      }

      // Bird physics
      const g = downHeldRef.current ? GRAVITY * 1.55 : GRAVITY;
      w.birdVy = Math.min(180, w.birdVy + g * dt);
      w.birdY += w.birdVy * dt;

      if (w.birdY < BIRD_R + 3) {
        w.birdY = BIRD_R + 3;
        w.birdVy = Math.max(0, w.birdVy);
      }
      if (w.birdY + BIRD_R >= SEA_Y) {
        w.birdY = SEA_Y - BIRD_R;
        endRun(w, 'Splashed into the sea!', '#60a5fa');
        return;
      }

      // Spawn long clouds high in the upper sky
      w.spawnTimer -= dt;
      if (w.spawnTimer <= 0) {
        const ramp = Math.min(1, w.elapsedSec / 45);
        const speed = 68 + ramp * 48 + Math.random() * 18;
        const wCloud = Math.round(84 + Math.random() * 48);
        const hCloud = Math.round(20 + Math.random() * 7);
        const yCloud = Math.round(10 + Math.random() * 26);
        const isStorm = Math.random() < 0.36 + ramp * 0.14;

        w.clouds.push({
          id: w.nextCloudId++,
          x: canvasW + 12,
          y: yCloud,
          w: wCloud,
          h: hCloud,
          speed,
          isStorm,
          passed: false,
        });

        w.spawnTimer = Math.max(1.15, 1.85 - ramp * 0.45 + Math.random() * 0.45);
      }

      const thunderActive = w.thunderCycleSec < THUNDER_ACTIVE_SEC;

      // Move clouds & check collisions
      for (let i = w.clouds.length - 1; i >= 0; i--) {
        const c = w.clouds[i];
        c.x -= c.speed * dt;

        // Scroll bolt horizontally with storm cloud
        if (thunderActive && c.isStorm) {
          const bolt = w.boltPaths.get(c.id);
          if (bolt) {
            for (const seg of bolt) {
              seg.x -= c.speed * dt;
            }
          } else {
            w.boltPaths.set(c.id, buildBoltBlocks(c.x + c.w * 0.5, c.y + c.h - 1, SEA_Y));
          }
        }

        // Score when cloud clears behind seagull
        if (!c.passed && c.x + c.w < birdX - BIRD_R) {
          c.passed = true;
          w.score += 1;
          setScore(w.score);
          audioRef.current.point();
        }

        // 1) Cloud hitbox collision (fair inset for stepped edges)
        const padX = 4;
        const padY = 3;
        const rx = c.x + padX;
        const ry = c.y + padY;
        const rw = Math.max(10, c.w - padX * 2);
        const rh = Math.max(10, c.h - padY * 2);

        const closestX = Math.max(rx, Math.min(birdX, rx + rw));
        const closestY = Math.max(ry, Math.min(w.birdY, ry + rh));
        const distSq = (birdX - closestX) ** 2 + (w.birdY - closestY) ** 2;
        if (distSq <= (BIRD_R - 1) ** 2) {
          endRun(w, 'Touched a cloud!', c.isStorm ? '#94a3b8' : '#ffffff');
          return;
        }

        // 2) Straight-underneath thunder strike collision (every 3.0s)
        if (thunderActive && c.isStorm) {
          const boltX = c.x + c.w * 0.5;
          const boltTop = c.y + c.h - 2;
          const halfStrikeW = 5;
          if (
            w.birdY + BIRD_R - 1 >= boltTop &&
            Math.abs(birdX - boltX) <= halfStrikeW + BIRD_R - 1
          ) {
            endRun(w, 'Struck by thunder!', '#fde047');
            return;
          }
        }

        if (c.x + c.w < -24) {
          w.boltPaths.delete(c.id);
          w.clouds.splice(i, 1);
        }
      }
    };

    const draw = (ctx: CanvasRenderingContext2D, w: GameWorld) => {
      const canvasW = canvasWRef.current;
      const birdX = getBirdX(canvasW);
      ctx.imageSmoothingEnabled = false;

      // 1) Stormy thunderstorm pixel sky bands + sheet flash
      drawStormSky(ctx, canvasW, SEA_Y, w.thunderFlash);

      // 2) Coastal pixel-art city skyline on the horizon
      drawPixelCity(ctx, canvasW, SEA_Y, w.cityOffset, w.elapsedSec);

      // 3) Pixel rain streaks slanting through the storm across full width
      drawPixelRain(ctx, canvasW, SEA_Y, performance.now());

      const warningActive =
        w.phase === 'PLAYING' && w.thunderCycleSec >= THUNDER_WARN_AT;
      const thunderActive =
        w.phase === 'PLAYING' && w.thunderCycleSec < THUNDER_ACTIVE_SEC;

      // 4) Pixel warnings & stepped lightning bolts straight underneath storm clouds
      for (const c of w.clouds) {
        if (!c.isStorm) continue;
        const cx = Math.round(c.x + c.w * 0.5);
        const cy = Math.round(c.y + c.h);

        if (warningActive) {
          const blink = Math.floor(w.thunderCycleSec * 20) % 2 === 0;
          if (blink) {
            ctx.fillStyle = '#facc15';
            for (let wy = cy; wy < SEA_Y; wy += 6) {
              ctx.fillRect(cx - 1, wy, 2, 3);
            }
          }
        }

        if (thunderActive) {
          const blocks = w.boltPaths.get(c.id) ?? buildBoltBlocks(cx, cy, SEA_Y);
          drawLightningBolt(ctx, blocks);
        }
      }

      // 5) Pixel clouds
      for (const c of w.clouds) {
        drawPixelCloud(ctx, c, warningActive);
      }

      // 6) Deep storm-tinted sea matching THE ARCADE home preview
      drawFlatCeruleanSea(ctx, canvasW, CANVAS_H, SEA_Y, w.cityOffset, true);

      // 7) Pixel-art Seagull sprite
      const frameIdx =
        w.flapTimer > 0
          ? Math.floor(w.wingPhase) % 2 === 0
            ? 0
            : 2
          : Math.floor(w.wingPhase) % 2 === 0
            ? 1
            : 0;
      const sprite = SEAGULL_FRAMES[frameIdx];
      drawPixelMatrix(ctx, sprite, SEAGULL_PALETTE, birdX - 9, w.birdY - 5);

      // 8) Pixel particles
      for (const p of w.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      const elapsed = Math.min(0.05, (now - last) / 1000);
      last = now;
      acc += elapsed;
      const w = worldRef.current;
      while (acc >= DT) {
        step(w, DT);
        acc -= DT;
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        draw(ctx, w);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [endRun]);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 w-full h-dvh overflow-hidden bg-[#1e293b] text-[#1F2421] font-google-sans select-none touch-none"
    >
      {/* Fullscreen Play Canvas */}
      <div ref={stageRef} className="w-full h-full">
        <canvas
          ref={canvasRef}
          width={DEFAULT_CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) => {
            e.preventDefault();
            if (worldRef.current.phase === 'GAME_OVER') {
              restartAndFlap(true);
            } else {
              triggerFlap();
            }
          }}
          className="w-full h-full block cursor-pointer [image-rendering:pixelated]"
        />
      </div>

      {/* Floating Top HUD */}
      <header className="absolute top-0 inset-x-0 z-20 px-4 sm:px-6 h-14 flex items-center justify-between gap-4 pointer-events-none">
        <div className="flex items-center gap-3 min-w-0 pointer-events-auto">
          <button
            type="button"
            onClick={onBackToArcade}
            className="h-9 px-3 rounded-lg border border-white/20 bg-slate-900/70 hover:bg-slate-900/90 text-white text-xs font-medium flex items-center gap-1.5 backdrop-blur-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>THE ARCADE</span>
          </button>

          <h1 className="font-google-sans font-medium text-base sm:text-lg text-white whitespace-nowrap drop-shadow-xs">
            Seagull Skies
          </h1>
        </div>

        <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-200 tabular-nums bg-slate-900/65 px-3.5 py-1.5 rounded-lg border border-white/15 backdrop-blur-xs pointer-events-auto">
          <span>Score: <strong className="text-white">{score}</strong></span>
          <span aria-hidden="true">·</span>
          <span>Best: <strong className="text-white">{bestScore}</strong></span>
        </div>

        <div className="flex items-center gap-2 shrink-0 pointer-events-auto">
          <button
            type="button"
            onClick={takeScreenshot}
            aria-label="Take screenshot"
            title="Screenshot (C)"
            className="h-9 px-3 rounded-lg border border-white/20 bg-slate-900/70 hover:bg-slate-900/90 text-white text-xs font-medium flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Photo</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="h-9 w-9 rounded-lg border border-white/20 bg-slate-900/70 hover:bg-slate-900/90 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => restartAndFlap(false)}
            title="Restart (R)"
            className="h-9 px-3 rounded-lg border border-white/20 bg-slate-900/70 hover:bg-slate-900/90 text-white text-xs font-medium flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="h-9 w-9 rounded-lg border border-white/20 bg-slate-900/70 hover:bg-slate-900/90 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Camera Shutter Flash */}
      {shutterFlash && (
        <div className="absolute inset-0 z-30 bg-white/80 pointer-events-none" />
      )}

      {/* Captured Screenshot Preview Toast */}
      {snapshotUrl && (
        <div className="absolute bottom-8 right-4 z-30 bg-white border border-[#DDD6CA] rounded-xl p-2 shadow-lg flex flex-col gap-2 w-48">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-xs font-medium text-[#1F2421]">Photo saved</span>
            <button
              type="button"
              onClick={() => setSnapshotUrl(null)}
              aria-label="Dismiss photo preview"
              className="text-[#545D57] hover:text-[#1F2421] p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <img
            src={snapshotUrl}
            alt="Seagull Skies moment screenshot"
            className="w-full rounded-lg border border-[#E3DDD3] [image-rendering:pixelated]"
          />
          <button
            type="button"
            onClick={() => triggerDownload(snapshotUrl, score)}
            className="h-8 px-2.5 rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>
        </div>
      )}

      {/* Touchscreen Mode Controls */}
      {touchMode && (
        <div className="absolute bottom-7 inset-x-4 z-20 flex items-end justify-between pointer-events-none">
          <button
            type="button"
            aria-label="Dive"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              downHeldRef.current = true;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              downHeldRef.current = false;
            }}
            onPointerCancel={() => {
              downHeldRef.current = false;
            }}
            onPointerLeave={() => {
              downHeldRef.current = false;
            }}
            className="h-14 px-5 rounded-xl border border-white/25 bg-slate-900/75 active:bg-slate-800 text-white text-xs font-medium flex items-center gap-2 backdrop-blur-xs pointer-events-auto touch-none select-none cursor-pointer"
          >
            <ArrowDown className="w-5 h-5" />
            <span>Dive</span>
          </button>

          <button
            type="button"
            aria-label="Flap"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (worldRef.current.phase === 'GAME_OVER') {
                restartAndFlap(true);
              } else {
                triggerFlap();
              }
            }}
            className="h-14 px-6 rounded-xl bg-[#2D6A65]/90 active:bg-[#235450] border border-white/25 text-white text-xs font-semibold flex items-center gap-2 backdrop-blur-xs pointer-events-auto touch-none select-none cursor-pointer"
          >
            <ArrowUp className="w-5 h-5" />
            <span>Flap</span>
          </button>
        </div>
      )}

      {/* Subtle Bottom Controls Hint */}
      <p className="absolute bottom-1.5 inset-x-0 z-10 text-[11px] sm:text-xs font-medium text-slate-200/85 text-center pointer-events-none px-4">
        Flap: Space / Up / W / Click · Dive: Down / S · Storm clouds strike straight underneath every 3s
      </p>

      {/* Ready Overlay */}
      {phase === 'READY' && (
        <div className="absolute inset-0 z-10 bg-slate-950/25 flex items-center justify-center p-4 pointer-events-none">
          <div className="bg-white/95 border border-[#DDD6CA] rounded-2xl px-6 py-5 max-w-sm w-full text-center flex flex-col gap-3 pointer-events-auto shadow-md">
            <h2 className="font-google-sans font-semibold text-lg text-[#1F2421]">
              Seagull Skies
            </h2>
            <p className="text-xs sm:text-sm text-[#4D554F] leading-relaxed">
              Click, tap, or press Space to flap. Avoid touching any clouds, and stay clear
              from underneath storm clouds—thunder strikes straight down every 3 seconds.
            </p>
            <button
              type="button"
              onClick={() => triggerFlap()}
              className="h-10 px-5 rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Start Flying
            </button>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-10 bg-slate-950/35 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDD6CA] rounded-2xl px-6 py-5 max-w-xs w-full text-center flex flex-col gap-3 shadow-md">
            <h2 className="font-google-sans font-semibold text-lg text-[#B42318]">
              {deathReason || 'Game Over'}
            </h2>
            <div className="flex items-center justify-center gap-4 text-sm text-[#4D554F] tabular-nums">
              <span>Score: <strong className="text-[#1F2421]">{score}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Best: <strong className="text-[#1F2421]">{bestScore}</strong></span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onBackToArcade}
                className="flex-1 h-10 px-3 rounded-lg border border-[#D8D1C6] bg-[#FAF8F4] hover:bg-[#EFECE6] text-[#2A302B] text-xs font-medium cursor-pointer"
              >
                Games
              </button>
              <button
                type="button"
                onClick={() => restartAndFlap(true)}
                className="flex-1 h-10 px-3 rounded-lg bg-[#2D6A65] hover:bg-[#235450] text-white text-xs font-medium cursor-pointer"
              >
                Fly Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

