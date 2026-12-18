import { useState, useEffect, useRef, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { fetchObservedHistory, fetchObservedById, fetchObservedDiff } from '../../api/config'
import { useAiStore } from '../../context/AiContext'
import ConfigViewer from './ConfigViewer'
import DiffViewer from './ConfigDiff'
import StructuredConfig from './StructuredConfig'

// Unified-diff-style text for the analysis endpoint, built from the
// structured {type, text} lines the diff API returns.
function diffToText(lines) {
  return (lines ?? [])
    .map(l => (l.type === 'add' ? '+' : l.type === 'remove' ? '-' : ' ') + l.text)
    .join('\n')
}

const FORMAT_OPTIONS = [
  { key: 'rendered',   label: 'Rendered' },
  { key: 'functional', label: 'Functional' },
]

function Toggle({ options, value, onChange }) {
  return (
    <div className="flex rounded border border-edge overflow-hidden">
      {options.map(opt => (
        <button key={opt.key} onClick={() => onChange(opt.key)}
          className={['px-2.5 py-1 text-[11px] font-medium transition-colors',
            value === opt.key ? 'bg-brand/15 text-brand' : 'text-subtle hover:text-content'].join(' ')}>
          {opt.label}
        </button>
      ))}
    </div>
  )
}

function formatDate(iso) {
  return new Date(iso).toLocaleString('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function ConfigHistory({ nodeId, nodeHostname, onAnalysisContext, onContextChange }) {
  const { setOpen } = useAiStore()
  const [compareMode, setCompareMode] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [checkedIds, setCheckedIds] = useState([])
  const [view, setView] = useState('rendered')

  const { data: history, isLoading: histLoading } = useQuery({
    queryKey: ['config-history', nodeId],
    queryFn: () => fetchObservedHistory(nodeId),
  })

  const sorted = useMemo(
    () => (history ? [...history].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)) : []),
    [history],
  )

  const activeId = selectedId ?? sorted[0]?.id

  // A link to one revision (`?revision=<id>`) opens it, and with `&compare=1` compares it with the one before it: the
  // change it was. Once, when the history has come; after that the list is the user's.
  const [params] = useSearchParams()
  const linked = useRef(false)
  const pickedRow = useRef(null)
  useEffect(() => {
    if (linked.current || !sorted.length) return
    linked.current = true
    const at = sorted.findIndex(s => String(s.id) === params.get('revision'))
    if (at < 0) return
    const before = sorted[at + 1]
    if (params.get('compare') && before) {
      setCompareMode(true)
      setCheckedIds([before.id, sorted[at].id])
    } else {
      setSelectedId(sorted[at].id)
    }
  }, [sorted, params])
  // The revision linked to, brought into view in a long history.
  useEffect(() => {
    pickedRow.current?.scrollIntoView({ block: 'nearest' })
  }, [selectedId, checkedIds])

  const toggleCheck = (id) => {
    setCheckedIds(prev => {
      if (prev.includes(id)) return prev.filter(i => i !== id)
      if (prev.length >= 2) return [prev[1], id]
      return [...prev, id]
    })
  }

  // Sort selected pair chronologically: older = from, newer = to
  const selectedSnaps = checkedIds
    .map(id => sorted.find(s => s.id === id))
    .filter(Boolean)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  const snapFrom = selectedSnaps[0]
  const snapTo   = selectedSnaps[1]

  const { data: snapshot, isLoading: snapLoading } = useQuery({
    queryKey: ['config-snapshot', nodeId, activeId],
    queryFn: () => fetchObservedById(nodeId, activeId),
    enabled: !compareMode && !!activeId,
  })

  const { data: diff, isLoading: diffLoading } = useQuery({
    queryKey: ['config-diff', nodeId, snapFrom?.id, snapTo?.id],
    queryFn: () => fetchObservedDiff(nodeId, snapFrom.id, snapTo.id),
    enabled: compareMode && !!snapFrom && !!snapTo,
  })

  // Feed the AI panel the diff it needs for the "explain / risk / alignment"
  // starters — only once a real, loaded diff between two snapshots exists.
  useEffect(() => {
    if (!onAnalysisContext) return
    if (!compareMode || !diff || diffLoading || !snapFrom || !snapTo) {
      onAnalysisContext(null)
      return
    }
    onAnalysisContext({
      diff: diffToText(diff.diff),
      nodeHostname,
      snapAHash: snapFrom.hash,
      snapBHash: snapTo.hash,
      snapATimestamp: snapFrom.created_at,
      snapBTimestamp: snapTo.created_at,
    })
  }, [onAnalysisContext, compareMode, diff, diffLoading, snapFrom, snapTo, nodeHostname])

  // Short, id-only context for free-form chat (as opposed to the starters
  // above, which push the full diff text). Lets the model fetch the actual
  // diff itself via get_observed_config_diff — e.g. when re-checking
  // something instead of just repeating an earlier answer — without every
  // chat turn on this tab carrying the full diff text.
  useEffect(() => {
    if (!onContextChange) return
    if (!compareMode || !snapFrom || !snapTo) {
      onContextChange('')
      return
    }
    onContextChange(
      `Comparing two configuration snapshots for this node (node_instance_id=${nodeId}):\n` +
      `  Snapshot A: id=${snapFrom.id}, ${formatDate(snapFrom.created_at)}\n` +
      `  Snapshot B: id=${snapTo.id}, ${formatDate(snapTo.created_at)}\n` +
      `Use get_observed_config_diff(node_instance_id, snapshot_a_id, snapshot_b_id) to see the actual diff.`
    )
  }, [onContextChange, compareMode, snapFrom, snapTo, nodeId])

  const handleToggleCompare = () => {
    setCompareMode(m => !m)
    if (!compareMode && sorted.length >= 2)
      setCheckedIds([sorted[0].id, sorted[1].id])
  }

  if (histLoading)
    return <div className="p-6 text-xs text-subtle animate-pulse">Loading…</div>
  if (!sorted.length)
    return <div className="p-6 text-xs text-subtle">No observed config snapshots yet.</div>

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Snapshot list */}
      <div className="w-60 shrink-0 border-r border-edge flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-edge shrink-0">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-subtle">
            {sorted.length} snapshot{sorted.length !== 1 ? 's' : ''}
          </span>
          <button onClick={handleToggleCompare}
            className={['text-[11px] font-medium px-2 py-0.5 rounded transition-colors',
              compareMode ? 'bg-brand/15 text-brand' : 'text-subtle hover:text-content'].join(' ')}>
            Compare
          </button>
        </div>
        <div className="overflow-y-auto flex-1">
          {sorted.map((snap, i) => {
            const isViewSelected = !compareMode && snap.id === activeId
            const isChecked = compareMode && checkedIds.includes(snap.id)
            const isLinked = String(snap.id) === params.get('revision')
            return (
              <div key={snap.id}
                ref={isLinked ? pickedRow : undefined}
                onClick={() => compareMode ? toggleCheck(snap.id) : setSelectedId(snap.id)}
                className={['px-3 py-2.5 border-b border-edge/50 transition-colors cursor-pointer flex items-start gap-2.5',
                  isViewSelected || isChecked ? 'bg-brand/10' : 'hover:bg-surface-hi'].join(' ')}>
                {compareMode && (
                  <div className={['mt-0.5 w-3.5 h-3.5 rounded shrink-0 border flex items-center justify-center transition-colors',
                    isChecked ? 'bg-brand border-brand' : 'border-edge'].join(' ')}>
                    {isChecked && <span className="text-[8px] text-white font-bold leading-none">✓</span>}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[11px] font-medium text-content flex-1">{formatDate(snap.created_at)}</span>
                    {i === 0 && (
                      <span className="text-[9px] font-semibold uppercase tracking-wider px-1 py-px rounded bg-brand/15 text-brand">Latest</span>
                    )}
                  </div>
                  <span className="text-[10px] text-subtle font-mono">{snap.hash.slice(0, 8)}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Controls bar */}
        {!compareMode && (
          <div className="flex items-center gap-2 px-4 py-2 border-b border-edge shrink-0">
            <Toggle value={view} onChange={setView} options={FORMAT_OPTIONS} />
          </div>
        )}
        {compareMode && (
          <div className="flex items-center gap-2 px-4 py-2 border-b border-edge shrink-0 text-[11px]">
            {snapFrom && snapTo ? (
              <>
                <span className="text-subtle">From</span>
                <span className="text-content font-medium">{formatDate(snapFrom.created_at)}</span>
                <span className="text-subtle mx-1">→</span>
                <span className="text-subtle">To</span>
                <span className="text-content font-medium">{formatDate(snapTo.created_at)}</span>
                <button
                  onClick={() => setOpen(true)}
                  className="ml-auto flex items-center gap-1.5 text-brand hover:text-brand-soft transition-colors font-medium"
                >
                  <Sparkles size={11} />
                  Ask AI about this change
                </button>
              </>
            ) : (
              <span className="text-subtle">
                {checkedIds.length === 0 ? 'Select two snapshots to compare' : 'Select one more snapshot'}
              </span>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-hidden min-h-0">
          {!compareMode && view === 'rendered' && (
            <ConfigViewer content={snapshot?.content} isLoading={snapLoading} />
          )}
          {!compareMode && view === 'functional' && (
            <StructuredConfig config={snapshot?.content} isLoading={snapLoading} />
          )}
          {compareMode && (
            <DiffViewer diff={diff} isLoading={diffLoading} />
          )}
        </div>
      </div>
    </div>
  )
}
