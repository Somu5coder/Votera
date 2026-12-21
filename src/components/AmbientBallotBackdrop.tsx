import { motion } from 'framer-motion';

const BALLOT_SLIPS = [
  { id: 1, x: '8%', delay: 0, duration: 15, rotate: -12, scale: 0.9 },
  { id: 2, x: '22%', delay: 3.5, duration: 18, rotate: 10, scale: 0.75 },
  { id: 3, x: '44%', delay: 1.8, duration: 16, rotate: -8, scale: 0.85 },
  { id: 4, x: '68%', delay: 4.5, duration: 19, rotate: 14, scale: 0.7 },
  { id: 5, x: '86%', delay: 2.4, duration: 17, rotate: -10, scale: 0.95 },
];

export function AmbientBallotBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Subtle architectural radial glow */}
      <motion.div
        animate={{
          scale: [1, 1.08, 1],
          opacity: [0.35, 0.55, 0.35],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -right-24 -top-28 h-[420px] w-[420px] rounded-full bg-[#1D4ED8]/10 blur-3xl dark:bg-blue-500/12"
      />
      <motion.div
        animate={{
          scale: [1, 1.12, 1],
          opacity: [0.22, 0.38, 0.22],
        }}
        transition={{
          duration: 12,
          delay: 1.5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -left-24 top-20 h-[340px] w-[340px] rounded-full bg-[#0F766E]/10 blur-3xl dark:bg-teal-500/10"
      />

      {/* Delicate floating architectural ballot cards */}
      {BALLOT_SLIPS.map((slip) => (
        <motion.div
          key={slip.id}
          initial={{ y: -56, opacity: 0, rotate: slip.rotate - 8 }}
          animate={{
            y: ['-10%', '115%'],
            opacity: [0, 0.55, 0.55, 0],
            rotate: [slip.rotate - 8, slip.rotate + 6, slip.rotate - 4],
          }}
          transition={{
            duration: slip.duration,
            delay: slip.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
          style={{ left: slip.x, scale: slip.scale }}
          className="absolute top-0 hidden h-14 w-10 flex-col justify-between rounded-md border border-slate-300/60 bg-white/60 p-1.5 backdrop-blur-[1px] dark:border-slate-700/60 dark:bg-slate-800/40 sm:flex"
        >
          <span className="h-1 w-5 rounded-full bg-slate-300/80 dark:bg-slate-600/80" />
          <span className="h-1 w-7 rounded-full bg-slate-200 dark:bg-slate-700" />
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-[2px] bg-[#1D4ED8]/50 dark:bg-blue-400/50" />
            <span className="h-1 w-4 rounded-full bg-slate-200 dark:bg-slate-700" />
          </span>
        </motion.div>
      ))}
    </div>
  );
}
