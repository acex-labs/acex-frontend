import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchJobs } from '../../api/workers'
import { useQueryParams } from '../../hooks/useQueryParams'
import PageHeader from '../../components/ui/PageHeader'
import TableToolbar from '../../components/table/TableToolbar'
import Pagination from '../../components/table/Pagination'
import JobsTable from '../../components/jobs/JobsTable'
import PurgeJobsButton from '../../components/jobs/PurgeJobsButton'
import { Segmented } from '../../components/topology/TopologyControls'
import { JOB_STATES } from '../../components/jobs/jobs'

// Jobs move on their own, so the list follows them without a reload.
export const REFRESH_MS = 5000

// `mine` is 'true' for the jobs the signed-in user started, and empty for everyone's. It is a scope rather than a
// filter, so the toolbar's "Clear all" leaves it alone.
const DEFAULTS = { state: '', type: '', mine: '', limit: 50, offset: 0 }

const FILTERS = [
  { key: 'state', label: 'State', width: '120px', options: JOB_STATES },
  { key: 'type',  label: 'Type',  width: '180px' },
]

const SCOPES = [
  { value: '',     label: 'All jobs' },
  { value: 'true', label: 'My jobs' },
]

export default function JobsPage() {
  const [params, setParams] = useQueryParams(DEFAULTS)
  // Anything but 'true' in the address means everyone's jobs, instead of a request the backend would refuse.
  const mine = params.mine === 'true' ? 'true' : ''

  const { data, isLoading } = useQuery({
    queryKey: ['jobs', { ...params, mine }],
    queryFn: () => fetchJobs({ ...params, mine }),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  })

  // False when the caller's role lets them see only the jobs they started: the list is theirs whatever they ask for,
  // so there is nothing to switch. Older backends do not say, and show everyone's jobs.
  const seesAll = data?.sees_all !== false

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Jobs"
        description="Work the backend has handed to workers, newest first"
        actions={<PurgeJobsButton ownOnly={!seesAll} />}
      />
      <TableToolbar
        filters={FILTERS}
        values={{ state: params.state, type: params.type }}
        onChange={values => setParams({ ...values, offset: 0 })}
        actions={seesAll
          ? <Segmented value={mine} options={SCOPES} onChange={value => setParams({ mine: value, offset: 0 })} />
          : <span className="text-[11px] text-subtle">Showing the jobs you started</span>}
      />
      <JobsTable jobs={data?.items ?? []} isLoading={isLoading} />
      <Pagination
        offset={params.offset}
        limit={params.limit}
        total={data?.total ?? 0}
        onChange={offset => setParams({ offset })}
      />
    </div>
  )
}
