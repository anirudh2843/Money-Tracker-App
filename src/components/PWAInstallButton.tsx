import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install RupeeFlow App"
        title="Install App"
        className="flex h-10 items-center gap-1.5 rounded-xl bg-[#1A73E8] px-3 text-xs font-semibold text-white shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#1565C0] active:translate-y-0 whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install on iOS"
          title="Install App"
          className="flex h-10 items-center gap-1.5 rounded-xl border border-blue-100 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              className="w-full max-w-sm rounded-3xl border border-blue-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#131C31]"
            >
              <h3 id="ios-install-title" className="text-base font-bold text-slate-900 dark:text-white">
                Install RupeeFlow on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[42px] w-full rounded-xl bg-[#1A73E8] py-2 text-sm font-semibold text-white hover:bg-[#1565C0]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
