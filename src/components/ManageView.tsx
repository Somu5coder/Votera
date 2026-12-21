import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { User } from 'firebase/auth';
import type { CreateElectionPayload, ElectionSummary } from '../types.ts';

interface ManageViewProps {
  elections: ElectionSummary[];
  user: User | null;
  onSignIn: () => void;
  onCreateElection: (payload: CreateElectionPayload) => Promise<void>;
  onToggleStatus: (electionId: number, status: 'open' | 'closed') => Promise<void>;
  onDeleteElection: (electionId: number) => Promise<void>;
}

const ACCENT_PALETTE = [
  '#1D4ED8',
  '#0F766E',
  '#4338CA',
  '#B45309',
  '#BE123C',
  '#0369A1',
];

function getDefaultEndDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

export function ManageView({
  elections,
  user,
  onSignIn,
  onCreateElection,
  onToggleStatus,
  onDeleteElection,
}: ManageViewProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Community');
  const [description, setDescription] = useState('');
  const [endsAt, setEndsAt] = useState(getDefaultEndDate);
  const [candidates, setCandidates] = useState([
    {
      name: '',
      partyOrRole: '',
      manifesto: '',
      accentColor: ACCENT_PALETTE[0],
    },
    {
      name: '',
      partyOrRole: '',
      manifesto: '',
      accentColor: ACCENT_PALETTE[1],
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const addCandidateRow = () => {
    if (candidates.length >= 8) return;
    setCandidates((prev) => [
      ...prev,
      {
        name: '',
        partyOrRole: '',
        manifesto: '',
        accentColor: ACCENT_PALETTE[prev.length % ACCENT_PALETTE.length],
      },
    ]);
  };

  const removeCandidateRow = (index: number) => {
    if (candidates.length <= 2) return;
    setCandidates((prev) => prev.filter((_, i) => i !== index));
  };

  const updateCandidate = (
    index: number,
    field: 'name' | 'partyOrRole' | 'manifesto' | 'accentColor',
    value: string,
  ) => {
    setCandidates((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!user) {
      onSignIn();
      return;
    }

    const filledCandidates = candidates.filter(
      (c) => c.name.trim().length >= 2,
    );
    if (title.trim().length < 4) {
      setFormError('Enter an election title of at least 4 characters.');
      return;
    }
    if (description.trim().length < 8) {
      setFormError('Enter a short description of at least 8 characters.');
      return;
    }
    if (filledCandidates.length < 2) {
      setFormError('Add at least two candidates or ballot choices.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateElection({
        title: title.trim(),
        category: category.trim() || 'Community',
        description: description.trim(),
        endsAt: new Date(`${endsAt}T23:59:59Z`).toISOString(),
        candidates: filledCandidates.map((c) => ({
          name: c.name.trim(),
          partyOrRole: c.partyOrRole.trim() || 'Candidate',
          manifesto: c.manifesto.trim() || 'No statement provided yet.',
          accentColor: c.accentColor,
        })),
      });
      setTitle('');
      setDescription('');
      setCandidates([
        { name: '', partyOrRole: '', manifesto: '', accentColor: ACCENT_PALETTE[0] },
        { name: '', partyOrRole: '', manifesto: '', accentColor: ACCENT_PALETTE[1] },
      ]);
      setFormSuccess('Election created and opened for voting.');
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Could not create election.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (el: ElectionSummary) => {
    setBusyId(el.id);
    try {
      await onToggleStatus(el.id, el.status === 'open' ? 'closed' : 'open');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (electionId: number) => {
    setBusyId(electionId);
    try {
      await onDeleteElection(electionId);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-500';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
          Manage elections
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Launch a new ballot with custom candidates and control voting status
          for elections you create.
        </p>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Create Election Form */}
        <div className="lg:col-span-7">
          {!user ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
              <Lock className="h-6 w-6 text-slate-400 dark:text-slate-500" />
              <h2 className="font-display mt-4 text-xl font-bold text-slate-950 dark:text-white">
                Log in to create elections
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Anyone with a verified Google account can launch a live poll,
                add candidate profiles, and close voting when the deadline
                arrives.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="mt-6 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Log in with Google
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleCreate}
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:p-8"
            >
              <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                Create a new election
              </h2>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="election-title"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Election title
                  </label>
                  <input
                    id="election-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Design Review Board Chair"
                    className={`mt-1.5 ${inputClass}`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="election-category"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Category
                  </label>
                  <input
                    id="election-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Civic, Campus, Club..."
                    className={`mt-1.5 ${inputClass}`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="election-ends"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Closing date
                  </label>
                  <input
                    id="election-ends"
                    type="date"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className={`mt-1.5 ${inputClass}`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="election-desc"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Description
                  </label>
                  <textarea
                    id="election-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Explain what voters are deciding on."
                    className={`mt-1.5 ${inputClass}`}
                  />
                </div>
              </div>

              <div className="mt-7 border-t border-slate-100 pt-6 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Candidates ({candidates.length})
                  </h3>
                  <button
                    type="button"
                    onClick={addCandidateRow}
                    disabled={candidates.length >= 8}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] disabled:opacity-40 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add choice
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  <AnimatePresence initial={false}>
                    {candidates.map((cand, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden border-b border-slate-100 pb-4 last:border-b-0 last:pb-0 dark:border-slate-800"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-slate-400 tabular-nums dark:text-slate-500">
                              0{index + 1}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {ACCENT_PALETTE.slice(0, 4).map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  aria-label={`Set color ${color}`}
                                  onClick={() =>
                                    updateCandidate(index, 'accentColor', color)
                                  }
                                  style={{ backgroundColor: color }}
                                  className={`h-4 w-4 rounded-full transition-transform ${
                                    cand.accentColor === color
                                      ? 'scale-110 ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900'
                                      : 'opacity-50 hover:opacity-90'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>

                          {candidates.length > 2 && (
                            <button
                              type="button"
                              onClick={() => removeCandidateRow(index)}
                              className="text-xs text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            value={cand.name}
                            onChange={(e) =>
                              updateCandidate(index, 'name', e.target.value)
                            }
                            placeholder="Candidate or option name"
                            className={inputClass}
                          />
                          <input
                            type="text"
                            value={cand.partyOrRole}
                            onChange={(e) =>
                              updateCandidate(index, 'partyOrRole', e.target.value)
                            }
                            placeholder="Role or affiliation"
                            className={inputClass}
                          />
                          <input
                            type="text"
                            value={cand.manifesto}
                            onChange={(e) =>
                              updateCandidate(index, 'manifesto', e.target.value)
                            }
                            placeholder="Short platform summary"
                            className={`${inputClass} sm:col-span-2`}
                          />
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>

              {formError && (
                <p className="mt-4 text-sm font-medium text-red-700 dark:text-red-400">
                  {formError}
                </p>
              )}
              {formSuccess && (
                <p className="mt-4 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  {formSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 sm:w-auto"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Launch election
              </button>
            </form>
          )}
        </div>

        {/* Existing Elections Directory */}
        <div className="lg:col-span-5">
          <h2 className="font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            All elections
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Elections you created show open, close, and delete controls.
          </p>

          <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {elections.map((el) => (
              <div key={el.id} className="py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-950 dark:text-white">
                      {el.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {el.status === 'open' ? 'Open' : 'Closed'} ·{' '}
                      {el.candidates.length} candidates · {el.totalVotes}{' '}
                      {el.totalVotes === 1 ? 'vote' : 'votes'}
                    </p>
                  </div>
                </div>

                {el.isOwner && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === el.id}
                      onClick={() => handleToggle(el)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {el.status === 'open' ? 'Close voting' : 'Reopen voting'}
                    </button>

                    {confirmDeleteId === el.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === el.id}
                          onClick={() => handleDelete(el.id)}
                          className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(el.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
