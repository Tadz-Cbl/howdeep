// Keskkonnaagentuur: daily climate table, element DSND, snow depth at 06 UTC in cm.
const API = 'https://keskkonnaandmed.envir.ee'

export function parse(stations, days) {
  const latest = new Map()
  for (const d of days) {
    if (d.vaartus == null) continue
    const at = `${d.aasta}-${String(d.kuu).padStart(2, '0')}-${String(d.paev).padStart(2, '0')}T06:00:00Z`
    if (latest.get(d.jaam_kood)?.at > at) continue
    latest.set(d.jaam_kood, { at, depth: d.vaartus })
  }
  const places = new Map(stations.map((s) => [s.jaam_kood, s]))
  return [...latest].flatMap(([code, { at, depth }]) => {
    const s = places.get(code)
    if (!s) return []
    return [{
      name: s.jaam_nimi, lat: s.laiuskraad, lon: s.pikkuskraad, elevation: s.korgus_merepinnast_m,
      depth, fresh: null, at,
    }]
  })
}

export default {
  id: 'estonia',
  country: 'EE',
  name: 'Keskkonnaagentuur',
  url: 'https://keskkonnaportaal.ee/et/avaandmed/kliimaandmestik',
  license: 'CC BY 4.0',
  licenseUrl: 'https://keskkonnaportaal.ee/et/avaandmed/kliimaandmestik',
  async read({ json }) {
    return parse(...await Promise.all([
      json(`${API}/f_kliima_jaam_vaatlus?element_kood=eq.DSND`),
      json(`${API}/f_kliima_paev?element_kood=eq.DSND&order=aasta.desc,kuu.desc,paev.desc&limit=600`),
    ]))
  },
}
