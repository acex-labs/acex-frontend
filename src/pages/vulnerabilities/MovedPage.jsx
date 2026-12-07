import { Navigate, useLocation } from 'react-router-dom'

// Pages that moved: the CVE pages went under /vulnerabilities, and the list of all of them is /vulnerabilities itself.
// An old address goes to where its page is now, with what it asked for.
export default function MovedPage() {
  const { pathname, search } = useLocation()
  const to = pathname.startsWith('/cves/settings') ? '/vulnerabilities/settings' : '/vulnerabilities'
  return <Navigate to={`${to}${search}`} replace />
}
