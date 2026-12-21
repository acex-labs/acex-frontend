import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { X, ArrowRight } from 'lucide-react'
import { fetchObservedHistory, fetchObservedDiff } from '../../api/config'
import { timeAgo } from '../cve/cve'
import DiffViewer from '../config/ConfigDiff'
import { formatDateTime } from '../../time/time'

// Where a change came from, in a few words: through ACEX, and by whom; or out of band, which asks to be looked at.
export function ChangeSource({ change }) {
  if (change.source === 'shadow') return <span className="text-warn-ink">Out of band (shadow)</span>
  if (change.source === 'apply') {
    return <span>Applied{change.actor ? ` by ${change.actor}` : ''}{change.job_id ? ` · job #${change.job_id}` : ''}</span>
  }
  if (change.source === 'initial' || change.previous_hash == null) return <span>First collected</span>
  return <span>Changed</span>
}

// One change of a node's configuration, over the page it was picked on: the revision compared with the one before it,
// and the ways on to it in the node's history and to the node. Esc or a press beside it closes it.
export default function ChangePreview({ change, onClose }) {
  const navigate = useNavigate()
  const node = change.node_instance_id
  const history = useQuery({ queryKey: ['config-history', node], queryFn: () => fetchObservedHistory(node) })
  const sorted = [...(history.data ?? [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  const at = sorted.findIndex(s => s.id === change.id)
  const before = at >= 0 ? sorted[at + 1] : null
  const diff = useQuery({
    queryKey: ['config-diff', node, before?.id, change.id],
    queryFn: () => fetchObservedDiff(node, before.id, change.id),
    enabled: !!before,
  })

  useEffect(() => {
    const close = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])

  const inHistory = `/network/nodes/${node}?${new URLSearchParams({
    tab: 'configuration', sub: 'history', revision: change.id, ...(before ? { compare: '1' } : {}),
  })}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-label={`Change of ${change.hostname}`}
        className="w-full max-w-4xl h-[75vh] bg-surface border border-edge rounded-lg shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-edge flex items-start gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-heading truncate">{change.hostname ?? `Node ${node}`}</div>
            <div className="text-[11px] text-subtle">
              {formatDateTime(change.created_at)} · {timeAgo(change.created_at)} · <ChangeSource change={change} />
            </div>
          </div>
          <button onClick={onClose} className="text-subtle hover:text-content" title="Close (Esc)"><X size={15} /></button>
        </div>

        <div className="flex-1 min-h-0">
          {history.isLoading ? <div className="p-6 text-xs text-subtle animate-pulse">Loading…</div>
            : at < 0 ? <div className="p-6 text-xs text-subtle">This revision is no longer in the node's history.</div>
              : !before ? <div className="p-6 text-xs text-subtle">The node's first collected configuration: there is nothing before it to compare with.</div>
                : <DiffViewer diff={diff.data} isLoading={diff.isLoading} />}
        </div>

        <div className="px-4 py-3 border-t border-edge flex items-center justify-end gap-2 shrink-0">
          <button
            onClick={() => navigate(`/network/nodes/${node}`)}
            className="px-3 py-1.5 rounded text-xs border border-edge text-subtle hover:text-content transition-colors"
          >
            Open node
          </button>
          <button
            onClick={() => navigate(inHistory)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs bg-brand text-white font-medium hover:bg-brand/90 transition-colors"
          >
            Open in history <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </div>
  )
}
