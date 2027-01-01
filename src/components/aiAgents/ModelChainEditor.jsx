import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Plus, TriangleAlert, X } from 'lucide-react'
import { fetchAiModels } from '../../api/aiOps'
import { useAiStore } from '../../context/AiContext'
import SuggestInput from '../ui/SuggestInput'
import { BTN_CLS, EMPTY_LEVEL, INPUT_CLS, LIMITS, REASONING_EFFORTS, limitValid, modelId } from './agent'

const ICON_BTN = 'p-1 rounded text-subtle hover:text-content hover:bg-surface-hi disabled:opacity-30 disabled:hover:bg-transparent transition-colors'

// One level of the chain: a provider of AI Ops, one of its models (or any other name), and an effort if wanted.
function LevelRow({ index, level, count, providers, efforts, disabled, onChange, onMove, onRemove }) {
  const provider = providers?.find(p => p.name === level.provider)
  const models = useQuery({
    queryKey: ['ai-ops', 'models', level.provider],
    queryFn: () => fetchAiModels(level.provider),
    enabled: Boolean(provider) && !disabled,
    staleTime: 60_000,
    retry: false,
  })
  const options = (models.data?.models ?? provider?.models ?? []).map(modelId).filter(Boolean)
  const set = (key, value) => onChange({ ...level, [key]: value })
  const unknown = providers && level.provider && !provider

  return (
    <div className="flex items-center gap-2">
      <span className="w-5 shrink-0 text-right text-[11px] tabular-nums text-subtle">{index + 1}</span>
      <select
        value={level.provider}
        onChange={e => onChange({ ...level, provider: e.target.value, model: '' })}
        disabled={disabled}
        className={`${INPUT_CLS} !w-40 shrink-0`}
      >
        <option value="" disabled>Provider…</option>
        {(providers ?? []).map(p => (
          <option key={p.name} value={p.name}>{p.name}{p.status !== 'ok' ? ' (unreachable)' : ''}</option>
        ))}
        {unknown && <option value={level.provider}>{level.provider} (not configured)</option>}
      </select>
      <div className="flex-1 min-w-0">
        <SuggestInput
          value={level.model}
          onChange={v => set('model', v)}
          options={options}
          disabled={disabled || !level.provider}
          placeholder={models.isFetching ? 'Loading models…' : 'Model'}
          className={`${INPUT_CLS} font-mono`}
        />
      </div>
      {efforts && <select
        value={level.reasoning_effort ?? ''}
        onChange={e => set('reasoning_effort', e.target.value || null)}
        disabled={disabled}
        title="Reasoning effort"
        className={`${INPUT_CLS} !w-32 shrink-0`}
      >
        <option value="">Effort: default</option>
        {REASONING_EFFORTS.map(effort => <option key={effort} value={effort}>Effort: {effort}</option>)}
        {level.reasoning_effort && !REASONING_EFFORTS.includes(level.reasoning_effort) && (
          <option value={level.reasoning_effort}>Effort: {level.reasoning_effort}</option>
        )}
      </select>}
      {!disabled && (
        <div className="flex items-center shrink-0">
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} title="Try earlier" className={ICON_BTN}><ArrowUp size={12} /></button>
          <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} title="Try later" className={ICON_BTN}><ArrowDown size={12} /></button>
          <button type="button" onClick={onRemove} title="Remove" className={`${ICON_BTN} hover:text-bad-ink`}><X size={12} /></button>
        </div>
      )}
      {unknown && (
        <span title={`AI Ops has no provider ${level.provider}`}><TriangleAlert size={12} className="text-warn-ink shrink-0" /></span>
      )}
    </div>
  )
}

// The installation's default chain, which an agent without a chain of its own runs.
function DefaultChain({ providers }) {
  const chain = providers?.chains?.default ?? []
  return (
    <div className="rounded border border-dashed border-edge px-3 py-2">
      <p className="text-[11px] text-subtle mb-1">No chain of its own: the agent runs the installation's default chain.</p>
      {chain.length ? (
        <ol className="space-y-0.5">
          {chain.map((level, i) => (
            <li key={`${level.provider}/${level.model}`} className="flex items-baseline gap-2 text-[11px]">
              <span className="w-4 text-right tabular-nums text-subtle">{i + 1}</span>
              <span className="text-subtle">{level.provider}</span>
              <span className="font-mono text-content">{level.model}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[11px] text-subtle">{providers ? 'The default chain is empty.' : 'The default chain could not be loaded.'}</p>
      )}
    </div>
  )
}

// A failover chain: tried in order, the next level when one fails. For an agent, empty means the default chain; another
// use says what empty means with `empty`, and leaves out the reasoning effort with `efforts={false}`.
export function ChainEditor({ levels, onChange, disabled = false, efforts = true, empty }) {
  // The providers and chains of AI Ops, as the app loaded them once (see AiContext): null while loading or on error.
  const { aiProviders } = useAiStore()
  const aiOps = aiProviders && aiProviders !== 'error' ? aiProviders : null
  const providers = aiOps?.providers ?? null

  const update = (index, level) => onChange(levels.map((l, i) => (i === index ? level : l)))
  const move = (index, step) => {
    const next = [...levels]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    onChange(next)
  }
  const remove = index => onChange(levels.filter((_, i) => i !== index))

  return (
    <div className="space-y-2">
      {aiProviders === 'error' && (
        <p className="text-[11px] text-bad-ink">The providers of AI Ops could not be loaded: the models can still be typed.</p>
      )}
      {levels.length === 0 ? (
        empty ?? <DefaultChain providers={aiOps} />
      ) : (
        levels.map((level, i) => (
          <LevelRow
            key={i}
            index={i}
            level={level}
            count={levels.length}
            providers={providers}
            efforts={efforts}
            disabled={disabled}
            onChange={l => update(i, l)}
            onMove={step => move(i, step)}
            onRemove={() => remove(i)}
          />
        ))
      )}
      {!disabled && (
        <button type="button" onClick={() => onChange([...levels, { ...EMPTY_LEVEL }])} className={BTN_CLS}>
          <Plus size={11} /> Add level
        </button>
      )}
    </div>
  )
}

// The ceilings of one run, each empty for none of the agent's own.
export function LimitsFields({ values, onChange, disabled = false }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {LIMITS.map(({ key, label, hint }) => (
        <div key={key}>
          <label className="block text-[11px] text-subtle mb-1">{label}</label>
          <input
            type="number"
            min={1}
            step={1}
            value={values[key]}
            onChange={e => onChange({ ...values, [key]: e.target.value })}
            disabled={disabled}
            placeholder="No ceiling"
            className={`${INPUT_CLS} tabular-nums ${limitValid(values[key]) ? '' : '!border-bad/60'}`}
          />
          <p className="mt-1 text-[10px] text-subtle">{limitValid(values[key]) ? hint : 'A whole number above 0, or empty'}</p>
        </div>
      ))}
    </div>
  )
}
