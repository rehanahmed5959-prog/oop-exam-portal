// Minimal client-side router (History API).
import { useEffect, useState } from 'react';

export function navigate(to, { replace = false } = {}) {
  if (to === location.pathname + location.search) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', to);
  window.dispatchEvent(new Event('route'));
  window.scrollTo(0, 0);
}

export function useRoute() {
  const [loc, setLoc] = useState({ path: location.pathname, search: location.search });
  useEffect(() => {
    const on = () => setLoc({ path: location.pathname, search: location.search });
    window.addEventListener('popstate', on);
    window.addEventListener('route', on);
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('route', on); };
  }, []);
  return { ...loc, query: Object.fromEntries(new URLSearchParams(loc.search)) };
}

/** Match "/exams/:id" against a path. Returns params or null. */
export function match(pattern, path) {
  const norm = (x) => x.replace(/\/+$/, '') || '/';
  const p = norm(pattern).split('/'), a = norm(path).split('/');
  if (p.length !== a.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

export function Link({ to, children, className, ...rest }) {
  return (
    <a href={to} className={className} onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault(); navigate(to);
    }} {...rest}>{children}</a>
  );
}
