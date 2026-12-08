import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CVES_KEY, fetchCves } from '../../api/cves'
import { useQueryParams } from '../../hooks/useQueryParams'
import PageHeader from '../../components/ui/PageHeader'
import TableToolbar from '../../components/table/TableToolbar'
import DataTable from '../../components/table/DataTable'
import Pagination from '../../components/table/Pagination'
import CveDrawer from '../../components/cve/CveDrawer'
import { ApplicabilityBadge, KevBadge, SeverityBadge, StateBadge } from '../../components/cve/CveBadges'
import { formatDay } from '../../components/cve/cve'

// What is to be fixed: vulnerabilities acknowledged for remediation, and risks accepted or exceptions whose review
// date has passed while they still apply. The overdue come first, then what CISA wants fixed soonest, then the most
// severe. A vulnerability leaves by itself once no asset runs what it describes; `show` brings those back.
const DEFAULTS = { q: '', kev: '', show: '', limit: 50, offset: 0, cve: '' }

const COLUMNS = [
  {
    key: 'cve_id', label: 'CVE',
    render: (id, row) => (
      <span className="inline-flex items-center gap-1.5 font-mono whitespace-nowrap">
        {id}
        <KevBadge added={row.kev_added} />
      </span>
    ),
  },
  { key: 'cvss_score', label: 'Severity', render: (score, row) => <SeverityBadge severity={row.base_severity} score={score} /> },
  {
    key: 'applicability', label: 'Applies',
    render: (applicability, row) => <ApplicabilityBadge applicability={applicability} affected={row.affected_assets} />,
  },
  {
    key: 'state', label: 'Decision',
    render: (state, row) => (
      <span className="inline-flex flex-col gap-0.5">
        <StateBadge state={state} resolved={row.resolved} overdue={row.overdue} />
        {state.review_by && <span className="text-[10px] text-subtle">review by {formatDay(state.review_by)}</span>}
      </span>
    ),
  },
  { key: 'kev_due', label: 'CISA due', render: due => (due ? formatDay(due) : '—') },
  {
    key: 'decided', label: 'Decided',
    render: (_, row) => (
      <span className="text-subtle whitespace-nowrap">
        {row.state.updated_by ?? '—'}{row.state.updated_at ? ` · ${formatDay(row.state.updated_at)}` : ''}
      </span>
    ),
  },
  {
    key: 'description', label: 'Description',
    render: text => <span className="line-clamp-2 text-subtle" title={text}>{text ?? '—'}</span>,
  },
]

export default function BacklogPage() {
  const [params, setParams] = useQueryParams(DEFAULTS, { forget: ['cve'] })
  const showResolved = params.show === 'resolved'
  const { cve: openId, show, ...listParams } = params
  const query = { ...listParams, backlog: true, resolved: showResolved ? undefined : false, sort: 'backlog' }

  const { data, isLoading, isError } = useQuery({
    queryKey: [...CVES_KEY, 'backlog', query],
    queryFn: () => fetchCves(query),
    placeholderData: keepPreviousData,
  })
  const total = data?.total ?? 0

  const filters = [
    { key: 'q', label: 'Search the backlog…', search: true, hint: 'Matches the CVE ID and description.' },
    { key: 'kev', label: 'Exploited or not', width: '150px', options: [{ value: 'true', label: 'Exploited (CISA KEV)' }, { value: 'false', label: 'Not listed as exploited' }] },
  ]

  return (
    <div className="relative flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Backlog"
        description={`Vulnerabilities to fix, the overdue and exploited first${data ? ` · ${total}` : ''}`}
        actions={
          <label className="flex items-center gap-1.5 text-xs text-subtle cursor-pointer">
            <input
              type="checkbox"
              checked={showResolved}
              onChange={e => setParams({ show: e.target.checked ? 'resolved' : '', offset: 0 })}
            />
            Show resolved
          </label>
        }
      />
      <TableToolbar
        filters={filters}
        values={{ q: params.q, kev: params.kev }}
        onChange={vals => setParams({ ...vals, offset: 0 })}
      />
      {isError && <p className="px-6 py-3 text-xs text-red-400">Could not load the backlog.</p>}
      {data && total === 0 && !params.q && !params.kev && (
        <p className="px-6 py-3 text-xs text-subtle">Nothing to fix. Acknowledge a vulnerability for remediation and it is listed here.</p>
      )}
      <DataTable
        columns={COLUMNS}
        data={data?.items ?? []}
        isLoading={isLoading}
        onRowClick={row => setParams({ cve: String(row.id) })}
      />
      <Pagination offset={params.offset} limit={params.limit} total={total} onChange={offset => setParams({ offset })} />
      {openId && <CveDrawer id={Number(openId)} onClose={() => setParams({ cve: '' })} />}
    </div>
  )
}
