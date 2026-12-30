import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/italy-suedtirol.mjs'

test('Bolzano: only the snow sensors, with a date that can be read', () => {
  const stations = parse(
    { features: [{ properties: { SCODE: '00390SF', NAME_D: 'Graun Schöneben', ALT: 2040, LONG: 10.4979, LAT: 46.8064 } }] },
    [{ SCODE: '00390SF', TYPE: 'HS', UNIT: 'cm', DATE: '2026-12-30T16:10:00CET', VALUE: 64.3 },
      { SCODE: '00390SF', TYPE: 'LT', UNIT: '°C', DATE: '2026-12-30T16:10:00CET', VALUE: -2 }])
  assert.deepEqual(stations.map((s) => [s.name, s.elevation, s.depth, Date.parse(s.at)]),
    [['Graun Schöneben', 2040, 64.3, Date.parse('2026-12-30T15:10:00Z')]])
})
