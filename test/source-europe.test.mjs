import test from 'node:test'
import assert from 'node:assert/strict'
import { choose, countryOf, parseBulletins, parseCatalogue, parseList, parseMessages, parseTable } from '../sources/europe.mjs'

// Real reports of 30 December 2026, 6 h UTC.
const SLOVAKIA = `0000161600
214
SMSQ01 LZIB 300600
AAXX 30061
11813 02780 72406 10069 20010 39837 40187 56004 60002 85542
  333 20065 31006 60005 70000 85650 =
11900 05/70 /2403 10058 20016 39853 40190 55001 69912 333 003//
20050 3/003 4/997 5///2 60005 70001=
11916 11/01 93206 11067 21079 37937 48444 58001 69992 74973
  333 21072 3//// 44127 70017 89/00 91126 92980 93698 =
11933 01/15 82802 11025 21038 38638 48453 57002 69952 77172 887//
  333 21036 3/105 44022 60005 70017 827// 86702
  444 27//1 =
11958 NIL=
`

test('Europe: the snow group of the SYNOP reports, in cm', () => {
  assert.deepEqual(parseBulletins(SLOVAKIA, '202612300605'), [
    { id: '11900', depth: 0, at: '2026-12-30T06:00:00Z' }, // 997: less than half a centimetre
    { id: '11916', depth: 127, at: '2026-12-30T06:00:00Z' },
    { id: '11933', depth: 22, at: '2026-12-30T06:00:00Z' },
  ]) // 11813 says nothing of the snow: it is not a zero
})

const depths = (report) => parseBulletins(`AAXX 30061\n${report}=`, '202612300605').map((r) => r.depth)
test('Europe: codes that are not a depth are left out', () => {
  // Cherni Vrah: 999, could not be measured. Cluj: 000, not in the code table. The third is made up: 998, patches.
  assert.deepEqual(depths('15615 11988 12906 11096 21108 37124 47061 53007 60002 70300 80001 333 11088 21115 48999 55000 70004'), [])
  assert.deepEqual(depths('15120 05570 53101 10041 20024 39710 40215 57003 69912 7000/ 82570 333 10046 20008 31000 4/000 55300 10060 20000'), [])
  assert.deepEqual(depths('11976 02780 72406 10069 333 20065 41998 60005'), [])
  // Pian Rosa: past the groups 5, "4...." is something else.
  assert.deepEqual(depths('16052 16/// /9904 11055 21176 36649 47061 57009 60002 333 21063 3/106 4/066 55070 20824 55300 20010 555 21058 3//89 42202'), [66])
  assert.deepEqual(depths('16061 16/// /0201 10048 333 20046 3/002 55082 22181 40646 90710'), [])
  // Made up, the "=" is missing: the pressure of the next station (40215) is not 215 cm of snow.
  assert.deepEqual(depths('15260 05570 53101 10041 333 10046 15120 05570 53101 10041 20024 39710 40215 57003'), [])
})

test('Europe: a report of the 31st read on the 1st belongs to the year before', () => {
  const report = 'AAXX 31181\n11916 11/01 93206 11067 333 21072 3//// 44127 70017='
  assert.equal(parseBulletins(report, '202701010003')[0].at, '2026-12-31T18:00:00Z')
})

// Real tables, less their other columns.
const table = (id, rows) => `surface observations;Parameter description;depth_of_new_snow;total_snow_depth
${id};Unit;cm;cm
Datum;Uhrzeit (UTC);Neuschneehoehe;Schneehoehe
${rows}
`
test('Europe: the latest value of a table, dashes are not zeros', () => {
  assert.deepEqual(parseTable(table('16021', '30.12.26;08:00;---;---\n30.12.26;07:00;---;---\n30.12.26;06:00;---;80\n30.12.26;05:00;---;---')),
    { at: '2026-12-30T06:00:00Z', depth: 80 })
  assert.deepEqual(parseTable(table('10574', '30.12.26;14:00;---;7\n30.12.26;13:00;---;8')), { at: '2026-12-30T14:00:00Z', depth: 7 })
  assert.equal(parseTable(table('16021', '30.12.26;08:00;---;---')), null)
  assert.equal(parseTable('surface observations;Parameter description;present_weather\n1;Unit;CODE_TABLE\nDatum;Uhrzeit (UTC);x\n30.12.26;14:00;4'), null)
})

// Real lines of NOAA's list and of DWD's catalogue.
const LIST = `GHCN_ID,LATITUDE,LONGITUDE,ELEVATION,STATE,NAME,GSN,(US)HCN_(US)CRN,WMO_ID,ICAO,ISO_CODE
ACL000BARA9,17.591,-61.821,5.0,TX,BARBUDA,,,,,AG
BUM00015600,42.8333,23.6667,1692.0,,MOURGASH,,,15600,,BG
LOM00011916,48.9833,19.6,2007.0,,CHOPOK,,,11916,,SK
PLM00012650,49.2333,19.9833,1989.0,,KASPROWY WIERCH,,,12650,,PL
RIM00013378,43.2833,20.8,1713.0,,KOPAONIK,,,13378,,XX
`
test('Europe: the country is that of the closest station of the list', () => {
  const list = parseList(LIST)
  assert.deepEqual(list.map((s) => [s.id, s.country]), [['15600', 'BG'], ['11916', 'SK'], ['12650', 'PL'], ['13378', 'RS']])
  // Strbske Pleso is closer to Kasprowy Wierch, in Poland, than to Chopok, but its number is of block 11.
  const strbskePleso = { lat: 49.1178, lon: 20.0624 }
  assert.equal(countryOf('12933', strbskePleso, list), 'PL')
  assert.equal(countryOf('11933', strbskePleso, [...list, { id: '11938', country: 'SK', lat: 49.0, lon: 20.2 }]), 'SK')
  assert.equal(countryOf('01238', { lat: 62.1, lon: 9.3 }, list), null) // nobody near: not known, not read
})

test('Europe: the catalogue of DWD is in degrees and minutes', () => {
  const catalogue = parseCatalogue(`ID    ICAO NAME                 LAT    LON     ELEV
----- ---- -------------------- -----  ------- -----
01001 ENJA JAN MAYEN             70.56   -8.40    10
 Z914 ---- ZUGSPITZPLATT         47.24   10.59  2420
`)
  assert.deepEqual([...catalogue.keys()], ['01001', 'Z914'])
  const { lat, lon, ...rest } = catalogue.get('Z914')
  assert.deepEqual(rest, { name: 'ZUGSPITZPLATT', elevation: 2420 })
  assert.ok(Math.abs(lat - 47.4) < 1e-9 && Math.abs(lon - (10 + 59 / 60)) < 1e-9)
  assert.ok(Math.abs(catalogue.get('01001').lon + 8 + 40 / 60) < 1e-9)
})

// A real message: Fokstugu, Norway, 16 cm. Its depth is at bits that this finds and changes.
const FOKSTUGU = Buffer.from(
  'QlVGUgAAuQQAABYAAFgAAAEAAAIAHwAH6gweBgAAAAANAAABgMdPBBkLKgAAigACdyMnpamqKqOqkBAQEBAQEBAQEBAQL9WPGAdA2hJBp9g1ohrWRJU2U9z/' +
  '//////gGQz07MSR///OEADIAA///LHQI0jBYAAPzgAS//8AJ/oQv///////AGR/QABf/AAQDIf0gAaL9/SABmwQPogT+x9Ad++J/wLmmP+B9//////+AGmAL' +
  'QDc3Nzc=', 'base64')
const withDepth = (raw) => {
  const bits = [...FOKSTUGU].map((byte) => byte.toString(2).padStart(8, '0')).join('')
  const found = [...bits.matchAll(/(?=0000000000010010)/g)].map(({ index }) => {
    const changed = bits.slice(0, index) + raw.toString(2).padStart(16, '0') + bits.slice(index + 16)
    return parseMessages(Buffer.from(changed.match(/.{8}/g).map((byte) => parseInt(byte, 2))))
  })
  return found
}
test('Europe: the depth in BUFR, with its two codes', () => {
  const [{ place, ...report }] = parseMessages(FOKSTUGU)
  assert.deepEqual(report, { id: '01238', depth: 16, at: '2026-12-30T06:00:00Z', sender: '88 01' })
  assert.deepEqual([place.name, place.lat.toFixed(4), place.lon.toFixed(4), place.elevation], ['FOKSTUGU', '62.1133', '9.2862', 973])
  assert.ok(withDepth(1).some((r) => r[0]?.depth === 0 && r[0].id === '01238')) // -0.01 m: a trace
  assert.ok(withDepth(0).some((r) => r[0]?.depth === null && r[0].id === '01238')) // -0.02 m: patches
  assert.ok(withDepth(65535).some((r) => r[0]?.depth === null && r[0].id === '01238')) // missing
})

test('Europe: the text wins over BUFR, and a sender that confuses the units is not believed', () => {
  const at = (hour) => `2026-12-30T${hour}:00:00Z`
  const rome = (id, depth, hour = '06') => ({ id, depth, at: at(hour), sender: '80 16' })
  const other = (id, depth, hour = '06') => ({ id, depth, at: at(hour), sender: '89 14' })
  // Real values: 79.89 and 66.16 cm written as metres, then 0.41 cm, which passes for 41 cm.
  const italy = [rome('16021', 7989), rome('16052', 6616), rome('16168', 41), rome('16022', 24)]
  const depths = (text, binary) => Object.fromEntries([...choose(text, binary)].map(([id, r]) => [id, r.depth]))
  assert.deepEqual(depths([], italy), {})
  assert.deepEqual(depths([{ id: '16021', depth: 80, at: at('06') }, { id: '16168', depth: 0, at: at('00') }], italy), { 16021: 80, 16168: 0 })
  // Rome also sends for Albania, rightly.
  assert.deepEqual(depths([], [...italy, { id: '13610', depth: 3, at: at('06'), sender: '80 13' }]), { 13610: 3 })
  // One station out of order does not discredit its neighbours. A jump of over a metre in the day is refused.
  assert.deepEqual(depths([], [other('14001', 900), other('14002', 30), other('14003', 20, '00'), other('14003', 150), other('14004', 5, '00'), other('14004', 7)]),
    { 14002: 30, 14004: 7 })
  // A correction comes after, at the same hour.
  assert.deepEqual(depths([], [other('14002', 30), other('14002', 33)]), { 14002: 33 })
})
