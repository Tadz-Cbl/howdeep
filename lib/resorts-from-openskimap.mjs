const get = (object, ...keys) => keys.reduce((o, k) => o?.[k], object)
const countOf = (group) => Object.values(group ?? {}).reduce((sum, v) => sum + (v.count ?? 0), 0)
const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u

export function slug(text) {
  return text
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

// A map point can be a polygon: the middle of its bounding box is close enough
// for a weather model whose cells are over 1 km wide.
function centre(geometry) {
  const points = geometry.type === 'Point' ? [geometry.coordinates] : geometry.coordinates.flat(Infinity)
    .reduce((list, _, i, flat) => (i % 2 ? list : [...list, [flat[i], flat[i + 1]]]), [])
  const lon = points.map((p) => p[0]), lat = points.map((p) => p[1])
  const mid = (v) => (Math.min(...v) + Math.max(...v)) / 2
  return [mid(lat), mid(lon)]
}

// On a border, the country with the most villages, unless data/corrections.json says otherwise.
function placeOf(places, name, countries) {
  const count = (code) => places.filter((x) => x.iso3166_1Alpha2 === code).length
  const code = countries[slug(name)] ?? places.map((x) => x.iso3166_1Alpha2).sort((a, b) => count(b) - count(a))[0]
  return places.find((x) => x.iso3166_1Alpha2 === code)
}

export function toResorts(features, { countries = {}, alsoKnownAs = {} } = {}) {
  const kept = []
  for (const { geometry, properties: p } of features) {
    if (!p.name || p.status !== 'operating' || !p.activities?.includes('downhill')) continue
    if (!p.sources?.some((s) => s.type === 'openstreetmap')) continue
    const base = get(p, 'statistics', 'minElevation'), top = get(p, 'statistics', 'maxElevation')
    if (base == null || top == null || top - base < 100) continue
    if (countOf(get(p, 'statistics', 'lifts', 'byType')) < 2) continue
    if (countOf(get(p, 'statistics', 'runs', 'byActivity', 'downhill', 'byDifficulty')) < 2) continue

    const names = [...new Set(p.name.split(',').map((n) => n.trim()).filter(Boolean))]
    const name = names.find((n) => LATIN.test(n)) ?? names[0]
    const place = placeOf(p.places ?? [], name, countries)
    // The villages at the foot: people look for Davos, the map says Parsenn.
    const towns = [...new Set((p.places ?? []).map((x) => x.localized?.en?.locality).filter(Boolean))]
      .filter((town) => !slug(names.join(' ')).includes(slug(town)))
    const [lat, lon] = centre(geometry)
    kept.push({
      key: p.id,
      slug: slug(name) || slug(place?.localized?.en?.region ?? '') || 'resort',
      row: [name, names.filter((n) => n !== name).join(', '), place?.iso3166_1Alpha2 ?? '',
        place?.localized?.en?.region ?? '', +lat.toFixed(4), +lon.toFixed(4), Math.round(base), Math.round(top), towns.join(', ')],
    })
  }
  // The id is the address of the page: name and country, and a piece of the
  // OpenSkiMap id when two resorts of a country share a name.
  const count = {}
  for (const r of kept) { r.id = `${r.slug}-${r.row[2].toLowerCase()}`; count[r.id] = (count[r.id] ?? 0) + 1 }
  for (const r of kept) if (count[r.id] > 1) r.id += `-${r.key.slice(0, 5)}`
  for (const [id, more] of Object.entries(alsoKnownAs)) {
    const resort = kept.find((r) => r.id === id)
    if (!resort) throw new Error(`corrections.json: no resort ${id}`)
    resort.row[1] = [resort.row[1], more].filter(Boolean).join(', ')
  }
  return kept.map((r) => [r.id, ...r.row]).sort((a, b) => (a[0] < b[0] ? -1 : 1))
}
