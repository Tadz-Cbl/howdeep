import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/latvia.mjs'

test('Latvia: the latest hour of each station, times in UTC', () => {
  const stations = parse(
    [{ STATION_ID: 'SIGULDA', NAME: 'Sigulda', GEOGR1: 24.8533, GEOGR2: 57.165, ELEVATION: 100.15 }],
    [{ STATION_ID: 'SIGULDA', DATETIME: '2026-12-30T15:00:00', VALUE: 0 },
      { STATION_ID: 'SIGULDA', DATETIME: '2026-12-30T14:00:00', VALUE: 1 }])
  assert.deepEqual(stations, [{ name: 'Sigulda', lat: 57.165, lon: 24.8533, elevation: 100.15, depth: 0, fresh: null, at: '2026-12-30T15:00:00Z' }])
})
