import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/italy-lombardia.mjs'

test('Lombardia: the latest validated value, in CET', () => {
  const stations = parse(
    [{ idsensore: '9043', nomestazione: 'Monno', quota: '1720', lng: '10.31903308', lat: '46.24753122' },
      { idsensore: '9044', nomestazione: 'Silent', quota: '1000', lng: '10', lat: '46' }],
    [{ idsensore: '9043', data: '2026-12-30T12:40:00.000', valore: '31', stato: 'VA' },
      { idsensore: '9043', data: '2026-12-30T12:30:00.000', valore: '28', stato: 'VA' },
      { idsensore: '9044', data: '2026-12-30T12:40:00.000', valore: '-999', stato: 'NA' }])
  assert.deepEqual(stations, [{ name: 'Monno', lat: 46.24753122, lon: 10.31903308, elevation: 1720, depth: 31, fresh: null, at: '2026-12-30T12:40:00+01:00' }])
})
