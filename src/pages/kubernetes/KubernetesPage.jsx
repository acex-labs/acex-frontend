import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useIsFetching, useMutation, useQueryClient } from '@tanstack/react-query'
import { Boxes, GitCompare, Package, Plus, RefreshCw } from 'lucide-react'
import {
  fetchKubernetesAgents, fetchKubernetesClusters, fetchKubernetesComponents, fetchKubernetesPolicies,
  fetchKubernetesVersions, saveKubernetesCluster,
} from '../../api/kubernetes'
import { fetchCredentials } from '../../api/inventory'
import PageHeader from '../../components/ui/PageHeader'
import { FormError } from '../../components/ui/ApiError'
import useKubernetesQuery from './useKubernetesQuery'
import { Badge } from './badges'
import { InventoryTable, QueryError, Section } from './shared'
import { VERSION_COLUMNS } from './columns'
import { BUTTON, CONTROL, ROW_LINK, VERSION_STATUS, clusterHealth, clusterName, clusterPath, dateTime } from './kubernetesUtils'

const TABS = [
  { key: 'clusters', label: 'Clusters', Icon: Boxes },
  { key: 'versions', label: 'Versions', Icon: GitCompare },
  { key: 'components', label: 'Components', Icon: Package },
]

function ClusterForm({ onClose, onSaved }) {
  const [name, setName] = useState('')
  const [agentId, setAgentId] = useState('')
  const [credentialId, setCredentialId] = useState('')
  const agents = useKubernetesQuery(['agents'], fetchKubernetesAgents)
  const credentials = useKubernetesQuery(['credential-options'], () => fetchCredentials())
  const kubeconfigs = credentials.data?.filter(row => row.credential_type === 'kubeconfig') ?? []
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: () => saveKubernetesCluster(null, {
      name: name.trim(),
      agent_id: agentId === '' ? null : Number(agentId),
      credential_id: credentialId === '' ? null : Number(credentialId),
    }),
    onSuccess: row => {
      client.invalidateQueries({ queryKey: ['kubernetes'] })
      onSaved(row)
    },
  })
  return (
    <Section title="Register cluster">
      <form className="space-y-3 p-4" onSubmit={event => { event.preventDefault(); save.mutate() }}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-xs text-subtle">
            Cluster name
            <input className={CONTROL} value={name} onChange={event => setName(event.target.value)} required />
          </label>
          <label className="grid gap-1 text-xs text-subtle">
            Inventory agent
            <select className={CONTROL} value={agentId} onChange={event => setAgentId(event.target.value)}
              disabled={agents.isPending || agents.isError}>
              <option value="">No agent assigned</option>
              {agents.data?.map(agent => <option key={agent.id} value={agent.id}>{agent.name} (#{agent.id})</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-subtle">
            Kubeconfig credential
            <select className={CONTROL} value={credentialId} onChange={event => setCredentialId(event.target.value)}
              disabled={credentials.isPending || credentials.isError}>
              <option value="">No kubeconfig assigned</option>
              {kubeconfigs.map(row => <option key={row.id} value={row.id}>{row.name} (#{row.id})</option>)}
            </select>
          </label>
          <button className={BUTTON} type="submit" disabled={!name.trim() || save.isPending ||
            agents.isPending || agents.isError || credentials.isPending || credentials.isError}>
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
          <button className={BUTTON} type="button" onClick={onClose} disabled={save.isPending}>Cancel</button>
        </div>
        <p className="text-xs text-subtle">Upload the kubeconfig in <Link className={ROW_LINK} to="/settings/credentials">Settings → Credentials</Link> and manage agents in <Link className={ROW_LINK} to="/settings/kubernetes-agents">Settings → Kubernetes Agents</Link>.</p>
        {agents.isError && <QueryError query={agents} label="inventory agents" />}
        {credentials.isError && <QueryError query={credentials} label="kubeconfig credentials" />}
        <FormError error={save.error} fallback="Could not save the Kubernetes cluster." />
      </form>
    </Section>
  )
}

function Clusters({ query }) {
  const navigate = useNavigate()
  const [registering, setRegistering] = useState(false)
  const agents = useKubernetesQuery(['agents'], fetchKubernetesAgents)
  const agentFor = id => agents.data?.find(agent => agent.id === id)
  const columns = [
    { key: 'name', label: 'Cluster', render: name => <span className="font-medium text-content">{name}</span> },
    { key: 'last_snapshot_at', label: 'Status', render: (_, row) => {
      const health = clusterHealth(row, agentFor(row.agent_id))
      return <Badge tone={health.tone}>{health.label}</Badge>
    } },
    { key: 'kubernetes_version', label: 'Kubernetes version', render: value => value ? <code>{value}</code> : '—' },
    { key: 'node_count', label: 'Nodes' },
    { key: 'workload_count', label: 'Workloads' },
    { key: 'site', label: 'Site' },
    { key: 'agent_id', label: 'Agent', render: id => id == null ? '—' : agentFor(id)?.name ?? `Agent #${id}` },
    { key: 'updated_at', label: 'Last snapshot', render: (_, row) => row.last_snapshot_at ? dateTime(row.last_snapshot_at) : 'Not reported' },
  ]
  return (
    <>
      <Section title="Registered clusters" Icon={Boxes} actions={
        <button type="button" className={BUTTON} onClick={() => setRegistering(true)}><Plus size={13} /> Register cluster</button>
      }>
        <InventoryTable query={query} columns={columns} label="clusters" onRowClick={row => navigate(clusterPath(row.id))}
          empty="No Kubernetes clusters are registered in ACEX yet." />
      </Section>
      {registering && <ClusterForm onClose={() => setRegistering(false)} onSaved={row => navigate(clusterPath(row.id))} />}
    </>
  )
}

function Versions({ clusters, clusterId, setCluster }) {
  const [status, setStatus] = useState('')
  const query = useKubernetesQuery(['versions', clusterId, status], signal =>
    fetchKubernetesVersions({ cluster_id: clusterId, status }, signal))
  const rows = query.data?.map(row => ({ ...row, key: `${row.cluster_id}:${row.component_id}` }))
  const clusterRows = clusters.data ?? []
  return (
    <Section title="Tracked versions" Icon={GitCompare} actions={
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Filter versions by cluster" className={CONTROL} value={clusterId} onChange={event => setCluster(event.target.value)}>
          <option value="">All clusters</option>
          {clusterId && !clusterRows.some(row => String(row.id) === clusterId) && (
            <option value={clusterId}>Cluster #{clusterId}</option>
          )}
          {clusterRows.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select>
        <select aria-label="Filter versions by status" className={CONTROL} value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {Object.entries(VERSION_STATUS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
    }>
      {clusters.isError && <QueryError query={clusters} label="cluster filter options" />}
      <InventoryTable query={query} columns={VERSION_COLUMNS} label="tracked versions" rows={rows} rowKey="key"
        empty={clusterId || status ? 'No tracked versions match these filters.' : 'No tracked versions have been reported yet.'} />
    </Section>
  )
}

function Policies({ component, clusters }) {
  const query = useKubernetesQuery(['policies', component.id], signal => fetchKubernetesPolicies(component.id, signal))
  const columns = [
    { key: 'cluster_id', label: 'Scope', render: id => id == null ? 'All clusters' : clusterName(clusters, id) },
    { key: 'version', label: 'Version' },
    { key: 'golden', label: 'Golden', render: value => value ? <Badge tone="good">Yes</Badge> : 'No' },
    { key: 'updated_at', label: 'Updated', render: dateTime },
  ]
  return (
    <Section title={`Version policies · ${component.name}`}>
      <InventoryTable query={query} columns={columns} label="version policies" empty="No version policies are configured for this component." />
    </Section>
  )
}

function Components({ clusters }) {
  const query = useKubernetesQuery(['components'], fetchKubernetesComponents)
  const [selectedId, setSelectedId] = useState(null)
  const component = query.data?.find(row => row.id === selectedId)
  const columns = [
    { key: 'name', label: 'Component', render: (name, row) => (
      <button type="button" className={ROW_LINK} aria-pressed={row.id === selectedId}
        onClick={() => setSelectedId(row.id === selectedId ? null : row.id)}>{name}</button>
    ) },
    { key: 'category', label: 'Category' },
    { key: 'version_from', label: 'Version detected from' },
    { key: 'source_type', label: 'Release source' },
  ]
  return (
    <>
      <Section title="Tracked components" Icon={Package}>
        <InventoryTable query={query} columns={columns} label="tracked components" empty="No components are configured for version tracking." />
      </Section>
      {component && !query.isError && <Policies component={component} clusters={clusters} />}
    </>
  )
}

export default function KubernetesPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(item => item.key === params.get('tab'))?.key ?? 'clusters'
  const clusterId = params.get('cluster') ?? ''
  const clusters = useKubernetesQuery(['clusters'], fetchKubernetesClusters)
  const client = useQueryClient()
  const refreshing = useIsFetching({ queryKey: ['kubernetes'] }) > 0
  const setCluster = (id) => {
    const next = new URLSearchParams(params)
    if (id) next.set('cluster', id)
    else next.delete('cluster')
    setParams(next)
  }

  // Links from before clusters had their own page.
  if (tab === 'clusters' && clusterId) return <Navigate to={clusterPath(clusterId)} replace />

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden">
      <PageHeader title="Kubernetes" description="Inspect cluster inventory, tracked versions, and the agents that report them." actions={
        <button type="button" className={BUTTON} disabled={refreshing}
          onClick={() => client.invalidateQueries({ queryKey: ['kubernetes'] })}>
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
      } />
      <nav aria-label="Kubernetes views" className="flex shrink-0 overflow-x-auto border-b border-edge px-4">
        {TABS.map(({ key, label, Icon }) => {
          const search = new URLSearchParams()
          if (key !== 'clusters') search.set('tab', key)
          if (clusterId && key === 'versions') search.set('cluster', clusterId)
          return (
            <Link key={key} to={{ search: search.toString() }} aria-current={tab === key ? 'page' : undefined}
              className={`flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs ${tab === key ? 'border-brand text-content' : 'border-transparent text-subtle hover:text-content'}`}>
              <Icon size={13} />{label}
            </Link>
          )
        })}
      </nav>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        {tab === 'clusters' && <Clusters query={clusters} />}
        {tab === 'versions' && <Versions clusters={clusters} clusterId={clusterId} setCluster={setCluster} />}
        {tab === 'components' && <Components clusters={clusters.data} />}
      </div>
    </div>
  )
}
