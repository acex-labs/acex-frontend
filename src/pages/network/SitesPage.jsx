import { useState } from 'react'
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Layers, Plus } from 'lucide-react'
import { fetchAvailabilityZones, fetchSites } from '../../api/inventory'
import { useQueryParams } from '../../hooks/useQueryParams'
import { useSiteRegionNames } from '../../hooks/useSiteRegionFilters'
import { useSiteFilterOptions } from '../../hooks/useFilterOptions'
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
import CreateSiteModal from '../../components/sites/CreateSiteModal'

// A filter that takes several values is a list in the address (`?country=Norway&country=Sweden`), and a site matches
// any of them.
const DEFAULTS = {
  q: '', name: '',
  region: [], availability_zone: [], country: [], city: [],
  sort: 'name', order: 'asc', limit: 50, offset: 0,
}

// The quick search, in the toolbar and first in the Filters tab.
const SEARCH = {
  key: 'q', label: 'Search', search: true,
  placeholder: 'Search sites…',
  hint: 'Matches name, display name, city, country and address.',
}

// The Filters tab. Region, zone, country and city are whole values picked from what the inventory has; the name is
// typed and matches a part of it, as the server does. A region holds its sites directly and through its zones.
function siteFields({ regions, zones, country, city }) {
  return [
    SEARCH,
    { section: 'Location', key: 'region', label: 'Region', type: 'multiselect', options: regions },
    { section: 'Location', key: 'availability_zone', label: 'Availability zone', type: 'multiselect', options: zones },
    { section: 'Location', key: 'country', label: 'Country', type: 'multiselect', options: country },
    { section: 'Location', key: 'city', label: 'City', type: 'multiselect', options: city },
    { section: 'Identity', key: 'name', label: 'Name', type: 'text', hint: 'Matches a part of the name.' },
  ]
}

const COLUMNS = [
  { key: 'name',         label: 'Name',         sortable: true },
  { key: 'display_name', label: 'Display Name' },
  { key: 'city',         label: 'City',         sortable: true },
  { key: 'country',      label: 'Country',      sortable: true },
  { key: 'region',       label: 'Region' },
  { key: 'availability_zone', label: 'Availability Zone' },
  { key: 'updated', label: 'Updated', render: (_, row) => <LastChanged item={row} /> },
]

export default function SitesPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params, setParams] = useQueryParams(DEFAULTS)
  const { regions } = useSiteRegionNames(params, { sites: false })
  const { country, city } = useSiteFilterOptions()
  const { data: zoneData } = useQuery({
    queryKey: ['availability-zones'],
    queryFn: () => fetchAvailabilityZones({ limit: 1000 }),
    staleTime: 120_000,
  })
  const zones = (zoneData?.items ?? []).map(z => z.name).sort()
  const fields = siteFields({ regions, zones, country, city })
  const { tab, setTab, setFilters, applyFilters, activeCount } = useListFilters(fields, params, setParams)
  const [showActionsModal, setShowActionsModal] = useState(false)
  const [showCreate, setShowCreate] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['sites', params],
    queryFn: () => fetchSites(params),
    placeholderData: keepPreviousData,
  })

  const sites = data?.items ?? []
  const total = data?.total ?? 0

  const bulk = useBulkSelect({
    endpoint: '/api/v1/inventory/sites',
    params,
    total,
    rowKey: 'name',
  })

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Sites"
        description={total > 0 ? `${total} sites` : undefined}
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
              Add Site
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
              entity="site"
            />
          )}
          <DataTable
            columns={COLUMNS}
            data={sites}
            isLoading={isLoading}
            sortKey={params.sort}
            sortOrder={params.order}
            onSort={(key, order) => setParams({ sort: key, order, offset: 0 })}
            onRowClick={bulk.bulkMode ? undefined : row => navigate(`/network/sites/${row.id}`)}
            rowKey="name"
            selection={bulk.bulkMode ? {
              ids: bulk.selectedIds,
              onToggle: bulk.toggleId,
              onToggleAll: bulk.toggleAll,
              allSelected: bulk.allVisibleSelected(sites),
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
          entity="site"
          onClose={() => setShowActionsModal(false)}
        />
      )}
      {showCreate && (
        <CreateSiteModal
          onClose={() => setShowCreate(false)}
          onSuccess={(created) => {
            queryClient.invalidateQueries({ queryKey: ['sites'] })
            navigate(`/network/sites/${created.id}`)
          }}
        />
      )}
    </div>
  )
}
