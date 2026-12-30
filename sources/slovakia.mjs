// SHMÚ: automatic stations, one file for all of them every 5 minutes (sneh_pokr, cm, one value
// a minute, UTC). The files give no position: it comes from WMO's station catalogue (OSCAR).
const DATA = 'https://opendata.shmu.sk/meteorology/climate/now/data'
const STATIONS = 'https://oscar.wmo.int/surface/rest/api/search/station?territoryName=SVK'

// The depth sensors are not checked. In the lowlands several give nonsense (over 100 cm at
// 139 m in mild weather), so only mountain stations are kept, and the median of several
// readings spread over the day removes the jumps.
const LOWEST = 600

export function parse(catalogue, files) {
  const known = new Map()
  for (const s of catalogue.stationSearchResults) {
    const number = s.wigosId?.match(/^0-20000-0-(\d+)$/)?.[1]
    if (number && s.elevation >= LOWEST) known.set(Number(number), s)
  }
  const readings = new Map()
  for (const file of files) {
    const last = new Map()
    for (const r of file.data) {
      if (r.sneh_pokr == null || !known.has(r.ind_kli)) continue
      if (!last.has(r.ind_kli) || r.minuta > last.get(r.ind_kli).minuta) last.set(r.ind_kli, r)
    }
    for (const [id, r] of last) readings.set(id, [...(readings.get(id) ?? []), r])
  }
  return [...readings].map(([id, all]) => {
    const s = known.get(id)
    const depths = all.map((r) => r.sneh_pokr).sort((a, b) => a - b)
    const middle = (depths.length - 1) / 2
    return {
      name: s.name.toLowerCase().replace(/(^|[\s\-/])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase()),
      lat: s.latitude, lon: s.longitude, elevation: s.elevation,
      depth: (depths[Math.floor(middle)] + depths[Math.ceil(middle)]) / 2,
      fresh: null,
      at: `${all.map((r) => r.minuta).sort().at(-1)}Z`,
    }
  })
}

export default {
  id: 'slovakia',
  country: 'SK',
  name: 'SHMÚ',
  url: 'https://opendata.shmu.sk/meteorology/climate/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://opendata.shmu.sk/README.txt',
  async read({ json, text, daysAgo }) {
    const list = async (back) => {
      const day = daysAgo(back).replaceAll('-', '')
      const index = await text(`${DATA}/${day}/`).catch(() => '')
      return [...index.matchAll(/href="(aws1min[^"]+\.json)"/g)].map((m) => `${DATA}/${day}/${m[1]}`)
    }
    let files = await list(0)
    if (files.length < 72) files = [...await list(1), ...files] // under 6 hours of the new day
    if (!files.length) throw new Error('no file found')
    // The last file, then one every 3 hours before it (36 files of 5 minutes).
    const picked = [1, 37, 73, 109, 145].map((back) => files.at(-back)).filter(Boolean)
    const [catalogue, ...read] = await Promise.all([json(STATIONS), ...picked.map(json)])
    return parse(catalogue, read)
  },
}
