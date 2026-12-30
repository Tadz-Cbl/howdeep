import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/austria-tirol.mjs'

test('Tirol: stations without a snow sensor are left out', () => {
  const stations = parse({ features: [
    { geometry: { coordinates: [11.3779335010812, 47.3063819943737, 1921] }, properties: { HS: 166.3, date: '2026-12-30T16:10:00+01:00', name: 'Seegrube' } },
    { geometry: { coordinates: [11.1109, 46.9772, 3160] }, properties: { date: '2026-12-30T16:20:00+01:00', name: 'Schaufeljoch' } },
  ] })
  assert.deepEqual(stations, [{ name: 'Seegrube', lat: 47.3063819943737, lon: 11.3779335010812, elevation: 1921, depth: 166.3, fresh: null, at: '2026-12-30T16:10:00+01:00' }])
})
