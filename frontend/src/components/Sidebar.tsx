import { useEffect, useState } from 'react';
import type { AccessCatalog } from '../types';
import { NavLink, useLocation } from 'react-router';
import BrandLogo from './BrandLogo';
import Icon from './Icon';

function groupForPath(pathname: string): 'jobWork' | 'inHouse' | null {
  if (pathname === '/job-work' || pathname.startsWith('/job-work/')) return 'jobWork';
  if (pathname === '/in-house' || pathname.startsWith('/in-house/')) return 'inHouse';
  return null;
}

export default function Sidebar({ menus }: {
  menus: AccessCatalog['menus'];
}) {
  const location = useLocation();
  const selectedGroup = groupForPath(location.pathname);
  const [openGroups, setOpenGroups] = useState(() => ({
    jobWork: groupForPath(location.pathname) === 'jobWork',
    inHouse: groupForPath(location.pathname) === 'inHouse',
  }));
  const canOpen = (key: string) => menus.some((item) => item.key === key);

  useEffect(() => {
    const routeGroup = groupForPath(location.pathname);
    setOpenGroups({ jobWork: routeGroup === 'jobWork', inHouse: routeGroup === 'inHouse' });
  }, [location.pathname]);

  function closeGroups() {
    setOpenGroups({ jobWork: false, inHouse: false });
  }

  function selectGroup(group: 'jobWork' | 'inHouse') {
    setOpenGroups({ jobWork: group === 'jobWork', inHouse: group === 'inHouse' });
  }

  return <aside className="sidebar">
    <div className="sidebar-brand"><div className="brand-frame"><BrandLogo /></div><span className="sidebar-brand-copy">ADMIN WORKSPACE<small>Management console</small></span></div>
    <div className="sidebar-scroll">
      <div className="nav-caption">WORKSPACE</div>
      <nav aria-label="Workspace menu"><NavLink to="/" end onClick={closeGroups} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon name="overview" />Overview</NavLink>{(canOpen('jobWork') || canOpen('inHouse')) && <NavLink to="/products" onClick={closeGroups} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon name="products" />Product Master</NavLink>}{canOpen('customers') && <NavLink to="/customers" onClick={closeGroups} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon name="customers" />Customers</NavLink>}</nav>
      <div className="sidebar-groups">
        {canOpen('jobWork') && <section className="sidebar-group"><button type="button" className={`sidebar-group-toggle${selectedGroup === 'jobWork' ? ' active' : ''}`} aria-expanded={openGroups.jobWork} aria-controls="job-work-nav" onClick={() => setOpenGroups((current) => ({ ...current, jobWork: !current.jobWork }))}><Icon name="jobWork" /><span>Job Work</span><span className="sidebar-group-chevron"><Icon name="chevron" size={15} /></span></button><nav id="job-work-nav" className="sidebar-group-panel" data-open={openGroups.jobWork} aria-label="Job Work" aria-hidden={!openGroups.jobWork} inert={!openGroups.jobWork}><div className="sidebar-group-panel-inner"><NavLink to="/job-work/inventory" onClick={() => selectGroup('jobWork')} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'} aria-label="Job work inventory"><Icon name="jobInventory" size={16} />Inventory</NavLink></div></nav></section>}
        {(canOpen('inHouse') || canOpen('workOrders')) && <section className="sidebar-group"><button type="button" className={`sidebar-group-toggle${selectedGroup === 'inHouse' ? ' active' : ''}`} aria-expanded={openGroups.inHouse} aria-controls="in-house-nav" onClick={() => setOpenGroups((current) => ({ ...current, inHouse: !current.inHouse }))}><Icon name="inHouse" /><span>In House</span><span className="sidebar-group-chevron"><Icon name="chevron" size={15} /></span></button><nav id="in-house-nav" className="sidebar-group-panel" data-open={openGroups.inHouse} aria-label="In House" aria-hidden={!openGroups.inHouse} inert={!openGroups.inHouse}><div className="sidebar-group-panel-inner">{canOpen('inHouse') && <NavLink to="/in-house/inventory" onClick={() => selectGroup('inHouse')} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'} aria-label="In-house inventory"><Icon name="houseInventory" size={16} />Inventory</NavLink>}{canOpen('workOrders') && <NavLink to="/in-house/work-orders" onClick={() => selectGroup('inHouse')} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon name="workOrders" size={16} />Work Orders</NavLink>}{canOpen('workOrders') && <NavLink to="/in-house/production-stages" onClick={() => selectGroup('inHouse')} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon name="stages" size={16} />Production Stages</NavLink>}</div></nav></section>}
      </div>
      {menus.some((item) => item.key === 'users' || item.key === 'roles') && <div className="sidebar-admin-section"><div className="nav-caption">ADMINISTRATION</div><nav aria-label="Administration menu">{menus.filter((item) => item.key === 'users' || item.key === 'roles').map((item) => <NavLink key={item.key} to={`/${item.key}`} onClick={closeGroups} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon name={item.key === 'users' ? 'users' : 'roles'} />{item.label}</NavLink>)}</nav></div>}
    </div>
    <div className="sidebar-foot"><span className="sidebar-foot-mark">AE</span><span>Amee Extrusion<small>Administration</small></span></div>
  </aside>;
}
