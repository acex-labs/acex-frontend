import { JOB_FAILURES } from '../nodes/nodeStatus'

// Says in words that a job failed because the credentials on the node are not enough. Nothing for any other failure,
// whose error text is all there is to say.
export default function FailureNote({ category, className = '' }) {
  const failure = JOB_FAILURES[category]
  if (!failure) return null
  return (
    <div className={`px-3 py-2 text-xs bg-bad/10 border border-bad/20 rounded-md ${className}`}>
      <span className="font-semibold text-bad-ink">{failure.label}. </span>
      <span className="text-content">{failure.text}</span>
    </div>
  )
}
