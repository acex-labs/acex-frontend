import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Layers, Plus } from 'lucide-react'
import { fetchAssets, fetchAssetClusters } from '../../api/inventory'
import { apiFetch } from '../../api/client'
import { useQueryParams } from '../../hooks/useQueryParams'
import { useBulkSelect } from '../../hooks/useBulkSelect'
import { useAssetFilterOptions } from '../../hooks/useFilterOptions'
import { useListFilters } from '../../hooks/useListFilters'
import PageHeader from '../../components/ui/PageHeader'
import { LastChanged } from '../../components/ui/AuditFields'
import TableToolbar from '../../components/table/TableToolbar'
import ListTabs from '../../components/table/ListTabs'
import FilterPanel from '../../components/table/FilterPanel'
import FilterChips from '../../components/table/FilterChips'
import DataTable from '../../components/table/DataTable'
import Pagination from '../../components/table/Pagination'
import BulkSelectionTray from '../../components/bulk/BulkSelectionTray'
import BulkAssetActionsModal from '../../components/bulk/BulkAssetActionsModal'
import BulkConfirmModal from '../../components/bulk/BulkConfirmModal'
import CreateAssetModal from '../../components/assets/CreateAssetModal'
import CreateAssetClusterModal from '../../components/assets/CreateAssetClusterModal'

// A filter that takes several values is a list in the address (`?vendor=cisco&vendor=juniper`), and an asset matches
// any of them. `name` is the cluster view's filter. Assigned has its own buttons above the list.
const DEFAULTS = {
  view: 'assets',
  q: '', name: '', serial_number: '',
  vendor: [], os: [], hardware_model: [], ned_id: [],
  assigned: '',
  sort: 'vendor', order: 'asc', limit: 50, offset: 0,
}

// The quick search, in the toolbar and first in the Filters tab.
const SEARCH = {
  key: 'q', label: 'Search', search: true,
  placeholder: 'Search assets…',
  hint: 'Matches serial number, vendor, hardware model, operating system and its version, and driver.',
}

const ASSET_FILTERS = [SEARCH]

// The Filters tab of the assets. Vendor, model, OS and driver are whole values picked from what the inventory has;
// the serial number is typed and matches a part of it, as the server does.
function assetFields({ vendor, hardware_model, os, ned_id }) {
  return [
    SEARCH,
    { section: 'Hardware', key: 'vendor', label: 'Vendor', type: 'multiselect', options: vendor },
    { section: 'Hardware', key: 'hardware_model', label: 'Model', type: 'multiselect', options: hardware_model },
    {
      section: 'Hardware', key: 'serial_number', label: 'Serial number', type: 'text',
      hint: 'Matches a part of the serial number.',
    },
    { section: 'Software', key: 'os', label: 'OS', type: 'multiselect', options: os },
    { section: 'Software', key: 'ned_id', label: 'Driver', type: 'multiselect', options: ned_id },
  ]
}

const CLUSTER_FILTERS = [
  { key: 'name', label: 'Name', width: '180px' },
]

const ASSET_COLUMNS = [
  { key: 'vendor',         label: 'Vendor',    sortable: true },
  { key: 'hardware_model', label: 'Model',     sortable: true },
  { key: 'os',             label: 'OS',        sortable: true },
  { key: 'os_version',     label: 'Version',   sortable: true },
  { key: 'ned_id',         label: 'Driver',    sortable: true },
  { key: 'serial_number',  label: 'Serial',    sortable: true },
  { key: 'type',           label: 'Type' },
  { key: 'updated', label: 'Updated', render: (_, row) => <LastChanged item={row} /> },
]

const CLUSTER_COLUMNS = [
  { key: 'name',   label: 'Name' },
  { key: 'ned_id', label: 'Driver' },
  { key: 'id',     label: 'ID' },
  { key: 'updated', label: 'Updated', render: (_, row) => <LastChanged item={row} /> },
]

const VIEWS = [
  { key: 'assets',   label: 'Assets' },
  { key: 'clusters', label: 'Clusters' },
]

export default function AssetsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params, setParams] = useQueryParams(DEFAULTS)
  const fields = assetFields(useAssetFilterOptions())
  const { tab, setTab, setFilters, applyFilters, activeCount } = useListFilters(fields, params, setParams)
  const [showActionsModal, setShowActionsModal] = useState(false)
  const [actionSpec, setActionSpec] = useState(null)
  const [showCreateAsset, setShowCreateAsset] = useState(false)
  const [showCreateCluster, setShowCreateCluster] = useState(false)

  const isAssetsView = params.view !== 'clusters'

  const assignedFilter = params.assigned === 'true' ? true : params.assigned === 'false' ? false : undefined

  const { data, isLoading } = useQuery({
    queryKey: ['assets', params],
    queryFn: () => fetchAssets({
      ...params,
      assigned: assignedFilter,
    }),
    placeholderData: keepPreviousData,
    enabled: isAssetsView,
  })

  const { data: clusterData, isLoading: clustersLoading } = useQuery({
    queryKey: ['asset-clusters', params.name, params.limit, params.offset],
    queryFn: () => fetchAssetClusters({ limit: params.limit, offset: params.offset }),
    placeholderData: keepPreviousData,
    enabled: !isAssetsView,
  })

  const { data: unassignedData } = useQuery({
    queryKey: ['assets', 'unassigned-count'],
    queryFn: () => fetchAssets({ assigned: false, limit: 1 }),
    staleTime: 30_000,
  })
  const unassignedCount = unassignedData?.total ?? 0

  const assets = data?.items ?? []
  const assetsTotal = data?.total ?? 0

  const allClusters = clusterData?.items ?? []
  const clusters = params.name
    ? allClusters.filter(c => c.name?.toLowerCase().includes(params.name.toLowerCase()))
    : allClusters
  const clustersTotal = params.name ? clusters.length : (clusterData?.total ?? 0)

  const bulk = useBulkSelect({
    endpoint: '/api/v1/inventory/assets',
    params,
    total: assetsTotal,
  })

  // Every asset action is a PATCH of one field; the backend validates each one.
  const buildAssetAction = useCallback(({ action, value }) => (assetId) =>
    apiFetch(`/api/v1/inventory/assets/${assetId}`, {
      method: 'PATCH',
      body: JSON.stringify({ [action === 'ned' ? 'ned_id' : action]: value }),
    }), [])

  const handleApplyAction = (spec) => {
    setShowActionsModal(false)
    setActionSpec(spec)
  }

  const handleConfirmClose = () => {
    setActionSpec(null)
    bulk.clearSelection()
    queryClient.invalidateQueries({ queryKey: ['assets'] })
  }

  const switchView = (view) => {
    setTab('results')
    setParams({ view, offset: 0, sort: DEFAULTS.sort, order: DEFAULTS.order })
  }

  const total = isAssetsView ? assetsTotal : clustersTotal

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageHeader
        title="Assets"
        description={total > 0 ? `${total} ${isAssetsView ? (params.assigned === 'false' ? 'unassigned' : params.assigned === 'true' ? 'assigned' : 'assets') : 'clusters'}` : undefined}
        actions={
          <>
            {isAssetsView && (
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
            )}
            <button
              onClick={() => isAssetsView ? setShowCreateAsset(true) : setShowCreateCluster(true)}
              className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-brand text-white hover:bg-brand/90 transition-colors"
            >
              <Plus size={12} />
              {isAssetsView ? 'Add Asset' : 'Add Cluster'}
            </button>
          </>
        }
      />

      <div className="flex border-b border-edge px-4 shrink-0">
        {VIEWS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => switchView(key)}
            className={[
              'px-3 py-2 text-xs border-b-2 -mb-px transition-colors',
              params.view === key
                ? 'border-brand text-content'
                : 'border-transparent text-subtle hover:text-content',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {isAssetsView && <ListTabs tab={tab} onTab={setTab} total={assetsTotal} activeFilters={activeCount} />}

      {isAssetsView && tab === 'filters' ? (
        <FilterPanel fields={fields} values={params} onApply={applyFilters} />
      ) : (
        <>
          {isAssetsView && (
            <div className="flex items-center gap-1.5 px-4 py-2 border-b border-edge shrink-0">
              {[
                { value: '',      label: 'All' },
                { value: 'true',  label: 'Assigned' },
                { value: 'false', label: 'Unassigned', count: unassignedCount },
              ].map(({ value, label, count }) => (
                <button
                  key={value}
                  onClick={() => setParams({ assigned: value, offset: 0 })}
                  className={[
                    'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors',
                    params.assigned === value
                      ? 'bg-brand/10 border-brand/40 text-brand'
                      : 'border-edge text-subtle hover:text-content hover:border-edge/80',
                  ].join(' ')}
                >
                  {label}
                  {count != null && count > 0 && (
                    <span className={[
                      'inline-flex items-center justify-center rounded-full px-1.5 min-w-[18px] text-[10px] font-semibold',
                      params.assigned === value
                        ? 'bg-brand/20 text-brand'
                        : 'bg-amber-500/15 text-amber-500',
                    ].join(' ')}>
                      {count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <TableToolbar
            filters={isAssetsView ? ASSET_FILTERS : CLUSTER_FILTERS}
            values={isAssetsView ? { q: params.q } : { name: params.name }}
            onChange={vals => setParams({ ...vals, offset: 0 })}
          />
          {isAssetsView && <FilterChips fields={fields} values={params} onChange={setFilters} />}

          {isAssetsView && bulk.bulkMode && (
            <BulkSelectionTray
              selectedCount={bulk.selectedIds.size}
              totalMatching={assetsTotal}
              selectingAll={bulk.selectingAll}
              selectAllProgress={bulk.selectAllProgress}
              onSelectAllMatching={bulk.handleSelectAllMatching}
              onCancelSelectAll={() => { bulk.cancelSelectAll.current = true }}
              onClearSelection={bulk.clearSelection}
              onApplyAction={() => setShowActionsModal(true)}
              entity="asset"
            />
          )}

          {isAssetsView ? (
            <DataTable
              columns={ASSET_COLUMNS}
              data={assets}
              isLoading={isLoading}
              sortKey={params.sort}
              sortOrder={params.order}
              onSort={(key, order) => setParams({ sort: key, order, offset: 0 })}
              onRowClick={bulk.bulkMode ? undefined : row => navigate(`/network/assets/${row.id}`)}
              selection={bulk.bulkMode ? {
                ids: bulk.selectedIds,
                onToggle: bulk.toggleId,
                onToggleAll: bulk.toggleAll,
                allSelected: bulk.allVisibleSelected(assets),
              } : undefined}
            />
          ) : (
            <DataTable
              columns={CLUSTER_COLUMNS}
              data={clusters}
              isLoading={clustersLoading}
              onRowClick={row => navigate(`/network/asset-clusters/${row.id}`)}
            />
          )}

          <Pagination
            offset={params.offset}
            limit={params.limit}
            total={total}
            onChange={offset => setParams({ offset })}
          />
        </>
      )}

      {showActionsModal && (
        <BulkAssetActionsModal
          selectedCount={bulk.selectedIds.size}
          onApply={handleApplyAction}
          onClose={() => setShowActionsModal(false)}
        />
      )}

      {actionSpec && (
        <BulkConfirmModal
          selectedIds={bulk.selectedIds}
          actionSpec={actionSpec}
          buildAction={buildAssetAction}
          entity="asset"
          onClose={handleConfirmClose}
        />
      )}

      {showCreateAsset && (
        <CreateAssetModal
          onClose={() => setShowCreateAsset(false)}
          onSuccess={(created) => navigate(`/network/assets/${created.id}`)}
        />
      )}

      {showCreateCluster && (
        <CreateAssetClusterModal
          onClose={() => setShowCreateCluster(false)}
          onSuccess={(created) => navigate(`/network/asset-clusters/${created.id}`)}
        />
      )}
    </div>
  )
}
