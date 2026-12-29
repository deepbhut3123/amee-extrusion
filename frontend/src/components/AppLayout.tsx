import { Outlet } from 'react-router';
import type { AccessCatalog, CurrentUser } from '../types';
import Header from './Header';
import MainContent from './MainContent';
import Sidebar from './Sidebar';

export default function AppLayout({ current, menus, onLogout }: {
  current: CurrentUser;
  menus: AccessCatalog['menus'];
  onLogout: () => void;
}) {
  return <div className="app-shell">
    <Sidebar menus={menus} />
    <div className="main-area"><Header current={current} onLogout={onLogout} /><MainContent><Outlet /></MainContent></div>
  </div>;
}
