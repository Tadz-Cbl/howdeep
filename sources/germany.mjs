// DWD: daily observations, one zip file per station, published the next morning. Snow depth is
// SH_TAG in the precipitation network and SHK_TAG in the climate network. Only the stations in
// the hills and mountains are read: there are more than 2,500 in all.
import { unzip } from '../lib/unzip.mjs'

const DAILY = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily'
const NETWORKS = [
  { list: `${DAILY}/more_precip/recent/RR_Tageswerte_Beschreibung_Stationen.txt`, zip: (id) => `${DAILY}/more_precip/recent/tageswerte_RR_${id}_akt.zip` },
  { list: `${DAILY}/kl/recent/KL_Tageswerte_Beschreibung_Stationen.txt`, zip: (id) => `${DAILY}/kl/recent/tageswerte_KL_${id}_akt.zip` },
]
const LOWEST = 500 // metres

export function parseStations(list, since) {
  return list.split('\n').flatMap((line) => {
    const m = line.match(/^(\d{5})\s+\d{8}\s+(\d{8})\s+(-?\d+)\s+(-?[\d.]+)\s+(-?[\d.]+) (.*)/)
    if (!m || m[2] < since) return []
    const [, id, , elevation, lat, lon, rest] = m
    return [{ id, name: rest.slice(0, 41).trim(), lat: Number(lat), lon: Number(lon), elevation: Number(elevation) }]
  })
}

export function parse({ id, ...station }, csv) {
  const [head, ...lines] = csv.split('\n')
  const at = Object.fromEntries(head.split(';').map((name, i) => [name.trim(), i]))
  for (const line of lines.reverse()) {
    const cell = line.split(';').map((c) => c.trim())
    const value = (...fields) => {
      const raw = cell[at[fields.find((f) => f in at)]]
      return raw && Number(raw) !== -999 ? Number(raw) : null
    }
    const depth = value('SH_TAG', 'SHK_TAG')
    if (depth == null) continue
    const day = cell[at.MESS_DATUM]
    return { ...station, depth, fresh: value('NSH_TAG'), at: `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}` }
  }
  return null
}

export default {
  id: 'germany',
  country: 'DE',
  name: 'Deutscher Wetterdienst',
  url: 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://opendata.dwd.de/climate_environment/CDC/Terms_of_use.pdf',
  async read({ bytes, many, daysAgo }) {
    const since = daysAgo(4).replaceAll('-', '')
    const stations = new Map()
    for (const network of NETWORKS) {
      for (const s of parseStations((await bytes(network.list)).toString('latin1'), since)) {
        if (s.elevation >= LOWEST && !stations.has(s.id)) stations.set(s.id, { ...s, url: network.zip(s.id) })
      }
    }
    return many([...stations.values()], async ({ url, ...station }) =>
      parse(station, unzip(await bytes(url), 'produkt').toString('latin1')), 24)
  },
}
