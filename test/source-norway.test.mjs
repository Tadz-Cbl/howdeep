import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/norway.mjs'

const coverage = (id, t, values) => ({
  'metocean:wigosId': id,
  domain: { axes: { x: { values: [6.6498] }, y: { values: [58.2839873] }, t: { values: t } } },
  ranges: { 'surface_snow_thickness:0.0:point:PT0S': { values } },
})

test('Norway: last readable value, -1 is no snow, missing codes and other countries left out', () => {
  const day = ['2026-12-30T06:00:00Z', '2026-12-30T12:00:00Z']
  const stations = parse({ coverages: [
    coverage('0-578-0-42650', day, [-1, -32767]),
    coverage('0-20000-0-01436', day, [38, 4.2]),
    coverage('0-20000-0-01400', day, [-3, -32766]),
    coverage('0-246-0-100908', day, [12, 12]),
  ] })
  assert.deepEqual(stations.map((s) => [s.id, s.depth, s.at]), [['0-578-0-42650', 0, day[0]], ['0-20000-0-01436', 4.2, day[1]]])
})
