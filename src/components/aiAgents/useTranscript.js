import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { fetchAiRun, followAiRun } from '../../api/aiRuns'
import { isLive } from './tasks'

// The longest wait between two tries to follow a task again, in ms.
const MAX_RETRY = 15000

// The task's transcript, read as it is written: everything up to now, then each entry as the agent adds it, until the
// task has ended. A dropped connection goes on from the last entry it got.
export function useTranscript(id) {
  const queryClient = useQueryClient()
  const [entries, setEntries] = useState([])
  const [following, setFollowing] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let after = 0
    setEntries([])
    setFollowing(true)
    setError(null)
    const onEntry = entry => { after = entry.seq; setEntries(prev => [...prev, entry]) }
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

    const follow = async () => {
      for (let attempt = 0; !signal.aborted; attempt++) {
        try {
          await followAiRun(id, { after, onEntry, signal })
          // The stream ends when the task has; a connection closed on the way ends it too, so ask.
          if (!isLive(await fetchAiRun(id))) break
          attempt = -1
          await pause(1000)
        } catch (e) {
          if (signal.aborted) return
          if (e.status && e.status < 500) { setError(e); break }
          await pause(Math.min(1000 * 2 ** attempt, MAX_RETRY))
        }
      }
      if (signal.aborted) return
      setFollowing(false)
      queryClient.invalidateQueries({ queryKey: ['ai-run', id] })
      queryClient.invalidateQueries({ queryKey: ['ai-runs'] })
    }
    follow()
    return () => controller.abort()
  }, [id, queryClient])

  return { entries, following, error }
}
