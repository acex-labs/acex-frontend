import { useNavigate } from 'react-router-dom'
import DataTable from '../table/DataTable'
import JobStateBadge from './JobStateBadge'
import JobActions from './JobActions'
import { childSummary } from './jobs'
import { formatDateTime } from '../../time/time'

const COLUMNS = [
  { key: 'id',         label: 'ID' },
  { key: 'type',       label: 'Type' },
  { key: 'state',      label: 'State', render: (v, row) => (
    <span className="inline-flex items-center gap-2">
      <JobStateBadge state={v} />
      {row.children && <span className="text-[11px] text-subtle">{childSummary(row.children)}</span>}
    </span>
  ) },
  { key: 'subject_type', label: 'Subject', render: (v, row) => (v ? `${v} ${row.subject_id}` : '—') },
  { key: 'created_by', label: 'Started by', render: v => v ?? '—' },
  { key: 'attempts',   label: 'Attempts' },
  { key: 'claimed_by', label: 'Worker', render: v => v ?? '—' },
  { key: 'created_at', label: 'Created', render: formatDateTime },
  { key: 'finished_at', label: 'Finished', render: formatDateTime },
  { key: 'actions',    label: '', render: (_, row) => <JobActions job={row} /> },
]

// Shared by the job list and a batch's page, which lists the batch's jobs.
export default function JobsTable({ jobs, isLoading }) {
  const navigate = useNavigate()
  return (
    <DataTable
      columns={COLUMNS}
      data={jobs}
      isLoading={isLoading}
      onRowClick={job => navigate(`/activity/jobs/${job.id}`)}
    />
  )
}
