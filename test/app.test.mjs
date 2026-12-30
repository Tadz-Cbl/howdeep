import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { makeFormat, search, stake } from '../lib/format.js'
import { deepest, distanceKm, flatten, nearby, speaksFor } from '../lib/stations.js'
import { address, nextSnow, read, sky } from '../lib/weather.js'

const now = Date.parse('2026-12-30T12:00Z')
const resort = { id: 'r', name: 'Resort', lat: 42.57, lon: 2.05, base: 1600, top: 2400 }
const station = (over) => ({ name: 'S', lat: 42.57, lon: 2.06, elevation: 2000, depth: 20, fresh: null, at: '2026-12-29', ...over })

test('distance: Paris to Lyon, about 392 km', () => {
  assert.ok(Math.abs(distanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 }) - 392) < 3)
})

test('a station speaks only when close, at a similar altitude and recent', () => {
  const pick = (over) => speaksFor(nearby([station(over)], resort, now), 2000)
  assert.equal(pick({})?.depth, 20)
  assert.equal(pick({ lat: 42.75 }), null, '20 km away')
  assert.equal(pick({ elevation: 2450 }), null, '450 m higher')
  assert.equal(pick({ at: '2026-12-20' }), null, 'ten days old')
  assert.equal(pick({ depth: 0 })?.depth, 0, 'bare ground is a measurement too')
})

test('between two stations, the closest in altitude and distance wins', () => {
  const list = nearby([station({ name: 'low', elevation: 1700 }), station({ name: 'level', elevation: 2050 })], resort, now)
  assert.equal(speaksFor(list, 2000).name, 'level')
  assert.deepEqual(list.map((s) => s.name), ['level', 'low'], 'listed from the highest')
})

test('deepest: a resort appears once, with a station on its own slopes', () => {
  const stations = flatten({ sources: [{ id: 'x', stations: [station({ depth: 90, elevation: 2900 }), station({ depth: 50 }), station({ depth: 40 })] }] })
  assert.deepEqual(deepest([resort], stations, now).map((x) => x.station.depth), [50])
})

const answer = (date, over = {}) => {
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(date) + i * 864e5).toISOString().slice(0, 10))
  const hours = days.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`))
  const fill = (v) => days.map(() => v)
  return {
    utc_offset_seconds: 3600,
    hourly: { time: hours, snowfall: hours.map(() => 0.1), snow_depth: hours.map((_, i) => i / 100) },
    daily: { time: days, snowfall_sum: fill(2.4), rain_sum: fill(0), temperature_2m_min: fill(-8), temperature_2m_max: fill(-1), weather_code: fill(73), ...over },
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
  const snow = [5, 0.4, 0, 3, 8, 0, 0]
  assert.equal(nextSnow(read(answer('2026-12-30', { snowfall_sum: snow }), now).days).date, '2027-01-02')
})

test('sky: snow and rain before the clouds', () => {
  assert.equal(sky({ snow: 3, rain: 4, code: 3 }), 'snow')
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
    assert.ok(r.name && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180 && r.top - r.base >= 99 && r.top < 6000, r.id)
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
    ['st lary', 'saint-lary-fr'], ['alpe d huez', 'alpe-d-huez-grand-domaine-fr'], ['luchon', 'superbagneres-fr']]) {
    assert.ok(search(list, query).slice(0, 3).some((r) => r.id === id), query)
  }
})
