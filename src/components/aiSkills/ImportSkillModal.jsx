import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { importAiSkill } from '../../api/aiSkills'
import { Modal } from '../aiAgents/AgentFormModal'
import { BTN_CLS, INPUT_CLS, PRIMARY_CLS } from '../aiAgents/agent'
import { FormError } from '../ui/ApiError'

// Import a SKILL.md of the Agent Skills standard, picked as a file or pasted. A skill of the same name gets its
// description and instructions and keeps whom it is assigned to.
export default function ImportSkillModal({ onClose, onImported }) {
  const [markdown, setMarkdown] = useState('')
  const run = useMutation({ mutationFn: () => importAiSkill(markdown), onSuccess: onImported })
  const pick = async (e) => {
    const file = e.target.files?.[0]
    if (file) setMarkdown(await file.text())
  }

  return (
    <Modal
      title="Import a SKILL.md"
      wide
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={BTN_CLS}>Cancel</button>
          <button onClick={() => run.mutate()} disabled={!markdown.trim() || run.isPending} className={PRIMARY_CLS}>
            <Upload size={11} /> {run.isPending ? 'Importing…' : 'Import'}
          </button>
        </>
      }
    >
      <div className="flex items-center justify-between mb-2">
        <p className="text-[11px] text-subtle">Frontmatter with name and description, then the instructions.</p>
        <label className={`${BTN_CLS} cursor-pointer`}>
          Choose file…
          <input type="file" accept=".md,text/markdown,text/plain" onChange={pick} className="hidden" />
        </label>
      </div>
      <textarea
        value={markdown}
        onChange={e => setMarkdown(e.target.value)}
        autoFocus
        rows={16}
        spellCheck={false}
        placeholder={'---\nname: uplink-check\ndescription: How to check the uplinks of a site. Use it when …\n---\n\n# Uplink check\n…'}
        className={`${INPUT_CLS} resize-y font-mono leading-relaxed`}
      />
      <p className="mt-2 text-[10px] text-subtle">
        A skill of the same name is updated and keeps whom it is assigned to. Other frontmatter and resource files are not kept.
      </p>
      <FormError error={run.error} fallback="The SKILL.md could not be imported." className="mt-2 text-[11px] text-bad-ink" />
    </Modal>
  )
}
