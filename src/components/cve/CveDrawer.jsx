import { useQuery } from '@tanstack/react-query'
import { CVES_KEY, fetchCve } from '../../api/cves'
import Drawer from '../workflows/Drawer'
import CveDetail from './CveDetail'

// One CVE over the list it was opened from. Its title is read under the key the detail reads it with, so once.
export default function CveDrawer({ id, onClose }) {
  const { data } = useQuery({ queryKey: [...CVES_KEY, id], queryFn: () => fetchCve(id) })
  return (
    <Drawer title={data?.cve_id ?? 'CVE'} onClose={onClose}>
      <CveDetail id={id} />
    </Drawer>
  )
}
