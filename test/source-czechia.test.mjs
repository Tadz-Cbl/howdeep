import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/czechia.mjs'

test('Czechia: latest good value, empty values are not zero', () => {
  const rows = [
    ['0-203-0-11640', 'SCEa', '2026-12-30T14:40:00Z', 90, '', 5],
    ['0-203-0-11640', 'SCEa', '2026-12-30T14:50:00Z', 89, '', 5],
    ['0-203-0-11640', 'T', '2026-12-30T14:50:00Z', -1.2, '', 0],
    ['0-203-0-10501066001', 'SCEa', '2026-12-30T14:50:00Z', '', '', 4]]
  const stations = parse(
    [['0-203-0-11640', 'H1', 'Labská bouda', 15.5447, 50.7689, 1320], ['0-203-0-10501066001', 'P1', 'Příchovice', 15.36, 50.74, 830]],
    [{ data: { data: { values: rows } } }])
  assert.deepEqual(stations, [{ name: 'Labská bouda', lat: 50.7689, lon: 15.5447, elevation: 1320, depth: 89, fresh: null, at: '2026-12-30T14:50:00Z' }])
})
