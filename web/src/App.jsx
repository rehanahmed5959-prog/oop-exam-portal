import { useEffect, useState } from 'react';
import { api } from './api.js';
import { useRoute, match, Link, navigate } from './router.jsx';
import { AppContext, Loading, ErrorNotice } from './components/common.jsx';
import AuthPage from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Practice from './pages/Practice.jsx';
import QuestionPage from './pages/QuestionPage.jsx';
import IDE from './pages/IDE.jsx';
import Exams from './pages/Exams.jsx';
import ExamRoom from './pages/ExamRoom.jsx';
import ExamResult from './pages/ExamResult.jsx';
import Mistakes from './pages/Mistakes.jsx';
import History, { AttemptDetail } from './pages/History.jsx';
import Bank from './pages/Bank.jsx';
import CompilerAdmin from './pages/CompilerAdmin.jsx';

const NAV = [
  ['/', 'Dashboard'],
  ['/practice', 'Topic practice'],
  ['/ide', 'C++ editor'],
  ['/exams', 'Exams'],
  ['/mistakes', 'Mistakes to retry'],
  ['/history', 'Attempt history'],
];

const Logo = () => (
  <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#fff" /><path d="M9 11l-4 5 4 5M23 11l4 5-4 5" stroke="#1B2540" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M13 17.5l2.5 2.5 4.5-7" stroke="#B3122E" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

function routeFor(path) {
  const routes = [
    ['/', () => <Dashboard />],
    ['/practice', () => <Practice />],
    ['/practice/:id', (p) => <QuestionPage id={p.id} />],
    ['/ide', () => <IDE />],
    ['/exams', () => <Exams />],
    ['/exams/:id/result', (p) => <ExamResult id={p.id} />],
    ['/mistakes', () => <Mistakes />],
    ['/history', () => <History />],
    ['/attempts/:id', (p) => <AttemptDetail id={p.id} />],
    ['/bank', () => <Bank />],
    ['/admin/compiler', () => <CompilerAdmin />],
  ];
  for (const [pattern, render] of routes) {
    const p = match(pattern, path === '' ? '/' : path);
    if (p) return render(p);
  }
  return <div className="empty"><h3>Page not found</h3><p className="muted">This address does not match any page.</p><Link to="/" className="btn">Go to the dashboard</Link></div>;
}

export default function App() {
  const route = useRoute();
  const [user, setUser] = useState(undefined);
  const [meta, setMeta] = useState(null);
  const [bootError, setBootError] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const boot = () => {
    setBootError(null);
    Promise.all([api('/meta'), api('/auth/me').then((r) => r.user).catch((e) => (e.status === 401 ? null : Promise.reject(e)))])
      .then(([m, u]) => { setMeta(m); setUser(u); })
      .catch(setBootError);
  };
  useEffect(boot, []);
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);
  useEffect(() => setMenuOpen(false), [route.path]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  useEffect(() => {
    const titles = Object.fromEntries(NAV);
    document.title = `${titles[route.path] || (route.path.startsWith('/exams/') ? 'Exam' : route.path.startsWith('/practice/') ? 'Practice question' : 'OOP Exam Prep')} · OOP Exam Prep`;
  }, [route.path]);

  if (bootError) return <div className="main"><ErrorNotice error={bootError} onRetry={boot} /></div>;
  if (user === undefined || !meta) return <div className="main"><Loading label="Opening the portal…" /></div>;

  const logout = async () => { await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {}); setUser(null); navigate('/'); };
  const ctx = { user, meta, setUser, logout };

  if (!user) return <AppContext.Provider value={ctx}><AuthPage onAuthed={setUser} /></AppContext.Provider>;

  // The exam room is distraction-free: no navigation rail.
  const examRoom = match('/exams/:id', route.path);
  if (examRoom) return <AppContext.Provider value={ctx}><ExamRoom id={examRoom.id} /></AppContext.Provider>;

  const nav = user.role === 'instructor' ? [...NAV, ['/bank', 'Question bank'], ['/admin/compiler', 'Compiler service']] : NAV;
  const isCurrent = (to) => (to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(to + '/'));

  return (
    <AppContext.Provider value={ctx}>
      <a href="#main" className="skip">Skip to content</a>
      <div className="mobile-bar">
        <button className="btn ghost" aria-expanded={menuOpen} aria-controls="rail" onClick={() => setMenuOpen((o) => !o)}>{menuOpen ? 'Close menu' : 'Menu'}</button>
        <span className="brand-small">OOP Exam Prep</span>
      </div>
      {menuOpen && <button className="scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <div className="shell">
        <aside id="rail" className={`rail${menuOpen ? ' open' : ''}`}>
          <Link to="/" className="brand"><Logo />OOP Exam Prep</Link>
          <nav aria-label="Main">
            {nav.map(([to, label]) => <Link key={to} to={to} aria-current={isCurrent(to) ? 'page' : undefined}>{label}</Link>)}
          </nav>
          <div className="who">
            <div>Signed in as <b>{user.username}</b>{user.role === 'instructor' ? ' (instructor)' : ''}</div>
            <button className="btn ghost small" onClick={logout}>Sign out</button>
          </div>
        </aside>
        <main id="main" className="main" tabIndex={-1}>{routeFor(route.path)}</main>
      </div>
    </AppContext.Provider>
  );
}
