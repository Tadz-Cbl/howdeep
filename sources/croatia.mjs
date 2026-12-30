// DHMZ: snow depth read by observers at 7 h local time, one XML file, only places with snow.
// The file gives no position: it comes from WMO's station catalogue (OSCAR), matched by name.
const DATA = 'https://vrijeme.hr/snijeg_n.xml'
const STATIONS = 'https://oscar.wmo.int/surface/rest/api/search/station?territoryName=HRV'

const plain = (name) => name.replace(/^RC\s+/i, '').replace(/\s*\(.*\)/, '').replace(/đ/gi, 'd')
  .normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z]/gi, '').toLowerCase()

export function parse(xml, catalogue) {
  const day = xml.match(/<naslov>[^<]*?(\d{2})\.(\d{2})\.(\d{4})/)
  if (!day) throw new Error('no date in the file')
  const known = new Map()
  for (const s of catalogue.stationSearchResults) {
    // Several entries can bear one name: the synoptic one (0-20000) wins.
    if (s.elevation == null || (known.has(plain(s.name)) && !s.wigosId?.startsWith('0-20000-'))) continue
    known.set(plain(s.name), s)
  }
  const number = (block, tag) => {
    const raw = block.match(new RegExp(`<${tag}>\\s*([\\d.]+)\\s*</${tag}>`))?.[1]
    return raw == null ? null : Number(raw)
  }
  return [...xml.matchAll(/<grad>([\s\S]*?)<\/grad>/g)].flatMap(([, block]) => {
    const name = block.match(/<ime>\s*([^<]*?)\s*<\/ime>/)?.[1]
    const depth = number(block, 'snijeg')
    // "Parg-Čabar" is "PARG" in the catalogue.
    const s = name && (known.get(plain(name)) ?? known.get(plain(name.split('-')[0])))
    if (!s || depth == null) return []
    return [{
      name, lat: s.latitude, lon: s.longitude, elevation: s.elevation,
      depth, fresh: number(block, 'novi_snijeg'),
      at: `${day[3]}-${day[2]}-${day[1]}`,
    }]
  })
}

export default {
  id: 'croatia',
  country: 'HR',
  name: 'DHMZ',
  url: 'https://meteo.hr/proizvodi.php?section=podaci&param=xml_korisnici',
  license: 'Open Licence, Republic of Croatia',
  licenseUrl: 'https://meteo.hr/proizvodi.php?section=podaci&param=xml_korisnici',
  async read({ json, text }) {
    return parse(...await Promise.all([text(DATA), json(STATIONS)]))
  },
}
