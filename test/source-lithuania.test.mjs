import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/lithuania.mjs'

test('Lithuania: the last hour with a depth, altitude from the nearest registered station', () => {
  const station = { code: 'vilniaus-ams', name: 'Vilniaus AMS', coordinates: { latitude: 54.625992, longitude: 25.107064 } }
  const observations = [{ observationTimeUtc: '2026-12-29 16:00:00', snowDepth: 0 }, { observationTimeUtc: '2026-12-29 17:00:00', snowDepth: null }]
  const stations = parse([{ station, observations }], [{ latitude: 54.626, longitude: 25.107, elevation: 162.1 }])
  assert.deepEqual(stations.map((s) => [s.name, s.depth, s.elevation, s.at]), [['Vilniaus', 0, 162.1, '2026-12-29T16:00:00Z']])
  assert.deepEqual(parse([{ station, observations }], []), [])
})
