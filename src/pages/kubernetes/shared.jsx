import { useState } from 'react'
import { Package } from 'lucide-react'
import DataTable from '../../components/table/DataTable'
import { fetchKubernetesWorkloads } from '../../api/kubernetes'
import useKubernetesQuery from './useKubernetesQuery'
import { WORKLOAD_COLUMNS } from './columns'
import { BUTTON, CONTROL } from './kubernetesUtils'

export function Section({ title, Icon, children, actions }) {
  return (
    <section className="min-w-0 rounded-md border border-edge bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-edge px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-xs font-semibold text-heading">
          {Icon && <Icon size={14} className="text-subtle" />}
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  )
}

export function QueryError({ query, label }) {
  const { status, detail, message } = query.error
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-xs">
      <p role="alert" className="text-red-400">
        Could not load {label}. {status === 403
          ? 'You need the kubernetes.read permission.'
          : typeof detail === 'string' ? detail : message}
      </p>
      <button type="button" onClick={() => query.refetch()} className={BUTTON} disabled={query.isFetching}>Retry</button>
    </div>
  )
}

export function InventoryTable({ query, columns, label, empty, rows = query.data, rowKey, onRowClick }) {
  if (query.isError) return <QueryError query={query} label={label} />
  if (!query.isPending && rows.length === 0) {
    return <p className="px-4 py-8 text-center text-xs text-subtle">{empty}</p>
  }
  return <DataTable columns={columns} data={rows ?? []} isLoading={query.isPending} rowKey={rowKey} onRowClick={onRowClick} />
}

export function Workloads({ clusterId }) {
  const query = useKubernetesQuery(['workloads', clusterId], signal => fetchKubernetesWorkloads(clusterId, signal))
  const [search, setSearch] = useState('')
  const [namespace, setNamespace] = useState('')
  const [trackedOnly, setTrackedOnly] = useState(false)
  const workloads = query.data ?? []
  const namespaces = [...new Set(workloads.map(row => row.namespace))].sort()
  const text = search.trim().toLowerCase()
  const rows = workloads.filter(row =>
    (!namespace || row.namespace === namespace) &&
    (!trackedOnly || row.component_id != null) &&
    (!text || [row.name, row.kind, row.helm_chart, row.component_name, ...row.containers.map(c => c.image)]
      .some(value => value?.toLowerCase().includes(text))))
  const filtered = Boolean(text || namespace || trackedOnly)
  const [selectedId, setSelectedId] = useState(null)
  const selected = workloads.find(row => row.id === selectedId)

  return (
    <Section title="Workloads" Icon={Package}>
      {workloads.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-edge px-4 py-2">
          <input type="search" aria-label="Search workloads" placeholder="Search workloads…" className={CONTROL} value={search} onChange={event => setSearch(event.target.value)} />
          <select aria-label="Namespace" value={namespace} onChange={event => setNamespace(event.target.value)} className={CONTROL}>
            <option value="">All namespaces</option>
            {namespace && !namespaces.includes(namespace) && <option value={namespace}>{namespace}</option>}
            {namespaces.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-subtle">
            <input type="checkbox" className="accent-brand" checked={trackedOnly} onChange={event => setTrackedOnly(event.target.checked)} />
            Tracked only
          </label>
          <span className="text-[11px] text-subtle">{rows.length} of {workloads.length} workloads</span>
        </div>
      )}
      <InventoryTable query={query} columns={WORKLOAD_COLUMNS} label="workloads" rows={rows}
        onRowClick={row => setSelectedId(row.id === selectedId ? null : row.id)}
        empty={filtered && workloads.length ? 'No workloads match these filters.' : 'No workloads have been reported for this cluster.'} />
      {selected && <WorkloadDetail workload={selected} onClose={() => setSelectedId(null)} />}
    </Section>
  )
}

function WorkloadDetail({ workload, onClose }) {
  const labels = Object.entries(workload.labels ?? {}).sort()
  return (
    <div className="border-t border-edge p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-heading">{workload.kind} {workload.namespace}/{workload.name}</h3>
        <button type="button" onClick={onClose} className={BUTTON}>Close</button>
      </div>
      <div>
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-subtle">Containers</div>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-subtle">
              <th className="pb-1 pr-4 font-semibold">Name</th><th className="pb-1 pr-4 font-semibold">Repository</th>
              <th className="pb-1 pr-4 font-semibold">Tag</th><th className="pb-1 font-semibold">Digest</th>
            </tr>
          </thead>
          <tbody>
            {workload.containers.map(container => (
              <tr key={container.id} className="border-t border-edge/50">
                <td className="py-1.5 pr-4">{container.name}</td>
                <td className="py-1.5 pr-4 font-mono break-all">{container.image_repository ?? container.image}</td>
                <td className="py-1.5 pr-4 font-mono">{container.image_tag ?? '—'}</td>
                <td className="py-1.5 font-mono break-all text-subtle">{container.image_digest ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-subtle">Labels</div>
        {labels.length ? (
          <div className="flex flex-wrap gap-1.5">
            {labels.map(([key, value]) => (
              <code key={key} className="rounded border border-edge bg-canvas px-1.5 py-0.5 text-[11px] text-content break-all">{key}={value}</code>
            ))}
          </div>
        ) : <p className="text-xs text-subtle">No labels.</p>}
      </div>
    </div>
  )
}
