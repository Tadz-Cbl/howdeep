// MET Norway's stations (observers and sensors), through EUMETNET's open observations, in cm.
// The stream has no altitude: it is the height of the ground at the station, from Kartverket.
const API = 'https://api.meteogate.eu/eu-eumetnet-surface-observations/collections/observations'
const HEIGHTS = 'https://ws.geonorge.no/hoydedata/v1/punkt?koordsys=4258&punkter='
const BOX = 'POLYGON((-10 57,32 57,32 81,-10 81,-10 57))'
const NORWEGIAN = /^0-(578-0-|20000-0-01)/

// Last reading of each station. -1: no snow or patches only. -3: could not be measured.
// -32766 and -32767: nothing. (frost.met.no/dataclarifications.html)
export function parse(collection) {
  const latest = new Map()
  for (const c of collection.coverages) {
    const id = c['metocean:wigosId']
    if (!NORWEGIAN.test(id)) continue
    for (const [name, range] of Object.entries(c.ranges)) {
      if (!name.startsWith('surface_snow_thickness:0.0:point:')) continue
      c.domain.axes.t.values.forEach((at, i) => {
        const value = range.values[i]
        if (value == null || value < -1.5 || latest.get(id)?.at > at) return
        latest.set(id, { id, at, depth: Math.max(0, value), lat: c.domain.axes.y.values[0], lon: c.domain.axes.x.values[0] })
      })
    }
  }
  return [...latest.values()]
}

const tidy = (name) => name.toLowerCase().replace(/(^|[\s\-(/])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
  .replace(/(?<= )(Ii|Iii|Iv)(?![\p{L}])/gu, (n) => n.toUpperCase())

export default {
  id: 'norway',
  country: 'NO',
  name: 'MET Norway',
  url: 'https://api.meteogate.eu/eu-eumetnet-surface-observations/collections/observations',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.met.no/en/free-meteorological-data/Licensing-and-crediting',
  async read({ json, daysAgo }) {
    const query = `parameter-name=surface_snow_thickness:*&datetime=${daysAgo(1)}T00:00:00Z/..`
    const [readings, places] = await Promise.all([
      json(`${API}/area?coords=${encodeURIComponent(BOX)}&${query}`),
      json(`${API}/locations?bbox=-10,57,32,81&parameter-name=surface_snow_thickness:*`),
    ])
    const names = new Map(places.features.map((f) => [f.id, f.properties.name]))
    const stations = parse(readings)
    const batches = Array.from({ length: Math.ceil(stations.length / 50) }, (_, i) => stations.slice(i * 50, i * 50 + 50))
    await Promise.all(batches.map(async (batch) => {
      const points = encodeURIComponent(JSON.stringify(batch.map((s) => [s.lon, s.lat])))
      const { punkter } = await json(HEIGHTS + points)
      batch.forEach((s, i) => { s.elevation = punkter[i]?.z })
    }))
    return stations.filter((s) => s.elevation != null && names.has(s.id))
      .map(({ id, ...s }) => ({ name: tidy(names.get(id)), ...s, fresh: null }))
  },
}
