import { distanceKm } from './stations.js'

// The networks together, without the stations given twice and without the sensors that
// disagree with the whole country around them. Returns the results and what was left out.
//  - Two readings within 300 m and 15 m of altitude are one place: the latest stays.
//  - A network marked `fallback` only adds places where no other is within 3 km and 80 m.
//  - A gauge near zero while the stations around, lower ones included, have over 40 cm stands
//    on a windswept ridge, or is broken. True or not, it says nothing of the resort next to it.
export function together(results, fallbacks = new Set()) {
  const all = results.flatMap((r) => r.stations.map((s) => ({ s, id: r.id, wide: fallbacks.has(r.id) })))
  const grid = Map.groupBy(all, ({ s }) => `${Math.floor(s.lat * 2)} ${Math.floor(s.lon * 2)}`)
  const within = (a, km, height, below = height) => {
    const found = []
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
      for (const b of grid.get(`${Math.floor(a.s.lat * 2) + y} ${Math.floor(a.s.lon * 2) + x}`) ?? []) {
        if (b !== a && b.s.elevation - a.s.elevation <= height && a.s.elevation - b.s.elevation <= below && distanceKm(a.s, b.s) <= km) found.push(b)
      }
    }
    return found
  }
  const gone = new Set(), odd = new Map()
  for (const a of all) {
    if (a.wide && within(a, 3, 80).some((b) => !b.wide)) { gone.add(a.s); continue }
    const twin = within(a, 0.3, 15).some((b) => !gone.has(b.s) && a.wide === b.wide && (a.s.at < b.s.at || (a.s.at === b.s.at && all.indexOf(a) > all.indexOf(b))))
    if (twin) gone.add(a.s)
  }
  for (const a of all) {
    if (gone.has(a.s)) continue
    const depths = within(a, 25, 250, 700).filter((b) => !gone.has(b.s)).map((b) => b.s.depth).sort((x, y) => x - y)
    const usual = depths[Math.floor((depths.length - 1) / 2)]
    if (depths.length >= 4 && usual >= 40 && a.s.depth < usual * 0.12) {
      odd.set(a.s, `${a.s.name}, ${a.s.elevation} m: ${a.s.depth} cm, ${usual} around`)
    }
  }
  return {
    results: results.map((r) => ({ ...r, stations: r.stations.filter((s) => !gone.has(s) && !odd.has(s)) })),
    odd: [...odd.values()],
  }
}

// Networks skip a station now and then. Its last published value stands for a few days, with its own date.
export function withLastKnown(stations, before = [], now = Date.now()) {
  const key = (s) => `${s.name} ${s.elevation}`
  const present = new Set(stations.map(key))
  return [...stations, ...before.filter((s) => !present.has(key(s)) && now - Date.parse(s.at) < 864e5 * 4)]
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
      name: s.name.replaceAll('_', ' ').trim(),
      lat: +s.lat.toFixed(4), lon: +s.lon.toFixed(4), elevation: Math.round(s.elevation),
      depth: Math.max(0, Math.round(s.depth)), // sensors drift a little below zero on bare ground
      fresh: s.fresh == null ? null : Math.max(0, Math.round(s.fresh)),
    })
  }
  return { good, refused }
}
