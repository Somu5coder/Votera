/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import {
  auth,
  authFetch,
  logOut,
  optionalAuthFetch,
  signInWithGoogle,
} from './lib/firebase.ts';
import type {
  CitizenshipProfile,
  CitizenshipSubmissionPayload,
  CreateElectionPayload,
  ElectionSummary,
  UserVoteHistoryItem,
  VoteReceipt,
} from './types.ts';
import { Navbar, type NavTab } from './components/Navbar.tsx';
import { BallotsView } from './components/BallotsView.tsx';
import { ResultsView } from './components/ResultsView.tsx';
import { ManageView } from './components/ManageView.tsx';
import { LoginView } from './components/LoginView.tsx';
import { BallotCelebrationModal } from './components/BallotCelebrationModal.tsx';
import {
  VoterAccessDrawer,
  type DrawerMode,
} from './components/VoterAccessDrawer.tsx';
import { SignInModal } from './components/SignInModal.tsx';

function readInitialDark(): boolean {
  try {
    const saved = localStorage.getItem('votera-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('ballots');
  const [isDark, setIsDark] = useState<boolean>(readInitialDark);
  const [user, setUser] = useState<User | null>(null);
  const [citizenship, setCitizenship] = useState<CitizenshipProfile | null>(
    null,
  );
  const [authLoading, setAuthLoading] = useState(true);

  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [selectedElectionId, setSelectedElectionId] = useState<number | null>(
    null,
  );
  const [loadingElections, setLoadingElections] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [electionsError, setElectionsError] = useState<string | null>(null);

  const [voteHistory, setVoteHistory] = useState<UserVoteHistoryItem[]>([]);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<VoteReceipt | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>('profile');
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('votera-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [isDark]);

  const loadElections = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    }
    try {
      const res = await optionalAuthFetch('/api/elections');
      const data = (await res.json()) as {
        elections?: ElectionSummary[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not load elections.');
      }
      const rows = data.elections ?? [];
      setElections(rows);
      setElectionsError(null);
      setSelectedElectionId((prev) => {
        if (prev && rows.some((r) => r.id === prev)) return prev;
        return rows[0]?.id ?? null;
      });
    } catch (error: unknown) {
      setElectionsError(
        error instanceof Error
          ? error.message
          : 'Could not connect to the voting server.',
      );
    } finally {
      setLoadingElections(false);
      setRefreshing(false);
    }
  }, []);

  const loadVoteHistory = useCallback(async () => {
    try {
      const res = await authFetch('/api/my-votes');
      if (!res.ok) return;
      const data = (await res.json()) as { history?: UserVoteHistoryItem[] };
      setVoteHistory(data.history ?? []);
    } catch {
      // Non-critical secondary view
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        setLoginError(null);
        try {
          const syncRes = await authFetch('/api/auth/sync', { method: 'POST' });
          if (syncRes.ok) {
            const syncData = (await syncRes.json()) as {
              citizenship?: CitizenshipProfile;
            };
            const profile = syncData.citizenship ?? null;
            setCitizenship(profile);
            if (profile?.status === 'verified') {
              setActiveTab((prev) => (prev === 'login' ? 'ballots' : prev));
            } else {
              // Guide newly signed-in users directly to Step 2: Citizenship proof
              setActiveTab('login');
            }
          }
        } catch {
          // Will surface cleanly if user attempts a protected write
        }
        await Promise.all([loadElections(false), loadVoteHistory()]);
      } else {
        setCitizenship(null);
        setVoteHistory([]);
        await loadElections(false);
      }
    });
    return () => unsubscribe();
  }, [loadElections, loadVoteHistory]);

  const openSignInPrompt = () => {
    setBannerNotice(null);
    setLoginError(null);
    setSignInModalOpen(true);
  };

  const openLoginPage = () => {
    setBannerNotice(null);
    setLoginError(null);
    setActiveTab('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmSignIn = async () => {
    setSigningIn(true);
    setBannerNotice(null);
    setLoginError(null);
    try {
      await signInWithGoogle();
      setSignInModalOpen(false);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Sign-in was cancelled.';
      if (!message.toLowerCase().includes('closed-by-user')) {
        const friendly =
          'Unable to complete Google sign-in. Please try again.';
        setBannerNotice(friendly);
        setLoginError(friendly);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmitCitizenship = async (
    payload: CitizenshipSubmissionPayload,
  ) => {
    const res = await authFetch('/api/citizenship/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      citizenship?: CitizenshipProfile;
      error?: string;
    };
    if (!res.ok || !data.citizenship) {
      throw new Error(data.error || 'Could not save citizenship proof.');
    }
    setCitizenship(data.citizenship);
    setBannerNotice('Proof of citizenship verified. You can now cast ballots.');
    setActiveTab('ballots');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    try {
      await logOut();
      setCitizenship(null);
      setBannerNotice(null);
    } catch {
      setBannerNotice('Could not sign out right now.');
    }
  };

  const handleCastVote = async (electionId: number, candidateId: number) => {
    setSubmittingVote(true);
    try {
      const res = await authFetch(`/api/elections/${electionId}/vote`, {
        method: 'POST',
        body: JSON.stringify({ candidateId }),
      });
      const data = (await res.json()) as {
        receipt?: VoteReceipt;
        error?: string;
      };
      if (res.status === 403) {
        setActiveTab('login');
        throw new Error(
          data.error || 'Please submit your proof of citizenship before voting.',
        );
      }
      if (!res.ok || !data.receipt) {
        throw new Error(data.error || 'Could not record your vote.');
      }
      setActiveReceipt(data.receipt);
      await Promise.all([loadElections(false), loadVoteHistory()]);
    } finally {
      setSubmittingVote(false);
    }
  };

  const handleCreateElection = async (payload: CreateElectionPayload) => {
    const res = await authFetch('/api/elections', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      election?: { id: number };
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Could not create election.');
    }
    await loadElections(false);
    if (data.election?.id) {
      setSelectedElectionId(data.election.id);
    }
  };

  const handleToggleStatus = async (
    electionId: number,
    status: 'open' | 'closed',
  ) => {
    const res = await authFetch(`/api/elections/${electionId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setBannerNotice(data.error || 'Could not update election status.');
      return;
    }
    await loadElections(false);
  };

  const handleDeleteElection = async (electionId: number) => {
    const res = await authFetch(`/api/elections/${electionId}`, {
      method: 'DELETE',
    });
    if (!res.ok && res.status !== 204) {
      const data = (await res.json()) as { error?: string };
      setBannerNotice(data.error || 'Could not delete election.');
      return;
    }
    await loadElections(false);
  };

  const handleGoToResults = (electionId: number) => {
    setSelectedElectionId(electionId);
    setActiveTab('results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToBallots = (electionId: number) => {
    setSelectedElectionId(electionId);
    setActiveTab('ballots');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDrawer = (mode: DrawerMode) => {
    setDrawerMode(mode);
    setDrawerOpen(true);
  };

  const totalVotesAll = elections.reduce((sum, el) => sum + el.totalVotes, 0);
  const isVerifiedNotice =
    bannerNotice?.toLowerCase().includes('verified') ?? false;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-[#F5F6F8] text-[#0F172A] transition-colors duration-200 dark:bg-[#0B1120] dark:text-slate-100">
        <Navbar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setBannerNotice(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          user={user}
          authLoading={authLoading}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onOpenLogin={openLoginPage}
          onSignOut={handleSignOut}
          onOpenProfile={() => openDrawer('profile')}
          onOpenVerify={() => openDrawer('verify')}
        />

        <AnimatePresence>
          {bannerNotice && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className={`border-b px-4 py-2.5 text-center text-sm ${
                isVerifiedNotice
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200'
              }`}
            >
              <span>{bannerNotice}</span>
              <button
                type="button"
                onClick={() => setBannerNotice(null)}
                className="ml-4 font-medium underline hover:no-underline"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'login' && (
                <LoginView
                  user={user}
                  citizenship={citizenship}
                  onGoogleLogin={handleConfirmSignIn}
                  onSubmitProof={handleSubmitCitizenship}
                  signingIn={signingIn}
                  error={loginError}
                  onContinueAsGuest={() => setActiveTab('ballots')}
                  totalElections={
                    elections.filter((e) => e.status === 'open').length
                  }
                  totalVotes={totalVotesAll}
                />
              )}

              {activeTab === 'ballots' && (
                <BallotsView
                  elections={elections}
                  loading={loadingElections}
                  error={electionsError}
                  selectedElectionId={selectedElectionId}
                  onSelectElection={setSelectedElectionId}
                  user={user}
                  citizenship={citizenship}
                  onSignIn={openSignInPrompt}
                  onOpenCitizenship={openLoginPage}
                  onCastVote={handleCastVote}
                  submittingVote={submittingVote}
                  onGoToResults={handleGoToResults}
                  onOpenVerify={() => openDrawer('verify')}
                />
              )}

              {activeTab === 'results' && (
                <ResultsView
                  elections={elections}
                  selectedElectionId={selectedElectionId}
                  onSelectElection={setSelectedElectionId}
                  onRefresh={() => loadElections(true)}
                  refreshing={refreshing}
                  user={user}
                  voteHistory={voteHistory}
                  onGoToBallots={handleGoToBallots}
                  onOpenVerify={() => openDrawer('verify')}
                />
              )}

              {activeTab === 'manage' && (
                <ManageView
                  elections={elections}
                  user={user}
                  onSignIn={openSignInPrompt}
                  onCreateElection={handleCreateElection}
                  onToggleStatus={handleToggleStatus}
                  onDeleteElection={handleDeleteElection}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="border-t border-slate-200 bg-white transition-colors duration-200 dark:border-slate-800 dark:bg-[#0B1120]">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} Votera. Verified online elections.</p>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveTab('ballots')}
                className="hover:text-slate-900 dark:hover:text-white"
              >
                Ballots
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('results')}
                className="hover:text-slate-900 dark:hover:text-white"
              >
                Results
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('manage')}
                className="hover:text-slate-900 dark:hover:text-white"
              >
                Manage
              </button>
              <button
                type="button"
                onClick={() => openDrawer('verify')}
                className="hover:text-slate-900 dark:hover:text-white"
              >
                Verify receipt
              </button>
            </div>
          </div>
        </footer>

        <BallotCelebrationModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
          onViewResults={() => {
            if (activeReceipt) {
              setSelectedElectionId(activeReceipt.electionId);
            }
            setActiveTab('results');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <VoterAccessDrawer
          open={drawerOpen}
          initialMode={drawerMode}
          onClose={() => setDrawerOpen(false)}
          user={user}
          citizenship={citizenship}
          elections={elections}
          voteHistory={voteHistory}
          onSignIn={openLoginPage}
          onOpenCitizenship={openLoginPage}
          onSignOut={handleSignOut}
          onGoToResults={handleGoToResults}
        />

        <SignInModal
          open={signInModalOpen}
          onClose={() => setSignInModalOpen(false)}
          onConfirmSignIn={handleConfirmSignIn}
          signingIn={signingIn}
        />
      </div>
    </MotionConfig>
  );
}
