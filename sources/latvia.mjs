// LVĢMC on the Latvian open data portal: hourly snow depth of the sensors (HSNOW) and of
// the observations (SNOWA), in cm.
const API = 'https://data.gov.lv/dati/api/3/action'
const VALUES = '17460efb-ae99-4d1d-8144-1068f184b05f'
const STATIONS = 'c32c7afd-0d05-44fd-8b24-1de85b4bf11d'

export function parse(stations, readings) {
  const latest = new Map()
  for (const r of readings) {
    if (r.VALUE == null || r.VALUE === '' || latest.get(r.STATION_ID)?.DATETIME > r.DATETIME) continue
    latest.set(r.STATION_ID, r)
  }
  return stations.filter((s) => latest.has(s.STATION_ID)).map((s) => {
    const r = latest.get(s.STATION_ID)
    return {
      name: s.NAME, lat: Number(s.GEOGR2), lon: Number(s.GEOGR1), elevation: Number(s.ELEVATION),
      depth: Number(r.VALUE), fresh: null, at: `${r.DATETIME}Z`,
    }
  })
}

export default {
  id: 'latvia',
  country: 'LV',
  name: 'LVĢMC',
  url: 'https://data.gov.lv/dati/dataset/hidrometeorologiskie-noverojumi',
  license: 'CC0 1.0',
  licenseUrl: 'https://data.gov.lv/dati/api/3/action/package_show?id=hidrometeorologiskie-noverojumi',
  async read({ json }) {
    const sql = `SELECT "STATION_ID","DATETIME","VALUE" FROM "${VALUES}" `
      + `WHERE "ABBREVIATION" IN ('HSNOW','SNOWA') ORDER BY "DATETIME" DESC LIMIT 600`
    const [stations, readings] = await Promise.all([
      json(`${API}/datastore_search?resource_id=${STATIONS}&limit=500`),
      json(`${API}/datastore_search_sql?sql=${encodeURIComponent(sql)}`),
    ])
    return parse(stations.result.records, readings.result.records)
  },
}
