import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/iceland.mjs'

test('Iceland: the last depth, "no snow" code counts as 0, other codes without depth do not', () => {
  const stations = parse(
    [{ station: 1, name: 'Reykjavík', lat: 64.1289, lon: -21.9082, ele: 60.2 }, { station: 422, name: 'Akureyri', lat: 65.6856, lon: -18.1002, ele: 23 }],
    [{ station: 1, time: '2026-12-28T09:00:00', snd: null, snc: 0 },
      { station: 1, time: '2026-12-30T09:00:00', snd: 5, snc: 3 },
      { station: 422, time: '2026-12-29T09:00:00', snd: null, snc: 10 }])
  assert.deepEqual(stations.map((s) => [s.name, s.depth, s.at]),
    [['Reykjavík', 5, '2026-12-30T09:00:00Z'], ['Akureyri', 0, '2026-12-29T09:00:00Z']])
})
