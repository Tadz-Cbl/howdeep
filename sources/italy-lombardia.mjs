// ARPA Lombardia, on the region's open data portal. Times are in CET all year.
const API = 'https://www.dati.lombardia.it/resource'

export function parse(sensors, rows) {
  const latest = new Map()
  for (const r of rows) {
    // VA: a validated value. The others (NA, and -9999) are not measures.
    if (r.stato !== 'VA' || !(Number(r.valore) > -100)) continue
    if (!(latest.get(r.idsensore)?.data > r.data)) latest.set(r.idsensore, r)
  }
  return sensors.filter((s) => latest.has(s.idsensore)).map((s) => {
    const row = latest.get(s.idsensore)
    return {
      name: s.nomestazione, lat: Number(s.lat), lon: Number(s.lng), elevation: Number(s.quota),
      depth: Number(row.valore), fresh: null, at: `${row.data.slice(0, 19)}+01:00`,
    }
  })
}

export default {
  id: 'italy-lombardia',
  country: 'IT',
  name: 'ARPA Lombardia',
  url: 'https://www.dati.lombardia.it/d/647i-nhxk',
  license: 'CC0 1.0',
  licenseUrl: 'https://www.dati.lombardia.it/d/647i-nhxk',
  async read({ json, daysAgo }) {
    const sensors = (await json(`${API}/nf78-nj6b.json?tipologia=Altezza%20Neve&$limit=1000`))
      .filter((s) => s.storico === 'N' && !s.datastop)
    const ids = sensors.map((s) => `'${s.idsensore}'`).join(',')
    const where = encodeURIComponent(`idsensore in (${ids}) AND data > '${daysAgo(1)}T00:00:00' AND stato = 'VA'`)
    return parse(sensors, await json(`${API}/647i-nhxk.json?$where=${where}&$limit=50000`))
  },
}
