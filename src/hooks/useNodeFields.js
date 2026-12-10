import { useSiteRegionNames } from './useSiteRegionFilters'
import { useNodeFilterOptions } from './useNodeFilterOptions'
import { ADMIN_STATUSES, PROVISION_STATUSES, COLLECTION_FILTER_OPTIONS } from '../components/nodes/nodeStatus'

// The quick search, in the toolbar and first among the filters.
export const NODE_SEARCH = {
  key: 'q', label: 'Search', search: true,
  placeholder: 'Search nodes…',
  hint: 'Matches hostname, IP address, serial number, hardware model, vendor, site and role. A number also matches the ID.',
}

// Site, role, vendor and OS are whole values picked from what the inventory has; hostname and IP address are typed and
// match the start or a part, as the server does.
function nodeFields({ regions, sites, role, vendor, os }) {
  return [
    NODE_SEARCH,
    { section: 'Location', key: 'region', label: 'Region', type: 'multiselect', options: regions },
    { section: 'Location', key: 'site', label: 'Site', type: 'multiselect', options: sites },
    { section: 'Identity', key: 'hostname', label: 'Hostname', type: 'text', hint: 'Matches a part of the hostname.' },
    { section: 'Identity', key: 'role', label: 'Role', type: 'multiselect', options: role },
    {
      section: 'Identity', key: 'management_connection_ip', label: 'IP address', type: 'text',
      hint: 'Matches the start of the address, such as 10.1.',
    },
    { section: 'Hardware', key: 'vendor', label: 'Vendor', type: 'multiselect', options: vendor },
    { section: 'Hardware', key: 'os', label: 'OS', type: 'multiselect', options: os },
    { section: 'Status', key: 'admin_status', label: 'Admin', type: 'multiselect', options: ADMIN_STATUSES },
    { section: 'Status', key: 'provision_status', label: 'Provisioning', type: 'multiselect', options: PROVISION_STATUSES },
    { section: 'Status', key: 'collection_status', label: 'Collection', type: 'multiselect', options: COLLECTION_FILTER_OPTIONS },
  ]
}

// The filters a list of nodes can be narrowed by (see filterFields.js), with the values the inventory has.
// `values` are the filters in force.
export function useNodeFields(values) {
  const { sites, regions } = useSiteRegionNames(values)
  const { role, vendor, os } = useNodeFilterOptions()
  return nodeFields({ regions, sites, role, vendor, os })
}
