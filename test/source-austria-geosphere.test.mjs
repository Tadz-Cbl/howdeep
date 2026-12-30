import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, withoutCombined } from '../sources/austria-geosphere.mjs'

test('GeoSphere: the last day with a value, the observer before the gauge', () => {
  const station = { type: 'INDIVIDUAL', id: 15321, group_id: 82, name: 'Rudolfshütte', lat: 47.13492, lon: 12.62594, altitude: 2317 }
  assert.deepEqual(withoutCombined([{ ...station, type: 'COMBINED', id: 82, group_id: null }, station]), [station])
  const data = {
    timestamps: ['2026-12-29T00:00+00:00', '2026-12-30T00:00+00:00'],
    features: [{ properties: { station: 15321, parameters: { sh: { data: [null, null] }, sh_manu: { data: [179, 174] } } } }],
  }
  assert.deepEqual(parse([station], data),
    [{ name: 'Rudolfshütte', lat: 47.13492, lon: 12.62594, elevation: 2317, depth: 174, fresh: null, at: '2026-12-30' }])
  data.features[0].properties.parameters.sh_manu.data = [-1, null]
  assert.deepEqual(parse([station], data).map((s) => [s.depth, s.at]), [[0, '2026-12-29']])
})
