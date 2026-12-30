import { distanceKm } from './stations.js'

// A wide network repeats stations that a national one gives better. Those marked `fallback`
// only keep what nobody else has: no other station within 3 km and 80 m of altitude.
export function withoutRepeats(results, fallbacks) {
  const others = results.filter((r) => !fallbacks.has(r.id)).flatMap((r) => r.stations)
  const known = (s) => others.some((o) => Math.abs(o.lat - s.lat) < 0.03 && Math.abs(o.elevation - s.elevation) <= 80 && distanceKm(o, s) <= 3)
  return results.map((r) => (fallbacks.has(r.id) ? { ...r, stations: r.stations.filter((s) => !known(s)) } : r))
}

// What every source must respect. Returns the good stations and the reasons for the refusals.
export function clean(stations, now = Date.now()) {
  const good = [], refused = []
  for (const s of stations) {
    const age = now - Date.parse(s.at)
    const problem =
      !s.name ? 'no name'
      : !(Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180) || (s.lat === 0 && s.lon === 0) ? 'bad position'
      : !(s.elevation >= -50 && s.elevation < 6000) ? 'bad altitude'
      : !(s.depth >= -5 && s.depth <= 1000) ? `depth of ${s.depth} cm`
      : !(age > -36e5 * 26) ? `date ${s.at}`
      : age > 864e5 * 10 ? 'older than 10 days'
      : null
    if (problem) { refused.push(`${s.name ?? '?'}: ${problem}`); continue }
    good.push({
      ...s,
      lat: +s.lat.toFixed(4), lon: +s.lon.toFixed(4), elevation: Math.round(s.elevation),
      depth: Math.max(0, Math.round(s.depth)), // sensors drift a little below zero on bare ground
      fresh: s.fresh == null ? null : Math.max(0, Math.round(s.fresh)),
    })
  }
  return { good, refused }
}
