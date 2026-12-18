// The overview's regions: the sites grouped by the region they are placed in, each with how its sites are. A site with
// no region, in a network that has regions, is in a group of its own, so that nothing falls out of the overview.
import { SEVERITY } from '../map/siteHealth'

// The address's name for the group of sites with no region.
export const NO_REGION = '~'

// How a region's sites with each state are told, in a line.
const TOLD = { bad: 'down or faulty', warn: 'degraded', silent: 'silent' }

export class Region {
  // `nodesAt`: the nodes the inventory has at each site, by name; empty while it is not known.
  constructor(key, sites, health, nodesAt = new Map()) {
    this.key = key
    this.sites = sites
    this.stateOf = site => health.sites.get(site.name) ?? { status: 'unmeasured', counts: {} }
    this.counts = {}
    for (const site of sites) {
      const status = this.stateOf(site).status
      this.counts[status] = (this.counts[status] ?? 0) + 1
    }
    this.worst = Object.keys(this.counts).reduce((w, s) => (SEVERITY[s] > SEVERITY[w] ? s : w), 'unmeasured')
    this.troubled = sites.filter(site => SEVERITY[this.stateOf(site).status] >= SEVERITY.silent).length
    this.reporting = sites.reduce((sum, site) => sum + (this.stateOf(site).reporting ?? 0), 0)
    this.nodes = nodesAt.size ? sites.reduce((sum, site) => sum + (nodesAt.get(site.name) ?? 0), 0) : null
  }

  // e.g. "3 of 40 sites: 1 down or faulty, 2 degraded"; or "40 sites"
  told() {
    const n = this.sites.length
    if (!this.troubled) return `${n} ${n === 1 ? 'site' : 'sites'}`
    const parts = ['bad', 'warn', 'silent'].filter(s => this.counts[s]).map(s => `${this.counts[s]} ${TOLD[s]}`)
    return `${this.troubled} of ${n} ${n === 1 ? 'site' : 'sites'}: ${parts.join(', ')}`
  }

  // The region's name as the inventory gives it (`info`, from the regions list), or its key.
  title(info) {
    if (this.key === NO_REGION) return 'No region'
    return info?.display_name || this.key
  }

  // Every region with sites; worst first, then those with the most sites in trouble, then by name.
  static all(sites, health, nodesAt) {
    const groups = new Map()
    for (const site of sites) {
      const key = site.region || NO_REGION
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(site)
    }
    return [...groups].map(([key, members]) => new Region(key, members, health, nodesAt))
      .sort((a, b) => SEVERITY[b.worst] - SEVERITY[a.worst] || b.troubled - a.troubled || a.key.localeCompare(b.key))
  }
}
