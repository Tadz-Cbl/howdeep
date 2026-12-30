// LHMT, api.meteo.lt: hourly snowDepth in cm. The API gives no altitude: it comes from
// WMO's station register (OSCAR). 180 requests a minute at most, one per station.
const API = 'https://api.meteo.lt/v1/stations'
const OSCAR = 'https://oscar.wmo.int/surface/rest/api/search/station?territoryName=LTU'

const km = (a, b) => 111 * Math.hypot(a.latitude - b.latitude, (a.longitude - b.longitude) * Math.cos(a.latitude * Math.PI / 180))

export function parse(answers, register) {
  return answers.flatMap(({ station, observations }) => {
    const last = observations.filter((o) => o.snowDepth != null).at(-1)
    if (!last) return []
    const here = station.coordinates
    const near = register.filter((s) => s.elevation != null && km(here, s) < 3).sort((a, b) => km(here, a) - km(here, b))[0]
    if (!near) return []
    return [{
      name: station.name.replace(/ AMS$/, ''), lat: here.latitude, lon: here.longitude, elevation: near.elevation,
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
  async read({ json, many }) {
    const [stations, register] = await Promise.all([json(API), json(OSCAR)])
    const answers = await many(stations, (s) => json(`${API}/${s.code}/observations/latest`))
    return parse(answers, register.stationSearchResults)
  },
}
