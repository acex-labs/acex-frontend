import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CVES_KEY, fetchCve, fetchCves } from '../../api/cves'
import { useQueryParams } from '../../hooks/useQueryParams'
import PageHeader from '../../components/ui/PageHeader'
import TableToolbar from '../../components/table/TableToolbar'
import DataTable from '../../components/table/DataTable'
import Pagination from '../../components/table/Pagination'
import Drawer from '../../components/workflows/Drawer'
import SyncCves from '../../components/cve/SyncCves'
import CveDetail from '../../components/cve/CveDetail'
import { ApplicabilityBadge, KevBadge, SeverityBadge, StateBadge } from '../../components/cve/CveBadges'
import { APPLICABILITY, ASSESSMENT, STATUS, formatDay } from '../../components/cve/cve'

// The vulnerabilities of the platforms the inventory runs, each worked out against it, to find the ones to act on and
// record what was decided. Filters, order and the open CVE are kept in the address, so a view can be shared.
const DEFAULTS = {
  applicability: '', status: '', assessment: '', kev: '', resolved: '', q: '',
  sort: 'applicability', order: 'asc', limit: 50, offset: 0, cve: '',
}
// Triage starts from what affects the inventory, or may, and nobody has acknowledged; the chips widen it.
const TRIAGE = { ...DEFAULTS, applicability: 'affected,unknown', status: 'new,seen' }

const COLUMNS = [
  {
    key: 'applicability', label: 'Applies', sortable: true,
    render: (applicability, row) => <ApplicabilityBadge applicability={applicability} affected={row.affected_assets} />,
  },
  {
    key: 'cve_id', label: 'CVE', sortable: true,
    render: (id, row) => (
      <span className="inline-flex items-center gap-1.5 font-mono whitespace-nowrap">
        {id}
        <KevBadge added={row.kev_added} />
      </span>
    ),
  },
  {
    key: 'cvss_score', label: 'Severity', sortable: true,
    render: (score, row) => <SeverityBadge severity={row.base_severity} score={score} />,
  },
  { key: 'state', label: 'Handling', render: (state, row) => <StateBadge state={state} resolved={row.resolved} /> },
  { key: 'published', label: 'Published', sortable: true, render: published => formatDay(published) },
  {
    key: 'description', label: 'Description',
    render: text => <span className="line-clamp-2 text-subtle" title={text}>{text ?? '—'}</span>,
  },
]

function Chip({ active, onClick, title, swatch, label, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={[
        'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors',
        active ? 'bg-brand/10 border-brand/40 text-brand' : 'border-edge text-subtle hover:text-content hover:border-edge/80',
      ].join(' ')}
    >
      {swatch && <span className={`inline-block w-2 h-2 rounded-full ${swatch}`} aria-hidden="true" />}
      {label}
      {count != null && (
        <span
          className={[
            'inline-flex items-center justify-center rounded-full px-1.5 min-w-[18px] text-[10px] font-semibold tabular-nums',
            active ? 'bg-brand/20 text-brand' : 'bg-surface-hi text-subtle',
          ].join(' ')}
        >
          {count}
        </span>
      )}
    </button>
  )
}

// One chip per value, any number on at once, and All for none; each says how many CVEs it would show.
function ChipRow({ name, values, selected, counts, onChange }) {
  const toggle = key => onChange(selected.includes(key) ? selected.filter(s => s !== key) : [...selected, key])
  const all = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : null
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="w-20 text-[10px] font-semibold uppercase tracking-wider text-subtle">{name}</span>
      <Chip active={selected.length === 0} onClick={() => onChange([])} label="All" count={all} />
      {Object.entries(values).map(([key, meta]) => (
        <Chip
          key={key}
          active={selected.includes(key)}
          onClick={() => toggle(key)}
          title={meta.hint}
          swatch={meta.swatch}
          label={meta.label}
          count={counts?.[key]}
        />
      ))}
    </div>
  )
}

// A value of a list filter the page does not know, typed into the address, is left out rather than refused; "all"
// is one, so it stands for no filter.
function listParam(value, known) {
  return value ? value.split(',').filter(v => v in known) : []
}

export default function VulnerabilitiesPage() {
  return <VulnerabilityList />
}

export function VulnerabilityList({ triage = false }) {
  const [params, setParams] = useQueryParams(triage ? TRIAGE : DEFAULTS)
  // An empty filter is left out of the address, which brings back the default; triage's defaults are not empty, so
  // All is written out.
  const none = triage ? 'all' : ''
  const applicability = useMemo(() => listParam(params.applicability, APPLICABILITY), [params.applicability])
  const status = useMemo(() => listParam(params.status, STATUS), [params.status])
  const { cve: openId, ...listParams } = params
  const query = { ...listParams, applicability, status, assessment: listParam(params.assessment, ASSESSMENT) }

  const { data, isLoading, isError } = useQuery({
    queryKey: [...CVES_KEY, 'list', query],
    queryFn: () => fetchCves(query),
    placeholderData: keepPreviousData,
  })
  const total = data?.total ?? 0
  // The open CVE, for the drawer's title; the drawer reads it under the same key.
  const { data: open } = useQuery({
    queryKey: [...CVES_KEY, Number(openId)],
    queryFn: () => fetchCve(Number(openId)),
    enabled: Boolean(openId),
  })

  const filters = [
    { key: 'q', label: 'Search CVEs…', search: true, hint: 'Matches the CVE ID and description.' },
    {
      key: 'assessment', label: 'Any assessment', width: '150px',
      options: Object.entries(ASSESSMENT).map(([value, { label }]) => ({ value, label })),
    },
    { key: 'kev', label: 'Exploited or not', width: '150px', options: [{ value: 'true', label: 'Exploited (CISA KEV)' }, { value: 'false', label: 'Not listed as exploited' }] },
    { key: 'resolved', label: 'Resolved or not', width: '140px', options: [{ value: 'true', label: 'Resolved' }, { value: 'false', label: 'Not resolved' }] },
  ]

  return (
    <div className="relative flex flex-col h-full overflow-hidden">
      <PageHeader
        title={triage ? 'Triage' : 'Vulnerabilities'}
        description={`${triage ? 'What affects the inventory, or may, and is not decided on' : 'Every vulnerability of the platforms the inventory runs'}${data ? ` · ${total}` : ''}`}
        actions={<SyncCves />}
      />

      <div className="px-4 py-2 border-b border-edge shrink-0 space-y-1.5">
        <ChipRow
          name="Applies"
          values={APPLICABILITY}
          selected={applicability}
          counts={data?.applicability_counts}
          onChange={next => setParams({ applicability: next.join(',') || none, offset: 0 })}
        />
        <ChipRow
          name="Handling"
          values={STATUS}
          selected={status}
          counts={data?.status_counts}
          onChange={next => setParams({ status: next.join(',') || none, offset: 0 })}
        />
      </div>

      <TableToolbar
        filters={filters}
        values={{ q: params.q, assessment: params.assessment, kev: params.kev, resolved: params.resolved }}
        onChange={vals => setParams({ ...vals, offset: 0 })}
      />

      {isError && <p className="px-6 py-3 text-xs text-red-400">Could not load the CVEs.</p>}
      {data && total === 0 && !params.q && (
        <p className="px-6 py-3 text-xs text-subtle">
          {triage ? 'Nothing to decide on. ' : ''}
          {Object.values(data.applicability_counts ?? {}).every(n => n === 0) && 'No vulnerabilities loaded yet: Load CVEs fetches them from NVD.'}
        </p>
      )}

      <DataTable
        columns={COLUMNS}
        data={data?.items ?? []}
        isLoading={isLoading}
        sortKey={params.sort}
        sortOrder={params.order}
        onSort={(key, order) => setParams({ sort: key, order, offset: 0 })}
        onRowClick={row => setParams({ cve: String(row.id) })}
      />

      <Pagination offset={params.offset} limit={params.limit} total={total} onChange={offset => setParams({ offset })} />

      {openId && (
        <Drawer
          title={open?.cve_id ?? 'CVE'}
          onClose={() => setParams({ cve: '' })}
        >
          <CveDetail id={Number(openId)} />
        </Drawer>
      )}
    </div>
  )
}
