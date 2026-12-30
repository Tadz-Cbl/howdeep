import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../sources/croatia.mjs'

test('Croatia: depth and date from the XML, position from the catalogue', () => {
  const xml = `<visine_snijega>
<naslov>Visine snijega u Hrvatskoj 30.12.2026 u 07 h</naslov>
<grad>
<ime>Zavižan</ime>
<snijeg>  4</snijeg>
<novi_snijeg>-</novi_snijeg>
</grad>
</visine_snijega>`
  const catalogue = { stationSearchResults: [{ name: 'ZAVIZAN', wigosId: '0-20000-0-14324', latitude: 44.8147, longitude: 14.9753, elevation: 1594 }] }
  assert.deepEqual(parse(xml, catalogue), [{ name: 'Zavižan', lat: 44.8147, lon: 14.9753, elevation: 1594, depth: 4, fresh: null, at: '2026-12-30' }])
})
