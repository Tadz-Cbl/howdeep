import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/lithuania.mjs'

test('Lithuania: the last hour with a depth', () => {
  const station = { code: 'vilniaus-ams', name: 'Vilniaus AMS', coordinates: { latitude: 54.625992, longitude: 25.107064 } }
  const observations = [{ observationTimeUtc: '2026-12-29 16:00:00', snowDepth: 0 }, { observationTimeUtc: '2026-12-29 17:00:00', snowDepth: null }]
  assert.deepEqual(parse([{ station, observations }]).map((s) => [s.name, s.lat, s.depth, s.at]), [['Vilniaus', 54.625992, 0, '2026-12-29T16:00:00Z']])
  assert.deepEqual(parse([{ station, observations: [{ snowDepth: null }] }]), [])
})
