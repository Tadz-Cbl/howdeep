import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/slovakia.mjs'

test('Slovakia: mountain stations only, median of the readings', () => {
  const catalogue = { stationSearchResults: [
    { name: 'LOMNICKÝ ŠTÍT', wigosId: '0-20000-0-11930', latitude: 49.195278, longitude: 20.213056, elevation: 2635 },
    { name: 'DUDINCE', wigosId: '0-20000-0-11880', latitude: 48.169722, longitude: 18.876944, elevation: 139 }] }
  const file = (minuta, high) => ({ data: [
    { ind_kli: 11930, minuta, sneh_pokr: high },
    { ind_kli: 11930, minuta: '2026-12-30T00:00:00', sneh_pokr: null },
    { ind_kli: 11880, minuta, sneh_pokr: 123.5 }] })
  const stations = parse(catalogue, [file('2026-12-30T06:00:00', 74.8), file('2026-12-30T09:00:00', 229), file('2026-12-30T12:00:00', 74.4)])
  assert.deepEqual(stations, [{ name: 'Lomnický Štít', lat: 49.195278, lon: 20.213056, elevation: 2635, depth: 74.8, fresh: null, at: '2026-12-30T12:00:00Z' }])
})
