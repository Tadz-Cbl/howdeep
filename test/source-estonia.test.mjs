import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/estonia.mjs'

test('Estonia: the last day of each station, joined to its position', () => {
  const stations = parse(
    [{ jaam_kood: 'AJKUUS01', jaam_nimi: 'Kuusiku', laiuskraad: 58.97, pikkuskraad: 24.73, korgus_merepinnast_m: 46 }],
    [{ jaam_kood: 'AJKUUS01', aasta: 2026, kuu: 12, paev: 29, vaartus: 0.0 },
      { jaam_kood: 'AJKUUS01', aasta: 2026, kuu: 12, paev: 28, vaartus: 3 },
      { jaam_kood: 'UNKNOWN', aasta: 2026, kuu: 12, paev: 29, vaartus: 1 }])
  assert.deepEqual(stations.map((s) => [s.name, s.depth, s.at, s.elevation]), [['Kuusiku', 0, '2026-12-29T06:00:00Z', 46]])
})
