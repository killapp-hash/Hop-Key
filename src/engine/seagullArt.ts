export interface CityBuilding {
  x: number;
  w: number;
  h: number;
  winColor: string;
  roof: 'flat' | 'spire' | 'stepped' | 'watertower';
}

export interface BoltBlock {
  x: number;
  y: number;
  h: number;
}

export const SEAGULL_PALETTE: Record<string, string> = {
  K: '#0f172a',
  W: '#ffffff',
  S: '#cbd5e1',
  G: '#64748b',
  B: '#f59e0b',
  O: '#d97706',
};

// 18x10 pixel-art seagull sprite frames
export const SEAGULL_FRAMES: string[][] = [
  // Frame 0: wing up
  [
    '....GGG...........',
    '...GSSWG..........',
    '...GWWWSG...KKK...',
    '....GWWWG..KWWWK..',
    '.KK..GWWSKKWWKWWK.',
    'KSSK.KWWWWWWWWBBBK',
    '.KWWKKWWWWWWWWBOK.',
    '..KWWWWWWWWWWKK...',
    '...KSSSSSSSSK.....',
    '....KKKKKKKK......',
  ],
  // Frame 1: wing mid (glide)
  [
    '..................',
    '..................',
    '............KKK...',
    '...........KWWWK..',
    '.KK..KKKKKKWWKWWK.',
    'KSSKKWWWWWWWWWBBBK',
    '.KWWKSSSSSWWWWBOK.',
    '..KWGGGGGGWWWKK...',
    '...KSSSSSSSSK.....',
    '....KKKKKKKK......',
  ],
  // Frame 2: wing down (power stroke)
  [
    '..................',
    '..................',
    '............KKK...',
    '...........KWWWK..',
    '.KK...KKKKKWWKWWK.',
    'KSSKKWWWWWWWWWBBBK',
    '.KWWKWWWSWWWSWBOK.',
    '..KWWGWWWSGWWKK...',
    '...KKGSSSSGKK.....',
    '.....GGGGGG.......',
  ],
];

export const CITY_TILE_W = 240;
export const CITY_BUILDINGS: CityBuilding[] = [
  { x: 2, w: 18, h: 28, winColor: '#fde047', roof: 'flat' },
  { x: 22, w: 14, h: 42, winColor: '#fef08a', roof: 'spire' },
  { x: 38, w: 22, h: 22, winColor: '#93c5fd', roof: 'watertower' },
  { x: 63, w: 16, h: 36, winColor: '#fde047', roof: 'stepped' },
  { x: 82, w: 24, h: 26, winColor: '#fef08a', roof: 'flat' },
  { x: 109, w: 15, h: 46, winColor: '#fde047', roof: 'spire' },
  { x: 127, w: 20, h: 30, winColor: '#93c5fd', roof: 'flat' },
  { x: 150, w: 18, h: 38, winColor: '#fde047', roof: 'stepped' },
  { x: 171, w: 24, h: 20, winColor: '#fef08a', roof: 'watertower' },
  { x: 198, w: 16, h: 34, winColor: '#93c5fd', roof: 'flat' },
  { x: 217, w: 20, h: 40, winColor: '#fde047', roof: 'spire' },
];

export function drawPixelMatrix(
  ctx: CanvasRenderingContext2D,
  matrix: string[],
  palette: Record<string, string>,
  x: number,
  y: number
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  for (let row = 0; row < matrix.length; row++) {
    const line = matrix[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      if (ch === '.') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(rx + col, ry + row, 1, 1);
    }
  }
}

export function drawStormSky(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  seaY: number,
  thunderFlash = 0
) {
  // Proportional 4-band stormy sky
  const b0 = Math.round(seaY * 0.22);
  const b1 = Math.round(seaY * 0.24);
  const b2 = Math.round(seaY * 0.27);
  const b3 = seaY - b0 - b1 - b2;

  const bands: [number, number, string][] = [
    [0, b0, '#1e293b'],
    [b0, b1, '#283548'],
    [b0 + b1, b2, '#334155'],
    [b0 + b1 + b2, b3, '#475569'],
  ];
  for (const [by, bh, color] of bands) {
    ctx.fillStyle = color;
    ctx.fillRect(0, by, canvasW, bh);
  }

  // 1px checkerboard dither accents between storm sky strata
  ctx.fillStyle = '#283548';
  for (let x = 0; x < canvasW; x += 4) ctx.fillRect(x, b0 - 1, 2, 1);
  ctx.fillStyle = '#334155';
  for (let x = 2; x < canvasW; x += 4) ctx.fillRect(x, b0 + b1 - 1, 2, 1);
  ctx.fillStyle = '#475569';
  for (let x = 0; x < canvasW; x += 4) ctx.fillRect(x, b0 + b1 + b2 - 1, 2, 1);

  if (thunderFlash > 0) {
    ctx.fillStyle = `rgba(226, 232, 240, ${Math.min(0.36, thunderFlash * 0.45)})`;
    ctx.fillRect(0, 0, canvasW, seaY);
  }
}

export function drawPixelCity(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  seaY: number,
  cityOffset: number,
  elapsedSec: number
) {
  // Distant darker skyline silhouette (parallax layer)
  const backShift = Math.floor(cityOffset * 0.45) % CITY_TILE_W;
  ctx.fillStyle = '#1e293b';
  for (let tileX = -backShift - 120; tileX < canvasW + CITY_TILE_W; tileX += CITY_TILE_W) {
    for (let i = 0; i < CITY_BUILDINGS.length; i++) {
      const b = CITY_BUILDINGS[i];
      const bx = tileX + b.x + 12;
      const bh = Math.round(b.h * 0.72) + 8;
      ctx.fillRect(bx, seaY - bh, b.w + 4, bh);
    }
  }

  // Main coastal pixel city skyline
  const frontShift = Math.floor(cityOffset) % CITY_TILE_W;
  const beaconOn = Math.floor(elapsedSec * 2) % 2 === 0;

  for (let tileX = -frontShift; tileX < canvasW + CITY_TILE_W; tileX += CITY_TILE_W) {
    for (let bi = 0; bi < CITY_BUILDINGS.length; bi++) {
      const b = CITY_BUILDINGS[bi];
      const bx = tileX + b.x;
      if (bx + b.w < -10 || bx > canvasW + 10) continue;
      const by = seaY - b.h;

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, by, b.w, b.h);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx + b.w - 2, by + 1, 2, b.h - 1);

      if (b.roof === 'stepped') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + 3, by - 4, b.w - 6, 4);
        ctx.fillRect(bx + 6, by - 7, b.w - 12, 3);
      } else if (b.roof === 'spire') {
        const sx = bx + Math.floor(b.w / 2);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + 3, by - 3, b.w - 6, 3);
        ctx.fillRect(sx - 1, by - 9, 2, 6);
        ctx.fillStyle = beaconOn ? '#ef4444' : '#7f1d1d';
        ctx.fillRect(sx - 1, by - 10, 2, 1);
      } else if (b.roof === 'watertower') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx + 5, by - 2, 1, 2);
        ctx.fillRect(bx + 9, by - 2, 1, 2);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx + 4, by - 6, 7, 4);
      }

      for (let wy = by + 4; wy < seaY - 4; wy += 4) {
        for (let wx = bx + 3; wx < bx + b.w - 4; wx += 4) {
          const hash = (bi * 17 + wx * 7 + wy * 13) % 7;
          if (hash <= 3) {
            ctx.fillStyle = hash === 0 ? '#334155' : b.winColor;
            ctx.fillRect(wx, wy, 2, 2);
          }
        }
      }
    }
  }
}

export function drawFlatCeruleanSea(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  seaY: number,
  cityOffset: number,
  stormTint = false
) {
  ctx.fillStyle = '#18a6cb';
  ctx.fillRect(0, seaY, canvasW, canvasH - seaY);
  ctx.fillStyle = '#67e8f9';
  ctx.fillRect(0, seaY, canvasW, 1);

  const frontShift = Math.floor(cityOffset) % CITY_TILE_W;
  ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
  for (let tileX = -frontShift; tileX < canvasW + CITY_TILE_W; tileX += CITY_TILE_W) {
    for (const b of CITY_BUILDINGS) {
      const rx = tileX + b.x + 3;
      ctx.fillRect(rx, seaY + 2, Math.max(4, b.w - 6), 1);
      ctx.fillRect(rx + 2, seaY + 4, Math.max(2, b.w - 10), 1);
    }
  }

  if (stormTint) {
    const seaGrad = ctx.createLinearGradient(0, seaY, 0, canvasH);
    seaGrad.addColorStop(0, 'rgba(2, 6, 23, 0.62)');
    seaGrad.addColorStop(1, 'rgba(2, 6, 23, 0.75)');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaY, canvasW, canvasH - seaY);
  }
}

export function drawPixelRain(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  seaY: number,
  timeMs: number
) {
  const rainTick = timeMs * 0.16;
  const rainCount = Math.max(28, Math.round(canvasW / 7));
  for (let i = 0; i < rainCount; i++) {
    const speedMul = 1 + (i % 3) * 0.25;
    const ry = Math.floor((i * 19 + rainTick * speedMul) % (seaY + 8)) - 4;
    const rx =
      ((i * 37 - Math.floor(rainTick * 0.35 * speedMul)) % canvasW + canvasW) %
      canvasW;
    ctx.fillStyle = i % 3 === 0 ? '#93c5fd' : '#64748b';
    ctx.fillRect(rx, ry, 1, 3);
    ctx.fillRect(rx - 1, ry + 3, 1, 2);
  }
}

export function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  c: { x: number; y: number; w: number; h: number; isStorm: boolean },
  warningActive: boolean
) {
  const x = Math.round(c.x);
  const y = Math.round(c.y);
  const w = Math.round(c.w);
  const h = Math.round(c.h);

  const outline = c.isStorm ? '#0f172a' : '#334155';
  const topHighlight = c.isStorm
    ? warningActive
      ? '#64748b'
      : '#475569'
    : '#ffffff';
  const body = c.isStorm
    ? warningActive
      ? '#1e293b'
      : '#334155'
    : '#e2e8f0';
  const shade = c.isStorm ? '#0f172a' : '#94a3b8';

  const crownX = Math.floor(w * 0.24);
  const crownW = Math.floor(w * 0.44);
  const crownH = Math.max(5, Math.floor(h * 0.34));

  const midX = Math.floor(w * 0.08);
  const midW = w - midX * 2;
  const midY = crownH - 1;
  const midH = Math.max(6, Math.floor(h * 0.36));

  const baseY = midY + midH - 2;
  const baseH = h - baseY;

  ctx.fillStyle = outline;
  ctx.fillRect(x + crownX - 1, y - 1, crownW + 2, crownH + 2);
  ctx.fillRect(x + midX - 1, y + midY - 1, midW + 2, midH + 2);
  ctx.fillRect(x - 1, y + baseY - 1, w + 2, baseH + 2);

  ctx.fillStyle = body;
  ctx.fillRect(x + crownX, y, crownW, crownH + 2);
  ctx.fillRect(x + midX, y + midY, midW, midH + 2);
  ctx.fillRect(x, y + baseY, w, baseH);

  ctx.fillStyle = topHighlight;
  ctx.fillRect(x + crownX + 1, y, crownW - 2, 2);
  ctx.fillRect(x + midX + 1, y + midY, crownX - midX, 2);
  ctx.fillRect(x + crownX + crownW, y + midY, midX + midW - (crownX + crownW) - 1, 2);
  ctx.fillRect(x + 1, y + baseY, midX, 2);

  ctx.fillStyle = shade;
  ctx.fillRect(x, y + h - 3, w, 3);
  ctx.fillRect(x + 2, y + h - 5, w - 4, 2);
}

export function buildBoltBlocks(startX: number, startY: number, endY: number): BoltBlock[] {
  const blocks: BoltBlock[] = [];
  let curY = Math.round(startY);
  let curX = Math.round(startX);
  const segH = 8;
  while (curY < endY) {
    const h = Math.min(segH, endY - curY);
    blocks.push({ x: curX, y: curY, h });
    curY += segH;
    const step = Math.floor(Math.random() * 5) - 2;
    curX = Math.round(startX) + Math.max(-4, Math.min(4, curX - Math.round(startX) + step));
  }
  return blocks;
}

export function drawLightningBolt(
  ctx: CanvasRenderingContext2D,
  blocks: BoltBlock[]
) {
  ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
  for (const b of blocks) {
    ctx.fillRect(Math.round(b.x) - 3, b.y, 6, b.h);
  }
  ctx.fillStyle = '#fef9c3';
  for (const b of blocks) {
    ctx.fillRect(Math.round(b.x) - 1, b.y, 2, b.h);
  }
}
