import { Rocket } from 'lucide-react'

export const ZtpModule = {
  id: 'ztp',
  nav: [
    {
      to: '/ztp/overview', text: 'Provisioning', icon: Rocket, section: 'inventory',
      tabs: [
        { to: '/ztp/overview',  text: 'Overview' },
        { to: '/ztp/unclaimed', text: 'Unclaimed' },
        { to: '/ztp/discovery', text: 'Discovery' },
      ],
    },
    { to: '/ztp/settings', text: 'Provisioning', icon: Rocket, section: 'settings', group: 'features' },
  ],
  routes: [
    { path: '/ztp/overview',  load: () => import('../../pages/ztp/OverviewPage') },
    { path: '/ztp/unclaimed', load: () => import('../../pages/ztp/UnclaimedAssetsPage') },
    { path: '/ztp/discovery', load: () => import('../../pages/ztp/DiscoveryPage') },
    { path: '/ztp/settings',  load: () => import('../../pages/ztp/SettingsPage') },
  ],
}
