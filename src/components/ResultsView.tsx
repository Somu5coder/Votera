import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Check,
  Copy,
  LayoutGrid,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import type { ElectionSummary, UserVoteHistoryItem } from '../types.ts';
import { AnimatedBarcode } from './AnimatedBarcode.tsx';
import { AnimatedNumber } from './AnimatedNumber.tsx';
import { Avatar } from './Avatar.tsx';

interface ResultsViewProps {
  elections: ElectionSummary[];
  selectedElectionId: number | null;
  onSelectElection: (id: number) => void;
  onRefresh: () => Promise<void>;
  refreshing: boolean;
  user: User | null;
  voteHistory: UserVoteHistoryItem[];
  onGoToBallots: (electionId: number) => void;
  onOpenVerify: () => void;
}

function DonutShareChart({
  candidates,
  totalVotes,
}: {
  candidates: ElectionSummary['candidates'];
  totalVotes: number;
}) {
  const radius = 70;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let cumulative = 0;
    return candidates.map((cand) => {
      const share = totalVotes > 0 ? cand.voteCount / totalVotes : 0;
      const length = share * circumference;
      const startOffset = -cumulative * circumference;
      cumulative += share;
      return {
        id: cand.id,
        color: cand.accentColor,
        length,
        startOffset,
      };
    });
  }, [candidates, totalVotes, circumference]);

  return (
    <div className="relative flex h-48 w-48 shrink-0 items-center justify-center">
      <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          className="stroke-slate-200 dark:stroke-slate-800"
          strokeWidth="20"
        />
        {totalVotes > 0 &&
          segments.map((seg) => (
            <motion.circle
              key={seg.id}
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="20"
              strokeLinecap="butt"
              initial={{ strokeDasharray: `0 ${circumference}` }}
              animate={{
                strokeDasharray: `${seg.length} ${circumference}`,
                strokeDashoffset: seg.startOffset,
              }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            />
          ))}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          <AnimatedNumber value={totalVotes} />
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {totalVotes === 1 ? 'ballot cast' : 'ballots cast'}
        </p>
      </div>
    </div>
  );
}

export function ResultsView({
  elections,
  selectedElectionId,
  onSelectElection,
  onRefresh,
  refreshing,
  user,
  voteHistory,
  onGoToBallots,
  onOpenVerify,
}: ResultsViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<'bars' | 'grid'>('bars');
  const [autoRefresh, setAutoRefresh] = useState(false);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void onRefresh();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, onRefresh]);

  const activeElection =
    elections.find((e) => e.id === selectedElectionId) ?? elections[0] ?? null;

  const rankedCandidates = useMemo(() => {
    if (!activeElection) return [];
    return [...activeElection.candidates].sort(
      (a, b) => b.voteCount - a.voteCount || a.sortOrder - b.sortOrder,
    );
  }, [activeElection]);

  const leader =
    rankedCandidates.length > 0 && rankedCandidates[0].voteCount > 0
      ? rankedCandidates[0]
      : null;

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedId(hash);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Live election results
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Real-time tallies aggregated directly from verified ballot records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenVerify}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" />
            Verify receipt
          </button>

          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              autoRefresh
                ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8] dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-300'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            Auto-refresh: {autoRefresh ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={refreshing}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 disabled:opacity-60 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {elections.length === 0 ? (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No elections to display
          </p>
        </div>
      ) : (
        <>
          {/* Election Selector & View Mode Toggle */}
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {elections.map((el) => {
                const active = el.id === activeElection?.id;
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={() => onSelectElection(el.id)}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white dark:border-blue-500 dark:bg-blue-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white'
                    }`}
                  >
                    {el.title}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex self-start items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setLayoutMode('bars')}
                className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  layoutMode === 'bars'
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {layoutMode === 'bars' && (
                  <motion.span
                    layoutId="results-view-toggle"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-white shadow-sm dark:bg-slate-700"
                  />
                )}
                <BarChart3 className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">Bars</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                className={`relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  layoutMode === 'grid'
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {layoutMode === 'grid' && (
                  <motion.span
                    layoutId="results-view-toggle"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-white shadow-sm dark:bg-slate-700"
                  />
                )}
                <LayoutGrid className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">Cards</span>
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {activeElection && (
              <motion.div
                key={activeElection.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="mt-8"
              >
                {/* Clean Metrics Row */}
                <div className="grid grid-cols-1 gap-6 border-y border-slate-200 py-5 dark:border-slate-800 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Total ballots
                    </p>
                    <p className="font-display mt-1 text-2xl font-bold text-slate-950 dark:text-white">
                      <AnimatedNumber value={activeElection.totalVotes} />
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Current leader
                    </p>
                    <p className="font-display mt-1 truncate text-2xl font-bold text-slate-950 dark:text-white">
                      {leader ? leader.name : 'No votes yet'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Status
                    </p>
                    <p className="font-display mt-1 text-2xl font-bold text-slate-950 dark:text-white">
                      {activeElection.status === 'open' ? 'Open' : 'Closed'}
                    </p>
                  </div>
                </div>

                {/* Main Visualization Area */}
                <AnimatePresence mode="wait">
                  {layoutMode === 'bars' ? (
                    <motion.div
                      key="bars-mode"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22 }}
                      className="mt-8 grid items-center gap-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8 lg:grid-cols-12"
                    >
                      <div className="flex flex-col items-center justify-center lg:col-span-4">
                        <DonutShareChart
                          candidates={rankedCandidates}
                          totalVotes={activeElection.totalVotes}
                        />
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                          {rankedCandidates.map((c) => (
                            <span
                              key={c.id}
                              className="inline-flex items-center gap-1.5"
                            >
                              <span
                                className="h-2.5 w-2.5 rounded-sm"
                                style={{ backgroundColor: c.accentColor }}
                              />
                              <span className="max-w-[120px] truncate">
                                {c.name}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-6 lg:col-span-8">
                        {activeElection.totalVotes === 0 && (
                          <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-slate-600 dark:text-slate-300">
                              No ballots have been cast in this election yet. Be
                              the first to vote and watch the bars animate live.
                            </p>
                            {activeElection.status === 'open' && (
                              <button
                                type="button"
                                onClick={() => onGoToBallots(activeElection.id)}
                                className="shrink-0 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                              >
                                Go to ballot
                              </button>
                            )}
                          </div>
                        )}

                        {rankedCandidates.map((cand, index) => {
                          const isLeading = index === 0 && cand.voteCount > 0;
                          const isMine =
                            activeElection.userVoteCandidateId === cand.id;
                          const scaleX = Math.max(
                            0,
                            Math.min(1, cand.percentage / 100),
                          );

                          return (
                            <motion.div
                              key={cand.id}
                              layout
                              transition={{
                                type: 'spring',
                                stiffness: 260,
                                damping: 28,
                              }}
                            >
                              <div className="flex items-center justify-between gap-4">
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="w-5 shrink-0 font-mono text-xs font-semibold text-slate-400 tabular-nums dark:text-slate-500">
                                    0{index + 1}
                                  </span>
                                  <Avatar
                                    src={cand.avatarUrl}
                                    name={cand.name}
                                    accentColor={cand.accentColor}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-slate-950 dark:text-white">
                                      {cand.name}
                                    </p>
                                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                      {cand.partyOrRole}
                                      {isLeading ? ' · Leading' : ''}
                                      {isMine ? ' · Your vote' : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="shrink-0 text-right">
                                  <p className="font-mono text-sm font-semibold text-slate-950 tabular-nums dark:text-white">
                                    <AnimatedNumber
                                      value={cand.percentage}
                                      decimals={1}
                                      suffix="%"
                                    />
                                  </p>
                                  <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                    <AnimatedNumber value={cand.voteCount} />{' '}
                                    {cand.voteCount === 1 ? 'vote' : 'votes'}
                                  </p>
                                </div>
                              </div>

                              <div className="relative mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <motion.div
                                  initial={{ scaleX: 0 }}
                                  animate={{ scaleX }}
                                  transition={{
                                    duration: 0.72,
                                    delay: index * 0.06,
                                    ease: [0.16, 1, 0.3, 1],
                                  }}
                                  style={{
                                    transformOrigin: 'left',
                                    backgroundColor: cand.accentColor,
                                  }}
                                  className="relative h-full w-full overflow-hidden rounded-full"
                                >
                                  {isLeading && (
                                    <motion.span
                                      aria-hidden="true"
                                      initial={{ x: '-100%' }}
                                      animate={{ x: '220%' }}
                                      transition={{
                                        duration: 2.2,
                                        repeat: Infinity,
                                        repeatDelay: 1.6,
                                        ease: 'easeInOut',
                                      }}
                                      className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                                    />
                                  )}
                                </motion.div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="grid-mode"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22 }}
                      className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      {rankedCandidates.map((cand, index) => {
                        const isLeading = index === 0 && cand.voteCount > 0;
                        const isMine =
                          activeElection.userVoteCandidateId === cand.id;
                        return (
                          <motion.div
                            key={cand.id}
                            layout
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              delay: index * 0.05,
                              duration: 0.32,
                            }}
                            whileHover={{ y: -4, transition: { duration: 0.16 } }}
                            className="rounded-xl border border-slate-200 bg-white p-6 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <Avatar
                                src={cand.avatarUrl}
                                name={cand.name}
                                accentColor={cand.accentColor}
                                size="md"
                              />
                              <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums dark:text-slate-500">
                                Rank 0{index + 1}
                              </span>
                            </div>

                            <h3 className="font-display mt-4 text-lg font-bold text-slate-950 dark:text-white">
                              {cand.name}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {cand.partyOrRole}
                              {isLeading ? ' · Leading' : ''}
                              {isMine ? ' · Your vote' : ''}
                            </p>

                            <p className="font-display mt-5 text-3xl font-bold text-slate-950 dark:text-white">
                              <AnimatedNumber
                                value={cand.percentage}
                                decimals={1}
                                suffix="%"
                              />
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              <AnimatedNumber value={cand.voteCount} />{' '}
                              {cand.voteCount === 1 ? 'vote' : 'votes'}
                            </p>

                            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{
                                  scaleX: Math.max(
                                    0,
                                    Math.min(1, cand.percentage / 100),
                                  ),
                                }}
                                transition={{
                                  duration: 0.65,
                                  ease: [0.16, 1, 0.3, 1],
                                }}
                                style={{
                                  transformOrigin: 'left',
                                  backgroundColor: cand.accentColor,
                                }}
                                className="h-full w-full rounded-full"
                              />
                            </div>
                          </motion.div>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Personal Receipt Ledger */}
      {user && (
        <section className="mt-14">
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            Your voting receipts
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Every ballot you submit is stored with a unique verification hash.
          </p>

          {voteHistory.length === 0 ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              You have not cast any ballots yet.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Election</th>
                    <th className="px-4 py-3">Selection</th>
                    <th className="px-4 py-3">Receipt</th>
                    <th className="px-4 py-3">Barcode</th>
                    <th className="px-4 py-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {voteHistory.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                        {item.electionTitle}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {item.candidateName}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => copyHash(item.receiptHash)}
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700 hover:text-[#1D4ED8] tabular-nums dark:text-slate-300 dark:hover:text-blue-400"
                        >
                          {item.receiptHash}
                          {copiedId === item.receiptHash ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                      </td>
                      <td className="w-36 px-4 py-2">
                        <AnimatedBarcode
                          value={item.receiptHash}
                          showLabel={false}
                          size="sm"
                        />
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {new Date(item.castAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
