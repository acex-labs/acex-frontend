import { Navigate, useLocation } from 'react-router-dom'

// The CVE pages moved under /vulnerabilities; an old address goes to where its page is now, with what it asked for.
export default function MovedPage() {
  const { pathname, search } = useLocation()
  const to = pathname.startsWith('/cves/settings') ? '/vulnerabilities/settings' : '/vulnerabilities/all'
  return <Navigate to={`${to}${search}`} replace />
}
