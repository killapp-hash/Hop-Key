import { RotateCcw, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import {
  DEFAULT_CASINO_BANKROLL,
  formatChips,
  loadCasinoBankroll,
  saveCasinoBankroll,
} from '../engine/casinoBankroll';
import {
  BetEvaluation,
  evaluateRouletteRound,
  getBetLabel,
  getPocketColor,
  loadRouletteHistory,
  RouletteBetKey,
  RouletteBetsMap,
  saveRouletteHistory,
  WHEEL_NUMBERS,
} from '../engine/rouletteEngine';
import { loadArcadeSettings, saveArcadeSettings } from '../utils/arcadeSettings';
import { CasinoShell } from './CasinoShell';

interface RouletteGameProps {
  onBackToCasino: () => void;
}

const CHIP_DENOMINATIONS = [
  { value: 1, label: '$1', bg: '#FAF3E0', text: '#1C1008', ring: '#991B1B' },
  { value: 5, label: '$5', bg: '#991B1B', text: '#FAF3E0', ring: '#FAF3E0' },
  { value: 25, label: '$25', bg: '#065F46', text: '#FAF3E0', ring: '#F3D574' },
  { value: 100, label: '$100', bg: '#111827', text: '#F3D574', ring: '#D4AF37' },
  { value: 500, label: '$500', bg: '#581C87', text: '#FAF3E0', ring: '#F3D574' },
] as const;

const WHEEL_SIZE = 360;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

export function RouletteGame({ onBackToCasino }: RouletteGameProps) {
  const [arcadeSettings, setArcadeSettings] = useState(() => loadArcadeSettings());
  const isCasino = arcadeSettings.theme === 'casino';

  const [bankroll, setBankroll] = useState<number>(() => loadCasinoBankroll());
  const [history, setHistory] = useState<number[]>(() => loadRouletteHistory());
  const [selectedChip, setSelectedChip] = useState<number>(25);
  const [bets, setBets] = useState<RouletteBetsMap>({});
  const [betStack, setBetStack] = useState<{ key: RouletteBetKey; amount: number }[]>([]);
  const [lastBets, setLastBets] = useState<RouletteBetsMap>({});

  const [isSpinning, setIsSpinning] = useState(false);
  const [lastResult, setLastResult] = useState<{
    landed: number;
    evaluation: BetEvaluation;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelAngleRef = useRef<number>(-Math.PI / 2);
  const ballAngleRef = useRef<number>(-Math.PI / 2);
  const ballRadiusRef = useRef<number>(94);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    sfx.muted = arcadeSettings.muted;
  }, [arcadeSettings.muted]);

  useEffect(() => {
    saveCasinoBankroll(bankroll);
  }, [bankroll]);

  useEffect(() => {
    saveRouletteHistory(history);
  }, [history]);

  const totalBet = useMemo(
    () => Object.values(bets).reduce<number>((sum, v) => sum + (v ?? 0), 0),
    [bets]
  );

  const drawWheel = useCallback(
    (wheelAngle: number, ballAngle: number, ballRadius: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = Math.round(WHEEL_SIZE * dpr);
      if (canvas && (canvas.width !== targetPx || canvas.height !== targetPx)) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);

      const cx = WHEEL_SIZE / 2;
      const cy = WHEEL_SIZE / 2;

      ctx.beginPath();
      ctx.arc(cx, cy, 174, 0, Math.PI * 2);
      ctx.fillStyle = '#3B1A0E';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#C8A14B';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 158, 0, Math.PI * 2);
      ctx.fillStyle = '#241008';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#D4AF37';
      ctx.stroke();

      for (let d = 0; d < 8; d++) {
        const da = (d * Math.PI) / 4;
        ctx.save();
        ctx.translate(cx + Math.cos(da) * 149, cy + Math.sin(da) * 149);
        ctx.rotate(da);
        ctx.fillStyle = '#E7C665';
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 4);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const slice = (Math.PI * 2) / WHEEL_NUMBERS.length;
      const outerPocketR = 138;
      const numberRingR = 122;
      const innerPocketR = 84;

      for (let i = 0; i < WHEEL_NUMBERS.length; i++) {
        const num = WHEEL_NUMBERS[i];
        const color = getPocketColor(num);
        const centerAngle = wheelAngle + i * slice;
        const a0 = centerAngle - slice / 2;
        const a1 = centerAngle + slice / 2;

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a0) * innerPocketR, cy + Math.sin(a0) * innerPocketR);
        ctx.arc(cx, cy, outerPocketR, a0, a1);
        ctx.lineTo(cx + Math.cos(a1) * innerPocketR, cy + Math.sin(a1) * innerPocketR);
        ctx.arc(cx, cy, innerPocketR, a1, a0, true);
        ctx.closePath();

        ctx.fillStyle =
          color === 'green' ? '#0F6B3E' : color === 'red' ? '#991B1B' : '#111827';
        ctx.fill();
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.save();
        ctx.translate(
          cx + Math.cos(centerAngle) * numberRingR,
          cy + Math.sin(centerAngle) * numberRingR
        );
        ctx.rotate(centerAngle + Math.PI / 2);
        ctx.fillStyle = '#FAF3E0';
        ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(num), 0, 0);
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 104, 0, Math.PI * 2);
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, innerPocketR, 0, Math.PI * 2);
      ctx.fillStyle = '#4A2111';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#D4AF37';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fillStyle = '#2A1208';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#C8A14B';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(wheelAngle);
      ctx.strokeStyle = '#E7C665';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.lineTo(46, 0);
      ctx.moveTo(0, -46);
      ctx.lineTo(0, 46);
      ctx.stroke();

      for (const [tx, ty] of [
        [-46, 0],
        [46, 0],
        [0, -46],
        [0, 46],
      ]) {
        ctx.beginPath();
        ctx.arc(tx, ty, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#F3D574';
        ctx.fill();
        ctx.strokeStyle = '#8C5E14';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#F3D574';
      ctx.fill();
      ctx.strokeStyle = '#8C5E14';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const bx = cx + Math.cos(ballAngle) * ballRadius;
      const by = cy + Math.sin(ballAngle) * ballRadius;
      ctx.beginPath();
      ctx.arc(bx + 1.5, by + 2, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FAF3E0';
      ctx.fill();
      ctx.strokeStyle = '#926213';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(bx - 1.8, by - 1.8, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      ctx.restore();
    },
    []
  );

  useEffect(() => {
    drawWheel(wheelAngleRef.current, ballAngleRef.current, ballRadiusRef.current);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [drawWheel]);

  const placeBet = useCallback(
    (key: RouletteBetKey) => {
      if (isSpinning) return;
      const stake = Math.min(selectedChip, bankroll);
      if (stake <= 0) return;

      sfx.chipClick();
      setBankroll((prev) => prev - stake);
      setBets((prev) => ({
        ...prev,
        [key]: (prev[key] ?? 0) + stake,
      }));
      setBetStack((prev) => [...prev, { key, amount: stake }]);
    },
    [isSpinning, selectedChip, bankroll]
  );

  const undoBet = useCallback(() => {
    if (isSpinning || betStack.length === 0) return;
    const last = betStack[betStack.length - 1];
    sfx.chipClick();
    setBetStack((prev) => prev.slice(0, -1));
    setBankroll((prev) => prev + last.amount);
    setBets((prev) => {
      const next = { ...prev };
      const remaining = (next[last.key] ?? 0) - last.amount;
      if (remaining <= 0) delete next[last.key];
      else next[last.key] = remaining;
      return next;
    });
  }, [isSpinning, betStack]);

  const clearBets = useCallback(() => {
    if (isSpinning || totalBet === 0) return;
    sfx.chipClick();
    setBankroll((prev) => prev + totalBet);
    setBets({});
    setBetStack([]);
  }, [isSpinning, totalBet]);

  const handleRebet = useCallback(() => {
    if (isSpinning) return;
    const entries = Object.entries(lastBets).filter(([, v]) => (v ?? 0) > 0) as [
      RouletteBetKey,
      number,
    ][];
    if (entries.length === 0) return;

    const needed = entries.reduce<number>((sum, [, v]) => sum + v, 0);
    const available = bankroll + totalBet;
    if (needed > available) return;

    sfx.chipClick();
    setBankroll(available - needed);
    const nextBets: RouletteBetsMap = {};
    const nextStack: { key: RouletteBetKey; amount: number }[] = [];
    for (const [k, v] of entries) {
      nextBets[k] = v;
      nextStack.push({ key: k, amount: v });
    }
    setBets(nextBets);
    setBetStack(nextStack);
  }, [isSpinning, lastBets, bankroll, totalBet]);

  const handleRebuy = useCallback(() => {
    if (isSpinning) return;
    sfx.coin();
    setBankroll(DEFAULT_CASINO_BANKROLL);
    setBets({});
    setBetStack([]);
    setLastResult(null);
  }, [isSpinning]);

  const toggleMute = useCallback(() => {
    const nextMuted = !arcadeSettings.muted;
    sfx.muted = nextMuted;
    const updated = { ...arcadeSettings, muted: nextMuted };
    saveArcadeSettings(updated);
    setArcadeSettings(updated);
  }, [arcadeSettings]);

  const handleSpin = useCallback(() => {
    if (isSpinning || totalBet <= 0) return;

    const snapshotBets: RouletteBetsMap = { ...bets };
    setLastBets(snapshotBets);
    setLastResult(null);
    setIsSpinning(true);

    const targetIndex = Math.floor(Math.random() * WHEEL_NUMBERS.length);
    const landedNumber = WHEEL_NUMBERS[targetIndex];
    const slice = (Math.PI * 2) / WHEEL_NUMBERS.length;
    const twoPi = Math.PI * 2;

    const startWheel = wheelAngleRef.current;
    const endWheel = startWheel + twoPi * 3.2 + Math.random() * 1.4;
    const startRel = ballAngleRef.current - (startWheel + targetIndex * slice);
    const endRel = Math.floor((startRel - twoPi * 7) / twoPi) * twoPi;

    const durationMs = 4300;
    const startTime = performance.now();
    let lastTickSlot = Math.floor(Math.abs(startRel) / slice);
    let lastTickSoundTime = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const wheelP = easeOutCubic(progress);
      const ballP = easeOutQuart(progress);

      const wheelAngle = startWheel + (endWheel - startWheel) * wheelP;
      const relAngle = startRel + (endRel - startRel) * ballP;
      const ballAngle = wheelAngle + targetIndex * slice + relAngle;

      let ballRadius = 150;
      if (progress >= 0.68 && progress < 0.88) {
        const dropP = (progress - 0.68) / 0.2;
        const bounce = Math.abs(Math.sin(dropP * Math.PI * 2.5)) * 7 * (1 - dropP);
        ballRadius = 150 - (150 - 94) * dropP + bounce;
      } else if (progress >= 0.88) {
        ballRadius = 94;
      }

      const currentSlot = Math.floor(Math.abs(relAngle) / slice);
      if (
        currentSlot !== lastTickSlot &&
        progress > 0.08 &&
        progress < 0.85 &&
        now - lastTickSoundTime > 48
      ) {
        lastTickSlot = currentSlot;
        lastTickSoundTime = now;
        sfx.wheelTick();
      }

      wheelAngleRef.current = wheelAngle;
      ballAngleRef.current = ballAngle;
      ballRadiusRef.current = ballRadius;
      drawWheel(wheelAngle, ballAngle, ballRadius);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
        return;
      }

      const evaluation = evaluateRouletteRound(snapshotBets, landedNumber);
      if (evaluation.totalReturn > 0) {
        sfx.rouletteWin();
      }

      setBankroll((prev) => prev + evaluation.totalReturn);
      setHistory((prev) => [landedNumber, ...prev].slice(0, 14));
      setLastResult({ landed: landedNumber, evaluation });
      setBets({});
      setBetStack([]);
      setIsSpinning(false);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [isSpinning, totalBet, bets, drawWheel]);

  const winningKeySet = useMemo(
    () => new Set<RouletteBetKey>(lastResult?.evaluation.winningKeys ?? []),
    [lastResult]
  );

  const lastBetTotal = useMemo(
    () => Object.values(lastBets).reduce<number>((sum, v) => sum + (v ?? 0), 0),
    [lastBets]
  );

  const canRebet = !isSpinning && lastBetTotal > 0 && bankroll + totalBet >= lastBetTotal;

  const boardRows = useMemo(() => {
    const top: number[] = [];
    const mid: number[] = [];
    const bot: number[] = [];
    for (let col = 0; col < 12; col++) {
      top.push(col * 3 + 3);
      mid.push(col * 3 + 2);
      bot.push(col * 3 + 1);
    }
    return [
      { nums: top, colKey: 'col:3' as RouletteBetKey },
      { nums: mid, colKey: 'col:2' as RouletteBetKey },
      { nums: bot, colKey: 'col:1' as RouletteBetKey },
    ];
  }, []);

  const renderStakeBadge = (key: RouletteBetKey) => {
    const amount = bets[key];
    if (!amount || amount <= 0) return null;
    return (
      <span className="absolute -top-1.5 -right-1.5 z-10 min-w-[22px] h-[22px] px-1 rounded-full bg-gradient-to-b from-[#F3D574] to-[#B88928] text-[#1C1008] border border-[#FAF3E0] text-[10px] font-bold tabular-nums flex items-center justify-center shadow-sm pointer-events-none">
        ${amount}
      </span>
    );
  };

  return (
    <CasinoShell
      title="Roulette"
      bankroll={bankroll}
      activeBet={totalBet}
      settings={arcadeSettings}
      canRebuy={bankroll === 0 && totalBet === 0 && !isSpinning}
      onRebuy={handleRebuy}
      onToggleMute={toggleMute}
      onBackToCasino={() => {
        if (!isSpinning) onBackToCasino();
      }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          className={`lg:col-span-5 p-5 flex flex-col items-center gap-4 ${
            isCasino
              ? 'bg-[#1A0F0A]/90 border-2 border-[#C8A14B] rounded-none shadow-[0_18px_42px_rgba(0,0,0,0.48)]'
              : 'bg-white border border-[#DDD6CA] rounded-2xl'
          }`}
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span
              className={`font-semibold tracking-wide ${
                isCasino ? 'font-casino text-[#F3D574]' : 'text-[#1F2421]'
              }`}
            >
              European Single-Zero Wheel
            </span>
            <span className={`tabular-nums ${isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'}`}>
              Straight pays 35:1
            </span>
          </div>

          <div className="relative w-full max-w-[360px] aspect-square flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="w-full h-full block drop-shadow-[0_14px_26px_rgba(0,0,0,0.55)]"
            />
          </div>

          <div
            className={`w-full px-4 py-3 border flex items-center justify-between gap-3 ${
              isCasino
                ? 'bg-[#28160F] border-[#5D431E] rounded-sm'
                : 'bg-[#FAF8F4] border-[#E3DDD3] rounded-xl'
            }`}
          >
            {isSpinning ? (
              <span
                className={`text-sm font-medium ${
                  isCasino ? 'text-[#F3D574]' : 'text-[#2D6A65]'
                }`}
              >
                No more bets — ball is in motion...
              </span>
            ) : lastResult ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-sm font-bold text-base tabular-nums flex items-center justify-center shrink-0 border ${
                      getPocketColor(lastResult.landed) === 'green'
                        ? 'bg-[#0F6B3E] text-white border-[#D4AF37]'
                        : getPocketColor(lastResult.landed) === 'red'
                        ? 'bg-[#991B1B] text-white border-[#D4AF37]'
                        : 'bg-[#111827] text-white border-[#D4AF37]'
                    }`}
                  >
                    {lastResult.landed}
                  </span>
                  <div className="flex flex-col text-xs">
                    <span className="font-semibold capitalize">
                      {getPocketColor(lastResult.landed)}{' '}
                      {lastResult.landed === 0
                        ? 'Zero'
                        : lastResult.landed % 2 === 0
                        ? '· Even'
                        : '· Odd'}
                    </span>
                    <span className={isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'}>
                      {lastResult.evaluation.winningKeys.length > 0
                        ? `Won on ${lastResult.evaluation.winningKeys.map(getBetLabel).join(', ')}`
                        : 'House takes this round'}
                    </span>
                  </div>
                </div>

                <span
                  className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                    lastResult.evaluation.totalReturn > 0
                      ? isCasino
                        ? 'text-[#F3D574]'
                        : 'text-[#2D6A65]'
                      : isCasino
                      ? 'text-[#C8B898]'
                      : 'text-[#5E6660]'
                  }`}
                >
                  {lastResult.evaluation.totalReturn > 0
                    ? `+${formatChips(lastResult.evaluation.totalReturn)}`
                    : '$0'}
                </span>
              </>
            ) : (
              <span className={`text-xs sm:text-sm ${isCasino ? 'text-[#D8C59B]' : 'text-[#5E6660]'}`}>
                Select a chip and place your bets on the table felt.
              </span>
            )}
          </div>

          <div className="w-full flex flex-col gap-2">
            <span className={`text-xs font-medium ${isCasino ? 'text-[#C8B898]' : 'text-[#5E6660]'}`}>
              Recent Spins
            </span>
            {history.length === 0 ? (
              <span className={`text-xs ${isCasino ? 'text-[#9F8F70]' : 'text-[#7D857F]'}`}>
                No spins recorded yet.
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {history.map((num, idx) => {
                  const c = getPocketColor(num);
                  return (
                    <span
                      key={`${idx}-${num}`}
                      title={`${num} (${c})`}
                      className={`w-7 h-7 rounded-sm text-xs font-semibold tabular-nums flex items-center justify-center border ${
                        c === 'green'
                          ? 'bg-[#0F6B3E] text-white border-[#D4AF37]/60'
                          : c === 'red'
                          ? 'bg-[#991B1B] text-white border-[#D4AF37]/45'
                          : 'bg-[#111827] text-[#FAF3E0] border-[#D4AF37]/45'
                      } ${idx === 0 ? 'ring-2 ring-[#F3D574]' : 'opacity-90'}`}
                    >
                      {num}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section
          className={`lg:col-span-7 p-4 sm:p-6 flex flex-col gap-5 ${
            isCasino
              ? 'bg-[#082E1F]/95 border-2 border-[#C8A14B] rounded-none shadow-[0_18px_42px_rgba(0,0,0,0.48)]'
              : 'bg-[#16423B] text-white border border-[#2D6A65] rounded-2xl'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={`text-xs sm:text-sm font-medium ${
                isCasino ? 'font-casino text-[#F3D574]' : 'text-white'
              }`}
            >
              Select Chip
            </span>

            <div className="flex flex-wrap items-center gap-2.5">
              {CHIP_DENOMINATIONS.map((chip) => {
                const active = selectedChip === chip.value;
                const disabled = isSpinning || bankroll < chip.value;
                return (
                  <button
                    key={chip.value}
                    type="button"
                    disabled={disabled && !active}
                    onClick={() => {
                      sfx.chipClick();
                      setSelectedChip(chip.value);
                    }}
                    className={`w-11 h-11 rounded-full text-xs font-bold tabular-nums flex items-center justify-center border-2 border-dashed transition-transform cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active ? 'scale-110 ring-2 ring-[#F3D574] shadow-lg' : 'hover:scale-105 opacity-90'
                    }`}
                    style={{
                      backgroundColor: chip.bg,
                      color: chip.text,
                      borderColor: chip.ring,
                    }}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full overflow-x-auto pb-1">
            <div className="min-w-[600px] flex flex-col gap-1.5 select-none">
              <div className="grid grid-cols-[52px_repeat(12,minmax(0,1fr))_54px] gap-1">
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => placeBet('straight:0')}
                  className={`relative row-span-3 min-h-[138px] bg-[#0F6B3E] hover:bg-[#14844D] text-[#FAF3E0] font-bold text-base tabular-nums border border-[#D4AF37]/80 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    winningKeySet.has('straight:0') ? 'ring-2 ring-[#F3D574]' : ''
                  }`}
                >
                  <span>0</span>
                  {renderStakeBadge('straight:0')}
                </button>

                {boardRows.map((row) => (
                  <div key={row.colKey} className="contents">
                    {row.nums.map((num) => {
                      const betKey: RouletteBetKey = `straight:${num}`;
                      const color = getPocketColor(num);
                      const isWinner = winningKeySet.has(betKey);
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={isSpinning}
                          onClick={() => placeBet(betKey)}
                          className={`relative h-11 font-bold text-sm tabular-nums text-[#FAF3E0] border border-[#D4AF37]/70 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
                            color === 'red'
                              ? 'bg-[#991B1B] hover:bg-[#B91C1C]'
                              : 'bg-[#111827] hover:bg-[#1F2937]'
                          } ${isWinner ? 'ring-2 ring-inset ring-[#F3D574]' : ''}`}
                        >
                          <span>{num}</span>
                          {renderStakeBadge(betKey)}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={() => placeBet(row.colKey)}
                      className={`relative h-11 text-xs font-semibold text-[#F3D574] bg-[#07261A]/60 hover:bg-[#0C3F2C] border border-[#D4AF37]/70 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                        winningKeySet.has(row.colKey) ? 'ring-2 ring-inset ring-[#F3D574]' : ''
                      }`}
                    >
                      <span>2:1</span>
                      {renderStakeBadge(row.colKey)}
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-[52px_1fr_54px] gap-1">
                <div />
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['dozen:1', '1st 12'],
                      ['dozen:2', '2nd 12'],
                      ['dozen:3', '3rd 12'],
                    ] as [RouletteBetKey, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      disabled={isSpinning}
                      onClick={() => placeBet(key)}
                      className={`relative h-11 text-xs sm:text-sm font-semibold text-[#FAF3E0] bg-[#07261A]/60 hover:bg-[#0C3F2C] border border-[#D4AF37]/70 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                        winningKeySet.has(key) ? 'ring-2 ring-inset ring-[#F3D574]' : ''
                      }`}
                    >
                      <span>{label}</span>
                      {renderStakeBadge(key)}
                    </button>
                  ))}
                </div>
                <div />
              </div>

              <div className="grid grid-cols-[52px_1fr_54px] gap-1">
                <div />
                <div className="grid grid-cols-6 gap-1">
                  {(
                    [
                      { key: 'low', label: '1–18', kind: 'plain' },
                      { key: 'even', label: 'EVEN', kind: 'plain' },
                      { key: 'red', label: 'RED', kind: 'red' },
                      { key: 'black', label: 'BLACK', kind: 'black' },
                      { key: 'odd', label: 'ODD', kind: 'plain' },
                      { key: 'high', label: '19–36', kind: 'plain' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={isSpinning}
                      onClick={() => placeBet(item.key)}
                      className={`relative h-11 text-xs font-semibold border border-[#D4AF37]/70 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                        item.kind === 'red'
                          ? 'bg-[#991B1B] hover:bg-[#B91C1C] text-[#FAF3E0]'
                          : item.kind === 'black'
                          ? 'bg-[#111827] hover:bg-[#1F2937] text-[#FAF3E0]'
                          : 'bg-[#07261A]/60 hover:bg-[#0C3F2C] text-[#FAF3E0]'
                      } ${winningKeySet.has(item.key) ? 'ring-2 ring-inset ring-[#F3D574]' : ''}`}
                    >
                      {item.kind !== 'plain' && (
                        <span
                          aria-hidden="true"
                          className={`text-xs ${
                            item.kind === 'red' ? 'text-[#FCA5A5]' : 'text-[#D1D5DB]'
                          }`}
                        >
                          ♦
                        </span>
                      )}
                      <span>{item.label}</span>
                      {renderStakeBadge(item.key)}
                    </button>
                  ))}
                </div>
                <div />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D4AF37]/30">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={undoBet}
                disabled={isSpinning || betStack.length === 0}
                className={`h-10 px-3.5 border disabled:opacity-45 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                  isCasino
                    ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                    : 'rounded-lg border-white/25 bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>

              <button
                type="button"
                onClick={clearBets}
                disabled={isSpinning || totalBet === 0}
                className={`h-10 px-3.5 border disabled:opacity-45 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                  isCasino
                    ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                    : 'rounded-lg border-white/25 bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>

              <button
                type="button"
                onClick={handleRebet}
                disabled={!canRebet}
                className={`h-10 px-3.5 border disabled:opacity-45 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                  isCasino
                    ? 'rounded-sm border-[#5D431E] bg-[#28160F] hover:bg-[#351D13] text-[#E7D8B9]'
                    : 'rounded-lg border-white/25 bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Rebet</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning || totalBet === 0}
              className={`h-11 px-6 text-sm disabled:opacity-45 flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                isCasino
                  ? 'rounded-sm bg-gradient-to-b from-[#E7C665] to-[#B88928] hover:from-[#F2D57B] hover:to-[#C8962E] text-[#1C1008] font-bold border border-[#FCE79C]/60 shadow-md'
                  : 'rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold'
              }`}
            >
              <span>{isSpinning ? 'Spinning...' : 'Spin Wheel'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#E7D8B9]/85 tabular-nums">
            <span>Straight (1 number): 35:1</span>
            <span aria-hidden="true">·</span>
            <span>Dozen / Column: 2:1</span>
            <span aria-hidden="true">·</span>
            <span>Red / Black / Even / Odd / 1–18 / 19–36: 1:1</span>
          </div>
        </section>
      </div>
    </CasinoShell>
  );
}
