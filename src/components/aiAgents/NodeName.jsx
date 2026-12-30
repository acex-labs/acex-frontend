import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchNode } from '../../api/inventory'

// A node by its hostname, looked up from its id: the same query as the node's page, so each node is read once.
// Until it is known, or when it cannot be, the node shows by its id.
function useHostname(id) {
  const { data } = useQuery({
    queryKey: ['node', String(id)],
    queryFn: () => fetchNode(id),
    staleTime: 300_000,
    retry: false,
  })
  return data?.hostname ?? data?.logical_node?.hostname ?? null
}

export function NodeName({ id }) {
  const hostname = useHostname(id)
  return <span title={`node_id ${id}`}>{hostname ?? `node ${id}`}</span>
}

export function NodeLink({ id }) {
  const hostname = useHostname(id)
  return (
    <Link to={`/network/nodes/${id}`} title={`node_id ${id}`} className="font-mono text-brand hover:underline">
      {hostname ?? `node ${id}`}
    </Link>
  )
}
