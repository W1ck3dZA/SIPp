import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { applyTheme, getTheme, nextTheme } from './theme';
import { LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { AnimatedIcon } from './AnimatedIcon';
import { ConnectionNote, RefreshButton, ReleaseLabel } from './AppStatus';
import { ChevronIcon, UserIcon } from './Icons';

/**
 * The app shell: a sticky header with the page title and icon buttons, an icon-only bottom bar on phones
 * (under 900px) and a 248px sidebar with labels from 900px up. It knows nothing about the product: hand it the
 * brand, the navigation and the page titles, and render the pages through the router's <Outlet />.
 */

export type NavLeaf = {
  to: string;
  label: string;
  icon: ReactElement;
  /** Match only this exact path (use for the home item, so it isn't "active" everywhere). */
  end?: boolean;
  /** Not in the phone bottom bar (the page is reached from the account page instead). */
  desktopOnly?: boolean;
};
export type NavGroupDef = {
  to: string;
  label: string;
  icon: ReactElement;
  items: { to: string; label: string; /** A dot marks a section that still needs setting up. */ dot?: boolean }[];
};
export type NavEntry = NavLeaf | NavGroupDef;
/** One icon per theme mode, so the header button always shows which mode is active: monitor = system, sun = light, moon = dark. */
const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } as const;
const isGroup = (e: NavEntry): e is NavGroupDef => 'items' in e;

export type ShellProps = {
  /** Logo and name for the top of the sidebar, e.g. <BrandMark .../> plus the product name. */
  brand: ReactNode;
  nav: NavEntry[];
  /** Page titles by path; the header shows the longest match, else fallbackTitle. */
  titles: Record<string, string>;
  fallbackTitle: string;
  user: { name: string; accountPath: string };
  /** Shown at the foot of the sidebar: the organisation or workspace name, and an optional second line. */
  org?: { name: string; detail?: string };
  onLogout: () => void;
  /** Staff screens use the wider content column (.content.wide from admin.css). */
  wide?: boolean;
  /** The product name for the release line at the foot of the sidebar ("Product v0.3.0"). */
  product: string;
};

export function Shell({ brand, nav, titles, fallbackTitle, user, org, onLogout, wide, product }: ShellProps) {
  const loc = useLocation();
  const [theme, setTheme] = useState(getTheme());
  const path = loc.pathname.replace(/(.)\/$/, '$1');
  const title = titles[path] ?? titles[path.split('/').slice(0, 4).join('/')] ?? fallbackTitle;

  const cycleTheme = () => {
    const n = nextTheme(theme);
    applyTheme(n);
    setTheme(n);
  };

  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">{brand}</div>
        <nav className="nav" aria-label="Main">
          {nav.map((e) => (isGroup(e) ? <NavGroup key={e.to} {...e} /> : <NavItem key={e.to} {...e} />))}
        </nav>
        <div className="s side-foot">
          {org && (
            <>
              <div className="t1" style={{ color: 'var(--fg)' }}>{org.name}</div>
              {org.detail}
            </>
          )}
          <NavLink to={user.accountPath} className={({ isActive }) => `me-link${isActive ? ' active' : ''}`}>
            <span className="me-av" aria-hidden="true">{initials}</span>
            <span className="me-text"><span className="me-name">{user.name}</span><span>My account</span></span>
          </NavLink>
          <ReleaseLabel product={product} />
        </div>
      </aside>
      <div className="main" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className="hdr">
          <h1>{title}</h1>
          <NavLink to={user.accountPath} className={({ isActive }) => `iconbtn mobile-only${isActive ? ' on' : ''}`} aria-label="My account" title="My account"><UserIcon /></NavLink>
          <RefreshButton />
          <button className="iconbtn" onClick={cycleTheme} aria-label={`Theme: ${theme}. Tap to change`} title={`Theme: ${theme}`}><AnimatedIcon key={theme} icon={THEME_ICON[theme]} animation="turn" trigger="click" /></button>
          <button className="iconbtn" onClick={onLogout} aria-label="Log out" title="Log out"><AnimatedIcon icon={LogOut} animation="nudge" /></button>
        </header>
        <main className={`content${wide ? ' wide' : ''}`}><ConnectionNote /><Outlet /></main>
      </div>
    </div>
  );
}

/** One navigation link. On phones only the icon shows; the label stays as the link's accessible name. */
function NavItem({ to, label, icon, end = false, desktopOnly = false }: NavLeaf) {
  return (
    <NavLink to={to} end={end} title={label} className={({ isActive }) => `${isActive ? 'active' : ''}${desktopOnly ? ' desktop-only' : ''}`.trim()}>
      <span className="ni">{icon}</span>
      <span className="nl">{label}</span>
    </NavLink>
  );
}

/**
 * A sidebar item with sub-items. Closed by default, it opens by itself when you are on one of its pages, and its
 * heading opens and closes it. On phones it is one icon in the bottom bar that opens the group's first page, where
 * the page itself offers the rest.
 */
function NavGroup({ to, label, icon, items }: NavGroupDef) {
  const loc = useLocation();
  const inside = loc.pathname === to || loc.pathname.startsWith(`${to}/`);
  const [open, setOpen] = useState(inside);
  useEffect(() => { if (inside) setOpen(true); }, [inside]);
  const id = `nav-${label.toLowerCase().replace(/\s+/g, '-')}`;
  const flagged = items.some((i) => i.dot);
  return (
    <>
      <NavLink to={to} title={label} className={({ isActive }) => `mobile-only${isActive ? ' active' : ''}`}>
        <span className="ni">{icon}</span>
        <span className="nl">{label}</span>
      </NavLink>
      <button type="button" className={`nav-grp desktop-only${inside ? ' here' : ''}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="ni">{icon}</span>
        <span className="nl">{label}</span>
        {flagged && !open && <span className="nav-dot" role="img" aria-label="Needs setting up" />}
        <span className="nav-chev"><ChevronIcon /></span>
      </button>
      {open && (
        <div id={id} className="nav-sub">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} className={({ isActive }) => (isActive ? 'active' : '')}>
              <span className="nl">{i.label}</span>
              {i.dot && <span className="nav-dot" role="img" aria-label="Needs setting up" title="Needs setting up" />}
            </NavLink>
          ))}
        </div>
      )}
    </>
  );
}
