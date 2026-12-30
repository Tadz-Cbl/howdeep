// DWD passes on the weather reports that every country sends to the others. Two sets, both text:
//  - "poi": one table per station, already decoded, with the last 25 hours;
//  - the SYNOP bulletins as they came, where more mountain stations of the east are found.
// For the countries without a source of their own: `fallback` leaves out what another source gives.
const REPORTS = 'https://opendata.dwd.de/weather/weather_reports'
const TABLES = `${REPORTS}/poi/`
const BULLETINS = `${REPORTS}/synoptic/international/`
// WMO's register of stations. Its positions are exact; those of DWD's catalogue are rounded to
// the minute of arc, so the catalogue only serves for the stations that have no WMO number.
const REGISTER = 'https://oscar.wmo.int/surface/rest/api/search/station?wmoRegion=europe'
const CATALOGUE = 'https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_stationskatalog.cfg?view=nasPublication'
const LOWEST = 300 // metres, for the tables: one request each

// The names of the register. A territory that is not here is not read.
const COUNTRIES = {
  'Albania': 'AL', 'Andorra': 'AD', 'Armenia': 'AM', 'Austria': 'AT', 'Azerbaijan': 'AZ', 'Belarus': 'BY', 'Belgium': 'BE',
  'Bosnia and Herzegovina': 'BA', 'Bulgaria': 'BG', 'Croatia': 'HR', 'Cyprus': 'CY', 'Czech Republic': 'CZ', 'Denmark': 'DK',
  'Estonia': 'EE', 'Finland': 'FI', 'France': 'FR', 'Georgia': 'GE', 'Germany': 'DE', 'Greece': 'GR', 'Hungary': 'HU',
  'Iceland': 'IS', 'Ireland': 'IE', 'Italy': 'IT', 'Latvia': 'LV', 'Lithuania': 'LT', 'Luxembourg': 'LU',
  'Moldova, Republic of': 'MD', 'Montenegro': 'ME', 'Netherlands': 'NL', 'North Macedonia, Republic of': 'MK', 'Norway': 'NO',
  'Poland': 'PL', 'Portugal': 'PT', 'Romania': 'RO', 'Russian Federation': 'RU', 'Serbia': 'RS', 'Slovakia': 'SK',
  'Slovenia': 'SI', 'Spain': 'ES', 'Sweden': 'SE', 'Switzerland': 'CH', 'Türkiye': 'TR', 'Ukraine': 'UA',
  'United Kingdom (the)': 'GB',
}

export function parseRegister({ stationSearchResults }) {
  const stations = new Map()
  for (const s of stationSearchResults) {
    const country = COUNTRIES[s.territory]
    if (!country || s.elevation == null) continue
    for (const { wigosStationIdentifier } of s.wigosStationIdentifiers ?? []) {
      const number = wigosStationIdentifier.match(/^0-20000-0-(\d{5})$/)?.[1]
      if (number) stations.set(number, { name: tidy(s.name), lat: s.latitude, lon: s.longitude, elevation: s.elevation, country })
    }
  }
  return stations
}

// Only DWD's own codes, a letter and three digits: "47.24" means 47 degrees and 24 minutes.
export function parseCatalogue(text) {
  const degrees = (value) => Math.sign(parseFloat(value)) * (Math.abs(Math.trunc(value)) + Number(value.slice(-2)) / 60)
  return new Map([...text.matchAll(/^ ?([A-Z]\d{3}) +\S{4} (.{20}) +(-?\d+\.\d\d) +(-?\d+\.\d\d) +(-?\d+)\s*$/gm)]
    .map(([, id, name, lat, lon, elevation]) =>
      [id, { name: tidy(name), lat: degrees(lat), lon: degrees(lon), elevation: Number(elevation), country: 'DE' }]))
}

// The latest depth of a table, in cm. "---" means no value; 0 is written only when it was reported.
export function parseTable(csv) {
  const [head, , , ...rows] = csv.split('\n').map((line) => line.split(';'))
  const column = head.indexOf('total_snow_depth')
  if (column < 0) return null
  let latest = null
  for (const row of rows) {
    if (!/^\d/.test(row[column] ?? '')) continue
    const [day, month, year] = row[0].split('.')
    const at = `20${year}-${month}-${day}T${row[1]}:00Z`
    if (!latest || at > latest.at) latest = { at, depth: Number(row[column].replace(',', '.')) }
  }
  return latest
}

// The depths of a file of SYNOP bulletins (WMO code FM 12), sent at "yyyymmddhhmm". A bulletin
// opens with "AAXX ddhh.", a report ends with "=". In its section 333, the group 4Esss gives the
// state of the ground, then the depth in cm. No such group: nothing was said about the snow.
export function parseBulletins(text, sent) {
  const [year, month, day, hour, minute] = sent.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)/).slice(1).map(Number)
  const limit = Date.UTC(year, month - 1, day, hour + 2, minute)
  const found = []
  for (const bulletin of text.split(/\b(?=(?:AAXX|BBXX|OOXX)\b)/)) {
    const [opening, d, h] = bulletin.match(/^AAXX\s+(\d\d)(\d\d)[\d/]/) ?? []
    if (!opening) continue // ships, or what comes before the first bulletin
    let time = Date.UTC(year, month - 1, d, h)
    if (time > limit) time = Date.UTC(year, month - 2, d, h) // the 31st, read on the 1st
    for (const report of bulletin.slice(opening.length).split('=')) {
      const groups = report.trim().split(/\s+/)
      const section = groups.indexOf('333')
      if (!/^\d{5}$/.test(groups[0]) || section < 0 || section !== groups.lastIndexOf('333')) continue
      const depth = snowDepth(groups.slice(section + 1))
      if (depth != null) found.push({ id: groups[0], depth, at: new Date(time).toISOString().replace('.000', '') })
    }
  }
  return found
}

function snowDepth(groups) {
  let before = -1
  for (const group of groups) {
    // Groups 0 to 4 come once each and in this order; past them, a 4 means something else.
    if (!/^[0-4][\d/]{4}$/.test(group) || Number(group[0]) <= before) return null
    before = Number(group[0])
    if (before < 4) continue
    const code = group.slice(2)
    if (code === '997') return 0 // less than half a centimetre
    // 998: patches. 999: could not be measured. 000 is not in the code table.
    return /^\d{3}$/.test(code) && code !== '000' && code < '997' ? Number(code) : null
  }
  return null
}

// "LOMNICKÝ ŠTÍT" reads better as "Lomnický Štít".
function tidy(name) {
  const clean = name.trim().replace(/\s+/g, ' ')
  if (clean !== clean.toUpperCase()) return clean
  return clean.replaceAll('İ', 'I').toLowerCase().replace(/(^|[\s\-/(.])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
}

export default {
  id: 'europe',
  country: 'EU',
  fallback: true,
  name: 'Deutscher Wetterdienst (SYNOP)',
  url: 'https://opendata.dwd.de/weather/weather_reports/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.dwd.de/EN/service/legal_notice/legal_notice_node.html',
  async read({ json, text, many }) {
    const [register, catalogue, tables, bulletins] = await Promise.all([
      json(REGISTER).then(parseRegister), text(CATALOGUE).then(parseCatalogue), text(TABLES), text(BULLETINS),
    ])
    const stations = new Map([...register, ...catalogue])
    const files = (index, pattern) => [...new Set([...index.matchAll(pattern)].map((m) => m[1]))]
    const ids = files(tables, /href="(\w{5})-BEOB\.csv"/g)
      .filter((file) => stations.get(file.replace(/_+$/, ''))?.elevation >= LOWEST)
    const times = files(bulletins, /href="gda01-synop-(\d{12})\.txt"/g)
    if (!ids.length || !times.length) throw new Error('no file found in the directories')

    const readings = (await Promise.all([
      many(ids, async (file) => {
        const reading = parseTable(await text(`${TABLES}${file}-BEOB.csv`))
        return reading && [{ id: file.replace(/_+$/, ''), ...reading }]
      }),
      many(times, async (sent) => parseBulletins(await text(`${BULLETINS}gda01-synop-${sent}.txt`), sent)),
    ])).flat(2)

    const latest = new Map()
    for (const r of readings) {
      if (stations.has(r.id) && !(Date.parse(latest.get(r.id)?.at) >= Date.parse(r.at))) latest.set(r.id, r)
    }
    return [...latest.values()].map(({ id, depth, at }) => ({ ...stations.get(id), depth, fresh: null, at }))
  },
}
