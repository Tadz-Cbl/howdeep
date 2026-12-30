// FMI: automatic snow depth sensors, in cm. -1 means bare ground, NaN means no reading.
// FMI's own station list has no altitude: it comes from WMO's station register (OSCAR).
const WFS = 'https://opendata.fmi.fi/wfs?service=WFS&version=2.0.0&request=getFeature'
  + '&storedquery_id=fmi::observations::weather::multipointcoverage&bbox=19,59,32,71&parameters=snow_aws&timestep=360'
const OSCAR = 'https://oscar.wmo.int/surface/rest/api/search/station?territoryName=FIN'

const lines = (xml, tag) => (xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? '').trim().split(/\s*\n\s*/)
const km = (a, b) => 111 * Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180))

export function parse(xml, register) {
  const key = (lat, lon) => `${Number(lat)},${Number(lon)}`
  const names = new Map()
  for (const [, name, pos] of xml.matchAll(/<gml:Point [^>]*>\s*<gml:name>([^<]*)<\/gml:name>\s*<gml:pos>([^<]*)</g)) {
    names.set(key(...pos.trim().split(/\s+/)), name)
  }
  const values = lines(xml, 'gml:doubleOrNilReasonTupleList')
  const latest = new Map()
  lines(xml, 'gmlcov:positions').forEach((line, i) => {
    const [lat, lon, time] = line.split(/\s+/)
    const depth = Number(values[i])
    const id = key(lat, lon)
    if (!Number.isFinite(depth) || latest.get(id)?.time > Number(time)) return
    latest.set(id, { time: Number(time), depth })
  })
  return [...latest].flatMap(([id, { time, depth }]) => {
    const here = id.split(',').map(Number)
    const near = register.find((s) => s.elevation != null && km(here, [s.latitude, s.longitude]) < 1)
    if (!near || !names.has(id)) return []
    return [{
      name: names.get(id), lat: here[0], lon: here[1], elevation: near.elevation,
      depth: Math.max(0, depth), fresh: null, at: new Date(time * 1000).toISOString(),
    }]
  })
}

export default {
  id: 'finland',
  country: 'FI',
  name: 'FMI',
  url: 'https://en.ilmatieteenlaitos.fi/open-data',
  license: 'CC BY 4.0',
  licenseUrl: 'https://en.ilmatieteenlaitos.fi/open-data-licence',
  async read({ json, text, daysAgo }) {
    const [xml, register] = await Promise.all([text(`${WFS}&starttime=${daysAgo(2)}T00:00:00Z`), json(OSCAR)])
    return parse(xml, register.stationSearchResults)
  },
}
