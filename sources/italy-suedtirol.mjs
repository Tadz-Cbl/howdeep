// Autonomous Province of Bolzano: automatic mountain stations, sensor HS (snow depth, cm).
const API = 'https://geoservices.buergernetz.bz.it/services/meteo/v1'

export function parse(stations, sensors) {
  const known = new Map(stations.features.map((f) => [f.properties.SCODE, f.properties]))
  return sensors.filter((s) => s.TYPE === 'HS' && s.VALUE != null && known.has(s.SCODE)).map((s) => {
    const station = known.get(s.SCODE)
    return {
      name: tidy(station.NAME_D), lat: station.LAT, lon: station.LONG, elevation: station.ALT,
      depth: s.VALUE, fresh: null,
      at: s.DATE.replace('CEST', '+02:00').replace('CET', '+01:00'),
    }
  })
}

const tidy = (name) => name.toLowerCase().replace(/(^|[\s\-.'(/])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase())

export default {
  id: 'italy-suedtirol',
  country: 'IT',
  name: 'Provincia di Bolzano',
  url: 'https://data.civis.bz.it/dataset/misure-meteo-e-idrografiche',
  license: 'CC0 1.0',
  licenseUrl: 'https://data.civis.bz.it/dataset/misure-meteo-e-idrografiche',
  async read({ json }) {
    return parse(...await Promise.all([json(`${API}/stations`), json(`${API}/sensors`)]))
  },
}
