import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { CitizenshipProfile, ElectionSummary } from '../types.ts';
import { AmbientBallotBackdrop } from './AmbientBallotBackdrop.tsx';
import { AnimatedNumber } from './AnimatedNumber.tsx';
import { Avatar } from './Avatar.tsx';
import { CandidateCard } from './CandidateCard.tsx';

type StatusFilter = 'all' | 'open' | 'closed' | 'voted';

interface BallotsViewProps {
  elections: ElectionSummary[];
  loading: boolean;
  error: string | null;
  selectedElectionId: number | null;
  onSelectElection: (id: number) => void;
  user: User | null;
  citizenship: CitizenshipProfile | null;
  onSignIn: () => void;
  onOpenCitizenship: () => void;
  onCastVote: (electionId: number, candidateId: number) => Promise<void>;
  submittingVote: boolean;
  onGoToResults: (electionId: number) => void;
  onOpenVerify: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_civic_hall_1797615351134.jpg';

function formatCloseDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Date TBD';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function BallotsView({
  elections,
  loading,
  error,
  selectedElectionId,
  onSelectElection,
  user,
  citizenship,
  onSignIn,
  onOpenCitizenship,
  onCastVote,
  submittingVote,
  onGoToResults,
  onOpenVerify,
}: BallotsViewProps) {
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(
    null,
  );
  const [voteError, setVoteError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroImgY = useTransform(heroScroll, [0, 1], ['0%', '12%']);
  const heroImgScale = useTransform(heroScroll, [0, 1], [1, 1.08]);

  const filteredElections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return elections.filter((el) => {
      if (statusFilter === 'open' && el.status !== 'open') return false;
      if (statusFilter === 'closed' && el.status !== 'closed') return false;
      if (statusFilter === 'voted' && !el.hasVoted) return false;
      if (!q) return true;
      return (
        el.title.toLowerCase().includes(q) ||
        el.category.toLowerCase().includes(q) ||
        el.description.toLowerCase().includes(q) ||
        el.candidates.some((c) => c.name.toLowerCase().includes(q))
      );
    });
  }, [elections, statusFilter, searchQuery]);

  const activeElection =
    filteredElections.find((e) => e.id === selectedElectionId) ??
    filteredElections[0] ??
    elections.find((e) => e.id === selectedElectionId) ??
    elections[0] ??
    null;

  useEffect(() => {
    setSelectedCandidateId(null);
    setVoteError(null);
  }, [activeElection?.id]);

  const totalVotesAllElections = elections.reduce(
    (sum, el) => sum + el.totalVotes,
    0,
  );
  const openCount = elections.filter((el) => el.status === 'open').length;
  const userVotedCount = elections.filter((el) => el.hasVoted).length;

  const selectedCandidate = activeElection?.candidates.find(
    (c) => c.id === selectedCandidateId,
  );

  const handleSubmit = async () => {
    if (!activeElection) return;
    if (!user) {
      onSignIn();
      return;
    }
    if (citizenship?.status !== 'verified') {
      onOpenCitizenship();
      return;
    }
    if (!selectedCandidateId) {
      setVoteError('Select a candidate before submitting your ballot.');
      return;
    }
    setVoteError(null);
    try {
      await onCastVote(activeElection.id, selectedCandidateId);
      setSelectedCandidateId(null);
    } catch (err: unknown) {
      setVoteError(
        err instanceof Error ? err.message : 'Unable to cast your vote.',
      );
    }
  };

  const scrollToBallot = () => {
    const el = document.getElementById('active-ballot-section');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const showFloatingDock =
    Boolean(selectedCandidate) &&
    activeElection?.status === 'open' &&
    !activeElection?.hasVoted;

  return (
    <div className={showFloatingDock ? 'pb-24' : ''}>
      {/* Editorial Split Hero with Ambient Motion & Parallax */}
      <section
        ref={heroRef}
        className="relative overflow-hidden"
      >
        <AmbientBallotBackdrop />
        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6 lg:px-8 lg:pt-12">
          <div className="grid items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col justify-between lg:col-span-6 lg:py-4">
              <div>
                <motion.p
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="text-sm font-medium text-[#1D4ED8] dark:text-blue-400"
                >
                  Civic &amp; Community Elections
                </motion.p>
                <h1
                  className="font-display mt-3 max-w-xl font-bold tracking-tight text-slate-950 leading-[1.08] dark:text-white"
                  style={{
                    fontSize: 'clamp(2.25rem, 4.2vw, 3.5rem)',
                    textWrap: 'balance',
                  }}
                >
                  {[
                    'Every ballot counted',
                    'clearly, the moment',
                    'it lands.',
                  ].map((line, i) => (
                    <span key={line} className="block overflow-hidden">
                      <motion.span
                        className="block"
                        initial={{ y: '105%', opacity: 0 }}
                        animate={{ y: '0%', opacity: 1 }}
                        transition={{
                          delay: 0.08 + i * 0.09,
                          duration: 0.58,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      >
                        {line}
                      </motion.span>
                    </span>
                  ))}
                </h1>
                <motion.p
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.34,
                    duration: 0.45,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  Review candidates, cast one verified vote per election with an
                  instant confirmation receipt, and watch live standings update
                  with smooth animated tallies.
                </motion.p>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.42,
                  duration: 0.45,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={scrollToBallot}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus-visible:ring-offset-[#0B1120]"
                >
                  Cast your ballot
                  <motion.span
                    animate={{ y: [0, 3, 0] }}
                    transition={{
                      duration: 1.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </motion.span>
                </motion.button>
                {activeElection && (
                  <button
                    type="button"
                    onClick={() => onGoToResults(activeElection.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-slate-950 whitespace-nowrap shrink-0 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    View live results
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                duration: 0.65,
                delay: 0.14,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="relative min-h-[280px] overflow-hidden rounded-2xl bg-slate-200 dark:bg-slate-800 lg:col-span-6 lg:min-h-[380px]"
            >
              {!heroImgFailed ? (
                <motion.img
                  src={HERO_IMAGE}
                  alt="Sunlit contemporary civic hall atrium"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  style={{ y: heroImgY, scale: heroImgScale }}
                  className="h-full w-full object-cover will-change-transform"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-[#1D4ED8] p-8 text-white">
                  <p className="font-display text-2xl font-semibold tracking-tight">
                    Verified Digital Voting
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

              {activeElection && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.38,
                    duration: 0.5,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 text-white"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-white/80">
                      Featured Ballot · Closes{' '}
                      {formatCloseDate(activeElection.endsAt)}
                    </p>
                    <p className="font-display mt-1 truncate text-xl font-semibold tracking-tight">
                      {activeElection.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenVerify}
                    className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/25 sm:inline-flex whitespace-nowrap"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verify receipt
                  </button>
                </motion.div>
              )}
            </motion.div>
          </div>

        {/* Full-width quiet metrics strip below split */}
        <div className="mt-10 grid grid-cols-2 gap-6 border-y border-slate-200 py-5 dark:border-slate-800 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active elections
            </p>
            <p className="font-display mt-1 text-2xl font-bold text-slate-950 dark:text-white">
              <AnimatedNumber value={openCount} />
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total ballots cast
            </p>
            <p className="font-display mt-1 text-2xl font-bold text-slate-950 dark:text-white">
              <AnimatedNumber value={totalVotesAllElections} />
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your ballots
            </p>
            <p className="font-display mt-1 text-2xl font-bold text-slate-950 dark:text-white">
              {user ? (
                <AnimatedNumber value={userVotedCount} />
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-base font-semibold text-[#1D4ED8] hover:underline dark:text-blue-400"
                >
                  Log in
                </button>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Receipt lookup
            </p>
            <p className="font-display mt-1 text-2xl font-bold text-slate-950 dark:text-white">
              <button
                type="button"
                onClick={onOpenVerify}
                className="text-base font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-[#1D4ED8] hover:decoration-[#1D4ED8] dark:text-slate-100 dark:decoration-slate-600 dark:hover:text-blue-400 dark:hover:decoration-blue-400"
              >
                Verify a vote
              </button>
            </p>
          </div>
        </div>
        </div>
      </section>

      {/* Active Ballot Workspace */}
      <section
        id="active-ballot-section"
        className="mx-auto max-w-6xl px-4 pb-20 pt-4 sm:px-6 lg:px-8"
      >
        {loading ? (
          <div className="grid gap-6 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        ) : elections.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No elections available yet
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Log in and open the Manage tab to launch the first election.
            </p>
          </div>
        ) : (
          <>
            {/* Search & Filter Controls */}
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Select an election
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Search or filter elections below to inspect candidates and
                  submit your ballot.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search elections or candidates"
                    className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 sm:w-60"
                  />
                </div>

                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'open', label: 'Open' },
                      { id: 'closed', label: 'Closed' },
                      ...(user ? [{ id: 'voted', label: 'Voted' }] : []),
                    ] as Array<{ id: StatusFilter; label: string }>
                  ).map((filter) => {
                    const isActive = statusFilter === filter.id;
                    return (
                      <button
                        key={filter.id}
                        type="button"
                        onClick={() => setStatusFilter(filter.id)}
                        className={`relative rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          isActive
                            ? 'text-slate-950 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="ballot-status-filter"
                            transition={{
                              type: 'spring',
                              stiffness: 480,
                              damping: 36,
                            }}
                            className="absolute inset-0 rounded-md bg-white shadow-sm dark:bg-slate-700"
                          />
                        )}
                        <span className="relative z-10">{filter.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Filtered Election Selector Row */}
            {filteredElections.length === 0 ? (
              <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  No elections match your current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="mt-3 text-xs font-semibold text-[#1D4ED8] hover:underline dark:text-blue-400"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap gap-2">
                {filteredElections.map((el) => {
                  const isActive = el.id === activeElection?.id;
                  return (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => onSelectElection(el.id)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-all whitespace-nowrap ${
                        isActive
                          ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-sm dark:border-blue-500 dark:bg-blue-600'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white'
                      }`}
                    >
                      <span>{el.category}</span>
                      <span
                        className={`tabular-nums ${
                          isActive ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {el.totalVotes}
                      </span>
                      {el.hasVoted && (
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${
                            isActive
                              ? 'text-emerald-200'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <AnimatePresence mode="wait">
              {activeElection && (
                <motion.div
                  key={activeElection.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-8"
                >
                  {/* Election Header Info */}
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            activeElection.status === 'open'
                              ? 'font-medium text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-slate-600 dark:text-slate-400'
                          }
                        >
                          {activeElection.status === 'open'
                            ? 'Open for voting'
                            : 'Voting closed'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{activeElection.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {activeElection.totalVotes}{' '}
                          {activeElection.totalVotes === 1 ? 'vote' : 'votes'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Ends {formatCloseDate(activeElection.endsAt)}
                        </span>
                      </div>
                      <h3 className="font-display mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                        {activeElection.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                        {activeElection.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onGoToResults(activeElection.id)}
                      className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                    >
                      Live results
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Citizenship Required Strip for Signed-in Unverified Voters */}
                  {user &&
                    citizenship?.status !== 'verified' &&
                    activeElection.status === 'open' &&
                    !activeElection.hasVoted && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800/70 dark:bg-amber-950/35 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3">
                          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
                          <div>
                            <p className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                              Proof of citizenship required
                            </p>
                            <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300/90">
                              Submit your citizenship document once before
                              casting a verified ballot.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenCitizenship}
                          className="shrink-0 rounded-lg bg-amber-800 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-900 whitespace-nowrap dark:bg-amber-600 dark:hover:bg-amber-500"
                        >
                          Submit proof
                        </button>
                      </motion.div>
                    )}

                  {/* Already Voted Confirmation Strip */}
                  {activeElection.hasVoted && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-6 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/70 dark:bg-emerald-950/40 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                        <div>
                          <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                            Your vote is recorded
                          </p>
                          <p className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300/90">
                            Receipt{' '}
                            <span className="font-mono font-semibold tabular-nums">
                              {activeElection.userReceiptHash}
                            </span>
                            {activeElection.userVotedAt && (
                              <>
                                {' '}
                                ·{' '}
                                {new Date(
                                  activeElection.userVotedAt,
                                ).toLocaleDateString()}
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onGoToResults(activeElection.id)}
                        className="shrink-0 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800 whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
                      >
                        See current standings
                      </button>
                    </motion.div>
                  )}

                  {/* Accessible Candidate Radio Grid */}
                  <div
                    role="radiogroup"
                    aria-label={`Candidates for ${activeElection.title}`}
                    className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
                  >
                    {activeElection.candidates.map((candidate, idx) => (
                      <CandidateCard
                        key={candidate.id}
                        candidate={candidate}
                        index={idx}
                        isPicked={selectedCandidateId === candidate.id}
                        isUserVotedChoice={
                          activeElection.userVoteCandidateId === candidate.id
                        }
                        disabled={
                          activeElection.hasVoted ||
                          activeElection.status !== 'open'
                        }
                        onSelect={(id) => {
                          setVoteError(null);
                          setSelectedCandidateId(id);
                        }}
                      />
                    ))}
                  </div>

                  {/* Inline prompt when no candidate is picked yet */}
                  {activeElection.status === 'open' &&
                    !activeElection.hasVoted &&
                    !selectedCandidate && (
                      <div className="mt-8 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            {user
                              ? 'Choose one candidate above to unlock your ballot'
                              : 'Log in with Google to cast a verified ballot'}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Votes are final once submitted and paired with a
                            confirmation receipt.
                          </p>
                        </div>
                        {!user && (
                          <button
                            type="button"
                            onClick={onSignIn}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white transition-all hover:bg-[#1E40AF] whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            <Lock className="h-4 w-4" />
                            Log in to vote
                          </button>
                        )}
                      </div>
                    )}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </section>

      {/* Spring Slide-Up Floating Submit Ballot Dock */}
      <AnimatePresence>
        {showFloatingDock && selectedCandidate && activeElection && (
          <motion.div
            key="ballot-dock"
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="fixed inset-x-0 bottom-4 z-40 px-4"
          >
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95 sm:flex-nowrap sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar
                  src={selectedCandidate.avatarUrl}
                  name={selectedCandidate.name}
                  accentColor={selectedCandidate.accentColor}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                    {selectedCandidate.name}
                  </p>
                  {voteError ? (
                    <p className="truncate text-xs font-medium text-red-700 dark:text-red-400">
                      {voteError}
                    </p>
                  ) : (
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {activeElection.title}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCandidateId(null);
                    setVoteError(null);
                  }}
                  aria-label="Clear selection"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={submittingVote}
                  onClick={() => void handleSubmit()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {submittingVote ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Recording...
                    </>
                  ) : !user ? (
                    <>
                      <Lock className="h-4 w-4" />
                      Log in &amp; vote
                    </>
                  ) : citizenship?.status !== 'verified' ? (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      Verify citizenship
                    </>
                  ) : (
                    <>
                      Submit ballot
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
