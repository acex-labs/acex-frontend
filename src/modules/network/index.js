import { Server, MapPin, Cloud, Package, BookUser } from 'lucide-react'

export const NetworkModule = {
  id: 'network',
  nav: [
    { to: '/network/nodes',         text: 'Nodes',         icon: Server,  section: 'inventory' },
    {
      to: '/network/sites', text: 'Sites', icon: MapPin, section: 'inventory',
      tabs: [
        { to: '/network/sites',   text: 'Sites' },
        { to: '/network/regions', text: 'Regions' },
      ],
    },
    { to: '/network/logical-nodes', text: 'Logical Nodes', icon: Cloud,    section: 'inventory' },
    { to: '/network/assets',        text: 'Assets',        icon: Package,  section: 'inventory' },
    { to: '/network/contacts',      text: 'Contacts',      icon: BookUser, section: 'settings', group: 'catalog' },
  ],
  routes: [
    { path: '/network/nodes',             load: () => import('../../pages/network/NodesPage') },
    { path: '/network/nodes/:id',         load: () => import('../../pages/network/NodePage') },
    { path: '/network/sites',             load: () => import('../../pages/network/SitesPage') },
    { path: '/network/sites/:id',         load: () => import('../../pages/network/SitePage') },
    { path: '/network/regions',           load: () => import('../../pages/network/RegionsPage') },
    { path: '/network/regions/:id',       load: () => import('../../pages/network/RegionPage') },
    { path: '/network/logical-nodes',     load: () => import('../../pages/network/LogicalNodesPage') },
    { path: '/network/logical-nodes/:id', load: () => import('../../pages/network/LogicalNodePage') },
    { path: '/network/assets',            load: () => import('../../pages/network/AssetsPage') },
    { path: '/network/assets/:id',        load: () => import('../../pages/network/AssetPage') },
    { path: '/network/asset-clusters/:id', load: () => import('../../pages/network/AssetClusterPage') },
    { path: '/network/contacts',          load: () => import('../../pages/network/ContactsPage') },
    { path: '/network/contacts/:id',      load: () => import('../../pages/network/ContactPage') },
    { path: '/network/import',            load: () => import('../../pages/network/NEDsPage'), placeholder: 'Import' },
  ],
}
