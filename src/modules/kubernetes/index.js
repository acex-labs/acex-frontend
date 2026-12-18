import { Boxes } from 'lucide-react'

export const KubernetesModule = {
  id: 'kubernetes',
  label: 'Kubernetes',
  icon: Boxes,
  nav: [
    { to: '/kubernetes', text: 'Overview', icon: Boxes },
  ],
  routes: [
    { path: '/kubernetes', load: () => import('../../pages/kubernetes/KubernetesPage') },
    { path: '/kubernetes/clusters/:id', load: () => import('../../pages/kubernetes/ClusterPage') },
  ],
}
