import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { VoteReceipt } from '../types.ts';
import { AnimatedBarcode } from './AnimatedBarcode.tsx';

interface BallotCelebrationModalProps {
  receipt: VoteReceipt | null;
  onClose: () => void;
  onViewResults: () => void;
}

const CONFETTI_COLORS = ['#1D4ED8', '#0F766E', '#4338CA', '#059669', '#D97706'];

export function BallotCelebrationModal({
  receipt,
  onClose,
  onViewResults,
}: BallotCelebrationModalProps) {
  const [copied, setCopied] = useState(false);
  const [stage, setStage] = useState<'drop' | 'sealed'>('drop');

  useEffect(() => {
    if (!receipt) return;
    setCopied(false);
    setStage('drop');
    const timer = window.setTimeout(() => {
      setStage('sealed');
    }, 950);
    return () => window.clearTimeout(timer);
  }, [receipt]);

  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, idx) => {
        const angle = (idx / 28) * Math.PI * 2 + (idx % 3) * 0.14;
        const distance = 92 + (idx % 5) * 28;
        return {
          id: idx,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance - 22,
          rotate: (idx % 2 === 0 ? 1 : -1) * (140 + idx * 12),
          color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
          width: idx % 3 === 0 ? 9 : 6,
          height: idx % 2 === 0 ? 4 : 8,
        };
      }),
    [],
  );

  const handleCopy = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.receiptHash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <AnimatePresence>
      {receipt && (
        <motion.div
          key="celebration-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            key="celebration-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-modal-title"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            {/* Stage 1: Paper ballot dropping into civic ballot box slot */}
            <AnimatePresence mode="wait">
              {stage === 'drop' ? (
                <motion.div
                  key="stage-drop"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col items-center py-6"
                >
                  <div className="relative flex h-44 w-48 flex-col items-center justify-end overflow-hidden">
                    {/* Slipping paper ballot */}
                    <motion.div
                      initial={{ y: -96, rotate: -6, opacity: 1, scale: 1 }}
                      animate={{
                        y: [-96, -24, 34],
                        rotate: [-6, 0, 0],
                        scale: [1, 0.98, 0.88],
                      }}
                      transition={{
                        duration: 0.85,
                        times: [0, 0.35, 1],
                        ease: [0.34, 1.2, 0.64, 1],
                      }}
                      className="z-10 flex w-28 flex-col gap-1.5 rounded-lg border border-slate-300 bg-white p-2.5 shadow-md dark:border-slate-600 dark:bg-slate-800"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-[#1D4ED8] text-white">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                        <span className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-600" />
                      </div>
                      <p className="truncate text-[10px] font-semibold text-slate-900 dark:text-slate-100">
                        {receipt.candidateName}
                      </p>
                      <span className="h-1 w-14 rounded-full bg-slate-200 dark:bg-slate-700" />
                    </motion.div>

                    {/* Ballot Box Front */}
                    <motion.div
                      animate={{ scaleY: [1, 1, 0.93, 1.03, 1] }}
                      transition={{
                        duration: 0.9,
                        times: [0, 0.65, 0.78, 0.9, 1],
                        ease: 'easeOut',
                      }}
                      style={{ transformOrigin: 'bottom' }}
                      className="relative z-20 -mt-3 flex h-24 w-40 flex-col items-center rounded-xl border border-slate-300 bg-slate-900 pt-3 shadow-lg dark:border-slate-600 dark:bg-slate-950"
                    >
                      {/* Slot opening */}
                      <div className="h-2 w-24 rounded-full bg-slate-700 shadow-inner ring-1 ring-slate-600/70" />
                      <div className="mt-5 font-display text-xs font-semibold tracking-wider text-slate-400">
                        VOTERA BOX
                      </div>
                    </motion.div>
                  </div>

                  <p className="mt-5 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Sealing your ballot...
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="stage-sealed"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                >
                  {/* Burst particles */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-20 -translate-x-1/2"
                  >
                    {particles.map((p) => (
                      <motion.span
                        key={p.id}
                        initial={{
                          opacity: 1,
                          x: 0,
                          y: 0,
                          scale: 0.6,
                          rotate: 0,
                        }}
                        animate={{
                          opacity: [1, 1, 0],
                          x: p.x,
                          y: p.y,
                          scale: [0.6, 1.1, 0.75],
                          rotate: p.rotate,
                        }}
                        transition={{
                          duration: 1.05,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={{
                          backgroundColor: p.color,
                          width: p.width,
                          height: p.height,
                        }}
                        className="absolute block rounded-[2px]"
                      />
                    ))}
                  </div>

                  {/* Expanding ink seal ripple */}
                  <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
                    <motion.span
                      initial={{ scale: 0.65, opacity: 0.7 }}
                      animate={{ scale: 1.65, opacity: 0 }}
                      transition={{ duration: 0.85, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full border-2 border-emerald-500/50"
                    />
                    <motion.div
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0 rounded-full bg-emerald-50 ring-1 ring-emerald-200/70 dark:bg-emerald-950/60 dark:ring-emerald-700/60"
                    />
                    <svg
                      viewBox="0 0 64 64"
                      className="relative h-14 w-14 text-emerald-600 dark:text-emerald-400"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <motion.circle
                        cx="32"
                        cy="32"
                        r="25"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{
                          duration: 0.55,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      />
                      <motion.path
                        d="M21 33.5L28.5 41L44 24.5"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{
                          delay: 0.28,
                          duration: 0.38,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      />
                    </svg>
                  </div>

                  <div className="text-center">
                    <h2
                      id="receipt-modal-title"
                      className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white"
                    >
                      Ballot recorded
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      Your vote for{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {receipt.candidateName}
                      </span>{' '}
                      in {receipt.electionTitle} has been saved securely.
                    </p>
                  </div>

                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.22, duration: 0.3 }}
                    className="relative mt-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    {/* Subtle receipt shimmer sweep */}
                    <motion.span
                      aria-hidden="true"
                      initial={{ x: '-120%' }}
                      animate={{ x: '240%' }}
                      transition={{
                        delay: 0.35,
                        duration: 1.1,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent dark:via-white/10"
                    />
                    <div className="relative flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Confirmation receipt
                        </p>
                        <p className="mt-1 truncate font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-white">
                          {receipt.receiptHash}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <div className="relative mt-3.5">
                      <AnimatedBarcode
                        value={receipt.receiptHash}
                        label={receipt.receiptHash}
                        size="md"
                      />
                    </div>
                    <p className="relative mt-2.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Recorded{' '}
                      {new Date(receipt.castAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </motion.div>

                  <div className="mt-6 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={onClose}
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onViewResults();
                      }}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#1E40AF] active:scale-[0.98] dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      View results
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
