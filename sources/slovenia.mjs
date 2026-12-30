// ARSO: the latest observations of the automatic stations, in one XML file.
const URL_ = 'https://meteo.arso.gov.si/uploads/probase/www/observ/surface/text/sl/observationAms_si_latest.xml'

export function parse(xml) {
  return [...xml.matchAll(/<metData>(.*?)<\/metData>/gs)].flatMap(([, block]) => {
    const field = (tag) => block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1]
    // Empty when the station has no snow sensor, or nothing to say.
    const depth = field('snow')
    const time = field('valid_UTC')?.match(/(\d\d)\.(\d\d)\.(\d{4}) (\d\d):(\d\d)/)
    if (!depth || !time) return []
    const [, day, month, year, hour, minute] = time
    return [{
      name: field('domain_longTitle'), lat: Number(field('domain_lat')), lon: Number(field('domain_lon')),
      elevation: Number(field('domain_altitude')), depth: Number(depth), fresh: null,
      at: `${year}-${month}-${day}T${hour}:${minute}:00Z`,
    }]
  })
}

export default {
  id: 'slovenia',
  country: 'SI',
  name: 'ARSO',
  url: 'https://meteo.arso.gov.si/uploads/meteo/help/sl/xml_service.html',
  license: 'Free reuse, source "ARSO" to be named',
  licenseUrl: 'https://meteo.arso.gov.si/uploads/meteo/help/en/copyright.html',
  async read({ text }) {
    return parse(await text(URL_))
  },
}
