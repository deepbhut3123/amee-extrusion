import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { CurrentUser } from '../types';
import Icon from './Icon';

export default function Header({ current, onLogout, navigationToggle }: { current: CurrentUser; onLogout: () => void; navigationToggle?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const title = location.pathname === '/in-house/production-stages' ? 'Production Stages' : location.pathname === '/profile' ? 'My profile' : location.pathname === '/products' ? 'Product Master' : location.pathname === '/customers' ? 'Customers' : location.pathname === '/in-house/work-orders' ? 'Work Orders' : location.pathname === '/users' ? 'Users' : location.pathname === '/roles' ? 'Roles & permissions' : location.pathname.startsWith('/job-work/') ? 'Job work inventory' : location.pathname.startsWith('/in-house/') ? 'In-house inventory' : 'Overview';

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (!profileRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        profileRef.current?.querySelector<HTMLButtonElement>('.profile-trigger')?.focus();
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return <header className="topbar">
    <div className="topbar-leading">{navigationToggle}<div className="topbar-location"><span>Workspace</span><span className="topbar-separator">/</span><strong>{title}</strong></div></div>
    <div className="topbar-actions"><span className="workspace-status"><span />Signed in</span><div className="header-profile" ref={profileRef}>
      <button type="button" className="profile-trigger" aria-label={`Open profile menu for ${current.name}`} aria-expanded={open} aria-controls="profile-menu" onClick={() => setOpen(!open)}><span>{current.name.slice(0, 1).toUpperCase()}</span><Icon name="chevron" size={14} /></button>
      <div className="profile-menu" id="profile-menu" data-open={open} aria-hidden={!open} inert={!open}>
        <div className="profile-menu-identity"><span className="profile-menu-avatar">{current.name.slice(0, 1).toUpperCase()}</span><span><strong>{current.name}</strong><small>{current.roleName}</small></span></div>
        <Link className="profile-menu-link" to="/profile" onClick={() => setOpen(false)}><Icon name="profile" size={17} />My profile</Link>
        <button type="button" className="profile-menu-logout" onClick={onLogout}><Icon name="logout" size={17} />Sign out</button>
      </div>
    </div></div>
  </header>;
}
