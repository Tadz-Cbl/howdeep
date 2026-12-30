// SLF: automatic stations (IMIS, every half hour) and plots read by observers each morning.
const API = 'https://measurement-api.slf.ch/public/api'

export function parse(stations, measurements) {
  const latest = new Map()
  for (const m of measurements) {
    if (m.HS == null) continue
    const known = latest.get(m.station_code)
    if (!known || m.measure_date > known.measure_date) latest.set(m.station_code, m)
  }
  return stations
    // Wind stations stand on ridges and steep slopes: their depth says little about the pistes.
    .filter((s) => latest.has(s.code) && (s.type ?? 'SNOW_FLAT') === 'SNOW_FLAT')
    .map((s) => {
      const m = latest.get(s.code)
      return {
        name: s.label, lat: s.lat, lon: s.lon, elevation: s.elevation,
        depth: m.HS, fresh: m.HN_1D ?? null, at: m.measure_date,
      }
    })
}

export default {
  id: 'switzerland',
  country: 'CH',
  name: 'SLF',
  url: 'https://www.slf.ch/en/services-and-products/slf-data-service/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.slf.ch/en/services-and-products/slf-data-service/',
  async read({ json }) {
    const read = async (network) => parse(...await Promise.all([
      json(`${API}/${network}/stations`), json(`${API}/${network}/measurements`),
    ]))
    return (await Promise.all([read('imis'), read('study-plot')])).flat()
  },
}
