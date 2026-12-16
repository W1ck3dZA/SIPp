import { FileAudio, ListChecks, PlayCircle, Users } from 'lucide-react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AccountPage } from './pages/account/AccountPage';
import { MediaPage } from './pages/media/MediaPage';
import { NewRunPage } from './pages/runs/NewRunPage';
import { RunPage } from './pages/runs/RunPage';
import { RunsPage } from './pages/runs/RunsPage';
import { ScenarioPage } from './pages/scenarios/ScenarioPage';
import { ScenariosPage } from './pages/scenarios/ScenariosPage';
import { SignInPage } from './pages/SignInPage';
import { TeamPage } from './pages/team/TeamPage';
import { SessionGate, useSession } from './lib/session';
import { Shell, type NavEntry } from './ui/Shell';

const TITLES: Record<string, string> = {
  '/runs': 'Runs',
  '/runs/new': 'New run',
  '/scenarios': 'Scenarios',
  '/media': 'Media',
  '/team': 'Team',
  '/account': 'My account',
};

const BRAND = (
  <>
    <span className="mark">
      <img src="/icon-192.png" alt="" />
    </span>
    <span className="t1">SIPp harness</span>
  </>
);

/** Detail pages have ids in their paths, so they are named by section. */
const DETAIL_TITLE: Record<string, string> = { runs: 'Run', scenarios: 'Scenario' };

function Signed() {
  const { me, isAdmin, signOut } = useSession();
  const section = useLocation().pathname.split('/')[1] ?? '';
  const nav: NavEntry[] = [
    { to: '/runs', label: 'Runs', icon: <PlayCircle aria-hidden="true" /> },
    { to: '/scenarios', label: 'Scenarios', icon: <ListChecks aria-hidden="true" /> },
    { to: '/media', label: 'Media', icon: <FileAudio aria-hidden="true" /> },
    ...(isAdmin ? [{ to: '/team', label: 'Team', icon: <Users aria-hidden="true" /> }] : []),
  ];
  return (
    <Routes>
      <Route
        element={
          <Shell
            brand={BRAND}
            nav={nav}
            titles={TITLES}
            fallbackTitle={DETAIL_TITLE[section] ?? 'SIPp harness'}
            user={{ name: me.name, accountPath: '/account' }}
            onLogout={signOut}
            wide
            product="SIPp harness"
          />
        }
      >
        <Route index element={<Navigate to="/runs" replace />} />
        <Route path="runs" element={<RunsPage />} />
        <Route path="runs/new" element={<NewRunPage />} />
        <Route path="runs/:id" element={<RunPage />} />
        <Route path="scenarios" element={<ScenariosPage />} />
        <Route path="scenarios/:id" element={<ScenarioPage />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="team" element={isAdmin ? <TeamPage /> : <Navigate to="/runs" replace />} />
        <Route path="account" element={<AccountPage />} />
        <Route path="*" element={<Navigate to="/runs" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <SessionGate signedOut={<SignInPage />}>
      <Signed />
    </SessionGate>
  );
}
