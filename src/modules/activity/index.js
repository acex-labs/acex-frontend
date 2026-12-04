import { ScrollText, ListTodo, History } from 'lucide-react'

// What has happened: the jobs that ran, and the audit log of who did what.
export const ActivityModule = {
  id: 'activity',
  label: 'Activity',
  icon: ScrollText,
  nav: [
    { to: '/activity/jobs', text: 'Jobs', icon: ListTodo },
    { to: '/activity/audit', text: 'Audit log', icon: History },
  ],
  routes: [
    { path: '/activity/jobs',     load: () => import('../../pages/activity/JobsPage') },
    { path: '/activity/jobs/:id', load: () => import('../../pages/activity/JobPage') },
    { path: '/activity/audit',    load: () => import('../../pages/activity/AuditLogPage') },
  ],
}
