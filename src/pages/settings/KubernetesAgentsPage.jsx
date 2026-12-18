import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, KeyRound, Plus, X } from 'lucide-react'
import {
  deleteKubernetesAgent, fetchKubernetesAgents, fetchKubernetesClusters, generateKubernetesAgentToken,
  saveKubernetesAgent,
} from '../../api/kubernetes'
import { fetchCredentials } from '../../api/inventory'
import PageHeader from '../../components/ui/PageHeader'
import DataTable from '../../components/table/DataTable'
import { FormError } from '../../components/ui/ApiError'
import { formatInterval } from '../../components/agents/agentUtils'

const EMPTY_FORM = { name: '', description: '', interval_seconds: 300, enabled: true, token_credential_id: '' }
const BUTTON = 'flex items-center gap-1.5 px-3 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors disabled:opacity-40'
const INPUT = 'w-full h-7 px-2.5 text-xs rounded border border-edge bg-surface-hi text-content focus:outline-none focus:border-brand/50 transition-colors'
const LINK = 'text-brand hover:underline'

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

function useTokenCredentials() {
  return useQuery({
    queryKey: ['credentials', 'token-options'],
    queryFn: () => fetchCredentials(),
    select: rows => rows.filter(row => row.credential_type === 'token'),
  })
}

export default function KubernetesAgentsPage() {
  const qc = useQueryClient()
  const { id } = useParams()
  const navigate = useNavigate()
  const selectedId = id ? Number(id) : null
  const select = (agentId) => navigate(`/settings/kubernetes-agents${agentId == null ? '' : `/${agentId}`}`)
  const [form, setForm] = useState(null)
  const [issued, setIssued] = useState(null)

  const agents = useQuery({ queryKey: ['kubernetes', 'agents'], queryFn: ({ signal }) => fetchKubernetesAgents(signal), refetchInterval: 10000 })
  const clusters = useQuery({ queryKey: ['kubernetes', 'clusters'], queryFn: ({ signal }) => fetchKubernetesClusters(signal) })
  const tokens = useTokenCredentials()
  const rows = agents.data ?? []
  const selected = rows.find(agent => agent.id === selectedId) ?? null
  const tokenName = credentialId => tokens.data?.find(row => row.id === credentialId)?.name ?? `Credential #${credentialId}`

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['kubernetes'] })
    qc.invalidateQueries({ queryKey: ['credentials'] })
  }
  const save = useMutation({
    mutationFn: ({ agentId, values }) => saveKubernetesAgent(agentId, {
      name: values.name.trim(),
      description: values.description.trim() || null,
      interval_seconds: Number(values.interval_seconds),
      enabled: values.enabled,
      token_credential_id: values.token_credential_id === '' ? null : Number(values.token_credential_id),
    }),
    onSuccess: row => { invalidate(); setForm(null); select(row.id) },
  })
  const remove = useMutation({
    mutationFn: deleteKubernetesAgent,
    onSuccess: () => { invalidate(); select(null) },
  })
  const generate = useMutation({
    mutationFn: generateKubernetesAgentToken,
    onSuccess: (result, agentId) => { invalidate(); setIssued({ ...result, agentId }) },
  })

  const openForm = (agent) => {
    save.reset()
    setForm(agent ? {
      agentId: agent.id,
      values: {
        name: agent.name,
        description: agent.description ?? '',
        interval_seconds: agent.interval_seconds,
        enabled: agent.enabled,
        token_credential_id: agent.token_credential_id ?? '',
      },
    } : { agentId: null, values: { ...EMPTY_FORM } })
  }

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'description', label: 'Description' },
    { key: 'interval_seconds', label: 'Interval', render: v => <span className="font-mono text-xs">{formatInterval(v)}</span> },
    { key: 'enabled', label: 'Enabled', render: v => <span className={`text-xs font-medium ${v ? 'text-emerald-400' : 'text-subtle'}`}>{v ? 'Yes' : 'No'}</span> },
    { key: 'cluster_ids', label: 'Clusters', render: v => <span className="font-medium">{v.length}</span> },
    { key: 'token_credential_id', label: 'Token', render: v => v == null
      ? <span className="text-xs text-amber-400">Not set</span>
      : <span className="text-xs">{tokenName(v)}</span> },
  ]

  const table = (
    <DataTable columns={columns} data={rows} isLoading={agents.isPending}
      onRowClick={row => select(selectedId === row.id ? null : row.id)} />
  )

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Kubernetes Agents"
        description={rows.length ? `${rows.length} agent${rows.length !== 1 ? 's' : ''}` : 'Agents that report Kubernetes cluster inventory'}
        actions={<button onClick={() => openForm(null)} className={`${BUTTON} font-semibold`}><Plus size={12} /> Add agent</button>}
      />
      {agents.isError && <div className="px-6 py-3"><FormError error={agents.error} fallback="Could not load Kubernetes agents." /></div>}
      {selected ? (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="overflow-auto border-b border-edge" style={{ height: '220px' }}>{table}</div>
          <div className="flex-1 overflow-auto">
            <DetailPanel
              agent={selected}
              clusters={clusters.data ?? []}
              tokenName={tokenName}
              onClose={() => select(null)}
              onEdit={() => openForm(selected)}
              onDelete={() => window.confirm(`Delete Kubernetes agent ${selected.name}?`) && remove.mutate(selected.id)}
              deleting={remove.isPending}
              onGenerate={() => {
                if (selected.token_credential_id != null && !window.confirm(
                  `Generate a new token for ${selected.name}? The agent stops reporting until it uses the new token.`)) return
                generate.mutate(selected.id)
              }}
              generating={generate.isPending}
              issued={issued?.agentId === selected.id ? issued : null}
              onDismissIssued={() => setIssued(null)}
              error={remove.error ?? generate.error}
            />
          </div>
        </div>
      ) : table}

      {form && (
        <AgentFormModal
          title={form.agentId == null ? 'New Kubernetes Agent' : 'Edit Kubernetes Agent'}
          form={form.values}
          tokens={tokens}
          onChange={values => setForm(prev => ({ ...prev, values: typeof values === 'function' ? values(prev.values) : values }))}
          onSave={() => save.mutate(form)}
          saving={save.isPending}
          error={save.error}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  )
}

function DetailPanel({ agent, clusters, tokenName, onClose, onEdit, onDelete, deleting, onGenerate, generating, issued, onDismissIssued, error }) {
  const assigned = agent.cluster_ids.map(id => clusters.find(cluster => cluster.id === id) ?? { id, name: `Cluster #${id}` })
  return (
    <div className="border-b border-edge">
      <div className="flex items-center justify-between px-6 py-4 border-b border-edge">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-content">{agent.name}</h2>
            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${agent.enabled ? 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' : 'text-subtle bg-surface border-edge'}`}>
              {agent.enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
          {agent.description && <p className="text-xs text-subtle mt-0.5">{agent.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onEdit} className={BUTTON}>Edit</button>
          <button onClick={onDelete} disabled={deleting}
            className="px-3 py-1 rounded text-xs border border-red-500/20 text-red-400/70 hover:text-red-400 hover:border-red-500/40 transition-colors disabled:opacity-40">
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
          <button onClick={onClose} aria-label="Close" className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi transition-colors"><X size={14} /></button>
        </div>
      </div>

      <div className="flex items-center gap-6 px-6 py-3 border-b border-edge bg-surface/50">
        {[
          { label: 'Agent ID', value: agent.id },
          { label: 'Interval', value: formatInterval(agent.interval_seconds) },
          { label: 'Clusters', value: agent.cluster_ids.length },
          { label: 'Config rev', value: agent.config_revision },
        ].map(s => (
          <div key={s.label} className="flex items-baseline gap-1.5">
            <span className="text-base font-bold text-content tabular-nums">{s.value}</span>
            <span className="text-[10px] text-subtle uppercase tracking-wide">{s.label}</span>
          </div>
        ))}
      </div>

      {error && <div className="px-6 pt-4"><FormError error={error} fallback="Could not update the Kubernetes agent." /></div>}

      <div className="px-6 py-5 grid grid-cols-2 gap-8">
        <div className="space-y-6">
          <Section title="Clusters">
            {assigned.length ? (
              <ul className="space-y-1 text-xs">
                {assigned.map(cluster => (
                  <li key={cluster.id}><Link className={LINK} to={`/kubernetes/clusters/${cluster.id}`}>{cluster.name}</Link> <span className="text-subtle">#{cluster.id}</span></li>
                ))}
              </ul>
            ) : <p className="text-xs text-subtle">No clusters assigned.</p>}
            <p className="mt-2 text-[11px] text-subtle">Assign clusters and their kubeconfigs in <Link className={LINK} to="/kubernetes">Kubernetes → Overview</Link>.</p>
          </Section>
          <Section title="Token">
            <div className="space-y-3 text-xs">
              <p>
                {agent.token_credential_id == null
                  ? <span className="text-amber-400">No token credential is set. The agent cannot authenticate.</span>
                  : <>Uses API token credential <Link className={LINK} to="/settings/credentials">{tokenName(agent.token_credential_id)}</Link>.</>}
              </p>
              <div className="flex items-center gap-2">
                <button onClick={onGenerate} disabled={generating} className={BUTTON}>
                  <KeyRound size={12} /> {generating ? 'Generating…' : 'Generate token'}
                </button>
                <button onClick={onEdit} className={BUTTON}>Use existing credential</button>
              </div>
              <p className="text-[11px] text-subtle">Generated tokens are saved as API token credentials in Settings → Credentials.</p>
              {issued && <IssuedToken issued={issued} onClose={onDismissIssued} />}
            </div>
          </Section>
        </div>
        <Section title="Deploy">
          <DeployInstructions agent={agent} />
        </Section>
      </div>
    </div>
  )
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  return (
    <button type="button" className={BUTTON} onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}>
      {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function IssuedToken({ issued, onClose }) {
  return (
    <div className="rounded border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-medium text-content">New token saved as {issued.credential_name}</span>
        <button onClick={onClose} aria-label="Dismiss" className="p-1 rounded text-subtle hover:text-content"><X size={12} /></button>
      </div>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded border border-edge bg-canvas px-2.5 py-1.5 font-mono text-content">{issued.token}</code>
        <CopyButton text={issued.token} />
      </div>
      <p className="text-[11px] text-subtle">You can reveal it again from Settings → Credentials.</p>
    </div>
  )
}

function DeployInstructions({ agent }) {
  const apiUrl = new URL(window.location.origin)
  const isLocal = apiUrl.hostname === 'localhost' || apiUrl.hostname === '127.0.0.1'
  if (isLocal) apiUrl.hostname = 'host.docker.internal'
  if (apiUrl.port) apiUrl.port = '8080'
  const snippet = [
    `docker run -d --name acex-k8s-agent-${agent.id} \\`,
    ...(isLocal ? ['  --network k3s-clusters_default \\'] : []),
    `  -e ACEX_API_URL=${apiUrl.origin} \\`,
    `  -e ACEX_AGENT_ID=${agent.id} \\`,
    '  -e ACEX_K8S_AGENT_TOKEN=<token> \\',
    '  acex-k8s-agent:dev',
  ].join('\n')
  return (
    <div className="space-y-2 text-xs">
      <p className="text-subtle">Run one agent process for all of its clusters. The agent fetches the kubeconfig of each assigned cluster from ACEX with its token.</p>
      <pre className="overflow-x-auto rounded border border-edge bg-canvas p-3 font-mono text-[11px] text-content">{snippet}</pre>
      <CopyButton text={snippet} />
    </div>
  )
}

function AgentFormModal({ title, form, tokens, onChange, onSave, saving, error, onClose }) {
  const set = (key, value) => onChange(prev => ({ ...prev, [key]: value }))
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-canvas border border-edge rounded-xl w-[460px] shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-edge">
          <div>
            <h3 className="text-sm font-semibold text-content">{title}</h3>
            <p className="text-[11px] text-subtle mt-0.5">Configure the agent and the API token it authenticates with.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 rounded text-subtle hover:text-content hover:bg-surface-hi transition-colors"><X size={14} /></button>
        </div>
        <form className="px-5 py-4 space-y-3" id="kubernetes-agent-form" onSubmit={e => { e.preventDefault(); onSave() }}>
          <Field label="Name *">
            <input className={INPUT} value={form.name} onChange={e => set('name', e.target.value)} autoFocus required />
          </Field>
          <Field label="Description">
            <input className={INPUT} value={form.description} onChange={e => set('description', e.target.value)} />
          </Field>
          <Field label={<>Interval (seconds) <span className="ml-2 normal-case font-normal text-brand">= {formatInterval(Number(form.interval_seconds))}</span></>}>
            <input className={INPUT} type="number" min={30} max={86400} value={form.interval_seconds}
              onChange={e => set('interval_seconds', e.target.value)} required />
          </Field>
          <Field label="Token credential">
            <select className={INPUT} value={form.token_credential_id} onChange={e => set('token_credential_id', e.target.value)}
              disabled={tokens.isPending || tokens.isError}>
              <option value="">None</option>
              {tokens.data?.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
            <p className="mt-1 text-[11px] text-subtle">
              Pick an API token from <Link className={LINK} to="/settings/credentials">Credentials</Link>, or generate one from the agent's details.
            </p>
          </Field>
          <label className="flex items-center justify-between pt-1 text-xs text-content">
            Enabled
            <input type="checkbox" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} />
          </label>
          <FormError error={error} fallback="Could not save the Kubernetes agent." />
        </form>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-edge">
          <button onClick={onClose} className="px-4 py-1.5 text-xs text-subtle hover:text-content hover:bg-surface-hi rounded transition-colors">Cancel</button>
          <button type="submit" form="kubernetes-agent-form" disabled={!form.name.trim() || saving}
            className="px-4 py-1.5 text-xs font-medium text-content bg-surface-hi hover:bg-edge rounded border border-edge transition-colors disabled:opacity-40">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-[10px] font-semibold uppercase tracking-wider text-subtle mb-1">{label}</span>
      {children}
    </label>
  )
}
