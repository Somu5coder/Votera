import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  LogOut,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  CitizenshipProfile,
  ElectionSummary,
  UserVoteHistoryItem,
  VerifiedReceiptLookup,
} from '../types.ts';
import { AnimatedBarcode } from './AnimatedBarcode.tsx';
import { AnimatedNumber } from './AnimatedNumber.tsx';

export type DrawerMode = 'profile' | 'verify';

const DOC_LABELS: Record<string, string> = {
  national_id: 'National ID',
  passport: 'Passport',
  voter_id: 'Voter ID',
  drivers_license: "Driver's License",
};

interface VoterAccessDrawerProps {
  open: boolean;
  initialMode: DrawerMode;
  onClose: () => void;
  user: User | null;
  citizenship: CitizenshipProfile | null;
  elections: ElectionSummary[];
  voteHistory: UserVoteHistoryItem[];
  onSignIn: () => void;
  onOpenCitizenship: () => void;
  onSignOut: () => void;
  onGoToResults: (electionId: number) => void;
}

export function VoterAccessDrawer({
  open,
  initialMode,
  onClose,
  user,
  citizenship,
  elections,
  voteHistory,
  onSignIn,
  onOpenCitizenship,
  onSignOut,
  onGoToResults,
}: VoterAccessDrawerProps) {
  const [mode, setMode] = useState<DrawerMode>(initialMode);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const [queryHash, setQueryHash] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedReceipt, setVerifiedReceipt] =
    useState<VerifiedReceiptLookup | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const createdCount = elections.filter((el) => el.isOwner).length;
  const votedCount = voteHistory.length;
  const participationPct =
    elections.length > 0
      ? Math.round((votedCount / elections.length) * 100)
      : 0;

  const displayName =
    user?.displayName || user?.email?.split('@')[0] || 'Voter';

  const handleCopy = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setTimeout(() => setCopiedHash(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleVerify = async (e: React.FormEvent, overrideHash?: string) => {
    e.preventDefault();
    const target = (overrideHash ?? queryHash).trim().toUpperCase();
    setVerifyError(null);
    setVerifiedReceipt(null);

    if (!target) {
      setVerifyError('Paste a confirmation receipt hash to check.');
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(target)}`);
      const data = (await res.json()) as {
        receipt?: VerifiedReceiptLookup;
        error?: string;
      };
      if (!res.ok || !data.receipt) {
        throw new Error(
          data.error || 'No recorded ballot matched that receipt.',
        );
      }
      setVerifiedReceipt(data.receipt);
    } catch (err: unknown) {
      setVerifyError(
        err instanceof Error ? err.message : 'Unable to verify receipt.',
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="access-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Voter access panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <h2 className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                Voter access
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Segmented Mode Tabs */}
            <div className="border-b border-slate-100 px-6 py-3 dark:border-slate-800">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(
                  [
                    { id: 'profile', label: 'My account' },
                    { id: 'verify', label: 'Verify receipt' },
                  ] as Array<{ id: DrawerMode; label: string }>
                ).map((tab) => {
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMode(tab.id)}
                      className={`relative flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'text-slate-950 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="drawer-mode-tab"
                          transition={{
                            type: 'spring',
                            stiffness: 460,
                            damping: 34,
                          }}
                          className="absolute inset-0 rounded-md bg-white shadow-sm dark:bg-slate-700"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <AnimatePresence mode="wait">
                {mode === 'profile' ? (
                  <motion.div
                    key="drawer-profile"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                  >
                    {!user ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-800/50">
                        <ShieldCheck className="h-7 w-7 text-[#1D4ED8] dark:text-blue-400" />
                        <h3 className="font-display mt-3 text-lg font-bold text-slate-950 dark:text-white">
                          Log in to unlock full access
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                          Verify your account with Google to cast ballots, save
                          confirmation receipts, and create or manage your own
                          elections.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSignIn();
                          }}
                          className="mt-5 w-full rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          Log in with Google
                        </button>
                      </div>
                    ) : (
                      <div>
                        {/* Profile Row */}
                        <div className="flex items-center gap-3.5">
                          {user.photoURL ? (
                            <img
                              src={user.photoURL}
                              alt={displayName}
                              referrerPolicy="no-referrer"
                              className="h-12 w-12 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                            />
                          ) : (
                            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1D4ED8] font-display text-lg font-bold text-white">
                              {displayName.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-display text-base font-bold text-slate-950 dark:text-white">
                              {displayName}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {user.email}
                            </p>
                          </div>
                        </div>

                        {/* Citizenship Verification Status */}
                        <div
                          className={`mt-5 rounded-xl border p-4 ${
                            citizenship?.status === 'verified'
                              ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/35'
                              : 'border-amber-200 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/35'
                          }`}
                        >
                          {citizenship?.status === 'verified' ? (
                            <div className="flex items-start gap-2.5">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                              <div className="min-w-0 text-xs">
                                <p className="font-semibold text-emerald-950 dark:text-emerald-200">
                                  Citizenship proof verified
                                </p>
                                <p className="mt-0.5 text-emerald-800 dark:text-emerald-300/90">
                                  {citizenship.country} ·{' '}
                                  {citizenship.documentType
                                    ? DOC_LABELS[citizenship.documentType]
                                    : 'ID'}{' '}
                                  <span className="font-mono">
                                    ••••{citizenship.documentLast4}
                                  </span>
                                </p>
                                {citizenship.proofFileName && (
                                  <p className="mt-0.5 truncate text-emerald-700/80 dark:text-emerald-400/80">
                                    File: {citizenship.proofFileName}
                                  </p>
                                )}
                                <div className="mt-3">
                                  <AnimatedBarcode
                                    value={`${citizenship.country || 'VOTERA'}-${citizenship.documentLast4 || '0000'}`}
                                    label={`ID ••••${citizenship.documentLast4 || '0000'}`}
                                    tone="emerald"
                                    size="sm"
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <p className="text-xs font-semibold text-amber-950 dark:text-amber-200">
                                Citizenship proof required to vote
                              </p>
                              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300/90">
                                Submit your ID document once to verify voter
                                eligibility.
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenCitizenship();
                                }}
                                className="mt-3 rounded-lg bg-amber-800 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-amber-900 dark:bg-amber-600 dark:hover:bg-amber-500"
                              >
                                Submit proof now
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Participation Metrics */}
                        <div className="mt-6 grid grid-cols-3 gap-4 border-y border-slate-200 py-4 dark:border-slate-800">
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Voted
                            </p>
                            <p className="font-display mt-0.5 text-xl font-bold text-slate-950 dark:text-white">
                              <AnimatedNumber value={votedCount} />
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Created
                            </p>
                            <p className="font-display mt-0.5 text-xl font-bold text-slate-950 dark:text-white">
                              <AnimatedNumber value={createdCount} />
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Turnout
                            </p>
                            <p className="font-display mt-0.5 text-xl font-bold text-slate-950 dark:text-white">
                              <AnimatedNumber
                                value={participationPct}
                                suffix="%"
                              />
                            </p>
                          </div>
                        </div>

                        {/* Participation Bar */}
                        <div className="mt-4">
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>Your participation across active polls</span>
                            <span className="tabular-nums">
                              {votedCount}/{elections.length}
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{
                                scaleX: Math.max(
                                  0,
                                  Math.min(1, participationPct / 100),
                                ),
                              }}
                              transition={{
                                duration: 0.65,
                                ease: [0.16, 1, 0.3, 1],
                              }}
                              style={{ transformOrigin: 'left' }}
                              className="h-full w-full rounded-full bg-[#1D4ED8] dark:bg-blue-500"
                            />
                          </div>
                        </div>

                        {/* History */}
                        <div className="mt-7">
                          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Saved receipts
                          </h3>
                          {voteHistory.length === 0 ? (
                            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                              You have not cast a ballot yet.
                            </p>
                          ) : (
                            <div className="mt-3 divide-y divide-slate-100 border-y border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                              {voteHistory.map((item) => (
                                <div key={item.id} className="py-3.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                        {item.electionTitle}
                                      </p>
                                      <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {item.candidateName}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onClose();
                                        onGoToResults(item.electionId);
                                      }}
                                      className="shrink-0 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] dark:text-blue-400 dark:hover:text-blue-300"
                                    >
                                      Results
                                    </button>
                                  </div>
                                  <div className="mt-2 flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopy(item.receiptHash)
                                      }
                                      className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-600 hover:text-[#1D4ED8] tabular-nums dark:text-slate-300 dark:hover:text-blue-400"
                                    >
                                      {item.receiptHash}
                                      {copiedHash === item.receiptHash ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                      ) : (
                                        <Copy className="h-3.5 w-3.5 text-slate-400" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        setQueryHash(item.receiptHash);
                                        setMode('verify');
                                        void handleVerify(e, item.receiptHash);
                                      }}
                                      className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                                    >
                                      Verify
                                    </button>
                                  </div>
                                  <div className="mt-2.5">
                                    <AnimatedBarcode
                                      value={item.receiptHash}
                                      showLabel={false}
                                      size="sm"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="drawer-verify"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                  >
                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      Verify a ballot receipt
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      Paste any confirmation code to confirm a vote is recorded
                      in the tally. Voter identity stays private.
                    </p>

                    <form onSubmit={handleVerify} className="mt-5">
                      <label
                        htmlFor="receipt-hash-input"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Receipt hash
                      </label>
                      <div className="mt-1.5 flex gap-2">
                        <div className="relative flex-1">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            id="receipt-hash-input"
                            type="text"
                            value={queryHash}
                            onChange={(e) =>
                              setQueryHash(e.target.value.toUpperCase())
                            }
                            placeholder="VT-XXXXXX-XXXXXX-XXXXXX"
                            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={verifying}
                          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          {verifying ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            'Check'
                          )}
                        </button>
                      </div>
                    </form>

                    {verifyError && (
                      <motion.p
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        {verifyError}
                      </motion.p>
                    )}

                    <AnimatePresence>
                      {verifiedReceipt && (
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{
                            type: 'spring',
                            stiffness: 360,
                            damping: 28,
                          }}
                          className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-800/70 dark:bg-emerald-950/40"
                        >
                          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="h-5 w-5 shrink-0" />
                            <p className="text-sm font-semibold">
                              Valid ballot confirmed
                            </p>
                          </div>

                          <dl className="mt-4 space-y-2.5 text-xs">
                            <div>
                              <dt className="text-emerald-700/80 dark:text-emerald-400/80">
                                Election
                              </dt>
                              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                                {verifiedReceipt.electionTitle}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-emerald-700/80 dark:text-emerald-400/80">
                                Recorded for
                              </dt>
                              <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                                {verifiedReceipt.candidateName} ·{' '}
                                {verifiedReceipt.partyOrRole}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-emerald-700/80 dark:text-emerald-400/80">
                                Timestamp
                              </dt>
                              <dd className="mt-0.5 font-mono text-slate-800 tabular-nums dark:text-slate-200">
                                {new Date(
                                  verifiedReceipt.castAt,
                                ).toLocaleString()}
                              </dd>
                            </div>
                          </dl>

                          <div className="mt-4">
                            <AnimatedBarcode
                              value={verifiedReceipt.receiptHash}
                              label={verifiedReceipt.receiptHash}
                              tone="emerald"
                              size="md"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onGoToResults(verifiedReceipt.electionId);
                            }}
                            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 hover:underline dark:text-emerald-300"
                          >
                            View election results
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer */}
            {user && (
              <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <LogOut className="h-4 w-4 text-slate-400" />
                  Sign out
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
