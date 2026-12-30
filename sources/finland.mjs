// FMI: automatic snow depth sensors, in cm. -1 means bare ground, NaN means no reading.
// FMI gives no altitude: it is the height of the ground at the station.
const WFS = 'https://opendata.fmi.fi/wfs?service=WFS&version=2.0.0&request=getFeature'
  + '&storedquery_id=fmi::observations::weather::multipointcoverage&bbox=19,59,32,71&parameters=snow_aws&timestep=360'

const lines = (xml, tag) => (xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? '').trim().split(/\s*\n\s*/)

export function parse(xml) {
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
  return [...latest].filter(([id]) => names.has(id)).map(([id, { time, depth }]) => {
    const [lat, lon] = id.split(',').map(Number)
    return { name: names.get(id), lat, lon, depth: Math.max(0, depth), fresh: null, at: new Date(time * 1000).toISOString() }
  })
}

export default {
  id: 'finland',
  country: 'FI',
  name: 'FMI',
  url: 'https://en.ilmatieteenlaitos.fi/open-data',
  license: 'CC BY 4.0',
  licenseUrl: 'https://en.ilmatieteenlaitos.fi/open-data-licence',
  async read({ text, elevations, daysAgo }) {
    const stations = parse(await text(`${WFS}&starttime=${daysAgo(2)}T00:00:00Z`))
    const heights = await elevations(stations)
    return stations.map((s, i) => ({ ...s, elevation: heights[i] }))
  },
}
