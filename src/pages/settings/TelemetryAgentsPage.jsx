import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, X, FileCode2, TriangleAlert, Pencil } from 'lucide-react'
import {
  fetchTelemetryAgents, createTelemetryAgent, deleteTelemetryAgent, updateTelemetryAgent,
  setAgentNodes,
  addAgentRule, removeAgentRule,
  fetchObservabilityOutputs,
  fetchAgentConfig,
  fetchTelemetryAgent,
} from '../../api/observability'
import { useQueryParams } from '../../hooks/useQueryParams'
import PageHeader from '../../components/ui/PageHeader'
import TableToolbar from '../../components/table/TableToolbar'
import DataTable from '../../components/table/DataTable'
import Pagination from '../../components/table/Pagination'
import MatchRulesPanel from '../../components/agents/MatchRulesPanel'
import NodeAssignmentPanel from '../../components/agents/NodeAssignmentPanel'
import { useAgentNodeSet } from '../../components/agents/useAgentNodeSet'
import NodeCoverageModal from '../../components/agents/NodeCoverageModal'
import DeployInstructionsPanel from '../../components/agents/DeployInstructionsPanel'
import SnmpSyslogSettingsPanel from '../../components/agents/SnmpSyslogSettingsPanel'
import SnmpSyslogFields from '../../components/agents/SnmpSyslogFields'
import { SNMP_SYSLOG_DEFAULTS, snmpSyslogFormFromAgent, snmpSyslogPayload } from '../../components/agents/agentUtils'
import { getAgentStatus, getConfigSyncStatus, timeAgo, statusClasses, coverageCounts } from '../../components/agents/agentUtils'
import { AuditSummary } from '../../components/ui/AuditFields'

const CAPABILITIES = [
  { value: 'snmp',          label: 'SNMP'          },
  { value: 'icmp',          label: 'ICMP'          },
  { value: 'snmp_trap',     label: 'SNMP Trap'     },
  { value: 'syslog_rfc5424', label: 'Syslog RFC5424' },
  { value: 'mdt',           label: 'MDT'           },
]

const ALL_CAPS = CAPABILITIES.map(c => c.value)
const capLabel = cap => CAPABILITIES.find(c => c.value === cap)?.label ?? cap

const DEFAULTS = { name: '', limit: 50, offset: 0 }
const FILTERS  = [{ key: 'name', label: 'Name', width: '180px' }]

function CapBadge({ label }) {
  return (
    <span className="px-1.5 py-0.5 text-[10px] font-medium rounded text-brand bg-brand/10 border border-brand/20">
      {label}
    </span>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-subtle">{title}</span>
        <div className="flex-1 h-px bg-edge" />
      </div>
      {children}
    </div>
  )
}

export default function TelemetryAgentsPage() {
  const qc = useQueryClient()
  const [params, setParams] = useQueryParams(DEFAULTS)
  const [selectedId, setSelectedId] = useState(null)

  // Create modal
  const [showCreate, setShowCreate] = useState(false)
  const emptyCreateForm = () => ({ name: '', description: '', capabilities: [...ALL_CAPS], ...SNMP_SYSLOG_DEFAULTS })
  const [createForm, setCreateForm] = useState(emptyCreateForm)

  // Edit modal — name, description, capabilities (+ receiver settings)
  const [editForm, setEditForm] = useState(null)

  // Browse resolved nodes — null when closed, otherwise the tab to open on
  const [coverageTab, setCoverageTab] = useState(null)

  // Delete loading
  const [deleting, setDeleting] = useState(false)

  // ── Data ─────────────────────────────────────────────────────────────────────
  const { data, isLoading } = useQuery({
    queryKey: ['telemetry-agents', params],
    queryFn: () => fetchTelemetryAgents(params),
    placeholderData: keepPreviousData,
    refetchInterval: 10000,
  })

  const agents  = data?.items ?? []
  const total   = data?.total ?? 0
  const selected = agents.find(a => a.id === selectedId) ?? null

  // The listing omits `node_coverage` (costly to compute), so fetch the
  // selected agent. Keyed on config_revision to refetch when the agent
  // changes; the interval catches node-side fixes (e.g. an added mgmt IP).
  const { data: detail } = useQuery({
    queryKey: ['telemetry-agents', 'detail', selected?.id, selected?.config_revision],
    queryFn: () => fetchTelemetryAgent(selected.id),
    enabled: !!selected,
    refetchInterval: 60000,
  })
  const coverage = detail?.id === selected?.id ? detail?.node_coverage : undefined

  const invalidate = () => qc.invalidateQueries({ queryKey: ['telemetry-agents'] })

  // ── Mutations ─────────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: createTelemetryAgent,
    onSuccess: () => { invalidate(); setShowCreate(false); setCreateForm(emptyCreateForm()) },
  })

  const agentPayload = (form) => ({
    name: form.name.trim(),
    description: form.description || null,
    capabilities: form.capabilities,
    ...(form.capabilities.includes('snmp_trap') || form.capabilities.includes('syslog_rfc5424')
      ? snmpSyslogPayload(form)
      : {}),
  })

  const handleCreate = () => createMutation.mutate(agentPayload(createForm))

  const editMutation = useMutation({
    mutationFn: ({ id, payload }) => updateTelemetryAgent(id, payload),
    onSuccess: () => { invalidate(); setEditForm(null) },
  })

  const handleOpenEdit = () => {
    editMutation.reset()
    setEditForm({
      name: selected.name,
      description: selected.description ?? '',
      capabilities: [...(selected.capabilities ?? [])],
      ...snmpSyslogFormFromAgent(selected),
    })
  }

  const handleSaveEdit = () => {
    const payload = agentPayload(editForm)
    // PATCH ignores null description; send "" so it can be cleared.
    if (payload.description === null) payload.description = ''
    editMutation.mutate({ id: selected.id, payload })
  }

  const handleDelete = async () => {
    if (!selected) return
    setDeleting(true)
    try {
      await deleteTelemetryAgent(selected.id)
      invalidate()
      setSelectedId(null)
    } finally {
      setDeleting(false)
    }
  }

  const nodeSet = useAgentNodeSet(selected, setAgentNodes, invalidate)
  const handleAddNodes       = (nodeIds) => nodeSet.add(nodeIds)
  const handleRemoveNode     = (nodeId)  => nodeSet.remove(nodeId)
  const handleRemoveAllNodes = ()        => nodeSet.clear()

  const handleAddRule = async (payload) => {
    await addAgentRule(selected.id, payload)
    invalidate()
  }

  const handleRemoveRule = async (ruleId) => {
    await removeAgentRule(selected.id, ruleId)
    invalidate()
  }

  const handleUpdateAgent = async (payload) => {
    await updateTelemetryAgent(selected.id, payload)
    invalidate()
  }

  const toggleCap = (setForm) => (cap) => {
    setForm(p => ({
      ...p,
      capabilities: p.capabilities.includes(cap)
        ? p.capabilities.filter(c => c !== cap)
        : [...p.capabilities, cap],
    }))
  }

  // ── Columns ───────────────────────────────────────────────────────────────────
  const COLUMNS = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'description', label: 'Description' },
    {
      key: 'capabilities', label: 'Capabilities',
      render: (caps) => (
        <div className="flex flex-wrap gap-1">
          {(caps || []).map(c => {
            const info = CAPABILITIES.find(x => x.value === c)
            return <CapBadge key={c} label={info?.label ?? c} />
          })}
        </div>
      ),
    },
    {
      key: 'resolved_nodes', label: 'Nodes',
      render: (v) => <span className="font-medium">{(v || []).length}</span>,
    },
    {
      key: 'config_revision', label: 'Rev',
      render: (v, row) => {
        const sync = getConfigSyncStatus(row)
        return (
          <span className="flex items-center gap-1.5" title={sync.tip}>
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${sync.variant === 'green' ? 'bg-emerald-400' : sync.variant === 'yellow' ? 'bg-amber-400' : 'bg-subtle'}`} />
            <span className="text-xs">{row.config_revision || 0}</span>
          </span>
        )
      },
    },
    {
      key: 'acked_at', label: 'Status',
      render: (v, row) => {
        const s = getAgentStatus(row)
        return (
          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${statusClasses(s.variant)}`}>
            {s.label}
          </span>
        )
      },
    },
  ]

  // ── Layout ────────────────────────────────────────────────────────────────────
  const handleRowClick = (row) => setSelectedId(prev => prev === row.id ? null : row.id)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Telemetry Agents"
        description={total > 0 ? `${total} agent${total !== 1 ? 's' : ''}` : undefined}
        actions={
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold border border-edge text-subtle hover:text-content transition-colors"
          >
            <Plus size={12} />
            Add agent
          </button>
        }
      />

      <TableToolbar
        filters={FILTERS}
        values={{ name: params.name }}
        onChange={vals => setParams({ ...vals, offset: 0 })}
      />

      {selected ? (
        // Split view: table (fixed height) + detail panel
        <div className="flex flex-col flex-1 min-h-0">
          <div className="overflow-auto border-b border-edge" style={{ height: '260px' }}>
            <DataTable
              columns={COLUMNS}
              data={agents}
              isLoading={isLoading}
              onRowClick={handleRowClick}
            />
          </div>
          <Pagination
            offset={params.offset}
            limit={params.limit}
            total={total}
            onChange={offset => setParams({ offset })}
          />
          <div className="flex-1 overflow-auto">
            <DetailPanel
              agent={selected}
              onClose={() => setSelectedId(null)}
              onEdit={handleOpenEdit}
              onDelete={handleDelete}
              deleting={deleting}
              onAddNodes={handleAddNodes}
              onRemoveNode={handleRemoveNode}
              onRemoveAllNodes={handleRemoveAllNodes}
              onAddRule={handleAddRule}
              onRemoveRule={handleRemoveRule}
              coverage={coverage}
              onBrowseResolved={(tab = 'all') => setCoverageTab(tab)}
              onUpdateAgent={handleUpdateAgent}
            />
          </div>
        </div>
      ) : (
        // Full table view
        <>
          <DataTable
            columns={COLUMNS}
            data={agents}
            isLoading={isLoading}
            onRowClick={handleRowClick}
          />
          <Pagination
            offset={params.offset}
            limit={params.limit}
            total={total}
            onChange={offset => setParams({ offset })}
          />
        </>
      )}

      {/* Modals */}
      {showCreate && (
        <AgentFormModal
          mode="create"
          form={createForm}
          onChange={setCreateForm}
          onToggleCap={toggleCap(setCreateForm)}
          onSave={handleCreate}
          saving={createMutation.isPending}
          error={createMutation.error}
          onClose={() => setShowCreate(false)}
        />
      )}

      {editForm && selected && (
        <AgentFormModal
          mode="edit"
          form={editForm}
          onChange={setEditForm}
          onToggleCap={toggleCap(setEditForm)}
          onSave={handleSaveEdit}
          saving={editMutation.isPending}
          error={editMutation.error}
          onClose={() => setEditForm(null)}
        />
      )}

      {coverageTab && selected && (
        <NodeCoverageModal
          coverage={coverage}
          capabilityLabel={capLabel}
          capabilityOrder={ALL_CAPS}
          initialTab={coverageTab}
          onClose={() => setCoverageTab(null)}
        />
      )}
    </div>
  )
}

// ── Detail Panel ──────────────────────────────────────────────────────────────

function DetailPanel({ agent, coverage, onClose, onEdit, onDelete, deleting, onAddNodes, onRemoveNode, onRemoveAllNodes, onAddRule, onRemoveRule, onBrowseResolved, onUpdateAgent }) {
  const status   = getAgentStatus(agent)
  const sync     = getConfigSyncStatus(agent)
  const explicit = agent.nodes ?? []
  const resolved = agent.resolved_nodes ?? []
  const rules    = agent.rules ?? []
  const [showConfig, setShowConfig] = useState(false)

  const counts = coverageCounts(coverage ?? [])
  const incomplete = counts.partial + counts.excluded

  return (
    <div className="border-b border-edge">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-edge">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-content">{agent.name}</h2>
            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${statusClasses(status.variant)}`}>
              {status.label}
            </span>
          </div>
          {agent.description && <p className="text-xs text-subtle mt-0.5">{agent.description}</p>}
          <AuditSummary item={agent} className="mt-1" />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="flex items-center gap-1.5 px-3 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors"
          >
            <Pencil size={11} />
            Edit
          </button>
          <button
            onClick={() => setShowConfig(true)}
            className="flex items-center gap-1.5 px-3 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors"
          >
            <FileCode2 size={11} />
            View config
          </button>
          {showConfig && (
            <AgentConfigModal agentId={agent.id} agentName={agent.name} onClose={() => setShowConfig(false)} />
          )}
          <button
            onClick={onDelete}
            disabled={deleting}
            className="px-3 py-1 rounded text-xs border border-red-500/20 text-red-400/70 hover:text-red-400 hover:border-red-500/40 transition-colors disabled:opacity-40"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-6 px-6 py-3 border-b border-edge bg-surface/50">
        {[
          { label: 'Capabilities', value: (agent.capabilities || []).length },
          { label: 'Rules',        value: rules.length },
          { label: 'Explicit',     value: explicit.length },
          { label: 'Resolved',     value: resolved.length },
          { label: 'Last ack',     value: timeAgo(agent.acked_at) },
          ...(incomplete > 0
            ? [{ label: 'Incomplete', value: incomplete, warn: true }]
            : []),
        ].map(s => (
          <div key={s.label} className="flex items-baseline gap-1.5">
            <span className={`text-base font-bold tabular-nums ${s.warn ? 'text-amber-400' : 'text-content'}`}>{s.value}</span>
            <span className="text-[10px] text-subtle uppercase tracking-wide">{s.label}</span>
          </div>
        ))}
        <div className="flex items-baseline gap-1.5" title={sync.tip}>
          <span className={`text-base font-bold tabular-nums ${sync.variant === 'green' ? 'text-emerald-400' : sync.variant === 'yellow' ? 'text-amber-400' : 'text-subtle'}`}>
            {agent.config_revision || 0}
          </span>
          <span className="text-[10px] text-subtle uppercase tracking-wide">Config rev</span>
          <span className={`text-[10px] ${sync.variant === 'green' ? 'text-emerald-400' : sync.variant === 'yellow' ? 'text-amber-400' : 'text-subtle'}`}>
            · {sync.label}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="px-6 py-5 grid grid-cols-2 gap-8">
        {/* Left column */}
        <div className="space-y-6">
          {/* Capabilities */}
          <Section title="Capabilities">
            {(agent.capabilities || []).length === 0 ? (
              <p className="text-xs text-subtle/50">No capabilities configured.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {agent.capabilities.map(cap => {
                  const info = CAPABILITIES.find(c => c.value === cap)
                  return <CapBadge key={cap} label={info?.label ?? cap} />
                })}
              </div>
            )}
          </Section>

          {/* SNMP / Syslog receivers */}
          {((agent.capabilities ?? []).includes('snmp_trap') || (agent.capabilities ?? []).includes('syslog_rfc5424')) && (
            <Section title="SNMP / Syslog">
              <SnmpSyslogSettingsPanel agent={agent} onSave={onUpdateAgent} />
            </Section>
          )}

          {/* Match rules */}
          <Section title="Match Rules">
            <MatchRulesPanel
              rules={rules}
              onAdd={onAddRule}
              onRemove={onRemoveRule}
            />
          </Section>

          {/* Nodes */}
          <Section title="Nodes">
            {incomplete > 0 && (
              <div className="flex items-center gap-2 mb-3 px-2.5 py-2 rounded border border-amber-500/25 bg-amber-500/5 text-amber-500">
                <TriangleAlert size={13} className="shrink-0" />
                <span className="text-xs flex-1">
                  {counts.excluded > 0 && `${counts.excluded} not rendered`}
                  {counts.excluded > 0 && counts.partial > 0 && ' · '}
                  {counts.partial > 0 && `${counts.partial} partially rendered`}
                </span>
                <button
                  onClick={() => onBrowseResolved(counts.excluded > 0 ? 'excluded' : 'partial')}
                  className="text-xs text-amber-400 hover:text-amber-300 underline-offset-2 hover:underline"
                >
                  Show
                </button>
              </div>
            )}
            <NodeAssignmentPanel
              nodes={explicit}
              resolvedNodes={resolved}
              onAdd={onAddNodes}
              onRemove={onRemoveNode}
              onRemoveAll={onRemoveAllNodes}
              onBrowseResolved={onBrowseResolved}
            />
          </Section>

        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Backend-default InfluxDB output */}
          <Section title="Backend InfluxDB Output">
            <BackendOutputsPanel />
          </Section>

          {/* Deploy */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-subtle">Deploy</span>
              <div className="flex-1 h-px bg-edge" />
            </div>
            <DeployInstructionsPanel
              agentType="telemetry"
              agentId={agent.id}
              agentName={agent.name}
              agent={agent}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Backend Outputs Panel ────────────────────────────────────────────────────
// Read-only: InfluxDB output is a backend-wide setting (env vars / app.py),
// applied to every agent's generated config — not editable per agent here.

function BackendOutputsPanel() {
  const { data, isLoading } = useQuery({
    queryKey: ['observability-outputs'],
    queryFn: fetchObservabilityOutputs,
    staleTime: 30000,
  })

  const groups = Object.entries(data?.groups ?? {})

  if (isLoading) {
    return <p className="text-xs text-subtle/50">Loading…</p>
  }

  if (groups.length === 0) {
    return <p className="text-xs text-subtle/50">No backend-default InfluxDB output configured.</p>
  }

  return (
    <div className="space-y-3">
      {groups.map(([name, outputs]) => (
        <div key={name}>
          {groups.length > 1 && (
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1.5">{name}</span>
          )}
          <div className="space-y-1.5">
            {outputs.map((out, i) => (
              <div
                key={i}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-400/5 border border-emerald-400/15"
              >
                <div className="w-1 h-4 rounded-full bg-emerald-400/60 shrink-0" />
                <span className="text-xs font-medium text-content">{out.url}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded text-emerald-400 bg-emerald-400/10">
                  {out.version}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Agent Config Modal ────────────────────────────────────────────────────────

function AgentConfigModal({ agentId, agentName, onClose }) {
  const { data: config, isLoading, isError } = useQuery({
    queryKey: ['agent-config', agentId],
    queryFn: () => fetchAgentConfig(agentId),
    staleTime: 30_000,
  })
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-canvas border border-edge rounded-xl shadow-2xl flex flex-col"
        style={{ width: '720px', maxHeight: '80vh' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-edge shrink-0">
          <div className="flex items-center gap-2">
            <FileCode2 size={13} className="text-subtle" />
            <h3 className="text-sm font-semibold text-content">{agentName} — telegraf config</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi transition-colors">
            <X size={14} />
          </button>
        </div>
        <div className="flex-1 overflow-auto">
          {isLoading && <p className="px-5 py-4 text-xs text-subtle animate-pulse">Loading…</p>}
          {isError && <p className="px-5 py-4 text-xs text-red-400">Failed to load config.</p>}
          {config && (
            <pre className="px-5 py-4 text-[11px] leading-5 font-mono text-content whitespace-pre overflow-x-auto">
              {config}
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Create Modal ──────────────────────────────────────────────────────────────

function AgentFormModal({ mode, form, onChange, onToggleCap, onSave, saving, error, onClose }) {
  const isEdit = mode === 'edit'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-canvas border border-edge rounded-xl w-[480px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-edge">
          <div>
            <h3 className="text-sm font-semibold text-content">{isEdit ? 'Edit Telemetry Agent' : 'New Telemetry Agent'}</h3>
            <p className="text-[11px] text-subtle mt-0.5">
              {isEdit
                ? 'Changes bump the config revision; the agent picks them up on its next poll.'
                : 'Configure name, description and capabilities.'}
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={e => onChange(p => ({ ...p, name: e.target.value }))}
              autoFocus
              placeholder="my-telemetry-agent"
              className="w-full h-7 px-2.5 text-xs rounded border border-edge bg-surface-hi text-content placeholder:text-subtle/50 focus:outline-none focus:border-brand/50 transition-colors"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">Description</label>
            <input
              type="text"
              value={form.description}
              onChange={e => onChange(p => ({ ...p, description: e.target.value }))}
              placeholder="Optional description"
              className="w-full h-7 px-2.5 text-xs rounded border border-edge bg-surface-hi text-content placeholder:text-subtle/50 focus:outline-none focus:border-brand/50 transition-colors"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-subtle mb-2">Capabilities</label>
            <div className="grid grid-cols-2 gap-1">
              {CAPABILITIES.map(cap => {
                const active = form.capabilities.includes(cap.value)
                return (
                  <button
                    key={cap.value}
                    onClick={() => onToggleCap(cap.value)}
                    className={[
                      'flex items-center gap-2 px-2.5 py-1.5 rounded text-xs text-left transition-colors border',
                      active
                        ? 'text-brand bg-brand/10 border-brand/30'
                        : 'text-subtle bg-surface-hi border-edge hover:text-content',
                    ].join(' ')}
                  >
                    <span className={`w-3 h-3 rounded-sm border flex items-center justify-center shrink-0 ${active ? 'bg-brand border-brand' : 'border-subtle'}`}>
                      {active && <span className="text-white text-[8px] font-bold">✓</span>}
                    </span>
                    {cap.label}
                  </button>
                )
              })}
            </div>
          </div>

          {(form.capabilities.includes('snmp_trap') || form.capabilities.includes('syslog_rfc5424')) && (
            <div className="border-t border-edge pt-3">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-subtle mb-2">SNMP / Syslog Receivers</label>
              <SnmpSyslogFields
                form={form}
                onChange={(key, val) => onChange(p => ({ ...p, [key]: val }))}
                hasSnmpTrap={form.capabilities.includes('snmp_trap')}
                hasSyslog={form.capabilities.includes('syslog_rfc5424')}
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-edge">
          {error && (
            <span className="mr-auto text-xs text-red-400">
              {typeof error.detail === 'string' ? error.detail : error.message}
            </span>
          )}
          <button onClick={onClose} className="px-4 py-1.5 text-xs text-subtle hover:text-content hover:bg-surface-hi rounded transition-colors">
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={!form.name.trim() || saving}
            className="px-4 py-1.5 text-xs font-medium text-content bg-surface-hi hover:bg-edge rounded border border-edge transition-colors disabled:opacity-40"
          >
            {isEdit ? (saving ? 'Saving…' : 'Save') : (saving ? 'Creating…' : 'Create')}
          </button>
        </div>
      </div>
    </div>
  )
}

