import { History, Waypoints, Compass } from 'lucide-react'

export const ObserveModule = {
  id: 'observe',
  nav: [
    { to: '/observe/explore',        text: 'Explore',        icon: Compass,   section: 'observe' },
    { to: '/observe/config-history', text: 'Config History', icon: History,   section: 'observe' },
    { to: '/observe/topology',       text: 'Topology',       icon: Waypoints, section: 'observe' },
  ],
  routes: [
    { path: '/observe/explore',        placeholder: 'Explore' },
    { path: '/observe/config-history', load: () => import('../../pages/observe/ConfigHistoryPage') },
    { path: '/observe/topology',       load: () => import('../../pages/observe/TopologyPage') },
    { path: '/observe/dashboards',     load: () => import('../../pages/observe/DashboardsPage') },
  ],
}
