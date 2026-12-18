import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2, X } from 'lucide-react'
import {
  deleteKubernetesCluster, fetchKubernetesAgents, fetchKubernetesCluster, fetchKubernetesNodes,
  fetchKubernetesVersions, fetchKubernetesWorkloads, saveKubernetesCluster,
} from '../../api/kubernetes'
import { fetchCredentials } from '../../api/inventory'
import { usePageAiContext } from '../../context/AiContext'
import { FormError } from '../../components/ui/ApiError'
import useKubernetesQuery from './useKubernetesQuery'
import { Badge, VersionStatus } from './badges'
import { InventoryTable, QueryError, Section, Workloads } from './shared'
import { NODE_COLUMNS, VERSION_COLUMNS } from './columns'
import { ROW_LINK, clusterHealth, dateTime } from './kubernetesUtils'

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'nodes', label: 'Nodes' },
  { key: 'workloads', label: 'Workloads' },
  { key: 'versions', label: 'Versions' },
]
const EDITABLE = ['name', 'description', 'platform', 'site', 'region', 'agent_id', 'credential_id']
const INPUT = 'flex-1 min-w-0 bg-surface-hi border border-edge rounded px-2 py-1 text-xs text-content outline-none focus:border-brand/50 transition-colors'
const HEADER_BUTTON = 'flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors disabled:opacity-40'

const formatBytes = (bytes) => {
  if (!bytes) return '—'
  const gib = bytes / 1024 ** 3
  return gib >= 1 ? `${gib.toFixed(1)} GiB` : `${Math.round(bytes / 1024 ** 2)} MiB`
}
const unique = (values) => [...new Set(values.filter(Boolean))].join(', ') || '—'

function Card({ title, action, children }) {
  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden">
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">{title}</h3>
        {action}
      </div>
      <dl className="px-4 py-1">{children}</dl>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div className="flex gap-4 py-2 border-b border-edge last:border-0 items-center">
      <dt className="w-32 shrink-0 text-[11px] text-subtle">{label}</dt>
      <dd className="text-xs text-content min-w-0 flex-1 break-words">{children ?? '—'}</dd>
    </div>
  )
}

function DetailsLink({ onClick }) {
  return (
    <button onClick={onClick} className="flex items-center gap-0.5 text-[10px] text-subtle hover:text-content transition-colors">
      Details <ChevronRight size={10} />
    </button>
  )
}

function StatTile({ value, label, detail, onClick }) {
  return (
    <button onClick={onClick} className="bg-surface border border-edge rounded-md px-5 py-4 text-left hover:border-brand/40 transition-colors">
      <div className="text-2xl font-semibold text-content tabular-nums">{value ?? <span className="text-subtle animate-pulse">—</span>}</div>
      <div className="text-[10px] uppercase tracking-widest text-subtle mt-0.5">{label}</div>
      {detail && <div className="text-[11px] text-subtle mt-1">{detail}</div>}
    </button>
  )
}

function ClusterCard({ cluster, editing, draft, setDraft, agents, kubeconfigs }) {
  const input = (key, props = {}) => (
    <input className={INPUT} value={draft[key] ?? ''} onChange={e => setDraft(key, e.target.value)} {...props} />
  )
  if (editing) {
    return (
      <Card title="Cluster">
        <Field label="Name">{input('name', { required: true })}</Field>
        <Field label="Description">{input('description')}</Field>
        <Field label="Site">{input('site')}</Field>
        <Field label="Region">{input('region')}</Field>
        <Field label="Inventory agent">
          <select className={INPUT} value={draft.agent_id ?? ''} onChange={e => setDraft('agent_id', e.target.value)}>
            <option value="">No agent assigned</option>
            {agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
          </select>
        </Field>
        <Field label="Kubeconfig">
          <select className={INPUT} value={draft.credential_id ?? ''} onChange={e => setDraft('credential_id', e.target.value)}>
            <option value="">No kubeconfig assigned</option>
            {kubeconfigs.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </Field>
      </Card>
    )
  }
  return (
    <Card title="Cluster">
      <Field label="Name">{cluster.name}</Field>
      <Field label="Description">{cluster.description}</Field>
      <Field label="Platform">{cluster.platform}</Field>
      <Field label="Site">
        {cluster.site && <Link className={ROW_LINK} to={`/network/sites?q=${encodeURIComponent(cluster.site)}`}>{cluster.site}</Link>}
      </Field>
      <Field label="Region">{cluster.region}</Field>
      <Field label="Cluster ID"><span className="font-mono">{cluster.id}</span></Field>
      <Field label="Registered">{dateTime(cluster.created_at)}</Field>
    </Card>
  )
}

function ReportingCard({ cluster, agent, kubeconfig }) {
  const health = clusterHealth(cluster, agent)
  return (
    <Card title="Reporting">
      <Field label="Status"><Badge tone={health.tone}>{health.label}</Badge></Field>
      <Field label="Last snapshot">{cluster.last_snapshot_at ? dateTime(cluster.last_snapshot_at) : 'Not reported'}</Field>
      <Field label="Inventory agent">
        {cluster.agent_id != null && (
          <Link className={ROW_LINK} to={`/settings/kubernetes-agents/${cluster.agent_id}`}>{agent?.name ?? `Agent #${cluster.agent_id}`}</Link>
        )}
        {agent && !agent.enabled && <span className="ml-2 text-amber-400">disabled</span>}
      </Field>
      <Field label="Poll interval">{agent ? `${agent.interval_seconds}s` : null}</Field>
      <Field label="Kubeconfig">
        {cluster.credential_id != null && (
          <Link className={ROW_LINK} to="/settings/credentials">{kubeconfig?.name ?? `Credential #${cluster.credential_id}`}</Link>
        )}
      </Field>
    </Card>
  )
}

function PlatformCard({ nodes }) {
  const rows = nodes.data ?? []
  const cpu = rows.reduce((sum, node) => sum + (Number(node.cpu_capacity) || 0), 0)
  const memory = rows.reduce((sum, node) => sum + (node.memory_capacity_bytes ?? 0), 0)
  return (
    <Card title="Platform">
      {nodes.isError ? <QueryError query={nodes} label="nodes" /> : (
        <>
          <Field label="Kubelet">{unique(rows.map(node => node.kubelet_version))}</Field>
          <Field label="OS image">{unique(rows.map(node => node.os_image))}</Field>
          <Field label="Kernel">{unique(rows.map(node => node.kernel_version))}</Field>
          <Field label="Runtime">{unique(rows.map(node => node.container_runtime))}</Field>
          <Field label="Architecture">{unique(rows.map(node => node.architecture))}</Field>
          <Field label="Capacity">{rows.length ? `${cpu || '—'} CPU · ${formatBytes(memory)}` : null}</Field>
        </>
      )}
    </Card>
  )
}

function VersionsCard({ versions, onShowDetails }) {
  return (
    <Card title="Tracked versions" action={<DetailsLink onClick={onShowDetails} />}>
      {versions.isError ? <QueryError query={versions} label="tracked versions" />
        : versions.isPending ? <div className="py-2 text-xs text-subtle animate-pulse">Loading…</div>
        : !versions.data.length ? <div className="py-2 text-xs text-subtle">No tracked components on this cluster.</div>
        : versions.data.map(row => (
          <Field key={row.component_id} label={row.component_name}>
            <span className="inline-flex flex-wrap items-center gap-2">
              <code>{row.running_versions.join(', ') || '—'}</code>
              <VersionStatus status={row.status} />
              {row.latest_version && <span className="text-subtle">latest {row.latest_version}</span>}
            </span>
          </Field>
        ))}
    </Card>
  )
}

function OverviewTab({ cluster, nodes, workloads, versions, agent, kubeconfig, editing, draft, setDraft, agents, kubeconfigs, setTab }) {
  const nodeRows = nodes.data ?? []
  const workloadRows = workloads.data ?? []
  const readyNodes = nodeRows.filter(node => node.ready).length
  const degraded = workloadRows.filter(row => row.replicas_desired != null && (row.replicas_ready ?? 0) < row.replicas_desired).length
  const namespaces = new Set(workloadRows.map(row => row.namespace)).size
  return (
    <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-4">
          <StatTile value={nodes.isPending ? null : nodeRows.length} label="Nodes"
            detail={nodes.data && `${readyNodes} ready`} onClick={() => setTab('nodes')} />
          <StatTile value={workloads.isPending ? null : workloadRows.length} label="Workloads"
            detail={workloads.data && (degraded ? `${degraded} not fully ready` : 'All ready')} onClick={() => setTab('workloads')} />
          <StatTile value={workloads.isPending ? null : namespaces} label="Namespaces" onClick={() => setTab('workloads')} />
        </div>
        <ClusterCard cluster={cluster} editing={editing} draft={draft} setDraft={setDraft} agents={agents} kubeconfigs={kubeconfigs} />
      </div>
      <div className="flex flex-col gap-4">
        <ReportingCard cluster={cluster} agent={agent} kubeconfig={kubeconfig} />
        <VersionsCard versions={versions} onShowDetails={() => setTab('versions')} />
      </div>
      <PlatformCard nodes={nodes} />
    </div>
  )
}

const NODE_DETAIL_COLUMNS = [
  ...NODE_COLUMNS,
  { key: 'kernel_version', label: 'Kernel' },
  { key: 'cpu_capacity', label: 'CPU' },
  { key: 'memory_capacity_bytes', label: 'Memory', render: formatBytes },
]

function Labels({ labels }) {
  const entries = Object.entries(labels ?? {})
  if (!entries.length) return <p className="text-xs text-subtle">No labels.</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {entries.sort().map(([key, value]) => (
        <code key={key} className="rounded border border-edge bg-canvas px-1.5 py-0.5 text-[11px] text-content">{key}={value}</code>
      ))}
    </div>
  )
}

function NodesTab({ nodes }) {
  const [selected, setSelected] = useState(null)
  const node = nodes.data?.find(row => row.id === selected)
  return (
    <div className="p-6 space-y-4">
      <Section title="Nodes">
        <InventoryTable query={nodes} columns={NODE_DETAIL_COLUMNS} label="nodes" empty="No nodes have been reported for this cluster."
          onRowClick={row => setSelected(row.id === selected ? null : row.id)} />
      </Section>
      {node && (
        <Section title={`Labels · ${node.name}`} actions={
          <button onClick={() => setSelected(null)} aria-label="Close" className="p-1 rounded text-subtle hover:text-content"><X size={13} /></button>
        }>
          <div className="p-4"><Labels labels={node.labels} /></div>
        </Section>
      )}
    </div>
  )
}

function VersionsTab({ versions }) {
  const columns = VERSION_COLUMNS.filter(column => column.key !== 'cluster_name')
  return (
    <div className="p-6">
      <Section title="Tracked versions">
        <InventoryTable query={versions} columns={columns} label="tracked versions" rowKey="component_id"
          empty="No tracked components on this cluster." />
      </Section>
    </div>
  )
}

function DeleteControls({ confirming, onStart, onConfirm, onCancel, pending }) {
  if (!confirming) {
    return <button onClick={onStart} className={`${HEADER_BUTTON} hover:text-red-400`}><Trash2 size={11} /> Delete</button>
  }
  return (
    <div className="flex items-center gap-1">
      <span className="text-[11px] text-red-400">Delete cluster and its inventory?</span>
      <button onClick={onConfirm} disabled={pending} className="px-2 py-1 rounded text-[11px] bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors">Confirm</button>
      <button onClick={onCancel} className="px-2 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content transition-colors">Cancel</button>
    </div>
  )
}

export default function ClusterPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = TABS.find(tab => tab.key === searchParams.get('tab'))?.key ?? 'overview'
  const [draft, setDraft] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const editing = draft != null

  const cluster = useKubernetesQuery(['cluster', id], signal => fetchKubernetesCluster(id, signal))
  const nodes = useKubernetesQuery(['nodes', id], signal => fetchKubernetesNodes(id, signal))
  const workloads = useKubernetesQuery(['workloads', id], signal => fetchKubernetesWorkloads(id, signal))
  const versions = useKubernetesQuery(['versions', id, ''], signal => fetchKubernetesVersions({ cluster_id: id }, signal))
  const agents = useKubernetesQuery(['agents'], fetchKubernetesAgents)
  const credentials = useKubernetesQuery(['credential-options'], () => fetchCredentials())
  const kubeconfigs = credentials.data?.filter(row => row.credential_type === 'kubeconfig') ?? []
  const data = cluster.data
  const agent = agents.data?.find(row => row.id === data?.agent_id)
  const kubeconfig = credentials.data?.find(row => row.id === data?.credential_id)

  const setTab = tab => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    next.set('tab', tab)
    return next
  }, { replace: true })

  const save = useMutation({
    mutationFn: () => saveKubernetesCluster(id, Object.fromEntries(EDITABLE.filter(key => key !== 'platform').map(key => {
      const value = typeof draft[key] === 'string' ? draft[key].trim() : draft[key]
      if (key === 'agent_id' || key === 'credential_id') return [key, value === '' || value == null ? null : Number(value)]
      return [key, key === 'name' ? value : value || null]
    }))),
    onSuccess: () => { client.invalidateQueries({ queryKey: ['kubernetes'] }); setDraft(null) },
  })
  const remove = useMutation({
    mutationFn: () => deleteKubernetesCluster(id),
    onSuccess: () => { client.invalidateQueries({ queryKey: ['kubernetes'] }); navigate('/kubernetes') },
  })

  const startEdit = () => { save.reset(); setDraft(Object.fromEntries(EDITABLE.map(key => [key, data[key] ?? '']))) }
  const cancelEdit = () => { setDraft(null); setConfirmDelete(false) }

  usePageAiContext({
    pageName: `Kubernetes cluster: ${data?.name ?? id}`,
    tabName: TABS.find(tab => tab.key === activeTab)?.label,
    context: data ? [
      `Kubernetes cluster: ${data.name}`,
      `  Version: ${data.kubernetes_version ?? 'unknown'}`,
      `  Nodes: ${data.node_count}, workloads: ${data.workload_count}`,
      `  Last snapshot: ${data.last_snapshot_at ?? 'never'}`,
    ].join('\n') : '',
  })

  const health = data ? clusterHealth(data, agent) : null

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-6 py-3 border-b border-edge shrink-0">
        <Link to="/kubernetes" className="inline-flex items-center gap-1 text-[11px] text-subtle hover:text-content mb-2 transition-colors">
          <ChevronLeft size={11} /> Clusters
        </Link>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-sm font-semibold text-content">{data?.name ?? '—'}</h1>
            {data?.kubernetes_version && <span className="text-[10px] text-subtle font-mono">{data.kubernetes_version}</span>}
            {health && <Badge tone={health.tone}>{health.label}</Badge>}
          </div>
          {data && (
            <div className="flex items-center gap-2">
              {(save.isError || remove.isError) && <span className="text-[11px] text-red-400">{save.isError ? 'Save failed.' : 'Delete failed.'}</span>}
              <DeleteControls confirming={confirmDelete} onStart={() => setConfirmDelete(true)} onCancel={() => setConfirmDelete(false)}
                onConfirm={() => remove.mutate()} pending={remove.isPending} />
              {editing ? (
                <>
                  <button onClick={cancelEdit} className={HEADER_BUTTON}><X size={11} /> Cancel</button>
                  <button onClick={() => save.mutate()} disabled={save.isPending || !draft.name?.trim()}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs bg-brand text-white font-semibold disabled:opacity-40 transition-opacity">
                    <Check size={11} /> {save.isPending ? 'Saving…' : 'Save'}
                  </button>
                </>
              ) : (
                <button onClick={() => { setTab('overview'); startEdit() }} className={HEADER_BUTTON}><Pencil size={11} /> Edit</button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex border-b border-edge px-4 shrink-0">
        {TABS.map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-3 py-2 text-xs border-b-2 -mb-px transition-colors ${activeTab === key ? 'border-brand text-content' : 'border-transparent text-subtle hover:text-content'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto">
        {cluster.isPending ? <div className="p-6 text-xs text-subtle animate-pulse">Loading…</div>
          : cluster.isError ? (
            cluster.error.status === 404
              ? <div className="p-6 text-xs text-subtle">Cluster not found.</div>
              : <QueryError query={cluster} label="the cluster" />
          ) : (
            <>
              {save.isError && <div className="px-6 pt-4"><FormError error={save.error} fallback="Could not save the cluster." /></div>}
              {!data.last_snapshot_at && (
                <p className="mx-6 mt-4 rounded border border-edge bg-surface px-4 py-3 text-xs text-subtle">
                  This cluster has not reported an inventory snapshot yet.
                </p>
              )}
              {activeTab === 'overview' && (
                <OverviewTab cluster={data} nodes={nodes} workloads={workloads} versions={versions} agent={agent} kubeconfig={kubeconfig}
                  editing={editing} draft={draft} setDraft={(key, value) => setDraft(prev => ({ ...prev, [key]: value }))}
                  agents={agents.data ?? []} kubeconfigs={kubeconfigs} setTab={setTab} />
              )}
              {activeTab === 'nodes' && <NodesTab nodes={nodes} />}
              {activeTab === 'workloads' && <div className="p-6"><Workloads clusterId={id} /></div>}
              {activeTab === 'versions' && <VersionsTab versions={versions} />}
            </>
          )}
      </div>
    </div>
  )
}
