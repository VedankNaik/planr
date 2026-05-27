import { useEffect, useState } from "react";

/**
 * OfflineBanner — displays a fixed banner at the bottom of the screen when
 * the browser detects no network connection. Listens to the native
 * `online`/`offline` window events and initialises from `navigator.onLine`.
 *
 * TanStack DB + ElectricSQL offline note:
 * Mutations made while offline are queued locally in TanStack DB (backed by
 * IndexedDB) and replayed automatically once the Electric SSE stream
 * reconnects. No manual reconciliation is needed — Electric handles it.
 */
export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState<boolean>(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-center gap-2 bg-slate-900 px-4 py-2.5 text-sm font-medium text-amber-400 shadow-lg"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        className="size-4 shrink-0"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
          clipRule="evenodd"
        />
      </svg>
      <span>You&apos;re offline — changes will sync when reconnected</span>
    </div>
  );
}
