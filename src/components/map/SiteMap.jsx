import { useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useTheme } from '../../context/ThemeContext'
import { STATUSES, describe } from './siteHealth'

// A site's dot, in the colour of its state when there is one (see siteHealth.js).
function makeSiteIcon(status) {
  return L.divIcon({
    className:  'site-icon-root',
    iconSize:   [22, 22],
    iconAnchor: [11, 11],
    html: `
      <div class="site-wrapper${status ? ` site-${status}` : ''}">
        <div class="site-dot"></div>
      </div>
    `,
  })
}

// What the tooltip says of a site's state: the flags raised, or that all measured is well, and what is measured.
function SiteState({ health, aspects }) {
  if (!health) return null
  const lines = describe(health)
  return (
    <div style={{ marginTop: 6, fontSize: 11, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {lines.length ? lines.map(l => (
        <div key={l.text} style={{ color: `var(--status-${l.status})` }}>{l.text}</div>
      )) : (
        <div style={{ color: `var(--status-${health.status})` }}>{STATUSES[health.status].label}</div>
      )}
      {health.status !== 'unmeasured' && aspects.length > 0 && (
        <div style={{ color: 'var(--color-subtle)' }}>Measured: {aspects.join(', ')}</div>
      )}
    </div>
  )
}

// Zooms the map to the sites, once they are known and whenever their places change.
function FitSites({ sites }) {
  const map = useMap()
  const places = sites.map(s => `${s.latitude},${s.longitude}`).join(';')
  useEffect(() => {
    if (!places) return
    const bounds = L.latLngBounds(places.split(';').map(p => p.split(',').map(Number)))
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 9 })
  }, [map, places])
  return null
}

// `fit` zooms to the sites; without it the map shows the world. `health`, by site name, colours each site by its
// state; without it the sites are drawn as places only. A site missing from it is not measured.
export default function SiteMap({ sites = [], onSiteClick, fit = false, health = null, aspects = [] }) {
  const { resolved } = useTheme()
  const mappable = sites.filter(s => s.latitude != null && s.longitude != null)

  return (
    <div className="relative isolate" style={{ height: '100%', width: '100%' }}>
      <MapContainer
      center={[20, 15]}
      zoom={2}
      minZoom={2}
      style={{ height: '100%', width: '100%' }}
      scrollWheelZoom
    >
      <TileLayer
        key={resolved}
        attribution="Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS User Community"
        url={resolved === 'light'
          ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'}
      />
      <TileLayer
        key={`${resolved}-ref`}
        url={resolved === 'light'
          ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}'}
      />

      {fit && <FitSites sites={mappable} />}

      {mappable.map(site => {
        const state = health ? (health.get(site.name) ?? { status: 'unmeasured', counts: {} }) : null
        return (
        <Marker
          key={site.id ?? site.name}
          position={[site.latitude, site.longitude]}
          icon={makeSiteIcon(state?.status)}
          eventHandlers={{ click: () => onSiteClick?.(site) }}
        >
          <Tooltip
            direction="top"
            offset={[0, -9]}
            opacity={1}
            className="site-tooltip"
          >
            <div style={{ padding: '7px 11px', minWidth: 130 }}>
              <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--color-content)', marginBottom: 2 }}>
                {site.display_name || site.name}
              </div>
              {site.city && (
                <div style={{ fontSize: 11, color: 'var(--color-subtle)' }}>
                  {site.city}{site.country ? `, ${site.country}` : ''}
                </div>
              )}
              <SiteState health={state} aspects={aspects} />
            </div>
          </Tooltip>
        </Marker>
        )
      })}
    </MapContainer>
    </div>
  )
}
