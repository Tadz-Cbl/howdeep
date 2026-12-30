// ARPA FVG (meteo.fvg): one XML file per station, hourly, CC BY 4.0. The files have no position:
// it comes from the region's open list of the civil protection stations (2019, IODL 2.0,
// https://www.dati.friuliveneziagiulia.it/d/pztv-ttpr), matched by name and altitude. A station
// that the list does not name is left out.
const FILES = 'https://dev.meteo.fvg.it'
const POSITIONS = 'https://www.dati.friuliveneziagiulia.it/resource/pztv-ttpr.json?$limit=1000'

// Stations that the two lists write differently: meteo.fvg's name, then the list's.
const SAME = {
  'Malga Valine': 'Casera Valine',
  'Claut Tre Pini': 'Tre Pini',
  'Forcella Savalons': 'F.la Savalons - Bregolina',
  'Pala Barzana': 'Forcella di Pala Barzana',
  'Varmost M.te Simone': 'Monte Simone',
  'Malga Chiampiuz': 'Casera Chiampiuz',
  'Chiansaveit': 'Casera Chiansaveit',
  'Stadio Biathlon Piani di Luzza': 'Piani di Luzza',
  'Pramosio': 'Malga Pramosio',
  'Malga Cjariguart': 'Malga Cjariguart - Plauris',
  'Malghe Mersino - Matajur': 'Malghe di Mersino',
  'Fusine Valico': 'Valico di Fusine',
}

// The words of a name, without accents, punctuation or order.
const words = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/\bm(\.te|\.)/g, 'monte ').match(/[a-z]+/g)?.sort().join(' ')

// The row of the list with this name, at most 20 m higher or lower.
export function place(name, elevation, list) {
  const wanted = words(SAME[name] ?? name)
  const gap = (row) => Math.abs(Number(row.altitudine) - elevation)
  const row = list.filter((r) => r.localit && words(r.localit) === wanted && gap(r) <= 20)
    .sort((a, b) => gap(a) - gap(b))[0]
  return row ? { lat: Number(row.latitudine), lon: Number(row.longitudine) } : null
}

export function parse(xml, positions) {
  const field = (tag) => xml.match(new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`))?.[1]
  // The first block is the last hour.
  const depth = field('hneve'), time = field('observation_time')?.match(/(\d\d)\/(\d\d)\/(\d{4}) (\d\d)\.(\d\d) UTC/)
  if (!depth || !time) return null
  const name = field('station_name'), elevation = Number(field('station_altitude'))
  const position = place(name, elevation, positions)
  if (!position) return null
  const [, day, month, year, hour, minute] = time
  return {
    name, ...position, elevation,
    depth: Number(depth), fresh: null, at: `${year}-${month}-${day}T${hour}:${minute}:00Z`,
  }
}

export default {
  id: 'italy-friuli',
  country: 'IT',
  name: 'ARPA FVG',
  url: 'https://dev.meteo.fvg.it/',
  license: 'CC BY 4.0, positions IODL 2.0',
  licenseUrl: 'https://dev.meteo.fvg.it/xml/stazioni/PIA.xml',
  async read({ json, text, many }) {
    const [index, stations] = await Promise.all([text(`${FILES}/`), json(POSITIONS)])
    const files = [...new Set(index.match(/xml\/stazioni\/[^"_]+\.xml/g))]
    if (!files.length) throw new Error('no station file found')
    return many(files, async (file) => parse(await text(`${FILES}/${file}`), stations))
  },
}
