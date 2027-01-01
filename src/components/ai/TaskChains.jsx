import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, RotateCcw, TriangleAlert } from 'lucide-react'
import { fetchAiChains, resetAiChain, saveAiChain } from '../../api/aiSettings'
import { useAiStore } from '../../context/AiContext'
import { ChainEditor } from '../aiAgents/ModelChainEditor'
import { EMPTY_LEVEL, chainComplete } from '../aiAgents/agent'
import { FormError } from '../ui/ApiError'

const BTN_CLS = 'flex items-center gap-1 px-2 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content disabled:opacity-40 transition-colors'
const PRIMARY_CLS = 'flex items-center gap-1 px-3 py-1 rounded text-xs bg-brand text-white font-semibold disabled:opacity-40 transition-opacity'
const QUERY_KEY = ['ai-settings', 'chains']

const TASKS = {
  chat: { label: 'Assistant', hint: 'The chat, on every page.' },
  analysis: { label: 'Analysis', hint: 'The analysis of a change of configuration.' },
}

// The levels as the API takes them: provider and model only, trimmed, without blank rows.
const levelsOf = (levels) =>
  levels.map(l => ({ provider: l.provider.trim(), model: l.model.trim() })).filter(l => l.provider || l.model)

// A chain, one level a line, in the order they are tried.
function ChainList({ levels, unavailable = [] }) {
  if (!levels.length) return <p className="text-[11px] text-subtle">None: AI is not configured.</p>
  return (
    <ol className="space-y-0.5">
      {levels.map((level, i) => {
        const gone = unavailable.some(u => u.provider === level.provider && u.model === level.model)
        return (
          <li key={`${i}-${level.provider}/${level.model}`} className="flex items-baseline gap-2 text-[11px]">
            <span className="w-4 text-right tabular-nums text-subtle">{i + 1}</span>
            <span className="text-subtle">{level.provider}</span>
            <span className={`font-mono ${gone ? 'text-subtle line-through' : 'text-content'}`}>{level.model}</span>
            {gone && (
              <span className="flex items-center gap-1 text-warn-ink" title="The environment no longer configures this provider: the level is skipped">
                <TriangleAlert size={11} /> provider not configured
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

// One task: the chain it uses and where that comes from, and, for those who may, choosing another or going back.
function TaskChain({ chain, canWrite }) {
  const queryClient = useQueryClient()
  const { reloadAiProviders } = useAiStore()
  const [draft, setDraft] = useState(null)
  const task = TASKS[chain.task] ?? { label: chain.task, hint: '' }
  const chosen = chain.override !== null

  const done = (saved) => {
    queryClient.setQueryData(QUERY_KEY, old => old?.map(c => (c.task === saved.task ? saved : c)))
    setDraft(null)
    if (saved.task === 'chat') reloadAiProviders?.()
  }
  const save = useMutation({ mutationFn: () => saveAiChain(chain.task, levelsOf(draft)), onSuccess: done })
  const reset = useMutation({ mutationFn: () => resetAiChain(chain.task), onSuccess: done })
  const valid = draft !== null && levelsOf(draft).length > 0 && chainComplete(levelsOf(draft))

  return (
    <div className="px-4 py-3 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold text-content">{task.label}</h3>
            <span className={`px-1.5 py-0.5 rounded text-[10px] ${chosen ? 'bg-brand/10 text-brand' : 'bg-surface-hi text-subtle border border-edge'}`}>
              {chosen ? 'Chosen in ACE-X' : 'Default'}
            </span>
          </div>
          <p className="text-[11px] text-subtle">{task.hint}</p>
        </div>
        {canWrite && draft === null && (
          <div className="flex items-center gap-2 shrink-0">
            {chosen && (
              <button onClick={() => reset.mutate()} disabled={reset.isPending} className={BTN_CLS} title="Use the chain the environment gives it">
                <RotateCcw size={11} /> {reset.isPending ? 'Resetting…' : 'Reset to default'}
              </button>
            )}
            <button
              onClick={() => setDraft((chain.override ?? chain.levels).map(l => ({ ...EMPTY_LEVEL, ...l })))}
              className={BTN_CLS}
            >
              <Pencil size={11} /> Choose models
            </button>
          </div>
        )}
      </div>

      {draft === null ? (
        <>
          <ChainList levels={chosen ? chain.override : chain.levels} unavailable={chain.unavailable} />
          {chosen && (
            <p className="text-[11px] text-subtle">
              Default from the environment: {chain.default.map(l => `${l.provider}/${l.model}`).join(' → ') || 'none'}
            </p>
          )}
        </>
      ) : (
        <div className="space-y-2">
          <ChainEditor
            levels={draft}
            onChange={setDraft}
            efforts={false}
            empty={<p className="text-[11px] text-subtle">Add at least one model, or cancel to keep the chain as it is.</p>}
          />
          <p className="text-[10px] text-subtle">Tried in order: the next model when one fails. Used from the next request on.</p>
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => setDraft(null)} disabled={save.isPending} className={BTN_CLS}>Cancel</button>
            <button onClick={() => save.mutate()} disabled={!valid || save.isPending} className={PRIMARY_CLS}>
              {save.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}
      <FormError error={save.error ?? reset.error} fallback="The models could not be changed." className="text-[11px] text-bad-ink" />
    </div>
  )
}

// The models of ACE-X's own AI: the environment gives each its default chain, an administrator can choose another.
export default function TaskChains({ canWrite }) {
  const chains = useQuery({ queryKey: QUERY_KEY, queryFn: fetchAiChains })
  return (
    <div className="flex flex-col gap-2">
      <div>
        <h2 className="text-xs font-semibold text-content">Models</h2>
        <p className="text-[11px] text-subtle">
          The models the assistant and the analysis use, in the order they are tried. The environment gives the default;
          AI agents have their own, on each agent.
        </p>
      </div>
      {chains.isLoading && <p className="text-xs text-subtle animate-pulse">Loading…</p>}
      <FormError error={chains.error} fallback="Could not load the models." className="text-[11px] text-bad-ink" />
      {chains.data && (
        <div className="rounded border border-edge divide-y divide-edge/60">
          {chains.data.map(chain => <TaskChain key={chain.task} chain={chain} canWrite={canWrite} />)}
        </div>
      )}
    </div>
  )
}
