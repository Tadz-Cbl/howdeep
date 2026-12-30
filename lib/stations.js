// Which measurement speaks for a resort, at a given altitude.

export const NEARBY_KM = 20
const SPEAKS_KM = 15        // beyond, a station says little about this resort
const SPEAKS_METRES = 400   // the snow changes fast with altitude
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
const isFresh = (station, now) => ageInDays(station, now) <= SPEAKS_DAYS

// The stations around, from the highest to the lowest.
export function nearby(stations, resort, now = Date.now(), limit = 6) {
  return stations
    .filter((s) => isFresh(s, now))
    .filter((s) => s.elevation >= resort.base - 300 && s.elevation <= resort.top + 300)
    .map((s) => ({ ...s, km: distanceKm(resort, s) }))
    .filter((s) => s.km <= NEARBY_KM)
    .sort((a, b) => a.km - b.km).slice(0, limit)
    .sort((a, b) => b.elevation - a.elevation)
}

// The one that speaks for this altitude, or null: then only the models are left.
export function speaksFor(stations, altitude) {
  const mismatch = (s) => s.km / SPEAKS_KM + Math.abs(s.elevation - altitude) / SPEAKS_METRES
  return stations
    .filter((s) => s.km <= SPEAKS_KM && Math.abs(s.elevation - altitude) <= SPEAKS_METRES)
    .sort((a, b) => mismatch(a) - mismatch(b))[0] ?? null
}

// The resorts where the deepest snow is measured on the slopes themselves.
export function deepest(resorts, stations, now = Date.now(), count = 5) {
  const best = []
  const taken = new Set()
  for (const s of stations.filter((x) => isFresh(x, now)).sort((a, b) => b.depth - a.depth)) {
    let found = null
    for (const r of resorts) {
      if (Math.abs(r.lat - s.lat) > 0.1 || s.elevation < r.base || s.elevation > r.top) continue
      const km = distanceKm(r, s)
      if (km <= 6 && (!found || km < found.km)) found = { resort: r, station: s, km }
    }
    if (!found || taken.has(found.resort.id)) continue
    taken.add(found.resort.id)
    best.push(found)
    if (best.length === count) break
  }
  return best
}
