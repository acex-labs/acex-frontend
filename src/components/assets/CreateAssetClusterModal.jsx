import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { createAssetCluster } from '../../api/inventory'
import { FormError } from '../ui/ApiError'
import AssetPicker from './AssetPicker'

const INPUT_CLS = 'w-full bg-surface-hi border border-edge rounded px-2 py-1.5 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors'

function FormField({ label, required, children }) {
  return (
    <div className="mb-3">
      <label className="block text-[11px] text-subtle mb-1">
        {label}{required && <span className="text-bad-ink ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}

export default function CreateAssetClusterModal({ onClose, onSuccess }) {
  const [name, setName] = useState('')
  const [nedId, setNedId] = useState('')
  const [selected, setSelected] = useState([])
  const queryClient = useQueryClient()

  // The picks leave the list of free assets, and a failed create may be because one was taken meanwhile.
  const refreshPicker = () => queryClient.invalidateQueries({ queryKey: ['assets-picker'] })

  const mutation = useMutation({
    mutationFn: createAssetCluster,
    onSuccess: (created) => { refreshPicker(); onSuccess(created); onClose() },
    onError: refreshPicker,
  })

  const submit = () => {
    mutation.mutate({
      name: name.trim(),
      ned_id: nedId.trim() || undefined,
      asset_ids: selected.map(asset => asset.id),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-canvas border border-edge rounded-lg shadow-xl w-full max-w-md mx-4 flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-edge shrink-0">
          <h2 className="text-sm font-semibold text-content">New Cluster</h2>
          <button onClick={onClose} className="text-subtle hover:text-content transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="p-4 overflow-auto flex-1">
          <FormField label="Name" required>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
              className={INPUT_CLS}
            />
          </FormField>
          <FormField label="Driver (NED)">
            <input
              type="text"
              value={nedId}
              onChange={e => setNedId(e.target.value)}
              className={INPUT_CLS}
            />
          </FormField>

          <FormField label={`Member assets (${selected.length} selected)`}>
            <AssetPicker selected={selected} onChange={setSelected} />
          </FormField>

          <FormError error={mutation.error} fallback="Failed to create cluster." />
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-edge shrink-0">
          <button onClick={onClose} className="px-3 py-1 rounded text-xs border border-edge text-subtle hover:text-content transition-colors">
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!name.trim() || mutation.isPending}
            className="px-3 py-1 rounded text-xs bg-brand text-white font-semibold disabled:opacity-40 transition-opacity"
          >
            {mutation.isPending ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  )
}
