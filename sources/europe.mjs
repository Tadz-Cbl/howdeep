// DWD passes on the weather reports that every country sends to the others, in three forms:
//  - BUFR, binary: most countries, and the only one for Poland or North Macedonia;
//  - SYNOP bulletins, text: Russia and part of the east. Written by hand or for people to read,
//    they win over BUFR, where some stations write centimetres in the place of metres;
//  - "poi", one decoded table per station: the snow stations of the Bavarian avalanche service.
// For the countries without a source of their own: `fallback` leaves out what another source gives.
import { decode, messages } from '../lib/bufr.mjs'
import { distanceKm } from '../lib/stations.js'

const REPORTS = 'https://opendata.dwd.de/weather/weather_reports'
const TABLES = `${REPORTS}/poi/`
const BULLETINS = `${REPORTS}/synoptic/international/`
// The snow is measured in the morning, for some countries also at noon, in the evening or at
// midnight. The files sent in these hours (UTC) hold nearly every station, for a third of the size.
const HOURS = ['00', '03', '06', '07', '12', '18']
// The reports in BUFR say where their station is. For the others, and for the names cut short:
// DWD's catalogue, and NOAA's list of stations, in the public domain (CC0, see
// https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ncdc:C01688).
// The list also gives the countries. Its own positions are often 2 to 10 km off.
const CATALOGUE = 'https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_stationskatalog.cfg?view=nasPublication'
const LIST = 'https://www.ncei.noaa.gov/oa/global-historical-climatology-network/hourly/doc/ghcnh-station-list.csv'
const LOWEST = 300 // metres, for the tables: one request each
const DEEPEST = 600 // centimetres: no station of Europe that sends reports has ever so much
const JUMP = 100 // centimetres in a day

const EUROPE = new Set(('AD AL AM AT AZ BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GE GR HR HU IE IS IT LI LT LU LV MD ME MK MT NL NO ' +
  'PL PT RO RS RU SE SI SK TR UA XK').split(' '))
const URALS = 60 // degrees east

// NOAA's list: "LOM00011916,48.9833,19.6,2007.0,,CHOPOK,,,11916,,SK". After the letters, "M000"
// announces a WMO number. Where the ISO code is missing, the first two letters are NOAA's own.
const NOAA_LETTERS = { AJ: 'AZ', AM: 'AM', BO: 'BY', GG: 'GE', KV: 'XK', LH: 'LT', RI: 'RS', RS: 'RU', SP: 'ES', UP: 'UA' }
export function parseList(csv) {
  return csv.split('\n').slice(1).flatMap((line) => {
    const cell = line.trim().split(',')
    const [lat, lon, elevation] = cell.slice(1, 4).map(Number)
    if (cell.length < 11 || lat < 30 || lon < -30 || lon > 70) return []
    const iso = cell.at(-1)
    return [{
      id: cell[0].match(/M000(\d{5})$/)?.[1], name: cell[5].trim(), lat, lon, elevation,
      country: /^[A-Z]{2}$/.test(iso) && iso !== 'XX' ? iso : NOAA_LETTERS[cell[0].slice(0, 2)],
    }]
  }).filter((s) => s.country)
}

// The country of the closest station of the list. WMO gives its numbers by country: one that
// begins with the same two digits counts as 20 km closer, which settles nearly all the borders.
export function countryOf(id, place, list) {
  let country = null, least = 150 // km: nobody closer, no answer
  for (const s of list) {
    if (Math.abs(s.lat - place.lat) > 1.6) continue
    const km = distanceKm(place, s) + (s.id?.slice(0, 2) === id.slice(0, 2) ? 0 : 20)
    if (km < least) { least = km; country = s.country }
  }
  return country
}

// DWD's catalogue: "47.24" means 47 degrees and 24 minutes.
export function parseCatalogue(text) {
  const degrees = (value) => (value.startsWith('-') ? -1 : 1) * (Math.abs(Math.trunc(value)) + Number(value.slice(-2)) / 60)
  return new Map([...text.matchAll(/^ ?(\w{4,5}) +\S{4} (.{20}) +(-?\d+\.\d\d) +(-?\d+\.\d\d) +(-?\d+)\s*$/gm)]
    .map(([, id, name, lat, lon, elevation]) => [id, { name: name.trim(), lat: degrees(lat), lon: degrees(lon), elevation: Number(elevation) }]))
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

// The reports of a file of BUFR messages; the depth is null when nothing certain is said. The
// sender is the centre that coded the report, with the first two digits of the station, which
// stand for its country: Rome also sends for Albania.
const [BLOCK, NUMBER, NAME, LAT, LON, HEIGHT, SNOW] = ['001001', '001002', '001015', '005001', '006001', '007030', '013013']
const DATE = ['004001', '004002', '004003', '004004', '004005']
export function parseMessages(file) {
  const found = []
  for (const message of messages(file)) {
    let reports
    try { reports = decode(message, [BLOCK, NUMBER, NAME, LAT, LON, HEIGHT, SNOW, ...DATE]) } catch { continue }
    for (const report of reports) {
      if ([BLOCK, NUMBER, ...DATE].some((name) => report[name] == null)) continue
      const id = String(report[BLOCK] * 1000 + report[NUMBER]).padStart(5, '0')
      const [year, month, day, hour, minute] = DATE.map((name) => report[name])
      const depth = report[SNOW] == null ? -2 : report[SNOW] - 2 // in cm. -2: patches. -1: less than half a centimetre
      const placed = [LAT, LON, HEIGHT].every((name) => report[name] != null)
      found.push({
        id, depth: depth === -2 ? null : Math.max(0, depth),
        at: new Date(Date.UTC(year, month - 1, day, hour, minute)).toISOString().replace('.000', ''),
        sender: `${message.readUInt16BE(12)} ${id.slice(0, 2)}`,
        place: placed ? { name: report[NAME], lat: report[LAT] / 1e5 - 90, lon: report[LON] / 1e5 - 180, elevation: report[HEIGHT] / 10 - 400 } : null,
      })
    }
  }
  return found
}

// One reading per station, the latest. The text wins. From BUFR, these are refused:
//  - a station that gave an impossible depth, or one that moved by over a metre in the day;
//  - all that comes from a sender with two such stations: it confuses centimetres and metres,
//    and its small values are as wrong as the big ones, only less visible.
export function choose(text, binary) {
  const latest = (list) => list.reduce((a, b) => (b.at >= a.at ? b : a))
  const chosen = new Map()
  for (const [id, list] of Map.groupBy(text.filter((r) => r.depth <= DEEPEST), (r) => r.id)) chosen.set(id, latest(list))
  const impossible = Map.groupBy(binary.filter((r) => r.depth > DEEPEST), (r) => r.sender)
  const distrusted = (sender) => new Set(impossible.get(sender)?.map((r) => r.id)).size >= 2
  for (const [id, list] of Map.groupBy(binary, (r) => r.id)) {
    const last = latest(list)
    if (chosen.has(id) || distrusted(last.sender)) continue
    const sameDay = (r) => Date.parse(last.at) - Date.parse(r.at) <= 864e5
    if (list.some((r) => r.depth > DEEPEST || (sameDay(r) && Math.abs(r.depth - last.depth) > JUMP))) continue
    chosen.set(id, last)
  }
  return chosen
}

// "KASPROWY WIERCH" reads better as "Kasprowy Wierch".
function tidy(name) {
  const clean = name.replace(/\s+/g, ' ').trim()
  if (clean !== clean.toUpperCase()) return clean
  return clean.toLowerCase().replace(/(^|[\s\-/(.])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())
    .replace(/\b(Ii|Iii|Iv)\b/g, (number) => number.toUpperCase())
}

export default {
  id: 'europe',
  country: 'EU',
  fallback: true,
  name: 'Deutscher Wetterdienst (SYNOP)',
  url: 'https://opendata.dwd.de/weather/weather_reports/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://www.dwd.de/EN/service/legal_notice/legal_notice_node.html',
  async read({ text, bytes, many }) {
    const [list, catalogue, tables, bulletins] = await Promise.all([
      text(LIST).then(parseList), text(CATALOGUE).then(parseCatalogue), text(TABLES), text(BULLETINS),
    ])
    const files = (pattern) => [...bulletins.matchAll(pattern)].map(([, name, sent]) => ({ name, sent }))
      .filter(({ sent }) => HOURS.includes(sent.slice(8, 10)))
    // A correction follows what it corrects: the order of the files counts.
    const inOrder = async (all, read) => (await many(all, async (file) => ({ ...file, readings: await read(file) })))
      .sort((a, b) => a.sent.localeCompare(b.sent)).flatMap((file) => file.readings)

    const [written, binary] = await Promise.all([
      inOrder(files(/href="(gda01-synop-(\d{12})\.txt)"/g), async ({ name, sent }) => parseBulletins(await text(BULLETINS + name), sent)),
      inOrder(files(/href="(Z__C_EDZW_(\d{12})\d\d_[^"]+\.bin)"/g), async ({ name }) => parseMessages(await bytes(BULLETINS + name))),
    ])
    const spoken = binary.filter((r) => r.depth != null)
    if (!list.length || !written.length || !spoken.length) throw new Error('nothing in the list, in the bulletins or in BUFR')
    const chosen = choose(written, spoken)

    const placed = new Map(binary.filter((r) => r.place).map((r) => [r.id, r.place]))
    const numbers = new Map(list.filter((s) => s.id).map((s) => [s.id, s]))
    const station = (id) => {
      const place = placed.get(id) ?? catalogue.get(id) ?? numbers.get(id)
      if (!place || place.lon > URALS) return null
      const country = id[0] === 'Z' ? 'DE' : countryOf(id, place, list) // the letters are DWD's
      if (!EUROPE.has(country)) return null
      // Reports have room for 20 letters, and Moscow stops at the first space.
      const names = [placed.get(id)?.name, numbers.get(id)?.name, catalogue.get(id)?.name].filter((n) => n && !/\?|unkn/i.test(n))
      const short = names.find((n) => n.length < 20) ?? names[0]
      const name = names.find((n) => n.startsWith(`${short} `)) ?? short
      return name ? { name: tidy(name), lat: place.lat, lon: place.lon, elevation: place.elevation, country } : null
    }

    // Then the tables, for whom nothing was heard of. The German network has its own source.
    const silent = [...tables.matchAll(/href="((\d{5}|Z\d{3})_*-BEOB\.csv)"/g)].map(([, name, id]) => ({ name, id }))
      .filter(({ id }) => !chosen.has(id) && !id.startsWith('10') && catalogue.get(id)?.elevation >= LOWEST && station(id))
    await many(silent, async ({ name, id }) => {
      const reading = parseTable(await text(TABLES + name))
      if (reading) chosen.set(id, reading)
    })
    return [...chosen].flatMap(([id, { depth, at }]) => {
      const known = station(id)
      return known ? [{ ...known, depth, fresh: null, at }] : []
    })
  },
}
