// LHMT, api.meteo.lt: hourly snowDepth in cm. The API gives no altitude: it is the
// height of the ground at the station. 180 requests a minute at most, one per station.
const API = 'https://api.meteo.lt/v1/stations'

export function parse(answers) {
  return answers.flatMap(({ station, observations }) => {
    const last = observations.filter((o) => o.snowDepth != null).at(-1)
    if (!last) return []
    return [{
      name: station.name.replace(/ AMS$/, ''), lat: station.coordinates.latitude, lon: station.coordinates.longitude,
      depth: last.snowDepth, fresh: null, at: `${last.observationTimeUtc.replace(' ', 'T')}Z`,
    }]
  })
}

export default {
  id: 'lithuania',
  country: 'LT',
  name: 'LHMT (api.meteo.lt)',
  url: 'https://api.meteo.lt/',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://api.meteo.lt/',
  async read({ json, many, elevations }) {
    const stations = parse(await many(await json(API), (s) => json(`${API}/${s.code}/observations/latest`)))
    const heights = await elevations(stations)
    return stations.map((s, i) => ({ ...s, elevation: heights[i] }))
  },
}
