// Veðurstofan: snow depth (snd, cm) reported at 9 h by the observers of the synop and
// precipitation stations. When they see no snow they may only write the ground code (snc 10).
const API = 'https://api.vedur.is/weather'

export function parse(stations, reports) {
  const latest = new Map()
  for (const r of reports) {
    const depth = r.snd ?? (r.snc === 10 ? 0 : null)
    if (depth == null || latest.get(r.station)?.time > r.time) continue
    latest.set(r.station, { time: r.time, depth })
  }
  return stations.filter((s) => latest.has(s.station)).map((s) => {
    const { time, depth } = latest.get(s.station)
    return { name: s.name, lat: s.lat, lon: s.lon, elevation: s.ele, depth, fresh: null, at: `${time}Z` }
  })
}

export default {
  id: 'iceland',
  country: 'IS',
  name: 'Veðurstofa Íslands',
  url: 'https://api.vedur.is/weather/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://api.vedur.is/weather/openapi.json',
  async read({ json, daysAgo }) {
    // Type "sj" is the automatic stations: they send no observer's report.
    const stations = (await json(`${API}/stations?active=true`)).filter((s) => s.type !== 'sj')
    const ids = stations.map((s) => `station_id=${s.station}`).join('&')
    return parse(stations, await json(`${API}/observations/synop?day_from=${daysAgo(3)}&parameters=all&${ids}`))
  },
}
