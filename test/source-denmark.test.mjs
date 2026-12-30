import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/denmark.mjs'

test('Denmark: the latest morning of each Danish station', () => {
  const geometry = { type: 'Point', coordinates: [11.3284, 55.2465] }
  const stations = parse(
    [{ geometry, properties: { country: 'DNK', name: 'Tystofte', stationId: '29440', stationHeight: 12.0 } }],
    [{ properties: { value: 0.0, observed: '2026-12-30T07:00:00Z', stationId: '29440' } },
      { properties: { value: 2.0, observed: '2026-12-29T07:00:00Z', stationId: '29440' } },
      { properties: { value: 5.0, observed: '2026-12-30T07:00:00Z', stationId: '04250' } }])
  assert.deepEqual(stations, [{ name: 'Tystofte', lat: 55.2465, lon: 11.3284, elevation: 12, depth: 0, fresh: null, at: '2026-12-30T07:00:00Z' }])
})
