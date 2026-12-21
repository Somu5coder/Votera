import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Loader2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  CitizenshipProfile,
  CitizenshipSubmissionPayload,
} from '../types.ts';
import { AnimatedBarcode } from './AnimatedBarcode.tsx';
import { CitizenshipProofForm } from './CitizenshipProofForm.tsx';

interface LoginViewProps {
  user: User | null;
  citizenship: CitizenshipProfile | null;
  onGoogleLogin: () => Promise<void>;
  onSubmitProof: (payload: CitizenshipSubmissionPayload) => Promise<void>;
  signingIn: boolean;
  error: string | null;
  onContinueAsGuest: () => void;
  totalElections: number;
  totalVotes: number;
}

const HERO_IMAGE = '/src/assets/images/hero_civic_hall_1797615351134.jpg';

const HIGHLIGHTS = [
  'Sign in securely with your Google account',
  'Submit proof of citizenship (one unique ID per account)',
  'Receive a private ballot receipt you can verify anytime',
];

export function LoginView({
  user,
  citizenship,
  onGoogleLogin,
  onSubmitProof,
  signingIn,
  error,
  onContinueAsGuest,
  totalElections,
  totalVotes,
}: LoginViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const needsProof = Boolean(user) && citizenship?.status !== 'verified';
  const stepNumber = !user ? 1 : needsProof ? 2 : 3;

  return (
    <section className="mx-auto flex min-h-[calc(100vh-8.5rem)] max-w-6xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid w-full items-stretch gap-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
        {/* Left Visual Panel */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative min-h-[260px] overflow-hidden bg-slate-900 lg:col-span-5 lg:min-h-[580px]"
        >
          {!imgFailed ? (
            <motion.img
              src={HERO_IMAGE}
              alt="Sunlit modern civic atrium"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              initial={{ scale: 1.06 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-slate-900 via-slate-800 to-[#1D4ED8]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/20" />

          <div className="absolute inset-0 flex flex-col justify-between p-8 text-white">
            <div className="inline-flex w-fit items-center gap-2 text-xs font-medium text-white/90">
              <ShieldCheck className="h-4 w-4 text-blue-300" />
              Verified voter portal
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Every citizen verified. Every vote protected.
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/80">
                Complete a quick two-step sign-in with your account and proof of
                citizenship before entering the voting booth.
              </p>

              <div className="mt-6 flex items-center gap-8 border-t border-white/20 pt-5 text-xs">
                <div>
                  <p className="font-display text-xl font-bold tabular-nums">
                    {totalElections}
                  </p>
                  <p className="text-white/75">Active ballots</p>
                </div>
                <div>
                  <p className="font-display text-xl font-bold tabular-nums">
                    {totalVotes}
                  </p>
                  <p className="text-white/75">Votes recorded</p>
                </div>
              </div>

              <div className="mt-6">
                <AnimatedBarcode
                  value={
                    citizenship?.status === 'verified' && citizenship.documentLast4
                      ? `VOTERA-${citizenship.country || 'VERIFIED'}-${citizenship.documentLast4}`
                      : `VOTERA-PORTAL-${totalElections}-${totalVotes}`
                  }
                  label={
                    citizenship?.status === 'verified' && citizenship.documentLast4
                      ? `VERIFIED PASS · ••••${citizenship.documentLast4}`
                      : 'VERIFIED BALLOT PASS'
                  }
                  tone="inverted"
                  size="md"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right 2-Step Verification Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-7">
          {/* Progress indicator */}
          <div className="mb-6 flex items-center gap-3 text-xs font-medium">
            <span
              className={
                stepNumber >= 1
                  ? 'text-[#1D4ED8] dark:text-blue-400'
                  : 'text-slate-400'
              }
            >
              01. Sign in
            </span>
            <span className="h-px w-8 bg-slate-200 dark:bg-slate-700" />
            <span
              className={
                stepNumber >= 2
                  ? 'text-[#1D4ED8] dark:text-blue-400'
                  : 'text-slate-400 dark:text-slate-500'
              }
            >
              02. Citizenship proof
            </span>
          </div>

          <AnimatePresence mode="wait">
            {!user ? (
              <motion.div
                key="login-step-1"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Welcome to Votera
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Continue with your Google account first, then submit your
                  proof of citizenship to unlock voting access.
                </p>

                <ul className="mt-7 space-y-3 border-y border-slate-100 py-6 dark:border-slate-800">
                  {HIGHLIGHTS.map((item, idx) => (
                    <motion.li
                      key={item}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 + idx * 0.05, duration: 0.26 }}
                      className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                      <span>{item}</span>
                    </motion.li>
                  ))}
                </ul>

                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {error}
                  </motion.p>
                )}

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void onGoogleLogin()}
                  className="mt-7 flex w-full items-center justify-center gap-3 rounded-lg bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing you in...
                    </>
                  ) : (
                    <>
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="currentColor"
                          d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.38-1.48 4.04-5.51 4.04-3.31 0-6.02-2.74-6.02-6.12s2.71-6.12 6.02-6.12c1.89 0 3.15.81 3.87 1.5l2.64-2.55C17.02 2.97 14.81 2 12.17 2 6.75 2 2.35 6.4 2.35 11.75S6.75 21.5 12.17 21.5c5.66 0 9.42-3.98 9.42-9.58 0-.64-.07-1.13-.24-1.82z"
                        />
                      </svg>
                      Continue with Google
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onContinueAsGuest}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Browse elections as guest
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="login-step-2"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
                  Submit proof of citizenship
                </h1>
                <p className="mt-1.5 mb-5 text-sm text-slate-600 dark:text-slate-400">
                  Every signed-in voter submits one valid citizenship document
                  to unlock voting access.
                </p>

                <CitizenshipProofForm
                  defaultName={user.displayName || ''}
                  onSubmit={onSubmitProof}
                  onSkip={onContinueAsGuest}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
