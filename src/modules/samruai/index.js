import { Stethoscope } from 'lucide-react'

// Shown only when ACEX lists the "samruai" service (ACEX_SERVICES_SAMRUAI_URL).
export const SamruaiModule = {
  id: 'samruai',
  requires: 'samruai',
  nav: [
    { to: '/samruai', text: 'SamruAI', icon: Stethoscope, end: true, section: 'observe' },
  ],
  routes: [
    { path: '/samruai', load: () => import('../../pages/samruai/OverviewPage') },
  ],
}
