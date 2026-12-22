import { apiFetch } from './client.js'
import { buildQs } from './queryString.js'

const normalizeNode = (n) => ({
  id:             n.id ?? n.logical_node_id,
  hostname:       n.hostname ?? n.logical_node?.hostname,
  site:           n.site ?? n.logical_node?.site,
  role:           n.logical_node?.role ?? n.role,
  admin_status:     n.admin_status,
  provision_status: n.provision_status,
  ned_id:         n.ned_id ?? n.asset?.ned_id,
  region:         n.region ?? null,
  availability_zone: n.availability_zone ?? null,
  management_connections: n.management_connections ?? [],
  asset_ref_id:   n.asset_ref_id,
  asset_ref_type: n.asset_ref_type,
  logical_node_id: n.logical_node_id,
  collection:     n.collection ?? null,
  created_by:     n.created_by ?? null,
  updated_by:     n.updated_by ?? null,
  created_at:     n.created_at ?? null,
  updated_at:     n.updated_at ?? null,
})

// `site`, `region`, `availability_zone`, `vendor`, `os`, `role` and the three statuses take one value or a list of
// them; a node matches when it has any of the values, and `site`, `role`, `vendor` and `os` are whole values.
export const fetchNodes = ({ q, hostname, site, region, availability_zone, vendor, os, role, id, asset_ref_id, asset_ref_type, logical_node_id, management_connection_ip, admin_status, provision_status, collection_status, collection_agent_id, sort, order, limit = 50, offset = 0 } = {}) => {
  if (id) {
    return apiFetch(`/api/v1/inventory/node_instances/${id}`)
      .then(data => ({ items: [normalizeNode(data)], total: 1 }))
  }
  return apiFetch(`/api/v1/inventory/node_instances?${buildQs({ q, hostname, site, region, availability_zone, vendor, os, role, asset_ref_id, asset_ref_type, logical_node_id, management_connection_ip, admin_status, provision_status, collection_status, collection_agent_id, sort, order, limit, offset })}`)
    .then(data => ({ ...data, items: data.items.map(normalizeNode) }))
}

// The roles, vendors and operating systems that nodes have: what the node list's filters on them can offer.
export const fetchNodeFilterOptions = () =>
  apiFetch('/api/v1/inventory/node_instances/filter_options')

// Every node matching the filters, fetched a page at a time.
export const fetchAllNodes = async (filters, pageSize = 500) => {
  const items = []
  for (let total = Infinity; items.length < total;) {
    const page = await fetchNodes({ ...filters, sort: 'hostname', order: 'asc', limit: pageSize, offset: items.length })
    if (page.items.length === 0) break
    items.push(...page.items)
    total = page.total
  }
  return items
}

export const fetchNode = (id) =>
  apiFetch(`/api/v1/inventory/node_instances/${id}`)

export const fetchSites = ({ q, name, city, country, region, availability_zone, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/sites?${buildQs({ q, name, city, country, region, availability_zone, limit, offset })}`)

// The countries and cities that sites have: what the site list's filters on them can offer.
export const fetchSiteFilterOptions = () =>
  apiFetch('/api/v1/inventory/sites/filter_options')

export const fetchSite = (id) =>
  apiFetch(`/api/v1/inventory/sites/${id}`)

export const createSite = (data) =>
  apiFetch('/api/v1/inventory/sites', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateSite = (id, patch) =>
  apiFetch(`/api/v1/inventory/sites/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteSite = (id) =>
  apiFetch(`/api/v1/inventory/sites/${id}`, { method: 'DELETE' })

export const fetchRegions = ({ q, name, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/regions?${buildQs({ q, name, limit, offset })}`)

export const fetchRegion = (id) =>
  apiFetch(`/api/v1/inventory/regions/${id}`)

export const createRegion = (data) =>
  apiFetch('/api/v1/inventory/regions', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateRegion = (id, patch) =>
  apiFetch(`/api/v1/inventory/regions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteRegion = (id) =>
  apiFetch(`/api/v1/inventory/regions/${id}`, { method: 'DELETE' })

// A part of a region, such as a data centre. A site is placed in a region or in one of its availability zones,
// never both: set `region` or `availability_zone` on the site.
export const fetchAvailabilityZones = ({ q, region, limit = 500, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/availability_zones?${buildQs({ q, region, limit, offset })}`)

export const createAvailabilityZone = (data) =>
  apiFetch('/api/v1/inventory/availability_zones', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateAvailabilityZone = (id, patch) =>
  apiFetch(`/api/v1/inventory/availability_zones/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteAvailabilityZone = (id) =>
  apiFetch(`/api/v1/inventory/availability_zones/${id}`, { method: 'DELETE' })

export const fetchLogicalNodes = ({ q, hostname, site, region, availability_zone, role, assigned, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/logical_nodes?${buildQs({ q, hostname, site, region, availability_zone, role, assigned, limit, offset })}`)

// The roles that logical nodes have: what the logical node list's role filter can offer.
export const fetchLogicalNodeFilterOptions = () =>
  apiFetch('/api/v1/inventory/logical_nodes/filter_options')

export const fetchLogicalNode = (id) =>
  apiFetch(`/api/v1/inventory/logical_nodes/${id}`)

export const createLogicalNode = (data) =>
  apiFetch('/api/v1/inventory/logical_nodes', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateLogicalNode = (id, patch) =>
  apiFetch(`/api/v1/inventory/logical_nodes/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteLogicalNode = (id) =>
  apiFetch(`/api/v1/inventory/logical_nodes/${id}`, { method: 'DELETE' })

// `q` is one search text matched against serial, vendor, model and driver (NED id). `assigned` is whether a node has
// the asset, `clustered` whether it is a member of a cluster.
export const fetchAssets = ({ vendor, os, hardware_model, ned_id, serial_number, q, assigned, clustered, sort, order, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/assets?${buildQs({ vendor, os, hardware_model, ned_id, serial_number, q, assigned, clustered, sort, order, limit, offset })}`)

// The vendors, operating systems, models and drivers that assets have: what the asset list's filters can offer.
export const fetchAssetFilterOptions = () =>
  apiFetch('/api/v1/inventory/assets/filter_options')

export const fetchAsset = (id) =>
  apiFetch(`/api/v1/inventory/assets/${id}`)

// Declared hardware; per model, the OSes an installed NED supports on it and whether it is enabled.
export const fetchPlatforms = () =>
  apiFetch('/api/v1/platforms')

// A model name may hold a slash (CISCO1941/K9); encoded, the backend reads it whole. 404 for an undeclared model.
export const enableHardwareModel = model =>
  apiFetch(`/api/v1/platforms/enabled_models/${encodeURIComponent(model)}`, { method: 'PUT' })

export const disableHardwareModel = model =>
  apiFetch(`/api/v1/platforms/enabled_models/${encodeURIComponent(model)}`, { method: 'DELETE' })

export const createAsset = (data) =>
  apiFetch('/api/v1/inventory/assets', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateAsset = (id, patch) =>
  apiFetch(`/api/v1/inventory/assets/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteAsset = (id) =>
  apiFetch(`/api/v1/inventory/assets/${id}`, { method: 'DELETE' })

export const fetchAssetClusters = ({ assigned, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/asset_clusters?${buildQs({ assigned, limit, offset })}`)
    .then(data => Array.isArray(data) ? { items: data, total: data.length } : data)

export const fetchAssetCluster = (id) =>
  apiFetch(`/api/v1/inventory/asset_clusters/${id}`)

export const createAssetCluster = (data) =>
  apiFetch('/api/v1/inventory/asset_clusters', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateAssetCluster = (id, patch) =>
  apiFetch(`/api/v1/inventory/asset_clusters/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteAssetCluster = (id) =>
  apiFetch(`/api/v1/inventory/asset_clusters/${id}`, { method: 'DELETE' })

export const createNodeInstance = (data) =>
  apiFetch('/api/v1/inventory/node_instances', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateNodeInstance = (id, patch) =>
  apiFetch(`/api/v1/inventory/node_instances/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteNodeInstance = (id) =>
  apiFetch(`/api/v1/inventory/node_instances/${id}`, { method: 'DELETE' })

export const fetchStats = () =>
  Promise.all([
    apiFetch('/api/v1/inventory/node_instances?limit=1'),
    apiFetch('/api/v1/inventory/assets?limit=1'),
    apiFetch('/api/v1/inventory/sites?limit=1'),
    apiFetch('/api/v1/inventory/regions?limit=1'),
  ]).then(([nodes, assets, sites, regions]) => ({
    nodes:   nodes.total,
    assets:  assets.total,
    sites:   sites.total,
    regions: regions.total,
  }))

export const fetchAllSites = () =>
  apiFetch('/api/v1/inventory/sites?limit=10000')
    .then(d => d.items ?? [])

export const fetchContacts = ({ q, name, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/contacts?${buildQs({ q, name, limit, offset })}`)

export const fetchContact = (id) =>
  apiFetch(`/api/v1/inventory/contacts/${id}`)

export const createContact = (data) =>
  apiFetch('/api/v1/inventory/contacts', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateContact = (id, data) =>
  apiFetch(`/api/v1/inventory/contacts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })

// ── Collection Agents ────────────────────────────────────────────────────────

// How many of the nodes an agent made the last attempt on were collected, and why the others were not.
export const fetchCollectionAgentCollection = (id) =>
  apiFetch(`/api/v1/inventory/collection_agents/${id}/collection`)

export const fetchCollectionAgents = ({ name, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/collection_agents?${buildQs({ name, limit, offset })}`)
    .then(data => {
      if (Array.isArray(data)) return { items: data, total: data.length }
      return { items: data.items ?? [], total: data.total ?? 0 }
    })

export const createCollectionAgent = (payload) =>
  apiFetch('/api/v1/inventory/collection_agents', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const updateCollectionAgent = (id, patch) =>
  apiFetch(`/api/v1/inventory/collection_agents/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteCollectionAgent = (id) =>
  apiFetch(`/api/v1/inventory/collection_agents/${id}`, { method: 'DELETE' })

export const addCollectionAgentNode = (agentId, nodeId) =>
  apiFetch(`/api/v1/inventory/collection_agents/${agentId}/nodes/${nodeId}`, { method: 'POST' })

export const removeCollectionAgentNode = (agentId, nodeId) =>
  apiFetch(`/api/v1/inventory/collection_agents/${agentId}/nodes/${nodeId}`, { method: 'DELETE' })

// Declarative explicit membership — see setAgentNodes in observability.js.
export const setCollectionAgentNodes = (agentId, { node_ids, expected_revision }) =>
  apiFetch(`/api/v1/inventory/collection_agents/${agentId}/nodes`, {
    method: 'PUT',
    body: JSON.stringify({ node_ids, expected_revision }),
  })

export const addCollectionAgentRule = (agentId, rule) =>
  apiFetch(`/api/v1/inventory/collection_agents/${agentId}/rules`, {
    method: 'POST',
    body: JSON.stringify(rule),
  })

export const removeCollectionAgentRule = (agentId, ruleId) =>
  apiFetch(`/api/v1/inventory/collection_agents/${agentId}/rules/${ruleId}`, { method: 'DELETE' })

export const fetchContactAssignments = ({ site_name, contact_name } = {}) =>
  apiFetch(`/api/v1/inventory/contact_assignments?${buildQs({ site_name, contact_name })}`)

export const createContactAssignment = ({ contact_name, site_name }) =>
  apiFetch('/api/v1/inventory/contact_assignments', {
    method: 'POST',
    body: JSON.stringify({ contact_name, site_name }),
  })

export const deleteContactAssignment = (id) =>
  apiFetch(`/api/v1/inventory/contact_assignments/${id}`, { method: 'DELETE' })

export const fetchCredentials = ({ name, limit = 50, offset = 0 } = {}) =>
  apiFetch(`/api/v1/inventory/credentials?${buildQs({ name, limit, offset })}`)

export const fetchCredentialSecret = (id) =>
  apiFetch(`/api/v1/inventory/credentials/${id}/secret`)

export const createCredential = (data) =>
  apiFetch('/api/v1/inventory/credentials', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateCredential = (id, data) =>
  apiFetch(`/api/v1/inventory/credentials/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })

export const deleteCredential = (id) =>
  apiFetch(`/api/v1/inventory/credentials/${id}`, { method: 'DELETE' })

// ── Node ↔ Credential mapping ────────────────────────────────────────────────

export const fetchNodeCredentials = (nodeId) =>
  apiFetch(`/api/v1/inventory/nodes/${nodeId}/credentials`)

export const assignNodeCredential = (nodeId, credentialId) =>
  apiFetch(`/api/v1/inventory/nodes/${nodeId}/credentials`, {
    method: 'POST',
    body: JSON.stringify({ credential_id: credentialId }),
  })

export const removeNodeCredential = (nodeId, credentialId) =>
  apiFetch(`/api/v1/inventory/nodes/${nodeId}/credentials/${credentialId}`, { method: 'DELETE' })

// ── Management Connections ───────────────────────────────────────────────────

export const fetchManagementConnections = (nodeId) =>
  apiFetch(`/api/v1/inventory/management_connections?${buildQs({ node_id: nodeId })}`)

export const createManagementConnection = (data) =>
  apiFetch('/api/v1/inventory/management_connections', {
    method: 'POST',
    body: JSON.stringify(data),
  })

export const updateManagementConnection = (id, patch) =>
  apiFetch(`/api/v1/inventory/management_connections/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })

export const deleteManagementConnection = (id) =>
  apiFetch(`/api/v1/inventory/management_connections/${id}`, { method: 'DELETE' })

// How much of the inventory there is and how its nodes divide (by role, vendor, OS, admin and provisioning status),
// with the sites and nodes of each region, zone and site: of everything, or of what `region`, `availability_zone`
// and `site` allow, as the lists filter.
// A backend from before the summary answers 404: then the counts come from the lists, without the shares.
export const fetchInventorySummary = async ({ region, availability_zone, site } = {}) => {
  try {
    return await apiFetch(`/api/v1/inventory/summary?${buildQs({ region, availability_zone, site })}`)
  } catch (error) {
    if (error?.status !== 404) throw error
    return {
      ...(await fetchStats()), availability_zones: 0,
      nodes_by_role: [], nodes_by_vendor: [], nodes_by_os: [], nodes_by_admin_status: [], nodes_by_provision_status: [],
      per_region: [], per_availability_zone: [], per_site: [],
    }
  }
}
