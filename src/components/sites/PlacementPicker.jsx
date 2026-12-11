import { useQuery } from '@tanstack/react-query'
import { fetchAvailabilityZones, fetchRegions } from '../../api/inventory'

// Where a site is placed: nowhere, directly in a region, or in one of a region's availability zones; never both.
// The value is `{ region, availability_zone }` with at most one of them set, as the site's API takes it.

const key = ({ region, availability_zone } = {}) =>
  availability_zone ? `az:${availability_zone}` : region ? `region:${region}` : ''

const placementOf = (value) => {
  if (value.startsWith('az:')) return { region: null, availability_zone: value.slice(3) }
  if (value.startsWith('region:')) return { region: value.slice(7), availability_zone: null }
  return { region: null, availability_zone: null }
}

export default function PlacementPicker({ value, onChange, className = '' }) {
  const { data: regionsData } = useQuery({
    queryKey: ['regions-picker'],
    queryFn: () => fetchRegions({ limit: 1000 }),
  })
  const { data: zonesData } = useQuery({
    queryKey: ['availability-zones'],
    queryFn: () => fetchAvailabilityZones({ limit: 1000 }),
  })
  const regions = regionsData?.items ?? []
  const zones = zonesData?.items ?? []

  return (
    <select value={key(value)} onChange={e => onChange(placementOf(e.target.value))} className={className}>
      <option value="">No region</option>
      {regions.map(r => (
        <optgroup key={r.name} label={r.display_name || r.name}>
          <option value={`region:${r.name}`}>{r.display_name || r.name}</option>
          {zones.filter(z => z.region === r.name).map(z => (
            <option key={z.name} value={`az:${z.name}`}>
              {r.display_name || r.name} › {z.display_name || z.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
