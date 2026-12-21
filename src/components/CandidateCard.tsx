import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import type { CandidateSummary } from '../types.ts';
import { Avatar } from './Avatar.tsx';
import { AnimatedNumber } from './AnimatedNumber.tsx';

interface CandidateCardProps {
  candidate: CandidateSummary;
  index: number;
  isPicked: boolean;
  isUserVotedChoice: boolean;
  disabled: boolean;
  onSelect: (candidateId: number) => void;
}

export function CandidateCard({
  candidate,
  index,
  isPicked,
  isUserVotedChoice,
  disabled,
  onSelect,
}: CandidateCardProps) {
  const [expanded, setExpanded] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);

  const rotateX = useSpring(useTransform(mouseY, [0, 1], [3, -3]), {
    stiffness: 260,
    damping: 26,
  });
  const rotateY = useSpring(useTransform(mouseX, [0, 1], [-3, 3]), {
    stiffness: 260,
    damping: 26,
  });

  const spotlight = useMotionTemplate`radial-gradient(280px circle at ${spotX}% ${spotY}%, ${candidate.accentColor}22, transparent 70%)`;

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    mouseX.set(nx);
    mouseY.set(ny);
    spotX.set(nx * 100);
    spotY.set(ny * 100);
  };

  const handleMouseLeave = () => {
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const isLongManifesto = candidate.manifesto.length > 105;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: index * 0.06,
        duration: 0.38,
        ease: [0.16, 1, 0.3, 1],
      }}
      style={{ perspective: 900 }}
      className="h-full"
    >
      <motion.div
        role="radio"
        aria-checked={isPicked || isUserVotedChoice}
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={() => {
          if (!disabled) onSelect(candidate.id);
        }}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onSelect(candidate.id);
          }
        }}
        style={{
          rotateX: disabled ? 0 : rotateX,
          rotateY: disabled ? 0 : rotateY,
          transformStyle: 'preserve-3d',
        }}
        whileTap={disabled ? undefined : { scale: 0.99 }}
        className={`group relative flex h-full flex-col overflow-hidden rounded-xl border p-6 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 dark:focus-visible:ring-blue-400 dark:focus-visible:ring-offset-[#0B1120] ${
          isUserVotedChoice
            ? 'border-emerald-500 bg-white shadow-sm ring-1 ring-emerald-500/20 dark:border-emerald-500/80 dark:bg-slate-900 dark:ring-emerald-500/25'
            : isPicked
              ? 'border-[#1D4ED8] bg-white shadow-md ring-1 ring-[#1D4ED8]/20 dark:border-blue-400 dark:bg-slate-900 dark:ring-blue-400/25'
              : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
        } ${disabled ? 'cursor-default opacity-95' : 'cursor-pointer'}`}
      >
        {!disabled && (
          <motion.div
            aria-hidden="true"
            style={{ background: spotlight }}
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          />
        )}

        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="relative transition-transform duration-200 group-hover:scale-[1.04]">
            {(isPicked || isUserVotedChoice) && (
              <motion.span
                aria-hidden="true"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1.12, opacity: [0.55, 0.2, 0.55] }}
                transition={{
                  opacity: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
                  scale: { type: 'spring', stiffness: 320, damping: 22 },
                }}
                style={{
                  borderColor: isUserVotedChoice
                    ? '#10B981'
                    : candidate.accentColor,
                }}
                className="pointer-events-none absolute -inset-1 rounded-full border-2"
              />
            )}
            <Avatar
              src={candidate.avatarUrl}
              name={candidate.name}
              accentColor={candidate.accentColor}
              size="lg"
            />
          </div>

          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
              isUserVotedChoice
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : isPicked
                  ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-blue-500 dark:bg-blue-500'
                  : 'border-slate-300 bg-white group-hover:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:group-hover:border-slate-500'
            }`}
          >
            {(isPicked || isUserVotedChoice) && (
              <motion.span
                initial={{ scale: 0, rotate: -35 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: 'spring',
                  stiffness: 520,
                  damping: 25,
                }}
              >
                <Check className="h-4 w-4 stroke-[2.5]" />
              </motion.span>
            )}
          </div>
        </div>

        <div className="relative z-10 mt-5 flex-1">
          <h4 className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white">
            {candidate.name}
          </h4>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {candidate.partyOrRole}
          </p>

          <AnimatePresence initial={false}>
            <motion.p
              layout
              className={`mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 ${
                !expanded && isLongManifesto ? 'line-clamp-3' : ''
              }`}
            >
              {candidate.manifesto}
            </motion.p>
          </AnimatePresence>

          {isLongManifesto && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((prev) => !prev);
              }}
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-[#1D4ED8] dark:text-slate-400 dark:hover:text-blue-400"
            >
              {expanded ? 'Show less' : 'Read full platform'}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  expanded ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}
        </div>

        <div className="relative z-10 mt-5 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 tabular-nums dark:text-slate-300">
              <AnimatedNumber value={candidate.voteCount} />{' '}
              {candidate.voteCount === 1 ? 'vote' : 'votes'}
              {' · '}
              <AnimatedNumber
                value={candidate.percentage}
                decimals={1}
                suffix="%"
              />
            </span>
            {isUserVotedChoice ? (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                Your choice
              </span>
            ) : isPicked ? (
              <span className="font-semibold text-[#1D4ED8] dark:text-blue-400">
                Selected
              </span>
            ) : null}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{
                scaleX: Math.max(0, Math.min(1, candidate.percentage / 100)),
              }}
              transition={{
                duration: 0.65,
                delay: index * 0.05,
                ease: [0.16, 1, 0.3, 1],
              }}
              style={{
                transformOrigin: 'left',
                backgroundColor: isUserVotedChoice
                  ? '#10B981'
                  : candidate.accentColor,
              }}
              className="h-full w-full rounded-full"
            />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
