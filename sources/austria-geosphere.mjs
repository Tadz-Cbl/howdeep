// GeoSphere Austria: daily station data. Automatic snow gauges (sh) and observers (sh_manu),
// both read at 06 UTC. -1 means "no snow".
const API = 'https://dataset.api.hub.geosphere.at/v1/station/historical/klima-v2-1d'

export function parse(stations, data) {
  const known = new Map(stations.map((s) => [String(s.id), s]))
  return data.features.flatMap((feature) => {
    const station = known.get(String(feature.properties.station))
    if (!station) return []
    const p = feature.properties.parameters
    // The last day with a value; the observer wins over the gauge on the same day.
    for (let i = data.timestamps.length - 1; i >= 0; i--) {
      const depth = p.sh_manu?.data[i] ?? p.sh?.data[i]
      if (depth == null) continue
      const fresh = p.shneu_manu?.data[i]
      return [{
        name: station.name, lat: station.lat, lon: station.lon, elevation: station.altitude,
        depth: Math.max(0, depth), fresh: fresh == null ? null : Math.max(0, fresh),
        at: data.timestamps[i].slice(0, 10),
      }]
    }
    return []
  })
}

// A "combined" series repeats a station that is also listed by itself.
export function withoutCombined(stations) {
  const repeated = new Set(stations.map((s) => s.group_id))
  return stations.filter((s) => !(s.type === 'COMBINED' && repeated.has(s.id)))
}

export default {
  id: 'austria-geosphere',
  country: 'AT',
  name: 'GeoSphere Austria',
  url: 'https://data.hub.geosphere.at/dataset/klima-v2-1d',
  license: 'CC BY 4.0',
  licenseUrl: 'https://data.hub.geosphere.at/dataset/klima-v2-1d',
  async read({ json, daysAgo }) {
    const stations = withoutCombined((await json(`${API}/metadata`)).stations.filter((s) => s.is_active && s.altitude != null))
    const ids = stations.map((s) => s.id).join(',')
    return parse(stations, await json(`${API}?parameters=sh,sh_manu,shneu_manu&start=${daysAgo(5)}&end=${daysAgo(0)}&station_ids=${ids}`))
  },
}
