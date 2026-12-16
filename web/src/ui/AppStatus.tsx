import { useEffect, useState } from 'react';
import { onlineManager, useIsFetching, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, WifiOff } from 'lucide-react';
import { AnimatedIcon } from './AnimatedIcon';

/**
 * Release and connection state for the app shell. Every app is used from a phone's Home Screen, where there is no
 * reload button and no address bar, so the header's Refresh button does three jobs:
 * - normally it refetches what is on screen in place, spinning while anything loads;
 * - when a newer release is deployed it shows a dot and reloads the page to pick it up;
 * - while the connection is lost it shows a crossed-out wifi icon, and the note under the header says so.
 * No caching service worker: the build writes /version.json (vite-version.ts) and index.html is served no-cache,
 * which is all an update needs. A service worker that caches the app makes iOS keep serving old releases. A push
 * service worker is fine: it has no fetch handler (references/system.md, Push notifications).
 */

declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;
export const APP_VERSION = __APP_VERSION__;
export const APP_BUILD = __APP_BUILD__;
const EVERY = 10 * 60_000;

async function deployedBuild(): Promise<string | null> {
  try {
    const res = await fetch('/version.json', { cache: 'no-store' });
    return res.ok ? (((await res.json()) as { build?: string }).build ?? null) : null;
  } catch {
    return null;
  }
}

/** True once the server has a different build from the one running. Checked on coming back into view and every 10 minutes. */
export function useUpdateAvailable(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const b = await deployedBuild();
      if (live && b && b !== APP_BUILD) setReady(true);
    };
    void check();
    const timer = setInterval(check, EVERY);
    document.addEventListener('visibilitychange', check);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return ready;
}

/** Whether the browser has a connection. TanStack Query pauses requests while offline and refetches when it is back. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(onlineManager.isOnline());
  useEffect(() => onlineManager.subscribe(setOnline), []);
  return online;
}

/** 'Product v0.3.0', with the build time as its tooltip: for the sidebar footer, so people can say which release they are on. */
export function ReleaseLabel({ product }: { product: string }) {
  const built = new Date(APP_BUILD).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  return <div className="app-ver" title={`Built ${built}`}>{product} v{APP_VERSION}</div>;
}

/** The header's Refresh button: refetch in place, load a new release (dot), or show that the connection is lost. */
export function RefreshButton() {
  const qc = useQueryClient();
  const update = useUpdateAvailable();
  const online = useOnline();
  const busy = useIsFetching() > 0;
  const label = !online ? 'No connection. Tap to try again' : update ? 'A new version is available. Tap to update' : 'Refresh';
  const go = () => {
    if (online && update) window.location.reload();
    else void qc.refetchQueries({ type: 'active' });
  };
  return (
    <button className="iconbtn refresh" onClick={go} aria-label={label} title={label}>
      {online ? <AnimatedIcon icon={RefreshCw} animation="spin" active={busy} /> : <AnimatedIcon icon={WifiOff} />}
      {online && update && <span className="upd-dot" aria-hidden="true" />}
    </button>
  );
}

/** A note under the header while offline, and a short "Back online" once the connection returns. */
export function ConnectionNote() {
  const online = useOnline();
  const [back, setBack] = useState(false);
  const [wasOff, setWasOff] = useState(!online);
  useEffect(() => {
    if (!online) {
      setWasOff(true);
      return;
    }
    if (!wasOff) return;
    setWasOff(false);
    setBack(true);
    const t = setTimeout(() => setBack(false), 3000);
    return () => clearTimeout(t);
  }, [online, wasOff]);
  if (online && !back) return null;
  return (
    <div className={`conn-note${online ? ' ok' : ''}`} role="status">
      {online ? 'Back online. Bringing what is on screen up to date.' : "No connection. What's on screen may be out of date, and changes won't save until the connection is back."}
    </div>
  );
}
