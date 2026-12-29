import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import type { CurrentUser, ManagedUser, Role } from '../types';
import Icon from '../components/Icon';

export default function OverviewPage({ current }: { current: CurrentUser }) {
  const [users, setUsers] = useState<ManagedUser[] | null>(null);
  const [roles, setRoles] = useState<Role[] | null>(null);
  const mayViewUsers = Boolean(current.permissions.users?.view && (current.permissions.users.own || current.permissions.users.all));
  const mayViewRoles = Boolean(current.permissions.roles?.view && (current.permissions.roles.own || current.permissions.roles.all));

  useEffect(() => {
    let active = true;
    if (mayViewUsers) void api<ManagedUser[]>('/users').then((value) => { if (active) setUsers(value); }).catch(() => { if (active) setUsers(null); });
    if (mayViewRoles) void api<Role[]>('/roles').then((value) => { if (active) setRoles(value); }).catch(() => { if (active) setRoles(null); });
    return () => { active = false; };
  }, [mayViewUsers, mayViewRoles]);

  return <div className="content-grid overview-page">
    <div className="section-heading"><div><h1>Good to see you, {current.name.split(' ')[0]}.</h1></div></div>
    <div className="overview-hero"><div><span className="hero-kicker">AMEE EXTRUSION · WORKSPACE</span><h2>Workspace overview</h2><Link className="hero-link" to="/profile">View your profile <Icon name="arrow" size={17} /></Link></div><div className="hero-art" aria-hidden="true"><span>AE</span></div></div>
    <div className="overview-stats">
      {mayViewUsers && <Link to="/users" className="stat-card"><span className="stat-icon"><Icon name="users" size={22} /></span><span className="stat-label">Team members</span><strong>{users ? users.length : '—'}</strong><span className="stat-foot">Manage users <Icon name="arrow" size={15} /></span></Link>}
      {mayViewRoles && <Link to="/roles" className="stat-card"><span className="stat-icon violet"><Icon name="roles" size={22} /></span><span className="stat-label">Access roles</span><strong>{roles ? roles.length : '—'}</strong><span className="stat-foot">Review permissions <Icon name="arrow" size={15} /></span></Link>}
      <Link to="/profile" className="stat-card"><span className="stat-icon teal"><Icon name="profile" size={22} /></span><span className="stat-label">Your account</span><strong className="stat-value-text">{current.roleName}</strong><span className="stat-foot">Profile settings <Icon name="arrow" size={15} /></span></Link>
    </div>
    <div className="overview-bottom"><section className="card overview-panel"><div className="card-heading"><div><span className="eyebrow">QUICK ACCESS</span><h2>Workspace tools</h2></div></div><div className="quick-links">{mayViewUsers && <Link to="/users"><span className="quick-icon"><Icon name="users" /></span><span><strong>Team members</strong><small>Add and manage user accounts</small></span><Icon name="arrow" size={17} /></Link>}{mayViewRoles && <Link to="/roles"><span className="quick-icon"><Icon name="roles" /></span><span><strong>Roles & permissions</strong><small>Control access across your team</small></span><Icon name="arrow" size={17} /></Link>}<Link to="/profile"><span className="quick-icon"><Icon name="profile" /></span><span><strong>My profile</strong><small>Update your details and password</small></span><Icon name="arrow" size={17} /></Link></div></section><section className="card overview-panel account-panel"><span className="eyebrow">SIGNED IN AS</span><div className="account-panel-avatar">{current.name.slice(0, 1).toUpperCase()}</div><h2>{current.name}</h2><p>{current.roleName}</p><div className="account-panel-meta"><span>Email address</span><strong>{current.email}</strong></div><Link className="button" to="/profile">Manage account <Icon name="arrow" size={16} /></Link></section></div>
  </div>;
}
