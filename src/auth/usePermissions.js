import { useQuery } from '@tanstack/react-query'
import { fetchAuthorization, fetchMe } from '../api/auth'
import { getUserManager } from './oidc'

// Whether the signed-in person may do what a permission allows, as the backend decides it: their token holds it, or
// the checks of its group are not enforced (off or log). Without sign-in the backend checks nothing, and a backend too
// old to say what a token holds (404) is not second-guessed. Until the answer is in, nothing is allowed.
export function usePermissions() {
  const signedIn = Boolean(getUserManager())
  const me = useQuery({ queryKey: ['auth', 'me'], queryFn: fetchMe, retry: false, staleTime: 60_000, enabled: signedIn })
  const authz = useQuery({
    queryKey: ['auth', 'permissions'], queryFn: fetchAuthorization, retry: false, staleTime: 300_000, enabled: signedIn,
  })

  const can = (name) => {
    if (!signedIn || me.error?.status === 404) return true
    if (me.data?.permissions.some(p => p.name === name)) return true
    const permission = authz.data?.permissions.find(p => p.name === name)
    const mode = permission && authz.data.modes[permission.group]?.mode
    return Boolean(mode) && mode !== 'enforce'
  }

  return { can }
}
