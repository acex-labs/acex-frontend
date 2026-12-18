import { useQuery } from '@tanstack/react-query'

export default function useKubernetesQuery(key, queryFn) {
  return useQuery({
    queryKey: ['kubernetes', ...key],
    queryFn: ({ signal }) => queryFn(signal),
    retry: (count, error) => ![401, 403, 404].includes(error.status) && count < 1,
  })
}
