import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { fetchAssets } from '../../api/inventory'
import { useDebounce } from '../../hooks/useDebounce'
import VendorIcon from '../ui/VendorIcon'

const PAGE_SIZE = 50

const INPUT_CLS = 'w-full bg-surface-hi border border-edge rounded px-2 py-1.5 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors'

const nameOf = (asset) => [asset.vendor, asset.hardware_model].filter(Boolean).join(' ') || '—'

function AssetRow({ asset, isSelected, onClick }) {
  const sublabel = [asset.ned_id, asset.serial_number && `SN: ${asset.serial_number}`].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={[
        'w-full text-left px-3 py-2 border-b border-edge/50 last:border-0 flex items-center gap-2 transition-colors',
        isSelected ? 'bg-brand/10' : 'hover:bg-surface-hi',
      ].join(' ')}
    >
      <VendorIcon vendor={asset.vendor} size={13} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium text-content truncate">{nameOf(asset)}</span>
        {sublabel && <span className="block mt-0.5 text-[11px] text-subtle truncate">{sublabel}</span>}
      </span>
      {isSelected && <Check size={12} className="text-brand shrink-0" />}
    </button>
  )
}

// A search box over the assets that can join a cluster: the ones without a node and outside every cluster.
// `selected` is a list of whole assets, not ids, so a pick stays on show when the search text changes.
export default function AssetPicker({ selected, onChange, multiple = true, autoFocus = false }) {
  const [search, setSearch] = useState('')
  const q = useDebounce(search.trim(), 300)

  const { data, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ['assets-picker', 'free', q],
    queryFn: () => fetchAssets({ assigned: false, clustered: false, q: q || undefined, sort: 'serial_number', limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  })
  const assets = data?.items ?? []
  const total = data?.total ?? 0
  // The list lags the box by the debounce and the request, so it is dimmed meanwhile.
  const isStale = isPlaceholderData || search.trim() !== q

  const isSelected = (asset) => selected.some(s => s.id === asset.id)
  const toggle = (asset) => {
    if (isSelected(asset)) onChange(selected.filter(s => s.id !== asset.id))
    else onChange(multiple ? [...selected, asset] : [asset])
  }

  return (
    <div>
      <input
        type="text"
        placeholder="Search serial, vendor, model…"
        aria-label="Search assets"
        value={search}
        onChange={e => setSearch(e.target.value)}
        autoFocus={autoFocus}
        className={INPUT_CLS}
      />

      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {selected.map(asset => (
            <span
              key={asset.id}
              title={nameOf(asset)}
              className="inline-flex items-center gap-1 max-w-full rounded bg-brand/10 px-1.5 py-0.5 text-[11px] text-brand"
            >
              <span className="truncate">{asset.serial_number || nameOf(asset)}</span>
              <button
                type="button"
                onClick={() => toggle(asset)}
                aria-label={`Remove ${asset.serial_number || nameOf(asset)}`}
                className="shrink-0 hover:text-content transition-colors"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div
        aria-busy={isStale}
        className={['mt-2 border border-edge rounded max-h-52 overflow-y-auto transition-opacity', isStale ? 'opacity-60' : ''].join(' ')}
      >
        {isLoading ? (
          <div className="px-3 py-3 text-xs text-subtle animate-pulse">Loading…</div>
        ) : isError ? (
          <div role="status" className="px-3 py-3 text-xs text-subtle">Could not load the assets.</div>
        ) : assets.length === 0 ? (
          <div role="status" className="px-3 py-3 text-xs text-subtle">
            {q
              ? 'No available assets match your search.'
              : 'No available assets. An asset that has a node, or is in a cluster, is not listed.'}
          </div>
        ) : (
          assets.map(asset => (
            <AssetRow key={asset.id} asset={asset} isSelected={isSelected(asset)} onClick={() => toggle(asset)} />
          ))
        )}
      </div>
      {!isLoading && total > assets.length && (
        <div role="status" className="mt-1 text-[11px] text-subtle">Showing {assets.length} of {total} — refine your search</div>
      )}
    </div>
  )
}
