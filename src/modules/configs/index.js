import { FileCode2, GitPullRequest, Wrench, TerminalSquare } from 'lucide-react'

// Tools that write the desired configuration, which reaches the network through git.
export const ConfigsModule = {
  id: 'configs',
  nav: [
    { to: '/configs/config-maps',    text: 'Config Maps',    icon: FileCode2,      section: 'authoring' },
    { to: '/configs/merge-requests', text: 'Merge Requests', icon: GitPullRequest, section: 'authoring', badge: 'mergeRequests' },
    { to: '/configs/translator',     text: 'Translator',     icon: TerminalSquare, section: 'authoring' },
    { to: '/configs/neds',           text: 'NEDs',           icon: Wrench,         section: 'settings', group: 'catalog' },
  ],
  routes: [
    { path: '/configs/config-maps',    load: () => import('../../pages/configs/ConfigMapsPage') },
    { path: '/configs/merge-requests', load: () => import('../../pages/configs/MergeRequestsPage') },
    { path: '/configs/translator',     load: () => import('../../pages/configs/TranslatorPage') },
    { path: '/configs/neds',           load: () => import('../../pages/network/NEDsPage') },
  ],
}
