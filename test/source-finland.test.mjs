import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/finland.mjs'

const XML = `
<gml:Point gml:id="point-100908" srsName="http://www.opengis.net/def/crs/EPSG/0/4258" srsDimension="2">
  <gml:name>Parainen Utö</gml:name>
  <gml:pos>59.77909 21.37479 </gml:pos>
</gml:Point>
<gmlcov:positions>
  59.77909 21.37479  1798588800
  59.77909 21.37479  1798610400
</gmlcov:positions>
<gml:doubleOrNilReasonTupleList>
  -1.0
  NaN
</gml:doubleOrNilReasonTupleList>`

test('Finland: the last reading, -1 is bare ground, altitude from the WMO register', () => {
  const register = [{ name: 'NO POSITION' }, { latitude: 59.77909359, longitude: 21.37478754, elevation: 6 }]
  assert.deepEqual(parse(XML, register), [{ name: 'Parainen Utö', lat: 59.77909, lon: 21.37479, elevation: 6, depth: 0, fresh: null, at: '2026-12-30T00:00:00.000Z' }])
  assert.deepEqual(parse(XML, []), [])
})
