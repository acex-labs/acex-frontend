import { useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { fetchAudit } from '../../api/audit'
import { useQueryParams } from '../../hooks/useQueryParams'
import PageHeader from '../../components/ui/PageHeader'
import TableToolbar from '../../components/table/TableToolbar'
import Pagination from '../../components/table/Pagination'
import { formatTime } from '../../components/jobs/jobs'

// Who did what: what people decided and started, written with the action itself. What is audited is chosen in the
// backend, action by action.
const DEFAULTS = { q: '', actor: '', action: '', limit: 50, offset: 0 }

const ACTIONS = [
  { value: 'job.', label: 'Jobs' },
  { value: 'jobs.', label: 'Job purges' },
  { value: 'cve.', label: 'Vulnerabilities' },
]

// Where the subject of an entry is shown, while it still exists.
const SUBJECT_PATHS = {
  job: id => `/activity/jobs/${id}`,
  cve: id => `/vulnerabilities/all?cve=${id}`,
}

function Subject({ entry }) {
  if (!entry.subject_label) return <span className="text-subtle">—</span>
  const path = SUBJECT_PATHS[entry.subject_type]?.(entry.subject_id)
  return path
    ? <Link to={path} className="font-mono text-content hover:text-brand">{entry.subject_label}</Link>
    : <span className="font-mono">{entry.subject_label}</span>
}

function Row({ entry }) {
  const [open, setOpen] = useState(false)
  const changes = Object.entries(entry.changes ?? {})
  return (
    <>
      <tr className="border-b border-edge/70 hover:bg-surface-hi">
        <td className="px-4 py-2 w-6">
          {changes.length > 0 && (
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Show what changed" className="text-subtle hover:text-content">
              {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
          )}
        </td>
        <td className="px-2 py-2 text-xs text-subtle whitespace-nowrap">{formatTime(entry.at)}</td>
        <td className="px-2 py-2 text-xs text-content whitespace-nowrap">{entry.actor}</td>
        <td className="px-2 py-2 text-xs font-mono text-subtle whitespace-nowrap">{entry.action}</td>
        <td className="px-2 py-2 text-xs whitespace-nowrap"><Subject entry={entry} /></td>
        <td className="px-2 py-2 text-xs text-content">{entry.summary}</td>
      </tr>
      {open && (
        <tr className="border-b border-edge/70 bg-surface-hi/40">
          <td />
          <td colSpan={5} className="px-2 py-2">
            <table className="text-[11px]">
              <tbody>
                {changes.map(([field, [before, after]]) => (
                  <tr key={field}>
                    <td className="pr-3 py-0.5 font-mono text-subtle">{field}</td>
                    <td className="pr-2 py-0.5 text-subtle line-through">{before ?? '—'}</td>
                    <td className="py-0.5 text-content">{after ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  )
}

export default function AuditLogPage() {
  const [params, setParams] = useQueryParams(DEFAULTS)
  const { data, isLoading, error } = useQuery({
    queryKey: ['audit', params],
    queryFn: () => fetchAudit(params),
    placeholderData: keepPreviousData,
    retry: (count, err) => err?.status !== 403 && count < 2,
  })
  const filters = [
    { key: 'q', label: 'Search…', search: true, hint: 'Matches the summary and the name of what it was done to.' },
    { key: 'actor', label: 'Who', width: '140px' },
    { key: 'action', label: 'Any action', width: '150px', options: ACTIONS },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader title="Audit log" description="Who did what, the latest first" />
      <TableToolbar
        filters={filters}
        values={{ q: params.q, actor: params.actor, action: params.action }}
        onChange={vals => setParams({ ...vals, offset: 0 })}
      />
      {error?.status === 403 ? (
        <p className="px-6 py-4 text-xs text-subtle">Reading the audit log needs the permission audit.read.</p>
      ) : error ? (
        <p className="px-6 py-4 text-xs text-red-400">Could not load the audit log.</p>
      ) : (
        <div className="flex-1 overflow-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="sticky top-0 bg-canvas border-b border-edge z-10 text-left">
                <th className="px-4 py-2 w-6" />
                {['When', 'Who', 'Action', 'Subject', 'What'].map(h => (
                  <th key={h} className="px-2 py-2 text-[10px] font-semibold uppercase tracking-wider text-subtle">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(data?.items ?? []).map(entry => <Row key={entry.id} entry={entry} />)}
            </tbody>
          </table>
          {isLoading && <p className="px-6 py-4 text-xs text-subtle">Loading…</p>}
          {data && data.total === 0 && <p className="px-6 py-4 text-xs text-subtle">Nothing has been audited yet.</p>}
        </div>
      )}
      <Pagination offset={params.offset} limit={params.limit} total={data?.total ?? 0} onChange={offset => setParams({ offset })} />
    </div>
  )
}
