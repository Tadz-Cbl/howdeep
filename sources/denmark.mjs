// DMI open data, no key: snow depth read by observers each morning (snow_depth_man, cm).
const API = 'https://opendataapi.dmi.dk/v2/metObs/collections'

export function parse(stations, observations) {
  const places = new Map(stations.filter((s) => s.properties.country === 'DNK').map((s) => [s.properties.stationId, s]))
  const latest = new Map()
  for (const { properties: o } of observations) {
    if (o.value == null || latest.get(o.stationId)?.observed > o.observed) continue
    latest.set(o.stationId, o)
  }
  return [...latest.values()].flatMap((o) => {
    const s = places.get(o.stationId)
    if (!s) return []
    const [lon, lat] = s.geometry.coordinates
    return [{
      name: s.properties.name, lat, lon, elevation: s.properties.stationHeight,
      depth: Math.max(0, o.value), fresh: null, at: o.observed,
    }]
  })
}

export default {
  id: 'denmark',
  country: 'DK',
  name: 'DMI',
  url: 'https://www.dmi.dk/friedata/dokumentation/data/meteorological-observation-data',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.dmi.dk/friedata/dokumentation/terms-of-use',
  async read({ json }) {
    const [stations, observations] = await Promise.all([
      json(`${API}/station/items?status=Active&limit=10000`),
      json(`${API}/observation/items?parameterId=snow_depth_man&period=latest-week&limit=10000`),
    ])
    return parse(stations.features, observations.features)
  },
}
