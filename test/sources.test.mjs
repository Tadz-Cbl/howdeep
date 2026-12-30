import test from 'node:test'
import assert from 'node:assert/strict'
import sources from '../sources/index.mjs'
import { parse as france } from '../sources/france.mjs'
import { parse as switzerland } from '../sources/switzerland.mjs'
import { clean, together, withLastKnown } from '../lib/clean-measurements.mjs'

test('every source says what it is and under which licence', () => {
  assert.equal(new Set(sources.map((s) => s.id)).size, sources.length)
  for (const s of sources) {
    for (const field of ['id', 'name', 'url', 'license', 'licenseUrl']) assert.ok(s[field], `${s.id}: ${field}`)
    assert.match(s.country, /^[A-Z]{2}$/)
    assert.match(s.url + s.licenseUrl, /^https:.*https:/)
    assert.equal(typeof s.read, 'function')
  }
})

const HEAD = 'NUM_POSTE;NOM_USUEL;LAT;LON;ALTI;AAAAMMJJ;HNEIGEF;QHNEIGEF;NEIGETOTX;QNEIGETOTX;NEIGETOT06;QNEIGETOT06'
test('France: the last day with a value, at 6 h first, doubtful values left out', () => {
  const stations = france([HEAD,
    '66004401;ST PIERRE DELS FORCATS -S-;42.5;2.1;2354;20261227;0;1;9;1;8;1',
    '66004401;ST PIERRE DELS FORCATS -S-;42.5;2.1;2354;20261228;2;1;9;1;7;1',
    '66004401;ST PIERRE DELS FORCATS -S-;42.5;2.1;2354;20261229;;;;;;',
    '66004402;PUIGMAL-NIVOSE;42.4;2.1;2461;20261228;;;12;1;;',
    '66004403;TOO OLD;42.4;2.1;2461;20261101;;;12;1;12;1',
    '66004404;DOUBTFUL;42.4;2.1;2461;20261228;;;900;2;900;2',
    ''].join('\n'), '20261220')
  assert.deepEqual(stations, [
    { name: 'St Pierre dels Forcats', lat: 42.5, lon: 2.1, elevation: 2354, depth: 7, fresh: 2, at: '2026-12-28' },
    { name: 'Puigmal (Nivôse)', lat: 42.4, lon: 2.1, elevation: 2461, depth: 12, fresh: null, at: '2026-12-28' },
  ])
})

test('Switzerland: the latest value, wind stations left out', () => {
  const stations = switzerland(
    [{ code: 'A', label: 'Flat', lat: 46, lon: 9, elevation: 2000, type: 'SNOW_FLAT' },
      { code: 'B', label: 'Ridge', lat: 46, lon: 9, elevation: 3000, type: 'WIND' },
      { code: 'C', label: 'Plot', lat: 46, lon: 9, elevation: 1500 }],
    [{ station_code: 'A', measure_date: '2026-12-30T10:00:00Z', HS: 80 },
      { station_code: 'A', measure_date: '2026-12-30T11:00:00Z', HS: 79 },
      { station_code: 'A', measure_date: '2026-12-30T11:30:00Z', HS: null },
      { station_code: 'B', measure_date: '2026-12-30T11:00:00Z', HS: 5 },
      { station_code: 'C', measure_date: '2026-12-30T06:00:00Z', HS: 0, HN_1D: 0 }])
  assert.deepEqual(stations.map((s) => [s.name, s.depth, s.fresh]), [['Flat', 79, null], ['Plot', 0, 0]])
})

test('impossible values are refused, with the reason', () => {
  const now = Date.parse('2026-12-30T12:00Z')
  const ok = { name: 'A', lat: 45, lon: 6, elevation: 2000, depth: 50, fresh: null, at: '2026-12-30' }
  const { good, refused } = clean([ok, { ...ok, depth: -2 }, { ...ok, depth: 4000 }, { ...ok, depth: NaN }, { ...ok, lat: 0, lon: 0 },
    { ...ok, elevation: undefined }, { ...ok, at: '2026-12-10' }, { ...ok, at: '2027-02-01' }, { ...ok, at: 'soon' }], now)
  assert.deepEqual(good.map((s) => s.depth), [50, 0])
  assert.equal(refused.length, 7)
})

test('networks together: a place once, the wide network where nobody else is, no sensor against all its neighbours', () => {
  const s = (name, lat, elevation, depth = 80, at = '2026-12-30') => ({ name, lat, lon: 10, elevation, depth, at })
  const names = ({ results }) => results.map((r) => r.stations.map((x) => x.name))
  assert.deepEqual(names(together([
    { id: 'national', stations: [s('A', 47, 1500)] },
    { id: 'wide', stations: [s('A again', 47.01, 1510), s('higher', 47.01, 1700), s('elsewhere', 47.2, 1500)] },
  ], new Set(['wide']))), [['A'], ['higher', 'elsewhere']])
  assert.deepEqual(names(together([
    { id: 'one', stations: [s('yesterday', 47, 1500, 80, '2026-12-29')] },
    { id: 'two', stations: [s('today', 47.001, 1505)] },
  ])), [[], ['today']])
  const around = [1, 2, 3, 4].map((i) => s(`n${i}`, 47 + i / 50, 1500 + i * 20))
  assert.deepEqual(together([{ id: 'x', stations: [...around, s('ridge', 47, 1500, 2)] }]).odd, ['ridge, 1500 m: 2 cm, 80 around'])
  assert.deepEqual(together([{ id: 'x', stations: [...around, s('thin', 47, 1500, 20)] }]).odd, [], 'less snow is not wrong')
})

test('a station the network skipped keeps its last value for four days', () => {
  const now = Date.parse('2026-12-30T12:00:00Z')
  const s = (name, at) => ({ name, elevation: 1500, depth: 40, at })
  const kept = withLastKnown([s('here', '2026-12-30')], [s('here', '2026-12-29'), s('skipped', '2026-12-29'), s('gone', '2026-12-20')], now)
  assert.deepEqual(kept.map((x) => `${x.name} ${x.at}`), ['here 2026-12-30', 'skipped 2026-12-29'])
})
