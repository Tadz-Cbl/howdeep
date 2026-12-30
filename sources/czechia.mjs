// CHMI: automatic stations, snow depth (SCEa, cm) every 10 minutes. One file per station and
// per day, times in UTC.
const NOW = 'https://opendata.chmi.cz/meteorology/climate/now'

// Quality codes of the network: 1 suspect, 2 poor, 4 missing.
const REFUSED = [1, 2, 4]

export function parse(stations, files) {
  const known = new Map(stations.map((s) => [s[0], s]))
  const latest = new Map()
  for (const file of files) {
    for (const [id, element, at, value, , quality] of file.data.data.values) {
      // A missing value is an empty text, which would read as 0.
      if (element !== 'SCEa' || value === '' || value == null || REFUSED.includes(quality)) continue
      if (!latest.has(id) || at > latest.get(id).at) latest.set(id, { at, value })
    }
  }
  return [...latest].filter(([id]) => known.has(id)).map(([id, { at, value }]) => {
    const [, , name, lon, lat, elevation] = known.get(id)
    return { name, lat, lon, elevation, depth: Number(value), fresh: null, at }
  })
}

export default {
  id: 'czechia',
  country: 'CZ',
  name: 'ČHMÚ',
  url: 'https://opendata.chmi.cz/meteorology/climate/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.chmi.cz/vylou%C4%8Den%C3%AD-odpov%C4%9Bdnosti',
  async read({ json, text, many, daysAgo }) {
    // Just after midnight UTC the day's files do not exist yet: take yesterday's then.
    const [files, described] = await Promise.all([text(`${NOW}/data/`), text(`${NOW}/metadata/`)])
    const meta = (n) => {
      const day = [0, 1].map((back) => daysAgo(back).replaceAll('-', ''))
        .find((d) => described.includes(`meta${n}-${d}.json`))
      if (!day) throw new Error(`no meta${n} file`)
      return json(`${NOW}/metadata/meta${n}-${day}.json`)
    }
    const [stations, elements] = await Promise.all([meta(1), meta(2)])
    const ids = [...new Set(elements.data.data.values.filter((e) => e[2] === 'SCEa').map((e) => e[1]))]
    const wanted = ids.map((id) => [0, 1].map((back) => `10m-${id}-${daysAgo(back).replaceAll('-', '')}.json`)
      .find((name) => files.includes(name))).filter(Boolean)
    return parse(stations.data.data.values, await many(wanted, (name) => json(`${NOW}/data/${name}`)))
  },
}
