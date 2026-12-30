import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, parseStations } from '../sources/italy-trentino.mjs'

const LIST = `<pointOfMeasureInfo>
    <code>T0372</code>
    <name>Peio (Crozzi Taviela)</name>
    <elevation>2960</elevation>
    <latitude>46.384176</latitude>
    <longitude>10.631957</longitude>
    <enddate />
  </pointOfMeasureInfo>
  <pointOfMeasureInfo>
    <code>T0154</code>
    <name>Ala (Convento)</name>
    <enddate>2005-06-22</enddate>
  </pointOfMeasureInfo>`
const DATA = `<snow_depth_list>
    <snow_depth UM="cm">
      <date>2026-12-29T00:00:00+01</date>
      <value>30</value>
    </snow_depth>
    <snow_depth UM="cm">
      <date>2026-12-29T00:15:00+01</date>
      <value>29</value>
    </snow_depth>
  </snow_depth_list>`

test('Meteotrentino: stations still open, the latest value', () => {
  const [station, ...others] = parseStations(LIST)
  assert.equal(others.length, 0)
  assert.deepEqual(parse(station, DATA), { name: 'Peio (Crozzi Taviela)', elevation: 2960, lat: 46.384176, lon: 10.631957, depth: 29, fresh: null, at: '2026-12-29T00:15:00+01:00' })
  assert.equal(parse(station, '<snow_depth_list />'), null)
})
