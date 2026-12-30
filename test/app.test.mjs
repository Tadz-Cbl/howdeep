import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { makeFormat, search, stake } from '../lib/format.js'
import { deepest, distanceKm, flatten, byAddress, levelsOf, listed, nearby, speaksFor } from '../lib/stations.js'
import { fold, latin } from '../lib/latin.js'
import { toResorts } from '../lib/resorts-from-openskimap.mjs'
import { address, nextSnow, read, sky } from '../lib/weather.js'

const now = Date.parse('2026-12-30T12:00Z')
const resort = { id: 'r', name: 'Resort', lat: 42.57, lon: 2.05, base: 1600, top: 2400 }
const station = (over) => ({ name: 'S', lat: 42.57, lon: 2.06, elevation: 2000, depth: 20, fresh: null, at: '2026-12-29', ...over })

test('distance: Paris to Lyon, about 392 km', () => {
  assert.ok(Math.abs(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 }) - 392) < 3)
})

test('a station speaks only when close, at a similar altitude and recent', () => {
  const pick = (over) => speaksFor(nearby([station(over)], resort, now), resort, 'middle')
  assert.equal(pick({})?.depth, 20)
  assert.equal(pick({ lat: 42.75 }), null, '20 km away')
  assert.equal(pick({ elevation: 2450 }), null, '450 m higher')
  assert.equal(pick({ at: '2026-12-20' }), null, 'ten days old')
  assert.equal(pick({ depth: 0 })?.depth, 0, 'bare ground is a measurement too')
})

test('between two stations, the closest in altitude and distance wins', () => {
  const list = nearby([station({ name: 'low', elevation: 1700 }), station({ name: 'level', elevation: 2050 })], resort, now)
  assert.equal(speaksFor(list, resort, 'middle').name, 'level')
  assert.deepEqual(listed(list).map((s) => s.name), ['level', 'low'], 'listed from the highest')
})

test('the best station is found even when many others are closer', () => {
  const others = Array.from({ length: 9 }, (_, i) => station({ name: `low ${i}`, elevation: 1500, lat: 42.57 + i / 1000 }))
  const list = nearby([...others, station({ name: 'level', elevation: 2000, lat: 42.63 })], resort, now)
  assert.equal(speaksFor(list, resort, 'middle').name, 'level')
  assert.equal(listed(list).length, 6)
})

test('deepest: a resort appears once, at the altitude where its page says the same', () => {
  const stations = flatten({ sources: [{ id: 'x', stations: [station({ name: 'summit', depth: 90, elevation: 2900 }),
    station({ name: 'far from the three altitudes', depth: 80, elevation: 2200, lat: 42.6 }), station({ name: 'top', depth: 50, elevation: 2380 }),
    station({ name: 'middle', depth: 40 })] }] })
  assert.deepEqual(deepest([resort], stations, now).map((x) => [x.station.name, x.level]), [['top', 'top']])
})

const answer = (date, over = {}) => {
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(date) + i * 864e5).toISOString().slice(0, 10))
  const hours = days.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`))
  const fill = (v) => days.map(() => v)
  return {
    utc_offset_seconds: 3600,
    hourly: { time: hours, snowfall: hours.map(() => 0.1), snow_depth: hours.map((_, i) => i / 100) },
    daily: { time: days, snowfall_sum: fill(2.1), precipitation_sum: fill(3), temperature_2m_min: fill(-8), temperature_2m_max: fill(-1), weather_code: fill(73), ...over },
  }
}

test('the forecast is read at the hour of the resort', () => {
  const w = read(answer('2026-12-30'), now)
  assert.equal(w.hour, 13)
  assert.equal(Math.round(w.depth), 13)
  assert.equal(w.days.length, 7)
  assert.equal(w.days[0].hours.length, 24)
})

test('a copy from two days ago starts today, one from last month is empty', () => {
  assert.equal(read(answer('2026-12-28'), now).days[0].date, '2026-12-30')
  const old = read(answer('2026-11-28'), now)
  assert.deepEqual([old.days.length, old.depth], [0, null])
})

test('the next snow skips today and the traces', () => {
  const snow = [5, 0.4, 0, 0.6, 8, 0, 0]
  assert.equal(nextSnow(read(answer('2026-12-30', { snowfall_sum: snow }), now).days).date, '2027-01-02')
})

test('rain is the water that did not fall as snow', () => {
  const rain = (precipitation, snowfall) => Math.round(read(answer('2026-12-30', {
    snowfall_sum: Array(7).fill(snowfall), precipitation_sum: Array(7).fill(precipitation) }), now).days[0].rain * 10) / 10
  assert.equal(rain(3, 2.1), 0, 'all of it is snow')
  assert.equal(rain(4.2, 0), 4.2, 'showers count')
  assert.equal(rain(53, 15.4), 31)
  assert.equal(rain(1, 0.77), 0, 'rounding never gives less than nothing')
})

test('sky: snow and rain before the clouds, the heaviest first', () => {
  assert.equal(sky({ snow: 3, rain: 4, code: 3 }), 'snow')
  assert.equal(sky({ snow: 0.6, rain: 12, code: 3 }), 'rain')
  assert.equal(sky({ snow: 0, rain: 4, code: 3 }), 'rain')
  assert.equal(sky({ snow: 0, rain: 0, code: 0 }), 'sun')
  assert.equal(sky({ snow: 0.1, rain: 0, code: 71 }), 'cloud')
})

test('several places go in one request', () => {
  const url = new URL(address([{ lat: 1, lon: 2, altitude: 300 }, { lat: 4, lon: 5, altitude: 600 }]))
  assert.equal(url.searchParams.get('elevation'), '300,600')
})

test('units', () => {
  const metric = makeFormat('en', 'metric'), imperial = makeFormat('en-US', 'imperial')
  assert.equal(metric.snow(7.14), '7.1\u00A0cm')
  assert.equal(metric.snow(21.3), '21\u00A0cm')
  assert.equal(imperial.snow(25.4), '10\u00A0in')
  assert.equal(imperial.altitude(2108), '6,920\u00A0ft')
  assert.equal(imperial.degrees(-10), '14°')
  assert.equal(metric.degrees(-0.3), '0°')
  assert.equal(metric.weekday('2026-12-31'), 'Thursday')
})

test('the stake is always taller than the snow', () => {
  for (const units of ['metric', 'imperial']) {
    for (const depth of [0, 15, 69, 71, 200, 340]) assert.ok(stake(depth, units).top > depth, `${depth} ${units}`)
  }
})

const { resorts, fields } = JSON.parse(await readFile(new URL('../data/resorts.json', import.meta.url)))
const list = resorts.map((row) => Object.fromEntries(fields.map((name, i) => [name, row[i]])))

test('the resorts: unique ids, sound positions and altitudes', () => {
  assert.equal(new Set(list.map((r) => r.id)).size, list.length)
  for (const r of list) {
    assert.match(r.id, /^[a-z0-9-]+$/)
    assert.ok(r.name && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180 && r.top >= r.base && r.base > -100 && r.top < 6000, r.id)
  }
})

test('search ignores accents and case, best name first', () => {
  assert.equal(search(list, 'formigueres')[0].id, 'formigueres-fr')
  assert.equal(search(list, 'LES ANGLES')[0].id, 'les-angles-fr')
  assert.equal(search(list, 'ニセコ')[0].country, 'JP')
  assert.deepEqual(search(list, '  '), [])
})

test('a resort is found by its village and by the other spellings', () => {
  for (const [query, id] of [['davos', 'parsenn-ch'], ['kitzbuhel', 'kitzski-at'], ['flaine', 'le-grand-massif-fr'],
    ['st lary', 'saint-lary-fr'], ['alpe d huez', 'alpe-d-huez-grand-domaine-fr'], ['les 2 alpes', 'les-deux-alpes-fr'], ['luchon', 'superbagneres-fr']]) {
    assert.ok(search(list, query).slice(0, 3).some((r) => r.id === id), query)
  }
})

test('on a border, the country is the one of most villages, or the corrected one', () => {
  const feature = (name, codes, id = 'way/12', lat = 46) => ({
    geometry: { type: 'Point', coordinates: [6, lat] },
    properties: {
      id: name, name, status: 'operating', activities: ['downhill'], sources: [{ type: 'skimap.org', id: '9' }, { type: 'openstreetmap', id }],
      places: codes.map((c) => ({ iso3166_1Alpha2: c, localized: { en: { region: `region ${c}`, locality: null } } })),
      statistics: { minElevation: 1000, maxElevation: 2000, lifts: { byType: { a: { count: 3 } } }, runs: { byActivity: { downhill: { byDifficulty: { easy: { count: 3 } } } } } },
    },
  })
  const rows = toResorts([feature('Avoriaz', ['CH', 'FR', 'FR']), feature('Torgon', ['FR', 'CH'], 'way/13', 46.3)], { countries: { torgon: 'CH' } })
  assert.deepEqual(rows.map((r) => [r[0], r[3], r[4]]), [['avoriaz-fr', 'FR', 'region FR'], ['torgon-ch', 'CH', 'region CH']])
  const twins = toResorts([feature('Les Rousses', ['FR'], 'way/12'), feature('Les Rousses', ['FR'], 'relation/7', 47)])
  assert.deepEqual(twins.map((r) => r[0]), ['les-rousses-fr-r7', 'les-rousses-fr-w12'], 'two of a name keep their own number')
  assert.equal(toResorts([feature('Buscat', ['RO']), feature('Buscat', ['RO'], 'way/13', 46.02)]).length, 1, 'one resort drawn twice')
})

test('Europe lists the smallest hill, the rest of the world the resorts people travel to', () => {
  const hill = (over = {}, codes = ['PL'], lon = 20) => toResorts([{
    geometry: { type: 'Point', coordinates: [lon, 50] },
    properties: {
      name: 'Hill', status: 'operating', activities: ['downhill'], sources: [{ type: 'skimap.org', id: '9' }],
      places: codes.map((c) => ({ iso3166_1Alpha2: c, localized: { en: { region: 'x', locality: null } } })),
      statistics: { minElevation: 300, maxElevation: 340, lifts: { byType: { a: { count: 1 } } } }, ...over,
    },
  }]).length
  assert.equal(hill(), 1, 'one lift is enough')
  assert.equal(hill({}, ['US']), 0)
  assert.equal(hill({}, ['RU'], 40), 1, 'west of the Urals')
  assert.equal(hill({}, ['RU'], 90), 0)
  assert.equal(hill({ status: 'abandoned' }), 0)
  assert.equal(hill({ name: null }), 0, 'no name, and no village to take one from')
  assert.equal(hill({}, ['NL']), 0, 'every slope there is indoors')
  assert.equal(hill({ statistics: { minElevation: 300, maxElevation: 340 } }), 0, 'neither lift nor run on the map')
})

test('a small hill has one altitude', () => {
  assert.deepEqual(levelsOf({ base: 300, top: 340 }), ['middle'])
  assert.deepEqual(levelsOf(resort), ['base', 'middle', 'top'])
})

test('a slope with no name takes the nearest village, unless it is a part of a named resort', () => {
  const slope = (name, lat, lifts = 1) => ({
    geometry: { type: 'Point', coordinates: [13, lat] },
    properties: {
      name, status: 'operating', activities: ['downhill'], sources: [],
      places: [{ iso3166_1Alpha2: 'DE', localized: { en: { region: 'Bavaria', locality: null } } }],
      statistics: { minElevation: 500, maxElevation: 700, lifts: { byType: { a: { count: lifts } } } },
    },
  })
  const villages = [{ name: 'Grattersdorf', lat: 48.81, lon: 13.02, country: 'DE' }, { name: 'Abroad', lat: 48.82, lon: 13, country: 'CZ' }, { name: 'Far away', lat: 50, lon: 13, country: 'DE' }]
  const ids = (...slopes) => toResorts(slopes, {}, villages).map((r) => r[0])
  assert.deepEqual(ids(slope(null, 48.82)), ['grattersdorf-de'])
  assert.deepEqual(ids(slope(null, 48.82), slope('Geisskopf', 48.83)), ['geisskopf-de'])
  assert.deepEqual(ids(slope(null, 48.82), slope('Grattersdorf', 48.9)), ['grattersdorf-de', 'grattersdorf-de-4882-1300'], 'the resort that owns the name keeps its address')
  assert.deepEqual(ids(slope(null, 45)), [], 'no village around')
  assert.equal(toResorts([slope('Geisskopf', 48.83)], {}, villages)[0][9], 'Abroad, Grattersdorf', 'found by its village too')
})

test('names in other alphabets are spelled in Latin letters', () => {
  assert.equal(latin('Буковель', 'UA'), 'Bukovel')
  assert.equal(latin('Попова шапка', 'MK'), 'Popova šapka')
  assert.equal(latin('Καϊμακτσαλάν'), 'Kaimaktsalan')
  assert.equal(fold('Białka Røldal Sarıkamış'), 'bialka roldal sarikamis')
  assert.equal(search(list, 'Попова шапка')[0].country, 'MK')
  assert.equal(search(list, 'bialka')[0].country, 'PL')
})

test('an address still leads to its resort when a number was added or removed', () => {
  const some = [{ id: 'geilo-no', base: 1, top: 2 }, { id: 'kupres-ba-r1', base: 1, top: 2 }, { id: 'kupres-ba-r2', base: 1, top: 9 }]
  assert.equal(byAddress(some, 'geilo-no-w12').id, 'geilo-no')
  assert.equal(byAddress(some, 'kupres-ba').id, 'kupres-ba-r2', 'the largest')
  assert.equal(byAddress(some, 'nowhere-xx'), undefined)
})

test('a small hill only takes a station of its own altitude', () => {
  const hill = { ...resort, base: 600, top: 660 }
  const pick = (elevation) => speaksFor(nearby([station({ elevation })], hill, now), hill, 'middle')
  assert.equal(pick(700)?.depth, 20)
  assert.equal(pick(900), null)
})
