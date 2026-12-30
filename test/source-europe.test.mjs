import test from 'node:test'
import assert from 'node:assert/strict'
import { parseBulletins, parseCatalogue, parseRegister, parseTable } from '../sources/europe.mjs'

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

test('Europe: positions from the register of WMO, and from the catalogue of DWD in minutes of arc', () => {
  const station = (territory, number) => ({ name: 'LOMNICKÝ ŠTÍT', territory, latitude: 49.195278, longitude: 20.213056, elevation: 2635, wigosStationIdentifiers: [{ wigosStationIdentifier: `0-20000-0-${number}`, primary: true }] })
  const register = parseRegister({ stationSearchResults: [station('Slovakia', '11930'), station('Greenland', '04220')] })
  assert.deepEqual([...register], [['11930', { name: 'Lomnický Štít', lat: 49.195278, lon: 20.213056, elevation: 2635, country: 'SK' }]])

  const catalogue = parseCatalogue(`ID    ICAO NAME                 LAT    LON     ELEV
----- ---- -------------------- -----  ------- -----
01001 ENJA JAN MAYEN             70.56   -8.40    10
 Z914 ---- ZUGSPITZPLATT         47.24   10.59  2420
 Z917 ---- OSTERFELDER           47.26   11.04  1800
`)
  assert.deepEqual([...catalogue.keys()], ['Z914', 'Z917'])
  const { lat, lon, ...rest } = catalogue.get('Z914')
  assert.deepEqual(rest, { name: 'Zugspitzplatt', elevation: 2420, country: 'DE' })
  assert.ok(Math.abs(lat - 47.4) < 1e-9 && Math.abs(lon - (10 + 59 / 60)) < 1e-9)
})
