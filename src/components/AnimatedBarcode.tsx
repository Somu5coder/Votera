import { motion, useReducedMotion } from 'framer-motion';
import { useMemo, useState } from 'react';

export type BarcodeTone = 'default' | 'emerald' | 'inverted';
export type BarcodeSize = 'sm' | 'md' | 'lg';

interface AnimatedBarcodeProps {
  value: string;
  label?: string;
  tone?: BarcodeTone;
  size?: BarcodeSize;
  showLabel?: boolean;
  scan?: boolean;
  className?: string;
}

interface BarSegment {
  x: number;
  width: number;
  heightRatio: number;
  isGuard: boolean;
}

/**
 * Generates deterministic Code-style barcode bars from an arbitrary string so
 * the same ballot receipt hash always yields the same scannable visual pattern.
 */
function buildBars(value: string, barCount: number): { bars: BarSegment[]; totalWidth: number } {
  const input = value.trim().toUpperCase() || 'VOTERA-RECEIPT';

  // FNV-1a seed mixed per byte position
  let seed = 2166136261;
  for (let i = 0; i < input.length; i++) {
    seed ^= input.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  const nextBit = (idx: number) => {
    const ch = input.charCodeAt(idx % input.length);
    seed ^= ch + idx * 17;
    seed = Math.imul(seed ^ (seed >>> 13), 1274126177);
    return seed >>> 0;
  };

  const bars: BarSegment[] = [];
  let cursor = 0;

  const pushGuard = () => {
    for (let i = 0; i < 2; i++) {
      bars.push({ x: cursor, width: 2, heightRatio: 1, isGuard: true });
      cursor += 4;
    }
  };

  // Start guard bars
  pushGuard();

  const centerIdx = Math.floor(barCount / 2);
  for (let i = 0; i < barCount; i++) {
    if (i === centerIdx) {
      pushGuard();
      continue;
    }
    const r = nextBit(i);
    const width = (r % 3) + 1.25; // 1.25, 2.25, or 3.25
    const gap = ((r >>> 4) % 2) === 0 ? 2 : 3.2;
    const heightRatio = 0.88;
    bars.push({ x: cursor, width, heightRatio, isGuard: false });
    cursor += width + gap;
  }

  // Stop guard bars
  pushGuard();

  return { bars, totalWidth: Math.max(cursor - 2, 1) };
}

const SIZE_CONFIG: Record<
  BarcodeSize,
  { barCount: number; height: number; viewHeight: number }
> = {
  sm: { barCount: 22, height: 26, viewHeight: 28 },
  md: { barCount: 34, height: 52, viewHeight: 54 },
  lg: { barCount: 40, height: 68, viewHeight: 70 },
};

export function AnimatedBarcode({
  value,
  label,
  tone = 'default',
  size = 'md',
  showLabel = true,
  scan = true,
  className = '',
}: AnimatedBarcodeProps) {
  const prefersReducedMotion = useReducedMotion();
  const [scanCycle, setScanCycle] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const cfg = SIZE_CONFIG[size];
  const { bars, totalWidth } = useMemo(
    () => buildBars(value, cfg.barCount),
    [value, cfg.barCount],
  );

  const barFillClass =
    tone === 'inverted'
      ? 'fill-white'
      : tone === 'emerald'
        ? 'fill-emerald-950 dark:fill-emerald-200'
        : 'fill-slate-900 dark:fill-slate-100';

  const scanBeamClass =
    tone === 'inverted'
      ? 'bg-gradient-to-r from-transparent via-blue-300/80 to-transparent shadow-[0_0_16px_rgba(147,197,253,0.9)]'
      : tone === 'emerald'
        ? 'bg-gradient-to-r from-transparent via-emerald-500/75 to-transparent shadow-[0_0_14px_rgba(16,185,129,0.7)]'
        : 'bg-gradient-to-r from-transparent via-[#1D4ED8]/75 to-transparent shadow-[0_0_14px_rgba(29,78,216,0.65)] dark:via-blue-400/80';

  const containerClass =
    tone === 'inverted'
      ? 'border-white/20 bg-white/10 backdrop-blur-xs'
      : tone === 'emerald'
        ? 'border-emerald-200/90 bg-white/90 dark:border-emerald-800/70 dark:bg-slate-950/70'
        : 'border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-950/70';

  const labelClass =
    tone === 'inverted'
      ? 'text-white/90'
      : tone === 'emerald'
        ? 'text-emerald-900 dark:text-emerald-300'
        : 'text-slate-700 dark:text-slate-300';

  const handleReplay = () => {
    setScanCycle((prev) => prev + 1);
  };

  return (
    <button
      type="button"
      onClick={handleReplay}
      title="Click to replay barcode scan"
      aria-label={`Animated barcode for ${label ?? value}. Click to replay scan animation.`}
      className={`group relative block w-full overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1 ${
        size === 'sm' ? 'px-2.5 py-2' : 'px-4 py-3.5'
      } ${containerClass} ${className}`}
    >
      <div
        className="relative w-full overflow-hidden"
        style={{ height: `${cfg.height}px` }}
      >
        <svg
          key={scanCycle}
          viewBox={`0 0 ${totalWidth} ${cfg.viewHeight}`}
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden="true"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {bars.map((bar, idx) => {
            const barHeight = bar.isGuard
              ? cfg.viewHeight
              : cfg.viewHeight * bar.heightRatio;
            const yPos = bar.isGuard ? 0 : (cfg.viewHeight - barHeight) / 2;
            const isNearHover =
              hoveredIdx !== null && Math.abs(hoveredIdx - idx) <= 2;

            return (
              <motion.rect
                key={idx}
                x={bar.x}
                y={yPos}
                width={bar.width}
                height={barHeight}
                rx={0.5}
                onMouseEnter={() => setHoveredIdx(idx)}
                className={`${barFillClass} transition-opacity duration-150 ${
                  hoveredIdx !== null && !isNearHover ? 'opacity-55' : 'opacity-100'
                }`}
                style={{ transformOrigin: `${bar.x + bar.width / 2}px ${cfg.viewHeight / 2}px` }}
                initial={prefersReducedMotion ? false : { scaleY: 0, opacity: 0.2 }}
                animate={{
                  scaleY: isNearHover ? 1.08 : 1,
                  opacity: 1,
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        delay: Math.min(idx * 0.011, 0.42),
                        duration: 0.32,
                        ease: [0.16, 1, 0.3, 1],
                      }
                }
              />
            );
          })}
        </svg>

        {/* Sweeping scanner beam */}
        {scan && !prefersReducedMotion && (
          <motion.span
            key={`beam-${scanCycle}`}
            aria-hidden="true"
            initial={{ x: '-110%', opacity: 0 }}
            animate={{
              x: ['-110%', '115%', '115%'],
              opacity: [0, 1, 0],
            }}
            transition={{
              duration: 2.4,
              times: [0, 0.78, 1],
              repeat: Infinity,
              repeatDelay: 1.4,
              ease: 'easeInOut',
            }}
            className={`pointer-events-none absolute inset-y-0 w-1/5 ${scanBeamClass}`}
          />
        )}

        {/* Crisp laser horizontal hairline during sweep */}
        {scan && !prefersReducedMotion && size !== 'sm' && (
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.15, 0.55, 0.15] }}
            transition={{
              duration: 2.4,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className={`pointer-events-none absolute inset-x-0 top-1/2 h-[1px] -translate-y-1/2 ${
              tone === 'inverted'
                ? 'bg-blue-300/70'
                : tone === 'emerald'
                  ? 'bg-emerald-500/60'
                  : 'bg-[#1D4ED8]/55 dark:bg-blue-400/60'
            }`}
          />
        )}
      </div>

      {showLabel && (
        <div
          className={`mt-2 flex items-center justify-between gap-2 font-mono tabular-nums ${
            size === 'sm' ? 'text-[10px]' : 'text-[11px] tracking-[0.16em]'
          } ${labelClass}`}
        >
          <span className="truncate font-semibold">{label ?? value}</span>
          {size !== 'sm' && (
            <span className="font-sans text-[10px] font-medium tracking-normal opacity-60 transition-opacity group-hover:opacity-100">
              Tap to scan
            </span>
          )}
        </div>
      )}
    </button>
  );
}
