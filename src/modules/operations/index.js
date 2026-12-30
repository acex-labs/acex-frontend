import { GitBranch, ListChecks } from 'lucide-react'

export const OperationsModule = {
  id: 'operations',
  nav: [
    { to: '/operations/run',       text: 'Actions',   icon: ListChecks, section: 'operations' },
    { to: '/operations/workflows', text: 'Workflows', icon: GitBranch,  section: 'operations' },
  ],
  routes: [
    { path: '/operations/workflows',               load: () => import('../../pages/operations/workflows/WorkflowsPage') },
    { path: '/operations/workflows/:section',      load: () => import('../../pages/operations/workflows/WorkflowsPage') },
    { path: '/operations/workflows/edit/:id',      load: () => import('../../pages/operations/workflows/WorkflowBuilderPage') },
    { path: '/operations/workflows/run/:runId',    load: () => import('../../pages/operations/workflows/WorkflowRunPage') },
    { path: '/operations/run',          load: () => import('../../pages/operations/RunPage') },
    { path: '/operations/run/:section', load: () => import('../../pages/operations/RunPage') },
  ],
}
