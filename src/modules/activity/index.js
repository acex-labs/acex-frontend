import { ScrollText, ListTodo, History, ChartColumn } from 'lucide-react'

// What has happened: the jobs that ran, the audit log of who did what, and how much ACEX is used.
export const ActivityModule = {
  id: 'activity',
  label: 'Activity',
  icon: ScrollText,
  nav: [
    { to: '/activity/jobs', text: 'Jobs', icon: ListTodo },
    { to: '/activity/audit', text: 'Audit log', icon: History },
    { to: '/activity/usage', text: 'Usage', icon: ChartColumn, needs: 'usage' },
  ],
  routes: [
    { path: '/activity/jobs',     load: () => import('../../pages/activity/JobsPage') },
    { path: '/activity/jobs/:id', load: () => import('../../pages/activity/JobPage') },
    { path: '/activity/audit',    load: () => import('../../pages/activity/AuditLogPage') },
    { path: '/activity/usage',    load: () => import('../../pages/activity/UsagePage') },
  ],
}
