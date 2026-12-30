import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { unzip } from '../lib/unzip.mjs'
import { parse, parseStations } from '../sources/germany.mjs'

const LIST = `Stations_id von_datum bis_datum Stationshoehe geoBreite geoLaenge Stationsname Bundesland Abgabe
----------- --------- --------- ------------- --------- --------- ----------------------------------------- ---------- ------
05792 19000801 20261229           2956     47.4210   10.9848 Zugspitze                                Bayern                                   Frei
00343 19750101 20000630            310   50.5269     10.4956 Belrieth                                 Thüringen                                Frei`
const CSV = `STATIONS_ID;MESS_DATUM;QN_6;  RS; RSF;SH_TAG;NSH_TAG;eor
          6;20261228;    1;   6.4;   6;   12;   3;eor
          6;20261229;    1;   0.7;   6; -999;-999;eor
`

test('DWD: open stations, the last day with a depth', () => {
  const [station, ...others] = parseStations(LIST, '20261226')
  assert.equal(others.length, 0)
  assert.deepEqual(station, { id: '05792', name: 'Zugspitze', lat: 47.421, lon: 10.9848, elevation: 2956 })
  assert.deepEqual(parse(station, CSV), { name: 'Zugspitze', lat: 47.421, lon: 10.9848, elevation: 2956, depth: 12, fresh: 3, at: '2026-12-28' })
})

test('DWD: the data file is taken out of the zip', () => {
  const name = Buffer.from('produkt_nieder_tag.txt'), data = deflateRawSync(CSV)
  const local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(name.length, 26)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(8, 10)
  central.writeUInt32LE(data.length, 20)
  central.writeUInt16LE(name.length, 28)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(1, 10)
  end.writeUInt32LE(30 + name.length + data.length, 16)
  assert.equal(unzip(Buffer.concat([local, name, data, central, name, end]), 'produkt').toString('latin1'), CSV)
})
