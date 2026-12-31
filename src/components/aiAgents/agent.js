// What the AI agent pages share: their controls' look, and how an agent's chain and identity read.

export const INPUT_CLS = 'w-full bg-surface-hi border border-edge rounded px-2 py-1.5 text-xs text-content placeholder:text-subtle outline-none focus:border-brand/50 transition-colors disabled:opacity-60'
export const BTN_CLS = 'flex items-center gap-1 px-2 py-1 rounded text-[11px] border border-edge text-subtle hover:text-content disabled:opacity-40 transition-colors'
export const PRIMARY_CLS = 'flex items-center gap-1 px-3 py-1 rounded text-xs bg-brand text-white font-semibold disabled:opacity-40 transition-opacity'

export const WRITE_PERMISSION = 'ai.agents.write'
export const READ_ONLY_HINT = `Changing agents needs the permission ${WRITE_PERMISSION}.`

// The efforts the providers take; null leaves it to the model's own configuration.
export const REASONING_EFFORTS = ['none', 'minimal', 'low', 'medium', 'high']

// The ceilings of one run. Null: no ceiling of the agent's own.
export const LIMITS = [
  { key: 'max_rounds', label: 'Max rounds', hint: 'Model calls in one run' },
  { key: 'max_tokens', label: 'Max tokens', hint: 'Tokens in and out in one run' },
  { key: 'max_seconds', label: 'Max seconds', hint: 'Wall-clock time of one run' },
]

export const AGENT_TABS = [
  { key: 'persona', label: 'Persona' },
  { key: 'models', label: 'Model & limits' },
  { key: 'skills', label: 'Skills' },
  { key: 'identity', label: 'Identity' },
  { key: 'destinations', label: 'Destinations' },
  { key: 'tasks', label: 'Tasks' },
]

export const EMPTY_LEVEL = { provider: '', model: '', reasoning_effort: null }

// "gpt-5 → claude-sonnet", or what an empty chain means.
export const chainText = (models) =>
  models?.length ? models.map(m => m.model).join(' → ') : 'Default chain'

export const chainTitle = (models) =>
  models?.length ? models.map(m => `${m.provider}/${m.model}${m.reasoning_effort ? ` (${m.reasoning_effort})` : ''}`).join('\n') : undefined

// The last verify of the identity: whether it worked, failed and why, or never ran.
export function identityStatus(agent) {
  if (agent.verification_error) return { key: 'failed', label: 'Failed', reason: agent.verification_error, cls: 'bg-bad/10 text-bad-ink' }
  if (agent.verified_at) return { key: 'verified', label: 'Verified', reason: null, cls: 'bg-ok/10 text-ok-ink' }
  return { key: 'never', label: 'Never verified', reason: null, cls: 'bg-surface-hi text-subtle border border-edge' }
}

// A model of a listing is an entry with an id; a configured one may be its id alone.
export const modelId = (entry) => (typeof entry === 'string' ? entry : entry?.id)

// The levels as the API takes them: trimmed, without blank rows, no effort as null.
export const cleanChain = (levels) =>
  levels
    .map(l => ({ provider: l.provider.trim(), model: l.model.trim(), reasoning_effort: l.reasoning_effort || null }))
    .filter(l => l.provider || l.model)

export const chainComplete = (levels) => levels.every(l => l.provider.trim() && l.model.trim())

// A limit's field as the API takes it: a whole number above 0, or null for none.
export const limitValue = (text) => (String(text).trim() === '' ? null : Number(text))

export const limitValid = (text) => String(text).trim() === '' || (Number.isInteger(Number(text)) && Number(text) > 0)

export const limitsForm = (agent) =>
  Object.fromEntries(LIMITS.map(({ key }) => [key, agent?.[key] == null ? '' : String(agent[key])]))
