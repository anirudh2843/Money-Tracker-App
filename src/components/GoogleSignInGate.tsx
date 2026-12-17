import { ArrowDownLeft, FileSpreadsheet, Moon, PieChart, ShieldCheck, Sun } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface GoogleSignInGateProps {
  isCheckingAuth: boolean;
  isSigningIn: boolean;
  notice: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignIn: () => void;
}

export function GoogleSignInGate({
  isCheckingAuth,
  isSigningIn,
  notice,
  theme,
  onToggleTheme,
  onSignIn,
}: GoogleSignInGateProps) {
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#EBF4FF] px-4 text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
        <div
          className="h-9 w-9 animate-spin rounded-full border-3 border-blue-200 border-t-[#1A73E8] dark:border-slate-800 dark:border-t-blue-400"
          role="status"
          aria-label="Checking Google sign-in status"
        />
        <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-400">
          Checking session...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EBF4FF] via-[#F2F7FF] to-[#FFFDF2] text-slate-900 dark:from-[#0B1120] dark:via-[#0B1120] dark:to-[#0F172A] dark:text-slate-100">
      <header className="border-b border-blue-100/90 bg-white/75 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1120]/90">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span
              className="grid h-7 w-7 grid-cols-2 gap-0.5 overflow-hidden rounded-lg bg-slate-900 p-1 shadow-xs dark:bg-slate-800"
              aria-hidden="true"
            >
              <span className="rounded-[2px] bg-[#1A73E8]" />
              <span className="rounded-[2px] bg-[#00A859]" />
              <span className="rounded-[2px] bg-[#5F259F]" />
              <span className="rounded-[2px] bg-[#F97316]" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              RupeeFlow
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-100 bg-white text-slate-600 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col items-start px-4 py-12 sm:px-6 sm:py-16">
        <div className="w-full rounded-3xl border border-blue-100/90 bg-white/95 p-6 shadow-[0_10px_30px_-10px_rgba(37,99,235,0.12)] sm:p-10 dark:border-slate-800 dark:bg-[#131C31]">
          <div className="flex items-center gap-2.5" aria-hidden="true">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#00A859] text-white shadow-md shadow-emerald-500/20">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1A73E8] text-white shadow-md shadow-blue-500/20">
              <ArrowDownLeft className="h-5 w-5" />
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5F259F] text-white shadow-md shadow-purple-600/20">
              <PieChart className="h-5 w-5" />
            </span>
          </div>

          <h1 className="mt-7 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Track daily spending and export anytime
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Connect your Google account to save expenses and income directly to Google Sheets,
            download monthly or custom reports in Totals, and inspect friendly spending charts.
          </p>

          <div className="mt-8">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </div>
            </button>

            {notice && (
              <p className="mt-3 text-sm font-medium text-rose-600 dark:text-rose-400" role="alert">
                {notice}
              </p>
            )}
          </div>

          <div className="mt-10 grid w-full grid-cols-1 gap-6 border-t border-blue-100/80 pt-7 sm:grid-cols-2 dark:border-slate-800/80">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Monthly & Custom Export
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Download spreadsheet reports or save directly to Google Sheets right from your Totals view.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#00A859]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Confirm before changes
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  RupeeFlow always asks for your confirmation before writing or updating rows in your
                  Google Sheet.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
