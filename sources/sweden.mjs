// SMHI: snow depth read once a day at 06 UTC, in metres. There is no call for all stations
// at once for this parameter, so each station that reported lately is asked for its last day.
const API = 'https://opendata-download-metobs.smhi.se/api/version/1.0/parameter/8'

export function parse(stations, answers) {
  const byId = new Map(stations.map((s) => [String(s.id), s]))
  return answers.flatMap(({ station, value }) => {
    const s = byId.get(station.key)
    // G is checked, Y is roughly checked or suspect: only G and Y exist, both are measurements.
    const last = value?.filter((v) => v.value !== '' && (v.quality === 'G' || v.quality === 'Y')).at(-1)
    if (!s || !last) return []
    return [{
      name: s.name, lat: s.latitude, lon: s.longitude, elevation: s.height,
      depth: Math.round(Number(last.value) * 100), fresh: null, at: new Date(last.date).toISOString(),
    }]
  })
}

export default {
  id: 'sweden',
  country: 'SE',
  name: 'SMHI',
  url: 'https://opendata.smhi.se/metobs/introduction',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.smhi.se/data/om-smhis-data/villkor-for-anvandning',
  async read({ json, many, daysAgo }) {
    const since = Date.parse(daysAgo(4))
    const stations = (await json(`${API}.json`)).station.filter((s) => s.to >= since)
    return parse(stations, await many(stations, (s) => json(`${API}/station/${s.id}/period/latest-day/data.json`)))
  },
}
