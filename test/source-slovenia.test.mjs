import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/slovenia.mjs'

const station = (name, lat, lon, altitude, snow) => `<metData><domain_longTitle>${name}</domain_longTitle><domain_lat>${lat}</domain_lat><domain_lon>${lon}</domain_lon><domain_altitude>${altitude}</domain_altitude><valid_UTC>30.12.2026 15:20 UTC</valid_UTC>${snow}</metData>`

test('ARSO: stations without a value are left out', () => {
  const stations = parse(station('Kanin', 46.3581, 13.4744, 2260, '<snow>149</snow>') + station('Celje', 46.2366, 15.2259, 244, '<snow/>'))
  assert.deepEqual(stations, [{ name: 'Kanin', lat: 46.3581, lon: 13.4744, elevation: 2260, depth: 149, fresh: null, at: '2026-12-30T15:20:00Z' }])
})
