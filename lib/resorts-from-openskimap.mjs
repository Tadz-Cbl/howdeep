import { fold, latin } from './latin.js'
import { distanceKm } from './stations.js'

const get = (object, ...keys) => keys.reduce((o, k) => o?.[k], object)
const countOf = (group) => Object.values(group ?? {}).reduce((sum, v) => sum + (v.count ?? 0), 0)
const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\s]+$/u

export const slug = (text) => fold(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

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
  return places.find((x) => x.iso3166_1Alpha2 === code) ?? (code && { ...places[0], iso3166_1Alpha2: code })
}

// "way/1254207382" gives w1254207382, a page of Skimap.org s924. Without either, the place.
function sourceOf(sources = [], lat, lon) {
  const osm = sources.find((s) => s.type === 'openstreetmap')
  return osm ? osm.id.replace(/^(.)\w*\//, '$1')
    : sources[0] ? `s${sources[0].id}` : `${lat.toFixed(2)}-${lon.toFixed(2)}`.replace(/\./g, '')
}

// "Малиновка (Malinovka)" holds two names. One in another alphabet is also spelled in ours.
function namesOf(text, country) {
  const all = text.split(',').flatMap((part) => {
    const [, first, second] = part.match(/^(.+?) *\((.+)\)$/) ?? []
    return second && LATIN.test(first) !== LATIN.test(second) ? [first, second] : [part]
  }).map((n) => n.trim()).filter(Boolean)
  if (!all.some((n) => LATIN.test(n))) {
    const spelled = latin(all[0], country)
    if (LATIN.test(spelled)) all.unshift(spelled)
  }
  const name = all.find((n) => LATIN.test(n)) ?? all[0]
  return [name, ...new Set(all.filter((n) => n !== name))]
}

// The villages of a list, by nearness. A grid of a tenth of a degree keeps it quick.
function nearestIn(villages) {
  const cell = (lat, lon) => `${Math.floor(lat * 10)} ${Math.floor(lon * 10)}`
  const grid = Map.groupBy(villages, (v) => cell(v.lat, v.lon))
  return (at, km) => {
    const around = []
    const reach = Math.ceil((km / 111.2 / Math.max(0.2, Math.cos(at.lat * Math.PI / 180))) * 10)
    for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
      for (const v of grid.get(cell(at.lat + y / 10, at.lon + x / 10)) ?? []) {
        const distance = distanceKm(at, v)
        if (distance <= km) around.push({ ...v, distance })
      }
    }
    return around.sort((a, b) => a.distance - b.distance)
  }
}

// The map sometimes draws one resort twice: the same name a few km apart, once for each slope,
// or two names for the same lifts. The part with the most lifts stays, with the lowest and
// highest points of both, and the other name.
function withoutTwins(all) {
  const kept = []
  const at = ({ row }) => ({ lat: row[4], lon: row[5] })
  for (const r of all.sort((a, b) => a.nameless - b.nameless || b.lifts - a.lifts || (a.key < b.key ? -1 : 1))) {
    const twin = kept.find((k) => Math.abs(k.row[4] - r.row[4]) < 0.05 && (
      (k.slug === r.slug && k.row[2] === r.row[2] && distanceKm(at(k), at(r)) < 5)
      || (k.row[6] === r.row[6] && k.row[7] === r.row[7] && r.row[7] > r.row[6] && distanceKm(at(k), at(r)) < 2)))
    if (!twin) { kept.push(r); continue }
    twin.row[6] = Math.min(twin.row[6], r.row[6])
    twin.row[7] = Math.max(twin.row[7], r.row[7])
    if (twin.slug !== r.slug) twin.row[1] = [twin.row[1], r.row[0]].filter(Boolean).join(', ')
  }
  return kept
}

// Snow falls on none of these: every slope of the Netherlands, and the nameless ones of the
// British Isles, are indoors or made of plastic. The others are named in corrections.json.
const NEVER = ['NL'], NAMELESS_NEVER = ['GB', 'IE', 'BE', 'DK']

export function toResorts(features, { countries = {}, alsoKnownAs = {}, nameless: given = {}, artificial = [] } = {}, villages = [], warn = () => {}) {
  const near = nearestIn(villages)
  const named = [], nameless = []
  for (const { geometry, properties: p } of features) {
    if (!p.activities?.includes('downhill')) continue
    const ends = [get(p, 'statistics', 'minElevation'), get(p, 'statistics', 'maxElevation')]
    if (ends.some((e) => e == null)) continue
    const base = Math.min(...ends), top = Math.max(...ends) // the map has one upside down
    const [lat, lon] = centre(geometry)
    const lifts = countOf(get(p, 'statistics', 'lifts', 'byType'))
    const runs = countOf(get(p, 'statistics', 'runs', 'byActivity', 'downhill', 'byDifficulty'))
    if (!isListed(p, { lon, lifts, runs, height: top - base })) continue

    const text = p.name || given[`${lat.toFixed(2)} ${lon.toFixed(2)}`]
      || near({ lat, lon }, 12).find((v) => (p.places ?? []).some((x) => x.iso3166_1Alpha2 === v.country))?.name
    if (!text) continue
    const place = placeOf(p.places ?? [], namesOf(text)[0], countries)
    const country = place?.iso3166_1Alpha2 ?? ''
    if (NEVER.includes(country) || (!p.name && (NAMELESS_NEVER.includes(country) || !lifts || !inEurope(p.places ?? [], lon)))) continue
    const [name, ...others] = namesOf(text, country)
    // The villages at the foot: people look for Davos, the map says Parsenn.
    const known = slug([name, ...others].join(' '))
    const towns = [...new Set([...(p.places ?? []).map((x) => x.localized?.en?.locality).filter(Boolean), ...near({ lat, lon }, 5).slice(0, 3).map((v) => v.name)])]
      .filter((town) => !known.includes(slug(town)))
    ;(p.name ? named : nameless).push({
      lifts,
      nameless: !p.name,
      key: sourceOf(p.sources, lat, lon),
      slug: slug(name) || slug(place?.localized?.en?.region ?? '') || 'resort',
      row: [name, others.join(', '), country,
        place?.localized?.en?.region ?? '', +lat.toFixed(4), +lon.toFixed(4), Math.round(base), Math.round(top), towns.join(', ')],
    })
  }
  // A slope with no name on the map takes the one of the nearest village, unless it is a part of a named resort.
  const at = ({ row }) => ({ lat: row[4], lon: row[5] })
  const apart = nameless.filter((r) => !named.some((n) => Math.abs(n.row[4] - r.row[4]) < 0.03 && distanceKm(at(n), at(r)) < 3))
  const kept = withoutTwins([...named, ...apart])
  // The id is the address of the page: name and country, then its number in OpenStreetMap or
  // Skimap.org when two resorts of a country share a name. OpenSkiMap's own ids change every day.
  // A borrowed name never takes the address of a resort that owns it.
  const count = {}
  for (const r of kept) { r.id = `${r.slug}-${r.row[2].toLowerCase()}`; if (!r.nameless) count[r.id] = (count[r.id] ?? 0) + 1 }
  const borrowed = {}
  for (const r of kept) if (r.nameless) borrowed[r.id] = (borrowed[r.id] ?? 0) + 1
  for (const r of kept) if (r.nameless ? count[r.id] || borrowed[r.id] > 1 : count[r.id] > 1) r.id += `-${r.key}`
  // A resort can close or change its name: say so, and go on.
  const known = new Map(kept.map((r) => [r.id, r]))
  const find = (id) => known.get(id) ?? void warn(`corrections.json: ${id} is no longer in the list`)
  for (const [id, more] of Object.entries(alsoKnownAs)) {
    const resort = find(id)
    if (resort) resort.row[1] = [resort.row[1], more].filter(Boolean).join(', ')
  }
  for (const id of artificial) if (find(id)) known.delete(id)
  return [...known.values()].map((r) => [r.id, ...r.row]).sort((a, b) => (a[0] < b[0] ? -1 : 1))
}
