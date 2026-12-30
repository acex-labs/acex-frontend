import { History } from 'lucide-react'

// What has happened: the jobs that ran, the audit log of who did what, and how much ACEX is used.
export const ActivityModule = {
  id: 'activity',
  nav: [
    {
      to: '/activity/jobs', text: 'Activity', icon: History, section: 'footer',
      tabs: [
        { to: '/activity/jobs',  text: 'Jobs' },
        { to: '/activity/audit', text: 'Audit Log' },
        { to: '/activity/usage', text: 'Usage', needs: 'usage' },
      ],
    },
  ],
  routes: [
    { path: '/activity/jobs',     load: () => import('../../pages/activity/JobsPage') },
    { path: '/activity/jobs/:id', load: () => import('../../pages/activity/JobPage') },
    { path: '/activity/audit',    load: () => import('../../pages/activity/AuditLogPage') },
    { path: '/activity/usage',    load: () => import('../../pages/activity/UsagePage') },
  ],
}
