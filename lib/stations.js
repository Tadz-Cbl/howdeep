// Which measurement speaks for a resort, at a given altitude.

export const NEARBY_KM = 20
const SPEAKS_KM = 15        // beyond, a station says little about this resort
const SPEAKS_METRES = 400   // the snow changes fast with altitude
const HILL_METRES = 150     // a small hill shows one altitude: another one would go unnoticed
const SPEAKS_DAYS = 4       // older than that, the weather has changed it

export function distanceKm(a, b) {
  const rad = Math.PI / 180
  const x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad)
  const y = (b.lat - a.lat) * rad
  return Math.hypot(x, y) * 6371
}

export const flatten = (measurements) =>
  measurements.sources.flatMap((source) => source.stations.map((s) => ({ ...s, source })))

const ageInDays = (station, now) => (now - Date.parse(station.at)) / 864e5
export const isFresh = (station, now = Date.now()) => ageInDays(station, now) <= SPEAKS_DAYS

// The stations around, from the closest to the farthest.
export function nearby(stations, resort, now = Date.now()) {
  return stations
    .filter((s) => isFresh(s, now))
    .filter((s) => s.elevation >= resort.base - 300 && s.elevation <= resort.top + 300)
    .map((s) => ({ ...s, km: distanceKm(resort, s) }))
    .filter((s) => s.km <= NEARBY_KM)
    .sort((a, b) => a.km - b.km)
}

// The few to list, from the highest to the lowest: the snow reads like a slope.
export const listed = (around, count = 6) => around.slice(0, count).sort((a, b) => b.elevation - a.elevation)

// The one that speaks for this altitude of a resort, or null: then only the models are left.
export function speaksFor(stations, resort, level) {
  const altitude = altitudes(resort)[level], metres = isHill(resort) ? HILL_METRES : SPEAKS_METRES
  const mismatch = (s) => s.km / SPEAKS_KM + Math.abs(s.elevation - altitude) / SPEAKS_METRES
  return stations
    .filter((s) => s.km <= SPEAKS_KM && Math.abs(s.elevation - altitude) <= metres)
    .sort((a, b) => mismatch(a) - mismatch(b))[0] ?? null
}

// The resort of an address. One that was alone of its name may have got a number since, or lost it.
export const byAddress = (resorts, id) => resorts.find((r) => r.id === id)
  ?? resorts.filter((r) => r.id.startsWith(`${id}-`)).sort((a, b) => (b.top - b.base) - (a.top - a.base))[0]
  ?? resorts.find((r) => id.startsWith(`${r.id}-`))

// The three altitudes shown for a resort.
export const LEVELS = ['base', 'middle', 'top']
// A small hill has one: 40 metres change nothing to the snow.
export const levelsOf = (r) => (isHill(r) ? ['middle'] : LEVELS)
export const isHill = (r) => r.top - r.base < 100
export const altitudes = (r) => ({ base: r.base, middle: isHill(r) ? Math.round((r.base + r.top) / 2) : Math.round((r.base + r.top) / 100) * 50, top: r.top })

// The resorts where the deepest snow is measured. A station counts for a resort when it is
// the one that the page of this resort shows, at one of its altitudes: both always agree.
export function deepest(resorts, stations, now = Date.now(), count = 5) {
  const best = []
  const taken = new Set()
  for (const s of stations.filter((x) => isFresh(x, now)).sort((a, b) => b.depth - a.depth)) {
    const candidates = resorts
      .filter((r) => Math.abs(r.lat - s.lat) < 0.1 && s.elevation >= r.base && s.elevation <= r.top)
      .map((resort) => ({ resort, station: s, km: distanceKm(resort, s) }))
      .filter((x) => x.km <= 6 && !taken.has(x.resort.id))
      .sort((a, b) => a.km - b.km)
    for (const found of candidates) {
      const around = nearby(stations, found.resort, now)
      const level = levelsOf(found.resort).find((l) => {
        const shown = speaksFor(around, found.resort, l)
        return shown?.name === s.name && shown.elevation === s.elevation
      })
      if (!level) continue
      taken.add(found.resort.id)
      best.push({ ...found, level })
      break
    }
    if (best.length === count) break
  }
  return best
}
