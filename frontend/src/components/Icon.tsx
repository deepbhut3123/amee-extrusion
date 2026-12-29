import type { ReactNode } from 'react';

type IconName = 'stages' | 'overview' | 'products' | 'users' | 'roles' | 'customers' | 'workOrders' | 'jobWork' | 'inHouse' | 'jobInventory' | 'houseInventory' | 'profile' | 'lock' | 'logout' | 'chevron' | 'arrow' | 'edit' | 'delete';

const paths: Record<IconName, ReactNode> = {
  stages: <><path d="M5 5h14M5 12h14M5 19h14M12 5v14" /><circle cx="5" cy="5" r="2" /><circle cx="19" cy="12" r="2" /><circle cx="5" cy="19" r="2" /></>,
  overview: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  products: <><path d="M4 4h16v16H4zM4 10h16M10 10v10M8 7h2M14 7h2M14 14h3M14 17h3" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  roles: <><path d="m12 2 8 4v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6l8-4Z" /><path d="m9 12 2 2 4-4" /></>,
  customers: <><path d="M3 20v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2M17 8h4M19 6v4" /><circle cx="9.5" cy="7" r="4" /></>,
  workOrders: <><rect x="5" y="4" width="14" height="18" rx="2" /><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3" /></>,
  jobWork: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M10 12v2h4v-2" /></>,
  inHouse: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10Z" /><path d="M9 21v-7h6v7" /></>,
  jobInventory: <><path d="m3 7 9-4 9 4v10l-9 4-9-4V7Z" /><path d="m3 7 9 4 9-4M12 11v10M7.5 5l9 4" /></>,
  houseInventory: <><path d="M4 5h16v5H4zM4 14h16v5H4zM8 10v4M16 10v4M8 7h2M8 16h2" /></>,
  profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
  edit: <><path d="M12 20h9" /><path d="m16.5 3.5 4 4L9 19l-5 1 1-5L16.5 3.5Z" /><path d="m14.5 5.5 4 4" /></>,
  delete: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></>,
};

export default function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" data-icon={name} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
