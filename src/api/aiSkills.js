import { API_URL } from '../config.js'
import { apiFetch } from './client'

// Skills of the AI: one library of SKILL.md skills (name, description, instructions), each assigned to agents or to
// every AI. An AI is told each skill's name and description and loads its instructions when a task needs them.

const BASE = '/api/v1/ai_skills'

/** Every skill; with agentId, those the agent has (its own and those of every AI). */
export const fetchAiSkills = ({ agentId } = {}) => apiFetch(agentId != null ? `${BASE}?agent_id=${agentId}` : BASE)

export const createAiSkill = (data) => apiFetch(BASE, { method: 'POST', body: JSON.stringify(data) })

/** Only the fields sent change; agent_ids replaces whom the skill is assigned to. */
export const updateAiSkill = (id, data) => apiFetch(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify(data) })

export const deleteAiSkill = (id) => apiFetch(`${BASE}/${id}`, { method: 'DELETE' })

/** Add the skill of a SKILL.md, or update the skill of the same name; whom it is assigned to stays. */
export const importAiSkill = (markdown) =>
  apiFetch(`${BASE}/import`, { method: 'POST', body: JSON.stringify({ markdown }) })

/** Saves the skill as <name>.SKILL.md in the browser. */
export async function downloadAiSkill(skill) {
  const res = await fetch(`${API_URL}${BASE}/${skill.id}/skill.md`)
  if (!res.ok) throw new Error(`API error ${res.status}`)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await res.blob())
  link.download = `${skill.name}.SKILL.md`
  link.click()
  URL.revokeObjectURL(link.href)
}
