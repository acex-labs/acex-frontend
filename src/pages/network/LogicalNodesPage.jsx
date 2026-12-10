import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Layers, Plus } from 'lucide-react'
import { fetchLogicalNodes } from '../../api/inventory'
import { useQueryParams } from '../../hooks/useQueryParams'
import { useSiteRegionNames } from '../../hooks/useSiteRegionFilters'
import { useLogicalNodeFilterOptions } from '../../hooks/useFilterOptions'
import { useListFilters } from '../../hooks/useListFilters'
import { useBulkSelect } from '../../hooks/useBulkSelect'
import PageHeader from '../../components/ui/PageHeader'
import { LastChanged } from '../../components/ui/AuditFields'
import TableToolbar from '../../components/table/TableToolbar'
import ListTabs from '../../components/table/ListTabs'
import FilterPanel from '../../components/table/FilterPanel'
import FilterChips from '../../components/table/FilterChips'
import DataTable from '../../components/table/DataTable'
import Pagination from '../../components/table/Pagination'
import BulkSelectionTray from '../../components/bulk/BulkSelectionTray'
import BulkPlaceholderModal from '../../components/bulk/BulkPlaceholderModal'
import CreateLogicalNodeModal from '../../components/logicalNodes/CreateLogicalNodeModal'

// A filter that takes several values is a list in the address (`?site=hq&site=lund`), and a logical node matches any
// of them.
const DEFAULTS = {
  q: '', hostname: '', assigned: '',
  region: [], site: [], role: [],
  sort: 'hostname', order: 'asc', limit: 50, offset: 0,
}

// The quick search, in the toolbar and first in the Filters tab.
const SEARCH = {
  key: 'q', label: 'Search', search: true,
  placeholder: 'Search logical nodes…',
  hint: 'Matches hostname, site and role. A number also matches the ID.',
}

const ASSIGNMENT = [
  { value: 'true', label: 'Assigned' },
  { value: 'false', label: 'Unassigned' },
]

// The Filters tab. Region, site and role are whole values picked from what the inventory has; the hostname is typed
// and matches a part of it, as the server does.
function logicalNodeFields({ regions, sites, role }) {
  return [
    SEARCH,
    { section: 'Location', key: 'region', label: 'Region', type: 'multiselect', options: regions },
    { section: 'Location', key: 'site', label: 'Site', type: 'multiselect', options: sites },
    { section: 'Identity', key: 'hostname', label: 'Hostname', type: 'text', hint: 'Matches a part of the hostname.' },
    { section: 'Identity', key: 'role', label: 'Role', type: 'multiselect', options: role },
    {
      section: 'Status', key: 'assigned', label: 'Assignment', type: 'select', options: ASSIGNMENT,
      hint: 'A logical node is assigned when a node runs it.',
    },
  ]
}

const COLUMNS = [
  { key: 'hostname', label: 'Hostname', sortable: true },
  { key: 'site',     label: 'Site',     sortable: true },
  { key: 'role',     label: 'Role' },
  { key: 'sequence', label: 'Seq' },
  { key: 'region', label: 'Region', render: v => v || '—' },
  { key: 'availability_zone', label: 'Availability Zone', render: v => v || '—' },
  { key: 'updated', label: 'Updated', render: (_, row) => <LastChanged item={row} /> },
]

export default function LogicalNodesPage() {
  const navigate = useNavigate()
  const [params, setParams] = useQueryParams(DEFAULTS)
  const { sites, regions } = useSiteRegionNames(params)
  const { role } = useLogicalNodeFilterOptions()
  const fields = logicalNodeFields({ regions, sites, role })
  const { tab, setTab, setFilters, applyFilters, activeCount } = useListFilters(fields, params, setParams)
  const [showActionsModal, setShowActionsModal] = useState(false)
  const [showCreate, setShowCreate] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['logical-nodes', params],
    queryFn: () => fetchLogicalNodes(params),
    placeholderData: keepPreviousData,
  })

  const nodes = data?.items ?? []
  const total = data?.total ?? 0

  const bulk = useBulkSelect({
    endpoint: '/api/v1/inventory/logical_nodes',
    params,
    total,
  })

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Logical Nodes"
        description={total > 0 ? `${total} logical nodes` : undefined}
        actions={
          <>
            <button
              onClick={bulk.toggleBulkMode}
              className={[
                'flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold border transition-colors',
                bulk.bulkMode
                  ? 'bg-brand/10 border-brand/40 text-brand'
                  : 'border-edge text-subtle hover:text-content',
              ].join(' ')}
            >
              <Layers size={12} />
              {bulk.bulkMode ? 'Exit Bulk' : 'Bulk Edit'}
            </button>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-brand text-white hover:bg-brand/90 transition-colors"
            >
              <Plus size={12} />
              Add Logical Node
            </button>
          </>
        }
      />
      <ListTabs tab={tab} onTab={setTab} total={total} activeFilters={activeCount} />

      {tab === 'filters' ? (
        <FilterPanel fields={fields} values={params} onApply={applyFilters} />
      ) : (
        <>
          <TableToolbar filters={[SEARCH]} values={{ q: params.q }} onChange={setFilters} />
          <FilterChips fields={fields} values={params} onChange={setFilters} />
          {bulk.bulkMode && (
            <BulkSelectionTray
              selectedCount={bulk.selectedIds.size}
              totalMatching={total}
              selectingAll={bulk.selectingAll}
              selectAllProgress={bulk.selectAllProgress}
              onSelectAllMatching={bulk.handleSelectAllMatching}
              onCancelSelectAll={() => { bulk.cancelSelectAll.current = true }}
              onClearSelection={bulk.clearSelection}
              onApplyAction={() => setShowActionsModal(true)}
              entity="logical node"
              entityPlural="logical nodes"
            />
          )}
          <DataTable
            columns={COLUMNS}
            data={nodes}
            isLoading={isLoading}
            sortKey={params.sort}
            sortOrder={params.order}
            onSort={(key, order) => setParams({ sort: key, order, offset: 0 })}
            onRowClick={bulk.bulkMode ? undefined : row => navigate(`/network/logical-nodes/${row.id}`)}
            selection={bulk.bulkMode ? {
              ids: bulk.selectedIds,
              onToggle: bulk.toggleId,
              onToggleAll: bulk.toggleAll,
              allSelected: bulk.allVisibleSelected(nodes),
            } : undefined}
          />
          <Pagination
            offset={params.offset}
            limit={params.limit}
            total={total}
            onChange={offset => setParams({ offset })}
          />
        </>
      )}
      {showActionsModal && (
        <BulkPlaceholderModal
          selectedCount={bulk.selectedIds.size}
          entity="logical node"
          entityPlural="logical nodes"
          onClose={() => setShowActionsModal(false)}
        />
      )}
      {showCreate && (
        <CreateLogicalNodeModal
          onClose={() => setShowCreate(false)}
          onSuccess={(created) => navigate(`/network/logical-nodes/${created.id}`)}
        />
      )}
    </div>
  )
}
