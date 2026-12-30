import { KeyRound, Radio, HardDriveDownload, GitBranch, Cpu, Brain, Bell } from 'lucide-react'

// The Settings page's own pages, and What's new and About, which the user menu leads to.
export const SettingsModule = {
  id: 'settings',
  nav: [
    { to: '/settings/credentials',       text: 'Credentials',       icon: KeyRound,          section: 'settings', group: 'connections' },
    { to: '/settings/git-repositories',  text: 'Git Repositories',  icon: GitBranch,         section: 'settings', group: 'connections' },
    { to: '/settings/notifications',     text: 'Notifications',     icon: Bell,              section: 'settings', group: 'connections', permission: 'notifications.read' },
    { to: '/settings/telemetry-agents',  text: 'Telemetry Agents',  icon: Radio,             section: 'settings', group: 'collectors' },
    { to: '/settings/collection-agents', text: 'Collection Agents', icon: HardDriveDownload, section: 'settings', group: 'collectors' },
    { to: '/settings/hardware-models',   text: 'Hardware Models',   icon: Cpu,               section: 'settings', group: 'catalog' },
    { to: '/settings/ai',                text: 'AI',                icon: Brain,             section: 'settings', group: 'features', permission: 'ai.read' },
  ],
  routes: [
    { path: '/settings/credentials',       load: () => import('../../pages/settings/CredentialsPage') },
    { path: '/settings/telemetry-agents',  load: () => import('../../pages/settings/TelemetryAgentsPage') },
    { path: '/settings/collection-agents/:id?', load: () => import('../../pages/settings/CollectionAgentsPage') },
    { path: '/settings/git-repositories',  load: () => import('../../pages/settings/GitRepositoriesPage') },
    { path: '/settings/notifications/:id?', load: () => import('../../pages/settings/NotificationsPage') },
    { path: '/settings/hardware-models',   load: () => import('../../pages/settings/HardwareModelsPage') },
    { path: '/settings/ai',                load: () => import('../../pages/settings/AiSettingsPage') },
    { path: '/settings/changelog',         load: () => import('../../pages/settings/ChangelogPage') },
    { path: '/settings/about',             load: () => import('../../pages/settings/AboutPage') },
  ],
}
