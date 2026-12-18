import { useState } from 'react'
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ArrowLeftRight, Plus, X, Trash2, Pencil, ExternalLink } from 'lucide-react'
import {
  fetchAllSites,
  fetchNode,
  updateNodeInstance,
  deleteNodeInstance,
  fetchCredentials,
  fetchNodeCredentials,
  assignNodeCredential,
  removeNodeCredential,
  fetchManagementConnections,
  createManagementConnection,
  updateManagementConnection,
  deleteManagementConnection,
} from '../../api/inventory'
import { usePageAiContext } from '../../context/AiContext'
import ChangeAssetModal from '../../components/nodes/ChangeAssetModal'
import ChangeLogicalNodeModal from '../../components/nodes/ChangeLogicalNodeModal'
import VendorIcon from '../../components/ui/VendorIcon'
import { ADMIN_STATUSES } from '../../components/nodes/nodeStatus'
import { AdminStatusBadge, ProvisionStatusBadge, CollectionBadge } from '../../components/nodes/NodeStatusBadge'
import AgentLink from '../../components/nodes/AgentLink'
import ConfigurationTab from './ConfigurationTab'
import { Age, LastSynced } from '../../components/config/ConfigSync'
import { AuditFields } from '../../components/ui/AuditFields'
import { useConfigSync } from '../../hooks/useConfigSync'
import HardwareTab from '../../components/hardware/HardwareTab'
import LldpTab from './LldpTab'
import { NodeCards, NodeInterfaces, NodeChanges, NodeHardware } from '../../components/nodes/NodeReadouts'
import { toldNode } from '../../components/dashboard/networkHealth'
import { useSiteHealth } from '../../hooks/useSiteHealth'
import { useNodeLive } from '../../hooks/useNetworkHealth'
import { fetchIntentDiff } from '../../api/config'
import { fetchMetricCatalog } from '../../api/metrics'
import { fetchGrafanaDashboards } from '../../api/observability'
import { GRAFANA_URL } from '../../config'

const NODE_OVERVIEW_STARTER_LABELS = [
  { key: 'summarize', label: 'Summarize this node' },
  { key: 'issues',    label: 'Check for issues' },
  { key: 'suggest',   label: 'Suggest improvements' },
]

const NODE_CONFIG_STARTER_LABELS = [
  { key: 'review',   label: 'Review configuration' },
  { key: 'security', label: 'Security assessment' },
  { key: 'explain',  label: 'Explain configuration' },
]

// Configuration's History view, once two snapshots are diffed: these run the backend's
// dedicated analysis endpoint/chain (see ConfigHistory's onAnalysisContext),
// not the chat prompt.
const NODE_HISTORY_STARTER_LABELS = [
  { key: 'explain', label: 'Explain this change',  task: 'explain' },
  { key: 'risk',    label: 'Assess risk',           task: 'risk_assessment' },
  { key: 'align',   label: 'Check alignment',       task: 'alignment' },
]

function section(title, fields) {
  const rows = fields.filter(([, v]) => v != null && v !== '')
  if (!rows.length) return null
  return `${title}:\n${rows.map(([k, v]) => `  ${k}: ${v}`).join('\n')}`
}

function buildOverviewContext(data) {
  if (!data) return ''
  const ln = data.logical_node ?? {}
  const asset = data.asset ?? {}
  const isCluster = asset.type === 'asset_cluster'
  const units = isCluster ? (asset.assets ?? []) : []

  const parts = [
    section('Node Instance', [
      ['Admin status',     data.admin_status],
      ['Provision status', data.provision_status],
      ['Region', data.region],
      ['Availability zone', data.availability_zone],
      ['Created', data.created_at ? new Date(data.created_at).toLocaleDateString('sv-SE') : null],
      ['Updated', data.updated_at ? new Date(data.updated_at).toLocaleDateString('sv-SE') : null],
    ]),
    section('Logical Node', [
      ['Hostname', ln.hostname],
      ['Site',     ln.site],
      ['Role',     ln.role],
      ['Sequence', ln.sequence],
    ]),
    isCluster
      ? `Asset (cluster):\n${units.map((u, i) =>
          `  Unit ${u.cluster_index ?? i + 1}: ${[u.vendor, u.hardware_model].filter(Boolean).join(' ')}` +
          (u.serial_number ? ` SN:${u.serial_number}` : '') +
          ([u.os, u.os_version].filter(Boolean).length ? ` ${[u.os, u.os_version].filter(Boolean).join(' ')}` : '')
        ).join('\n')}`
      : section('Asset', [
          ['Vendor', asset.vendor],
          ['Model',  asset.hardware_model],
          ['Driver', asset.ned_id],
          ['Serial', asset.serial_number],
          ['OS',     [asset.os, asset.os_version].filter(Boolean).join(' ') || null],
        ]),
  ]
  return parts.filter(Boolean).join('\n\n')
}

const TABS = [
  { key: 'overview',      label: 'Overview' },
  { key: 'details',       label: 'Details' },
  { key: 'configuration', label: 'Configuration' },
  { key: 'hardware',      label: 'Hardware' },
  { key: 'lldp',          label: 'LLDP' },
]

function AdminStatusEditor({ status, onChange, pending }) {
  const [editing, setEditing] = useState(false)

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="flex items-center gap-1 group"
        title="Change admin status"
      >
        <AdminStatusBadge status={status} />
        <Pencil size={10} className="text-subtle opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>
    )
  }

  return (
    <select
      autoFocus
      value={status}
      disabled={pending}
      onChange={e => { onChange(e.target.value); setEditing(false) }}
      onBlur={() => setEditing(false)}
      className="bg-surface-hi border border-edge rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-content outline-none focus:border-brand/50 transition-colors"
    >
      {ADMIN_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
    </select>
  )
}

function Field({ label, value }) {
  if (value === undefined || value === null || value === '') return null
  return (
    <div className="flex gap-4 py-2 border-b border-edge last:border-0">
      <dt className="w-36 shrink-0 text-[11px] text-subtle">{label}</dt>
      <dd className="text-xs text-content">{value}</dd>
    </div>
  )
}

function Card({ title, titleAction, children, className = '' }) {
  return (
    <div className={`bg-surface border border-edge rounded-md overflow-hidden ${className}`}>
      {title && (
        <div className="px-4 py-2.5 border-b border-edge shrink-0 flex items-center justify-between">
          <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">{title}</h3>
          {titleAction}
        </div>
      )}
      <dl className="px-4 py-1 overflow-y-auto flex-1">{children}</dl>
    </div>
  )
}

function AssetCard({ asset, onChangeAsset }) {
  const isCluster = asset?.type === 'asset_cluster'
  const units = isCluster ? (asset.assets ?? []) : []
  const assetHref = asset ? (isCluster ? `/network/asset-clusters/${asset.id}` : `/network/assets/${asset.id}`) : null

  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">Asset</h3>
          {asset && (
            <span className="flex items-center gap-1 text-[10px] text-ok-ink font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-ok" />
              Active
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {assetHref && (
            <Link
              to={assetHref}
              className="text-[11px] text-brand hover:text-brand/80 font-semibold transition-colors"
            >
              Edit
            </Link>
          )}
          <button
            onClick={onChangeAsset}
            className="flex items-center gap-1 text-[11px] text-brand hover:text-brand/80 font-semibold transition-colors"
          >
            <ArrowLeftRight size={11} />
            Change
          </button>
        </div>
      </div>

      {!asset ? (
        <div className="flex items-center justify-center flex-1 text-xs text-subtle">No asset assigned.</div>
      ) : (
        <>
          {isCluster ? (
            <>
              {/* Cluster summary row */}
              <div className="px-4 py-2.5 border-b border-edge shrink-0 flex items-center gap-2">
                <span className="text-xs font-medium text-content truncate">{asset.name || 'Cluster'}</span>
                {asset.ned_id && (
                  <span className="ml-auto text-[11px] text-subtle shrink-0">{asset.ned_id}</span>
                )}
              </div>
              {/* Scrollable units */}
              <div className="flex-1 overflow-y-auto">
                {units.map((u, i) => (
                  <div key={i} className="px-4 py-2.5 border-b border-edge/50 last:border-0">
                    <div className="flex items-center gap-2">
                      <VendorIcon vendor={u.vendor} size={13} />
                      <span className="text-xs font-medium text-content truncate">
                        {[u.vendor, u.hardware_model].filter(Boolean).join(' ')}
                      </span>
                      <span className="ml-auto text-[10px] text-subtle shrink-0">
                        Unit {u.cluster_index ?? i + 1}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-3 pl-5 text-[11px] text-subtle">
                      {u.serial_number && <span className="font-mono">SN: {u.serial_number}</span>}
                      {(u.os || u.os_version) && <span>{[u.os, u.os_version].filter(Boolean).join(' ')}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            /* Single asset — alla fält direkt */
            <dl className="px-4 py-1 overflow-y-auto flex-1">
              <div className="flex gap-4 py-2 border-b border-edge">
                <dt className="w-36 shrink-0 text-[11px] text-subtle">Vendor</dt>
                <dd className="flex items-center gap-1.5 text-xs text-content">
                  <VendorIcon vendor={asset.vendor} size={13} />
                  {asset.vendor}
                </dd>
              </div>
              <Field label="Model"  value={asset.hardware_model} />
              <Field label="Driver" value={asset.ned_id} />
              <Field label="Serial" value={asset.serial_number} />
              <Field label="OS"     value={[asset.os, asset.os_version].filter(Boolean).join(' ')} />
            </dl>
          )}
        </>
      )}
    </div>
  )
}

const CONNECTION_TYPES = ['ssh', 'telnet']

function TypeBadge({ children }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-surface-hi text-subtle shrink-0">
      {children}
    </span>
  )
}

function DeleteConfirm({ onConfirm, onCancel, pending }) {
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={onConfirm}
        disabled={pending}
        className="px-1.5 py-0.5 rounded text-[10px] bg-bad/20 text-bad-ink hover:bg-bad/30 transition-colors"
      >
        Confirm
      </button>
      <button
        onClick={onCancel}
        className="px-1.5 py-0.5 rounded text-[10px] border border-edge text-subtle hover:text-content transition-colors"
      >
        Cancel
      </button>
    </div>
  )
}

function ManagementConnectionsCard({ nodeId }) {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ connection_type: 'ssh', target_ip: '', primary: false })
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['management_connections', nodeId],
    queryFn: () => fetchManagementConnections(nodeId),
  })
  const connections = Array.isArray(data) ? data : (data?.items ?? [])

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['management_connections', nodeId] })

  const createMutation = useMutation({
    mutationFn: (payload) => createManagementConnection(payload),
    onSuccess: () => {
      invalidate()
      setAdding(false)
    },
  })

  const setPrimaryMutation = useMutation({
    mutationFn: (id) => updateManagementConnection(id, { primary: true }),
    onSuccess: invalidate,
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteManagementConnection(id),
    onSuccess: () => {
      invalidate()
      setConfirmDeleteId(null)
    },
  })

  const openAdd = () => {
    setForm({ connection_type: 'ssh', target_ip: '', primary: connections.length === 0 })
    setAdding(true)
  }

  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between shrink-0">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">Management Connections</h3>
        {!adding && (
          <button
            onClick={openAdd}
            className="flex items-center gap-1 text-[11px] text-brand hover:text-brand/80 font-semibold transition-colors"
          >
            <Plus size={11} />
            Add
          </button>
        )}
      </div>

      {setPrimaryMutation.isError && (
        <div role="alert" className="px-4 py-2 border-b border-edge/50 text-[11px] text-bad-ink">
          Failed to set the primary connection.
        </div>
      )}
      {deleteMutation.isError && (
        <div role="alert" className="px-4 py-2 border-b border-edge/50 text-[11px] text-bad-ink">
          Failed to delete the connection.
        </div>
      )}

      {isLoading ? (
        <div className="px-4 py-3 text-xs text-subtle animate-pulse">Loading…</div>
      ) : connections.length === 0 && !adding ? (
        <div className="px-4 py-3 text-xs text-subtle">No management connections configured.</div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {connections.map(conn => (
            <div key={conn.id} className="px-4 py-2.5 border-b border-edge/50 last:border-0 flex items-center gap-2">
              <TypeBadge>{conn.connection_type}</TypeBadge>
              <span className="text-xs text-content font-mono truncate">{conn.target_ip || '—'}</span>
              <div className="ml-auto flex items-center gap-2 shrink-0">
                {conn.primary ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-ok/10 text-ok-ink">
                    Primary
                  </span>
                ) : (
                  <button
                    onClick={() => setPrimaryMutation.mutate(conn.id)}
                    disabled={setPrimaryMutation.isPending}
                    className="text-[10px] text-brand hover:text-brand/80 font-semibold transition-colors disabled:opacity-40"
                  >
                    Set primary
                  </button>
                )}
                {confirmDeleteId === conn.id ? (
                  <DeleteConfirm
                    pending={deleteMutation.isPending}
                    onConfirm={() => deleteMutation.mutate(conn.id)}
                    onCancel={() => setConfirmDeleteId(null)}
                  />
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(conn.id)}
                    className="text-subtle hover:text-bad-ink transition-colors"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}

          {adding && (
            <div className="px-4 py-3 border-b border-edge/50 last:border-0 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={form.connection_type}
                  onChange={e => setForm(f => ({ ...f, connection_type: e.target.value }))}
                  className="bg-surface-hi border border-edge rounded px-2 py-1.5 text-xs text-content outline-none focus:border-brand/50 transition-colors"
                >
                  {CONNECTION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <input
                  type="text"
                  placeholder="IP or hostname"
                  value={form.target_ip}
                  onChange={e => setForm(f => ({ ...f, target_ip: e.target.value }))}
                  autoFocus
                  className="bg-surface-hi border border-edge rounded px-2 py-1.5 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors"
                />
              </div>
              <label className="flex items-center gap-2 text-[11px] text-subtle">
                <input
                  type="checkbox"
                  checked={form.primary}
                  onChange={e => setForm(f => ({ ...f, primary: e.target.checked }))}
                  className="accent-brand"
                />
                Set as primary
              </label>
              {createMutation.isError && (
                <div className="text-[11px] text-bad-ink">Failed to add connection.</div>
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => createMutation.mutate({ node_id: Number(nodeId), ...form })}
                  disabled={!form.target_ip || createMutation.isPending}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-brand text-white rounded disabled:opacity-40 transition-opacity"
                >
                  {createMutation.isPending ? 'Saving…' : 'Save'}
                </button>
                <button
                  onClick={() => setAdding(false)}
                  className="px-2.5 py-1 text-[11px] text-subtle hover:text-content border border-edge rounded transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function NodeCredentialsCard({ nodeId }) {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [selectedCredentialId, setSelectedCredentialId] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['node_credentials', nodeId],
    queryFn: () => fetchNodeCredentials(nodeId),
  })
  const mapped = Array.isArray(data) ? data : (data?.items ?? [])

  const { data: credData } = useQuery({
    queryKey: ['credentials-picker'],
    queryFn: () => fetchCredentials({ limit: 1000 }),
    enabled: adding,
  })
  const allCredentials = credData?.items ?? (Array.isArray(credData) ? credData : [])
  const mappedIds = new Set(mapped.map(m => m.credential_id))
  const available = allCredentials.filter(c => !mappedIds.has(c.id))

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['node_credentials', nodeId] })

  const assignMutation = useMutation({
    mutationFn: (credentialId) => assignNodeCredential(nodeId, credentialId),
    onSuccess: () => {
      invalidate()
      setAdding(false)
      setSelectedCredentialId('')
    },
  })

  const removeMutation = useMutation({
    mutationFn: (credentialId) => removeNodeCredential(nodeId, credentialId),
    onSuccess: () => {
      invalidate()
      setConfirmDeleteId(null)
    },
  })

  const openAdd = () => {
    setSelectedCredentialId('')
    setAdding(true)
  }

  return (
    <div className="bg-surface border border-edge rounded-md overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 border-b border-edge flex items-center justify-between shrink-0">
        <h3 className="text-[10px] font-semibold uppercase tracking-widest text-subtle">Credentials</h3>
        {!adding && (
          <button
            onClick={openAdd}
            className="flex items-center gap-1 text-[11px] text-brand hover:text-brand/80 font-semibold transition-colors"
          >
            <Plus size={11} />
            Add
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="px-4 py-3 text-xs text-subtle animate-pulse">Loading…</div>
      ) : mapped.length === 0 && !adding ? (
        <div className="px-4 py-3 text-xs text-subtle">No credentials mapped to this node.</div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {mapped.map(nc => (
            <div key={nc.id} className="px-4 py-2.5 border-b border-edge/50 last:border-0 flex items-center gap-2">
              <TypeBadge>{nc.credential_type ?? '—'}</TypeBadge>
              <span className="text-xs text-content truncate">{nc.credential_name ?? `#${nc.credential_id}`}</span>
              <div className="ml-auto shrink-0">
                {confirmDeleteId === nc.credential_id ? (
                  <DeleteConfirm
                    pending={removeMutation.isPending}
                    onConfirm={() => removeMutation.mutate(nc.credential_id)}
                    onCancel={() => setConfirmDeleteId(null)}
                  />
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(nc.credential_id)}
                    className="text-subtle hover:text-bad-ink transition-colors"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}

          {adding && (
            <div className="px-4 py-3 border-b border-edge/50 last:border-0 space-y-2">
              <select
                value={selectedCredentialId}
                onChange={e => setSelectedCredentialId(e.target.value)}
                autoFocus
                className="w-full bg-surface-hi border border-edge rounded px-2 py-1.5 text-xs text-content outline-none focus:border-brand/50 transition-colors"
              >
                <option value="">Select a credential…</option>
                {available.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({c.credential_type})</option>
                ))}
              </select>
              {assignMutation.isError && (
                <div className="text-[11px] text-bad-ink">Failed to map credential.</div>
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => assignMutation.mutate(Number(selectedCredentialId))}
                  disabled={!selectedCredentialId || assignMutation.isPending}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-brand text-white rounded disabled:opacity-40 transition-opacity"
                >
                  {assignMutation.isPending ? 'Saving…' : 'Save'}
                </button>
                <button
                  onClick={() => setAdding(false)}
                  className="px-2.5 py-1 text-[11px] text-subtle hover:text-content border border-edge rounded transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// What the collection agents found on their last try, and when the node's configuration was last read and last changed.
// A node no agent has reported on yet has no `collection`.
function CollectionCard({ collection, sync, syncKnown }) {
  const failing = collection?.status === 'failing'
  const status = collection ? <CollectionBadge collection={collection} showOk /> : 'Not reported by a collection agent yet'
  return (
    <Card title="Collection" className="flex flex-col">
      <Field label="Status" value={status} />
      {failing && <Field label="Not collected since" value={collection.failing_since ? <Age iso={collection.failing_since} /> : null} />}
      {failing && <Field label="Attempts in a row" value={collection.consecutive_failures || null} />}
      {failing && <Field label="Reason" value={collection.message} />}
      <Field label="Last attempt" value={collection?.last_attempt_at ? <Age iso={collection.last_attempt_at} /> : null} />
      <Field label="Agent" value={collection?.agent_id != null ? <AgentLink collection={collection} /> : null} />
      <Field label="Config last synced" value={syncKnown ? <LastSynced snapshot={sync} /> : null} />
      <Field label="Config last changed" value={sync ? <Age iso={sync.created_at} /> : null} />
    </Card>
  )
}

function DetailsTab({ data, nodeId, onChangeAsset, onChangeLogicalNode }) {
  const ln = data.logical_node ?? {}
  const { data: sync, isSuccess: syncKnown } = useConfigSync(nodeId)
  return (
    <div className="overflow-auto flex-1 p-6 grid grid-cols-1 lg:grid-cols-2 auto-rows-max gap-4">
      <Card title="Node Instance" className="flex flex-col">
        <Field label="Admin status"     value={data.admin_status} />
        <Field label="Provision status" value={data.provision_status} />
        <Field label="Region" value={data.region} />
        <Field label="Availability zone" value={data.availability_zone} />
        <AuditFields item={data} labelClass="w-36" updatedByLabel="Last edited by" />
      </Card>
      <CollectionCard collection={data.collection} sync={sync} syncKnown={syncKnown} />
      <Card
        title="Logical Node"
        className="flex flex-col"
        titleAction={(
          <div className="flex items-center gap-3">
            {data.logical_node_id && (
              <Link
                to={`/network/logical-nodes/${data.logical_node_id}`}
                className="text-[11px] text-brand hover:text-brand/80 font-semibold transition-colors"
              >
                Edit
              </Link>
            )}
            <button
              onClick={onChangeLogicalNode}
              className="flex items-center gap-1 text-[11px] text-brand hover:text-brand/80 font-semibold transition-colors"
            >
              <ArrowLeftRight size={11} />
              Change
            </button>
          </div>
        )}
      >
        <Field label="Hostname" value={ln.hostname} />
        <Field label="Site"     value={ln.site} />
        <Field label="Role"     value={ln.role} />
        <Field label="Sequence" value={ln.sequence} />
      </Card>
      <AssetCard asset={data.asset} onChangeAsset={onChangeAsset} />
      <ManagementConnectionsCard nodeId={nodeId} />
      <NodeCredentialsCard nodeId={nodeId} />
    </div>
  )
}

// The node for whoever looks after it, on one screen: its state now in cards; its interfaces, those to look at first;
// beside them the changes of its configuration and what its hardware is made of. The interface table and the changes keep a height of their own and
// scroll within it.
function LiveTab({ nodeId, hostname, live, intent, operStates, onOpenHardware }) {
  const [picked, setPicked] = useState(null)
  return (
    <div className="flex-1 min-h-0 p-6 flex flex-col gap-5 overflow-auto xl:overflow-hidden">
      {live.stale && (
        <div className="text-[11px] text-warn-ink -mb-2">
          Telemetry did not answer{live.asOf ? `; as of ${live.asOf.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
        </div>
      )}
      <NodeCards live={live} intent={intent} picked={picked} onPick={setPicked} onOpenHardware={onOpenHardware} />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 xl:flex-1 xl:min-h-0">
        <NodeInterfaces
          className="xl:col-span-2 h-[460px] xl:h-auto xl:min-h-0"
          interfaces={live.interfaces}
          loading={live.loading}
          picked={picked}
          onClearPick={() => setPicked(null)}
          operStates={operStates}
        />
        <div className="flex flex-col gap-4 min-w-0 xl:min-h-0">
          <NodeChanges nodeId={nodeId} hostname={hostname} uptime={live.uptime} className="h-[260px] xl:h-auto xl:max-h-[45%] shrink-0" />
          <NodeHardware hardware={live.hardware} onOpen={onOpenHardware} className="h-[360px] xl:h-auto xl:flex-1 xl:min-h-0" />
        </div>
      </div>
    </div>
  )
}

// The node's state in a line beside its name: a dot and what is wrong, or that all measured is well.
function NodeState({ health }) {
  if (!health) return null
  return (
    <span className="flex items-center gap-2 text-xs text-content min-w-0">
      <span
        className="inline-block w-2 h-2 rounded-full shrink-0"
        style={health.status === 'unmeasured'
          ? { border: '1.5px solid var(--status-unmeasured)' }
          : { background: `var(--status-${health.status})` }}
      />
      <span className="truncate">{toldNode(health)}</span>
    </span>
  )
}

export default function NodePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') ?? 'overview'
  const configSub = searchParams.get('sub') ?? 'desired'
  const onHistory = activeTab === 'configuration' && configSub === 'history'
  const [showChangeAsset, setShowChangeAsset] = useState(false)
  const [showChangeLogicalNode, setShowChangeLogicalNode] = useState(false)
  const [tabContext, setTabContext] = useState('')
  const [diffPayload, setDiffPayload] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['node', id],
    queryFn: () => fetchNode(id),
  })

  const siteHealth = useSiteHealth()
  const live = useNodeLive(id, siteHealth.flags, siteHealth.collected)
  const intent = useQuery({ queryKey: ['config-intent-diff', id], queryFn: () => fetchIntentDiff(id) })
  const { data: catalog } = useQuery({ queryKey: ['metrics', 'catalog'], queryFn: fetchMetricCatalog, staleTime: 5 * 60_000, retry: false })
  const operStates = catalog?.find(m => m.name === 'interface.oper_status')?.states
  const { data: dashboards } = useQuery({ queryKey: ['grafana-dashboards'], queryFn: fetchGrafanaDashboards, retry: false, staleTime: 5 * 60_000 })
  const { data: allSites = [] } = useQuery({ queryKey: ['all-sites'], queryFn: fetchAllSites, staleTime: 120_000 })

  const statusMutation = useMutation({
    mutationFn: (admin_status) => updateNodeInstance(id, { admin_status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['node', id] })
      queryClient.invalidateQueries({ queryKey: ['nodes'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteNodeInstance(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nodes'] })
      navigate('/network/nodes')
    },
  })

  const setConfigSub = (sub) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.set('sub', sub)
      return next
    }, { replace: true })
  }

  const setTab = (tab) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.set('tab', tab)
      return next
    }, { replace: true })
  }

  const hostname = data?.logical_node?.hostname ?? `Node ${id}`
  const site = data?.logical_node?.site
  const siteId = allSites.find(s => s.name === site)?.id
  const grafana = dashboards?.some(d => d.uid === 'acex-node') && site && data?.logical_node?.hostname
    ? `${GRAFANA_URL}/d/acex-node?${new URLSearchParams({ 'var-site': site, 'var-node': data.logical_node.hostname })}`
    : null

  const aiContext = data
    ? activeTab === 'overview'
      ? [buildOverviewContext(data), live.health && `State now: ${toldNode(live.health)}`,
        ...live.interfaces.filter(i => i.state === 'warn').map(i => `Interface ${i.name}: ${[i.errors > 0 && 'errors', i.discards > 0 && 'discards', i.full && 'full'].filter(Boolean).join(', ')}`),
      ].filter(Boolean).join('\n')
      : activeTab === 'details' ? buildOverviewContext(data) : tabContext
    : ''

  const starters =
    activeTab === 'overview' || activeTab === 'details' ? NODE_OVERVIEW_STARTER_LABELS :
    onHistory ? (diffPayload ? NODE_HISTORY_STARTER_LABELS : []) :
    NODE_CONFIG_STARTER_LABELS

  const placeholder =
    activeTab === 'overview' || activeTab === 'details' ? 'Ask about this node…' :
    onHistory ? 'Ask about the config history…' :
    'Ask about the configuration…'

  usePageAiContext({
    pageName: `Node: ${hostname}`,
    tabName: onHistory ? 'Configuration history' : TABS.find(t => t.key === activeTab)?.label,
    context: aiContext,
    starters,
    placeholder,
    taskPayload: onHistory ? diffPayload : null,
  })

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-6 py-3 border-b border-edge shrink-0">
        <Link
          to="/network/nodes"
          className="inline-flex items-center gap-1 text-[11px] text-subtle hover:text-content mb-2 transition-colors"
        >
          <ChevronLeft size={11} />
          Nodes
        </Link>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-content">
              {isLoading ? '—' : hostname}
            </h1>
            {data?.admin_status && (
              <AdminStatusEditor
                status={data.admin_status}
                pending={statusMutation.isPending}
                onChange={(status) => statusMutation.mutate(status)}
              />
            )}
            {data?.provision_status && <ProvisionStatusBadge status={data.provision_status} />}
            <CollectionBadge collection={data?.collection} />
            {site && (
              <span className="text-[11px] text-subtle shrink-0">
                {siteId ? <Link to={`/network/sites/${siteId}`} className="hover:text-content">{site}</Link> : site}
                {data?.region && <> · {data.region}</>}
              </span>
            )}
            {live.health && <><span className="w-px h-3.5 bg-edge shrink-0" /><NodeState health={live.health} /></>}
          </div>

          {!isLoading && data && (
            <div className="flex items-center gap-2 shrink-0">
            {grafana && (
              <a
                href={grafana}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors"
              >
                <ExternalLink size={11} />
                Grafana
              </a>
            )}
            {deleteConfirm ? (
              <div className="flex items-center gap-1">
                {deleteMutation.isError && (
                  <span className="text-[11px] text-bad-ink mr-1">Delete failed.</span>
                )}
                <span className="text-[11px] text-bad-ink">Delete?</span>
                <button
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                  className="px-2 py-1 rounded text-[11px] bg-bad/20 text-bad-ink hover:bg-bad/30 transition-colors"
                >
                  Confirm
                </button>
                <button
                  onClick={() => setDeleteConfirm(false)}
                  className="px-2 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content transition-colors"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setDeleteConfirm(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border border-edge text-subtle hover:text-bad-ink transition-colors"
              >
                <Trash2 size={11} />
                Delete
              </button>
            )}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-edge px-4 shrink-0">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={[
              'px-3 py-2 text-xs border-b-2 -mb-px transition-colors',
              activeTab === key
                ? 'border-brand text-content'
                : 'border-transparent text-subtle hover:text-content',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {isLoading ? (
          <div className="p-6 text-xs text-subtle animate-pulse">Loading…</div>
        ) : !data ? (
          <div className="p-6 text-xs text-subtle">Node not found.</div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <LiveTab nodeId={id} hostname={hostname} live={live} intent={intent} operStates={operStates} onOpenHardware={() => setTab('hardware')} />
            )}
            {activeTab === 'details' && (
              <DetailsTab
                data={data}
                nodeId={id}
                onChangeAsset={() => setShowChangeAsset(true)}
                onChangeLogicalNode={() => setShowChangeLogicalNode(true)}
              />
            )}
            {activeTab === 'configuration' && (
              <ConfigurationTab
                nodeId={id}
                logicalNodeId={data?.logical_node_id}
                nodeHostname={hostname}
                sub={configSub}
                onSubChange={setConfigSub}
                onContextChange={setTabContext}
                onAnalysisContext={setDiffPayload}
              />
            )}
            {activeTab === 'hardware' && <HardwareTab nodeId={id} data={data} />}
            {activeTab === 'lldp'     && <LldpTab nodeId={id} hostname={data?.logical_node?.hostname} siteName={data?.logical_node?.site} />}
          </>
        )}
      </div>
      {showChangeAsset && (
        <ChangeAssetModal
          nodeId={id}
          onClose={() => setShowChangeAsset(false)}
        />
      )}
      {showChangeLogicalNode && (
        <ChangeLogicalNodeModal
          nodeId={id}
          currentHostname={hostname}
          onClose={() => setShowChangeLogicalNode(false)}
        />
      )}
    </div>
  )
}
