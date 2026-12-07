import { ListTodo, Settings, ShieldAlert } from 'lucide-react'

// Vulnerabilities of the platforms the inventory runs: all of them, to triage; the backlog of what is to be fixed;
// and where they come from.
export const VulnerabilitiesModule = {
  id: 'vulnerabilities',
  label: 'Vulnerabilities',
  icon: ShieldAlert,
  nav: [
    { to: '/vulnerabilities', text: 'Vulnerabilities', icon: ShieldAlert, end: true },
    { to: '/vulnerabilities/backlog', text: 'Backlog', icon: ListTodo },
    { to: '/vulnerabilities/settings', text: 'Settings', icon: Settings },
  ],
  routes: [
    { path: '/vulnerabilities', load: () => import('../../pages/vulnerabilities/VulnerabilitiesPage') },
    { path: '/vulnerabilities/backlog', load: () => import('../../pages/vulnerabilities/BacklogPage') },
    { path: '/vulnerabilities/settings', load: () => import('../../pages/vulnerabilities/SettingsPage') },
    // Where pages were before: links and bookmarks still work.
    { path: '/vulnerabilities/all', load: () => import('../../pages/vulnerabilities/MovedPage') },
    { path: '/cves', load: () => import('../../pages/vulnerabilities/MovedPage') },
    { path: '/cves/*', load: () => import('../../pages/vulnerabilities/MovedPage') },
  ],
}
