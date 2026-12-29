import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import type { AccessCatalog, CurrentUser } from '../types';
import Header from './Header';
import MainContent from './MainContent';
import Sidebar from './Sidebar';

export default function AppLayout({ current, menus, onLogout }: {
  current: CurrentUser;
  menus: AccessCatalog['menus'];
  onLogout: () => void;
}) {
  const [navigationOpen, setNavigationOpen] = useState(false);
  const location = useLocation();
  const drawer = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => { setNavigationOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!navigationOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawer.current?.querySelector<HTMLElement>('button, a')?.focus();
    function closeOnKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setNavigationOpen(false); toggle.current?.focus(); }
      if (event.key !== 'Tab') return;
      const controls = [...(drawer.current?.querySelectorAll<HTMLElement>('button, a') ?? [])].filter((element) => !element.closest('[inert]'));
      const first = controls[0]; const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    const viewport = window.matchMedia('(min-width: 861px)');
    const closeOnDesktop = () => { if (viewport.matches) setNavigationOpen(false); };
    viewport.addEventListener('change', closeOnDesktop);
    document.addEventListener('keydown', closeOnKey);
    return () => { document.body.style.overflow = previousOverflow; viewport.removeEventListener('change', closeOnDesktop); document.removeEventListener('keydown', closeOnKey); };
  }, [navigationOpen]);
  return <div className="app-shell" data-navigation-open={navigationOpen}>
    <div id="admin-navigation" className="navigation-drawer" ref={drawer} role={navigationOpen ? 'dialog' : undefined} aria-modal={navigationOpen || undefined} aria-label="Admin navigation">
      <button className="navigation-close" type="button" aria-label="Close navigation" onClick={() => { setNavigationOpen(false); toggle.current?.focus(); }}>×</button>
      <div onClick={(event) => { if ((event.target as HTMLElement).closest('a')) setNavigationOpen(false); }}><Sidebar menus={menus} /></div>
    </div>
    {navigationOpen && <div className="navigation-backdrop" onClick={() => setNavigationOpen(false)} />}
    <div className="main-area" inert={navigationOpen}><Header current={current} onLogout={onLogout} navigationToggle={<button ref={toggle} className="navigation-toggle" type="button" aria-label="Open navigation" aria-expanded={navigationOpen} aria-controls="admin-navigation" onClick={() => setNavigationOpen(true)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>} /><MainContent><Outlet /></MainContent></div>
  </div>;
}
