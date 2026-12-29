import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import AppLayout from './components/AppLayout';
import AuthPage from './pages/AuthPage';
import RolesPage from './pages/RolesPage';
import UsersPage from './pages/UsersPage';
import OverviewPage from './pages/OverviewPage';
import ProfilePage from './pages/ProfilePage';
import InventoryPage from './pages/InventoryPage';
import ProductMasterPage from './pages/ProductMasterPage';
import CustomersPage from './pages/CustomersPage';
import WorkOrdersPage from './pages/WorkOrdersPage';
import ToastMessage from './components/ToastMessage';
import { message } from './access';
import { api, ApiError } from './api';
import type { AccessCatalog, CurrentUser } from './types';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [current, setCurrent] = useState<CurrentUser | null>(null);
  const [catalog, setCatalog] = useState<AccessCatalog | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api<{ user: CurrentUser }>('/auth/me').then((result) => {
      if (!cancelled) setCurrent(result.user);
    }).catch((reason: unknown) => {
      if (!cancelled && !(reason instanceof ApiError && reason.status === 401)) setError(message(reason));
    }).finally(() => {
      if (!cancelled) setChecking(false);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!current) { setCatalog(null); return; }
    let cancelled = false;
    api<AccessCatalog>('/access/catalog').then((result) => {
      if (!cancelled) setCatalog(result);
    }).catch((reason: unknown) => {
      if (cancelled) return;
      if (reason instanceof ApiError && reason.status === 401) setCurrent(null);
      else setError(message(reason));
    });
    return () => { cancelled = true; };
  }, [current?.id]);

  async function refreshCurrent() {
    try {
      const result = await api<{ user: CurrentUser }>('/auth/me');
      setCurrent(result.user);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) setCurrent(null);
      else setError(message(reason));
    }
  }

  function signedIn(user: CurrentUser) {
    setCurrent(user);
    setError('');
    const from = (location.state as { from?: unknown } | null)?.from;
    navigate(typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/', { replace: true });
  }

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      setCurrent(null);
      setCatalog(null);
      setError('');
      navigate('/login', { replace: true });
    } catch (reason) { setError(message(reason)); }
  }

  if (checking) return <main className="loading-screen">Loading your workspace…</main>;

  const visible = catalog?.menus.filter((item) => {
    const rule = current?.permissions[item.key];
    return rule && (rule.create || (rule.view && (rule.own || rule.all)));
  }) ?? [];
  const allowed = (key: string) => visible.some((item) => item.key === key);

  const protectedLayout = !current
    ? <Navigate to="/login" state={{ from: location.pathname }} replace />
    : !catalog
      ? <main className="loading-screen">{error ? <div><button className="button" onClick={() => {
          setError('');
          void api<AccessCatalog>('/access/catalog').then(setCatalog).catch((reason: unknown) => setError(message(reason)));
        }}>Retry</button></div> : 'Loading access settings…'}</main>
      : <AppLayout current={current} menus={visible} onLogout={() => void logout()} />;

  return <><ToastMessage message={error} tone="error" onDismiss={() => setError('')} /><Routes>
    <Route path="/login" element={current ? <Navigate to="/" replace /> : <AuthPage mode="login" onSuccess={signedIn} />} />
    <Route path="/register" element={current ? <Navigate to="/" replace /> : <AuthPage mode="register" onSuccess={signedIn} />} />
    <Route element={protectedLayout}>
      <Route path="/" element={current && <OverviewPage current={current} />} />
      <Route path="/profile" element={current && <ProfilePage current={current} onUpdated={setCurrent} />} />
      <Route path="/products" element={current && (allowed('jobWork') || allowed('inHouse')) ? <ProductMasterPage current={current} /> : <Navigate to="/" replace />} />
      <Route path="/customers" element={current && allowed('customers') ? <CustomersPage current={current} /> : <Navigate to="/" replace />} />
      <Route path="/work-orders" element={<Navigate to="/in-house/work-orders" replace />} />
      <Route path="/in-house/production-stages" element={current && allowed('workOrders') ? <WorkOrdersPage key="production" current={current} production /> : <Navigate to="/" replace />} />
      <Route path="/in-house/work-orders" element={current && allowed('workOrders') ? <WorkOrdersPage key="orders" current={current} /> : <Navigate to="/" replace />} />
      <Route path="/users" element={current && allowed('users') ? <UsersPage current={current} onAuthChanged={() => void refreshCurrent()} /> : <Navigate to="/" replace />} />
      <Route path="/roles" element={current && catalog && allowed('roles') ? <RolesPage current={current} catalog={catalog} onAuthChanged={() => void refreshCurrent()} /> : <Navigate to="/" replace />} />
      <Route path="/job-work" element={<Navigate to="/job-work/inventory" replace />} />
      <Route path="/in-house" element={<Navigate to="/in-house/inventory" replace />} />
      <Route path="/job-work/inventory" element={current && allowed('jobWork') ? <InventoryPage current={current} kind="jobWork" /> : <Navigate to="/" replace />} />
      <Route path="/in-house/inventory" element={current && allowed('inHouse') ? <InventoryPage current={current} kind="inHouse" /> : <Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes></>;
}
