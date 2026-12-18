// The map's look, from the theme's tokens (index.css): a quiet basemap of land, water and borders in the surface
// colours, and the sites over it. A site is a dot in the colour of its state (siteHealth.js); the well ones small, so
// that what asks to be looked at stands out. Sites close together are one group, coloured by its worst site.

const TILES = 'https://tiles.openfreemap.org/planet'
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'
const FONT = ['Noto Sans Regular']
const FONT_BOLD = ['Noto Sans Bold']
// What the data's licences ask for (OpenMapTiles CC-BY, OpenStreetMap ODbL). OpenFreeMap's own name is optional.
const ATTRIBUTION =
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> '
  + '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>'

// The layers a pointer finds a site or a group of sites in.
export const SITE_LAYERS = ['site-points', 'site-groups']
export const PULSE_LAYER = 'site-pulse'
// The ring around the site picked, and the filter that finds it.
export const SELECTED_LAYER = 'site-selected'
export const selectedFilter = id => ['all', ['!', ['has', 'point_count']], ['==', ['get', 'id'], id ?? -1]]
// A dot's and a group's radius before the pulse around it grows.
export const PULSE_BASE = ['case', ['has', 'point_count'], 13, 7]

export class SiteMapStyle {
  // `places`: the sites have no states, and are drawn in the brand colour as places only.
  constructor(places = false, root = document.documentElement) {
    const css = getComputedStyle(root)
    const token = name => css.getPropertyValue(name).trim()
    this.c = {
      land: token('--map-land'), water: token('--map-water'), border: token('--map-border'), label: token('--map-label'),
      content: token('--content'), bad: token('--status-bad'), warn: token('--status-warn'),
      ok: places ? token('--brand') : token('--status-ok'), silent: token('--status-silent'),
      unmeasured: token('--status-unmeasured'),
    }
  }

  // `selected`: the id of the site picked, ringed.
  style(sites, selected = null) {
    this.selected = selected
    return {
      version: 8,
      glyphs: GLYPHS,
      sources: {
        base: { type: 'vector', url: TILES, attribution: ATTRIBUTION },
        sites: {
          type: 'geojson',
          data: sites,
          cluster: true,
          clusterRadius: 30,
          clusterMaxZoom: 6,
          clusterProperties: {
            worst: ['max', ['get', 'severity']],
            problems: ['+', ['case', ['>=', ['get', 'severity'], 3], 1, 0]],
          },
        },
      },
      layers: [...this.basemap(), ...this.sites()],
    }
  }

  basemap() {
    const c = this.c
    const halo = { 'text-color': c.label, 'text-halo-color': c.land, 'text-halo-width': 1.2 }
    const name = ['coalesce', ['get', 'name:en'], ['get', 'name']]
    return [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      { id: 'water', type: 'fill', source: 'base', 'source-layer': 'water', paint: { 'fill-color': c.water } },
      {
        id: 'borders', type: 'line', source: 'base', 'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': c.border, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.2] },
      },
      {
        id: 'country-names', type: 'symbol', source: 'base', 'source-layer': 'place', minzoom: 3,
        filter: ['==', ['get', 'class'], 'country'],
        layout: {
          'text-field': name, 'text-font': FONT, 'text-size': 10, 'text-transform': 'uppercase',
          'text-letter-spacing': 0.12, 'text-max-width': 8,
        },
        paint: halo,
      },
      {
        id: 'city-names', type: 'symbol', source: 'base', 'source-layer': 'place', minzoom: 5,
        filter: ['==', ['get', 'class'], 'city'],
        layout: { 'text-field': name, 'text-font': FONT, 'text-size': 11 },
        paint: halo,
      },
    ]
  }

  // A token's colour, partly transparent.
  alpha(hex, a) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
    return `rgba(${r}, ${g}, ${b}, ${a})`
  }

  sites() {
    const c = this.c
    const colour = of => ['match', of, 4, c.bad, 3, c.warn, 2, c.silent, 1, c.ok, c.unmeasured]
    const tint = (of, a) => ['match', of, 4, this.alpha(c.bad, a), 3, this.alpha(c.warn, a), this.alpha(c.ok, a)]
    const isGroup = ['has', 'point_count']
    const severity = ['get', 'severity']
    const worst = ['get', 'worst']
    const troubled = ['>=', worst, 3]
    return [
      {
        id: PULSE_LAYER, type: 'circle', source: 'sites',
        filter: ['any', ['==', ['get', 'severity'], 4], ['==', ['get', 'worst'], 4]],
        paint: { 'circle-color': c.bad, 'circle-opacity': 0, 'circle-radius': PULSE_BASE },
      },
      {
        // A group is tinted with its worst state: a quiet wash when all is well, a stronger one with an edge in the
        // state's colour when something is wrong. Not measured or silent groups are only a ring.
        id: 'site-groups', type: 'circle', source: 'sites', filter: isGroup,
        paint: {
          'circle-radius': ['step', ['get', 'point_count'], 10, 5, 12, 15, 14],
          'circle-color': ['case', troubled, tint(worst, 0.22), ['==', worst, 1], tint(worst, 0.14), c.land],
          'circle-stroke-color': ['case', troubled, colour(worst), ['==', worst, 1], tint(worst, 0.6), colour(worst)],
          'circle-stroke-width': ['case', troubled, 1.5, 1.25],
        },
      },
      {
        id: 'site-group-counts', type: 'symbol', source: 'sites', filter: isGroup,
        layout: {
          'text-field': ['get', 'point_count_abbreviated'], 'text-font': FONT_BOLD, 'text-size': 10.5,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': c.content },
      },
      {
        id: SELECTED_LAYER, type: 'circle', source: 'sites', filter: selectedFilter(this.selected),
        paint: {
          'circle-radius': 12, 'circle-color': 'rgba(0, 0, 0, 0)',
          'circle-stroke-color': c.content, 'circle-stroke-width': 1.5,
        },
      },
      {
        // A site: a dot with a halo of its own colour, the worse its state the larger, and drawn above. One that is
        // silent has no halo; one that is not measured is only a ring.
        id: 'site-points', type: 'circle', source: 'sites', filter: ['!', isGroup],
        layout: { 'circle-sort-key': severity },
        paint: {
          'circle-radius': ['match', severity, 4, 5.5, 3, 5, 3.5],
          'circle-color': ['case', ['==', severity, 0], c.land, colour(severity)],
          'circle-stroke-color': ['match', severity, 0, c.unmeasured, 2, c.land, tint(severity, 0.28)],
          'circle-stroke-width': ['match', severity, 4, 5, 3, 4.5, 1, 3, 1.5],
        },
      },
    ]
  }
}
