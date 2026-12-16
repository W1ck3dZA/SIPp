// Theme choice: system, light or dark. "system" removes data-theme so the prefers-color-scheme block applies.
// The sun button in the header cycles system -> light -> dark and the choice is remembered per browser.
export type ThemeChoice = 'system' | 'light' | 'dark';
const KEY = 'theme';

export function getTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system'; // storage can be blocked (private windows, embedded previews)
  }
}

/** Tints the browser's own bars (Safari's top bar, the iOS status bar in a Home Screen app) with the header colour. */
export function syncBrowserChrome(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const colour = getComputedStyle(document.documentElement).getPropertyValue('--hbg').trim();
  if (meta && colour) meta.content = colour;
}

/** Call once in main.tsx: sets the colour now and whenever the device switches light and dark ("system"). */
export function watchBrowserChrome(): void {
  syncBrowserChrome();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncBrowserChrome);
}

export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
  syncBrowserChrome();
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* the theme still applies for this visit */
  }
}

export function nextTheme(c: ThemeChoice): ThemeChoice {
  return c === 'system' ? 'light' : c === 'light' ? 'dark' : 'system';
}
