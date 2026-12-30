import { ScrollText, Gauge, PackageCheck } from 'lucide-react'

export const ComplianceModule = {
  id: 'compliance',
  nav: [
    { to: '/compliance/overview', text: 'Overview', icon: Gauge,        section: 'policy' },
    { to: '/compliance/policies', text: 'Policies', icon: ScrollText,   section: 'policy' },
    { to: '/compliance/software', text: 'Software', icon: PackageCheck, section: 'policy' },
  ],
  routes: [
    { path: '/compliance/overview', load: () => import('../../pages/compliance/OverviewPage') },
    { path: '/compliance/software', load: () => import('../../pages/compliance/SoftwareAssetsPage') },
    { path: '/compliance/policies', load: () => import('../../pages/compliance/PoliciesPage') },
  ],
}
