import { ListChecks, Settings, ShieldAlert, ShieldQuestion } from 'lucide-react'

// Vulnerabilities of the platforms the inventory runs: the ones to decide on, all of them, and where they come from.
export const VulnerabilitiesModule = {
  id: 'vulnerabilities',
  label: 'Vulnerabilities',
  icon: ShieldAlert,
  nav: [
    { to: '/vulnerabilities', text: 'Triage', icon: ShieldQuestion, end: true },
    { to: '/vulnerabilities/all', text: 'All vulnerabilities', icon: ListChecks },
    { to: '/vulnerabilities/settings', text: 'Settings', icon: Settings },
  ],
  routes: [
    { path: '/vulnerabilities', load: () => import('../../pages/vulnerabilities/TriagePage') },
    { path: '/vulnerabilities/all', load: () => import('../../pages/vulnerabilities/VulnerabilitiesPage') },
    { path: '/vulnerabilities/settings', load: () => import('../../pages/vulnerabilities/SettingsPage') },
    // Where the pages were before: links and bookmarks still work.
    { path: '/cves', load: () => import('../../pages/vulnerabilities/MovedPage') },
    { path: '/cves/*', load: () => import('../../pages/vulnerabilities/MovedPage') },
  ],
}
