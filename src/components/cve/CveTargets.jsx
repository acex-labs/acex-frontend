import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Layers, Plus, Trash2 } from 'lucide-react'
import { CVES_KEY, addCveTarget, fetchCveTargets, removeCveTarget } from '../../api/cves'
import { FormError } from '../ui/ApiError'
import { timeAgo } from './cve'

const INPUT = 'flex-1 min-w-0 bg-surface-hi border border-edge rounded px-3 py-1.5 text-xs font-mono text-content placeholder:text-subtle outline-none focus:border-brand/50'

// The platforms CVEs are loaded for. Those the inventory runs follow it and cannot be changed; a person can add a
// product besides them, and remove what was added.
export default function CveTargets() {
  const queryClient = useQueryClient()
  const [cpe, setCpe] = useState('')
  const { data: targets, isLoading } = useQuery({ queryKey: [...CVES_KEY, 'targets'], queryFn: fetchCveTargets })
  const refresh = () => queryClient.invalidateQueries({ queryKey: CVES_KEY })

  const add = useMutation({
    mutationFn: () => addCveTarget(cpe.trim()),
    onSuccess: () => { setCpe(''); refresh() },
  })
  const remove = useMutation({ mutationFn: removeCveTarget, onSuccess: refresh })

  return (
    <section className="max-w-3xl rounded-lg border border-edge bg-surface p-5">
      <div className="flex items-center gap-2 mb-2">
        <Layers size={16} className="text-brand" />
        <h2 className="text-sm font-semibold text-heading">Platforms CVEs are loaded for</h2>
      </div>
      <p className="text-xs text-subtle mb-4">
        The operating systems the nodes run are listed by themselves and follow the inventory. Add a product to load
        its CVEs as well, e.g. one you are about to bring in; they are matched against the inventory like the rest.
      </p>
      <table className="w-full text-xs mb-4">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wider text-subtle">
            <th className="font-semibold py-1.5">Platform</th>
            <th className="font-semibold py-1.5">From</th>
            <th className="font-semibold py-1.5">Assets</th>
            <th className="font-semibold py-1.5">Updated</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {isLoading && <tr><td colSpan={5} className="py-2 text-subtle">Loading…</td></tr>}
          {(targets ?? []).map(t => (
            <tr key={t.cpe} className="border-t border-edge/60">
              <td className="py-1.5 font-mono text-content">{t.cpe}</td>
              <td className="py-1.5 text-subtle">
                {t.source === 'manual' ? `Added by ${t.added_by ?? 'someone'}` : `Inventory · ${t.os}`}
              </td>
              <td className="py-1.5 tabular-nums" title={t.os_versions.join(', ')}>{t.source === 'manual' ? '—' : t.assets}</td>
              <td className="py-1.5 text-subtle">{timeAgo(t.last_synced)}</td>
              <td className="py-1.5 text-right">
                {t.source === 'manual' && (
                  <button
                    type="button"
                    onClick={() => remove.mutate(t.cpe)}
                    disabled={remove.isPending}
                    title="Stop loading its CVEs. Those already loaded are kept."
                    className="text-subtle hover:text-red-400 disabled:opacity-40"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </td>
            </tr>
          ))}
          {targets?.length === 0 && (
            <tr><td colSpan={5} className="py-2 text-subtle">The inventory runs no platform NVD knows yet.</td></tr>
          )}
        </tbody>
      </table>
      <form onSubmit={e => { e.preventDefault(); add.mutate() }} className="flex items-center gap-2">
        <input
          aria-label="CPE product to add"
          value={cpe}
          onChange={e => setCpe(e.target.value)}
          placeholder="cpe:2.3:o:cisco:ios_xe_sd-wan"
          className={INPUT}
        />
        <button
          type="submit"
          disabled={!cpe.trim() || add.isPending}
          className="flex items-center gap-1 px-3 py-1.5 rounded text-xs bg-brand text-white font-semibold disabled:opacity-40"
        >
          <Plus size={12} />
          Add
        </button>
      </form>
      <FormError error={add.error ?? remove.error} />
    </section>
  )
}
