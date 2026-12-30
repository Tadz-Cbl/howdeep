import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/sweden.mjs'

test('Sweden: metres become cm, the last day of each station that has one', () => {
  const stations = parse(
    [{ id: 188790, name: 'Abisko Aut', height: 392.235, latitude: 68.3538, longitude: 18.8164 }],
    [{ station: { key: '188790' }, value: [{ date: 1798610400000, value: '0.18', quality: 'G' }] },
      { station: { key: '188790' }, value: [] }])
  assert.deepEqual(stations, [{ name: 'Abisko Aut', lat: 68.3538, lon: 18.8164, elevation: 392.235, depth: 18, fresh: null, at: '2026-12-30T06:00:00.000Z' }])
})
