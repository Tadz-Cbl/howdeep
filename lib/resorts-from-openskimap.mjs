import { distanceKm } from './stations.js'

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

// Every resort of Europe, down to the village tow lift. Elsewhere, the ones people travel to.
const EUROPE = new Set(('AD AL AM AT AZ BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GE GI GR HR HU IE IS IT LI LT LU LV '
  + 'MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM TR UA VA XK').split(' '))
const URALS = 60 // degrees east: Russia west of them
const inEurope = (places, lon) => places.some((x) => EUROPE.has(x.iso3166_1Alpha2) || (x.iso3166_1Alpha2 === 'RU' && lon < URALS))

function isListed({ status, places }, { lon, lifts, runs, height }) {
  if (status !== 'operating' && !(status == null && lifts && runs)) return false
  return inEurope(places ?? [], lon) ? lifts + runs >= 1 : lifts >= 2 && runs >= 2 && height >= 100
}

// On a border, the country with the most villages, unless data/corrections.json says otherwise.
function placeOf(places, name, countries) {
  const count = (code) => places.filter((x) => x.iso3166_1Alpha2 === code).length
  const code = countries[slug(name)] ?? places.map((x) => x.iso3166_1Alpha2).sort((a, b) => count(b) - count(a))[0]
  return places.find((x) => x.iso3166_1Alpha2 === code)
}

// "way/1254207382" gives w1254207382, a page of Skimap.org s924.
function sourceOf(sources = []) {
  const osm = sources.find((s) => s.type === 'openstreetmap')
  return osm ? osm.id.replace(/^(.)\w*\//, '$1') : `s${sources[0]?.id}`
}

// The map sometimes draws one resort twice, once for each slope: same name, a few km apart.
// The part with the most lifts stays, with the lowest and highest points of both.
function withoutTwins(kept) {
  const groups = Map.groupBy(kept, (r) => `${r.slug} ${r.row[2]}`)
  return [...groups.values()].flatMap((group) => {
    const alone = []
    for (const r of group.sort((a, b) => b.lifts - a.lifts || (a.key < b.key ? -1 : 1))) {
      const at = ({ row }) => ({ lat: row[4], lon: row[5] })
      const twin = alone.find((other) => distanceKm(at(other), at(r)) < 5)
      if (!twin) { alone.push(r); continue }
      twin.row[6] = Math.min(twin.row[6], r.row[6])
      twin.row[7] = Math.max(twin.row[7], r.row[7])
    }
    return alone
  })
}

export function toResorts(features, { countries = {}, alsoKnownAs = {} } = {}) {
  const found = []
  for (const { geometry, properties: p } of features) {
    if (!p.name || !p.activities?.includes('downhill')) continue
    const base = get(p, 'statistics', 'minElevation'), top = get(p, 'statistics', 'maxElevation')
    if (base == null || top == null) continue
    const [lat, lon] = centre(geometry)
    const lifts = countOf(get(p, 'statistics', 'lifts', 'byType'))
    const runs = countOf(get(p, 'statistics', 'runs', 'byActivity', 'downhill', 'byDifficulty'))
    if (!isListed(p, { lon, lifts, runs, height: top - base })) continue

    const names = [...new Set(p.name.split(',').map((n) => n.trim()).filter(Boolean))]
    const name = names.find((n) => LATIN.test(n)) ?? names[0]
    const place = placeOf(p.places ?? [], name, countries)
    // The villages at the foot: people look for Davos, the map says Parsenn.
    const towns = [...new Set((p.places ?? []).map((x) => x.localized?.en?.locality).filter(Boolean))]
      .filter((town) => !slug(names.join(' ')).includes(slug(town)))
    found.push({
      lifts,
      key: sourceOf(p.sources),
      slug: slug(name) || slug(place?.localized?.en?.region ?? '') || 'resort',
      row: [name, names.filter((n) => n !== name).join(', '), place?.iso3166_1Alpha2 ?? '',
        place?.localized?.en?.region ?? '', +lat.toFixed(4), +lon.toFixed(4), Math.round(base), Math.round(top), towns.join(', ')],
    })
  }
  const kept = withoutTwins(found)
  // The id is the address of the page: name and country, then its number in OpenStreetMap or
  // Skimap.org when two resorts of a country share a name. OpenSkiMap's own ids change every day.
  const count = {}
  for (const r of kept) { r.id = `${r.slug}-${r.row[2].toLowerCase()}`; count[r.id] = (count[r.id] ?? 0) + 1 }
  for (const r of kept) if (count[r.id] > 1) r.id += `-${r.key}`
  for (const [id, more] of Object.entries(alsoKnownAs)) {
    const resort = kept.find((r) => r.id === id)
    if (!resort) throw new Error(`corrections.json: no resort ${id}`)
    resort.row[1] = [resort.row[1], more].filter(Boolean).join(', ')
  }
  return kept.map((r) => [r.id, ...r.row]).sort((a, b) => (a[0] < b[0] ? -1 : 1))
}
