// Meteotrentino: one XML file per station, with the last two days. Few stations measure snow.
const API = 'https://dati.meteotrentino.it/service.asmx'

const field = (block, tag) => block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1]
const decode = (s) => s.replaceAll('&apos;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&')

export function parseStations(xml) {
  return [...xml.matchAll(/<pointOfMeasureInfo>(.*?)<\/pointOfMeasureInfo>/gs)].map((m) => m[1])
    .filter((block) => !field(block, 'enddate'))
    .map((block) => ({
      code: field(block, 'code'), name: decode(field(block, 'name')), elevation: Number(field(block, 'elevation')),
      lat: Number(field(block, 'latitude')), lon: Number(field(block, 'longitude')),
    }))
}

export function parse({ code, ...station }, xml) {
  const values = [...xml.matchAll(/<snow_depth UM="cm">\s*<date>([^<]*)<\/date>\s*<value>([^<]+)<\/value>/g)]
  if (!values.length) return null
  const [, date, depth] = values.at(-1)
  return { ...station, depth: Number(depth), fresh: null, at: date.replace(/([+-]\d\d)$/, '$1:00') }
}

export default {
  id: 'italy-trentino',
  country: 'IT',
  name: 'Meteotrentino',
  url: 'https://dati.trentino.it/dataset/meteo-data',
  license: 'CC BY 4.0',
  licenseUrl: 'https://dati.trentino.it/dataset/meteo-data',
  async read({ text, many }) {
    return many(parseStations(await text(`${API}/getListOfMeteoStations`)), async (station) =>
      parse(station, await text(`${API}/getLastDataOfMeteoStation?codice=${station.code}`)))
  },
}
