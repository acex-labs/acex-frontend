import { useEffect, useRef, useState } from 'react'
import * as maplibre from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useTheme } from '../../context/ThemeContext'
import { STATUSES, SEVERITY, describe } from './siteHealth'
import { SiteMapStyle, SITE_LAYERS, PULSE_LAYER, PULSE_BASE, SELECTED_LAYER, selectedFilter } from './mapStyle'

maplibre.setWorkerUrl(workerUrl)

const WORLD = { center: [12, 28], zoom: 0.9 }
const PULSE_MS = 1800
// A zoom where no site is in a group (the source's clusterMaxZoom is 6).
const CLOSE = 6.5
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// What the tooltip says of a site's state: the flags raised, or that all measured is well, and what is measured.
function SiteState({ health, aspects }) {
  if (!health) return null
  const lines = describe(health)
  return (
    <div className="mt-1.5 flex flex-col gap-0.5 text-[11px]">
      {lines.length ? lines.map(l => (
        <StatusLine key={l.text} status={l.status}>{l.text}</StatusLine>
      )) : (
        <StatusLine status={health.status}>{STATUSES[health.status].label}</StatusLine>
      )}
      {health.status !== 'unmeasured' && aspects.length > 0 && (
        <div className="text-subtle mt-0.5">Measured: {aspects.join(', ')}</div>
      )}
    </div>
  )
}

// A line of state: its colour is the dot beside it, the text stays in the text colour.
function StatusLine({ status, children }) {
  return (
    <div className="flex items-center gap-1.5 text-content">
      <span className="inline-block w-1.5 h-1.5 rounded-full shrink-0" style={{ background: `var(--status-${status})` }} />
      {children}
    </div>
  )
}

function SiteTooltip({ site, health, aspects }) {
  return (
    <>
      <div className="font-semibold text-xs text-heading">{site.display_name || site.name}</div>
      {site.city && <div className="text-[11px] text-subtle">{site.city}{site.country ? `, ${site.country}` : ''}</div>}
      <SiteState health={health} aspects={aspects} />
    </>
  )
}

// A group's tooltip: how many sites, and those with trouble, worst first.
function GroupTooltip({ sites, health }) {
  const troubled = sites
    .map(site => ({ site, state: health?.(site) }))
    .filter(s => SEVERITY[s.state?.status] >= SEVERITY.silent)
    .sort((a, b) => SEVERITY[b.state.status] - SEVERITY[a.state.status])
  return (
    <>
      <div className="font-semibold text-xs text-heading">{sites.length} sites</div>
      <div className="text-[11px] text-subtle">Zoom in to see each</div>
      {troubled.length > 0 && (
        <div className="mt-1.5 flex flex-col gap-0.5 text-[11px]">
          {troubled.slice(0, 6).map(({ site, state }) => (
            <StatusLine key={site.id ?? site.name} status={state.status}>
              {site.display_name || site.name}
              <span className="text-subtle">· {STATUSES[state.status].label.toLowerCase()}</span>
            </StatusLine>
          ))}
          {troubled.length > 6 && <div className="text-subtle">and {troubled.length - 6} more</div>}
        </div>
      )}
    </>
  )
}

// `fit` zooms to the sites; without it the map shows the world. `health`, by site name, colours each site by its
// state; without it the sites are drawn as places only. A site missing from it is not measured. `selected`, a site's
// id, is ringed and flown to; `focus`, some of the sites, is fitted into view; `inset` ({ top, right, bottom, left } in px) is covered by something over the map, and
// what the map centres or fits stays clear of it.
const NO_INSET = { top: 0, right: 0, bottom: 0, left: 0 }

export default function SiteMap({ sites = [], onSiteClick, fit = false, health = null, aspects = [], selected = null, focus = null, inset = NO_INSET }) {
  const { resolved } = useTheme()
  const container = useRef(null)
  const map = useRef(null)
  const [ready, setReady] = useState(false)
  const [hover, setHover] = useState(null)

  const mappable = sites.filter(s => s.latitude != null && s.longitude != null)
  const stateOf = site => health ? (health.get(site.name) ?? { status: 'unmeasured', counts: {} }) : null
  const data = {
    type: 'FeatureCollection',
    features: mappable.map((site, index) => {
      const status = stateOf(site)?.status ?? 'ok'
      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [site.longitude, site.latitude] },
        properties: { index, id: site.id ?? -1, status, severity: SEVERITY[status] },
      }
    }),
  }
  // What the map's handlers, made once, read: the sites and states as they are now.
  const current = useRef({})
  current.current = { mappable, data, stateOf, onSiteClick, selected }
  const dataKey = JSON.stringify(data)
  const places = mappable.map(s => `${s.latitude},${s.longitude}`).join(';')

  useEffect(() => {
    const m = new maplibre.Map({
      container: container.current,
      style: new SiteMapStyle(!health).style(current.current.data, selected),
      ...WORLD,
      minZoom: 0.5,
      renderWorldCopies: false,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    })
    m.touchZoomRotate.disableRotation()
    m.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right')
    m.addControl(new maplibre.AttributionControl({ compact: false }), 'bottom-right')
    m.on('load', () => setReady(true))
    m.on('movestart', () => setHover(null))

    const point = e => e.features?.[0]
    m.on('mousemove', SITE_LAYERS, async e => {
      m.getCanvas().style.cursor = 'pointer'
      const f = point(e)
      const at = { x: e.point.x, y: e.point.y }
      if (!f.properties.cluster) {
        setHover({ ...at, site: current.current.mappable[f.properties.index] })
        return
      }
      const leaves = await m.getSource('sites').getClusterLeaves(f.properties.cluster_id, Infinity, 0)
      setHover({ ...at, group: leaves.map(l => current.current.mappable[l.properties.index]).filter(Boolean) })
    })
    m.on('mouseleave', SITE_LAYERS, () => {
      m.getCanvas().style.cursor = ''
      setHover(null)
    })
    m.on('click', SITE_LAYERS, async e => {
      const f = point(e)
      if (!f.properties.cluster) {
        current.current.onSiteClick?.(current.current.mappable[f.properties.index])
        return
      }
      const zoom = await m.getSource('sites').getClusterExpansionZoom(f.properties.cluster_id)
      m.easeTo({ center: f.geometry.coordinates, zoom: zoom + 0.5 })
    })

    map.current = m
    return () => {
      m.remove()
      map.current = null
    }
    // The map is made once; what changes is given to it by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The theme or whether there are states changed: the same map, in the new colours. The tokens are read a frame
  // later, once the theme's class is on <html>.
  const placesOnly = !health
  useEffect(() => {
    if (!ready) return
    const frame = requestAnimationFrame(() => {
      map.current?.setStyle(new SiteMapStyle(placesOnly).style(current.current.data, current.current.selected), { diff: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [ready, resolved, placesOnly])

  useEffect(() => {
    if (ready) map.current.getSource('sites')?.setData(current.current.data)
  }, [ready, dataKey])

  const { top, right, bottom, left } = { ...NO_INSET, ...inset }
  useEffect(() => {
    if (ready) map.current.setPadding({ top, right, bottom, left })
  }, [ready, top, right, bottom, left])

  useEffect(() => {
    if (!ready || !fit || !places) return
    const bounds = new maplibre.LngLatBounds()
    for (const p of places.split(';')) bounds.extend(p.split(',').map(Number).reverse())
    map.current.fitBounds(bounds, { padding: 48, maxZoom: 8, duration: 0 })
  }, [ready, fit, places])

  // The sites to focus on, fitted into view, no closer than a region's sites are told apart at.
  const focused = (focus ?? []).filter(s => s.latitude != null && s.longitude != null)
    .map(s => `${s.latitude},${s.longitude}`).join(';')
  useEffect(() => {
    if (!ready || !focused) return
    const bounds = new maplibre.LngLatBounds()
    for (const p of focused.split(';')) bounds.extend(p.split(',').map(Number).reverse())
    map.current.fitBounds(bounds, { padding: 48, maxZoom: CLOSE, duration: reducedMotion() ? 0 : 700 })
  }, [ready, focused])

  // The site picked: ringed, and brought into view close enough to be a site of its own, not in a group.
  const picked = mappable.find(s => s.id === selected)
  const pickedAt = picked ? `${picked.longitude},${picked.latitude}` : null
  useEffect(() => {
    if (!ready) return
    const m = map.current
    if (m.getLayer(SELECTED_LAYER)) m.setFilter(SELECTED_LAYER, selectedFilter(selected))
    if (!pickedAt) return
    m.easeTo({
      center: pickedAt.split(',').map(Number),
      zoom: Math.max(m.getZoom(), CLOSE),
      duration: reducedMotion() ? 0 : 700,
    })
  }, [ready, selected, pickedAt])

  // A site with a node down asks to be looked at: a ring grows from it, unless motion is reduced.
  const anyBad = data.features.some(f => f.properties.severity === SEVERITY.bad)
  useEffect(() => {
    if (!ready || !anyBad || reducedMotion()) return
    let frame
    const pulse = now => {
      const t = (now % PULSE_MS) / PULSE_MS
      const m = map.current
      if (m?.getLayer(PULSE_LAYER)) {
        m.setPaintProperty(PULSE_LAYER, 'circle-radius', ['+', PULSE_BASE, 14 * t])
        m.setPaintProperty(PULSE_LAYER, 'circle-opacity', 0.35 * (1 - t))
      }
      frame = requestAnimationFrame(pulse)
    }
    frame = requestAnimationFrame(pulse)
    return () => cancelAnimationFrame(frame)
  }, [ready, anyBad])

  return (
    <div className="site-map relative isolate h-full w-full">
      {/* Inline: maplibre's own CSS sets the container relative, outside Tailwind's layers, and would win. */}
      <div ref={container} style={{ position: 'absolute', inset: 0 }} />
      {hover && (
        <div className="site-tooltip" style={{ left: hover.x, top: hover.y }}>
          {hover.site
            ? <SiteTooltip site={hover.site} health={stateOf(hover.site)} aspects={aspects} />
            : <GroupTooltip sites={hover.group} health={health ? stateOf : null} />}
        </div>
      )}
    </div>
  )
}
