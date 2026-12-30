import test from 'node:test'
import assert from 'node:assert/strict'
import { decode, messages } from '../lib/bufr.mjs'

// Two real messages of 30 December 2026, passed on by DWD. The values expected are those that
// ecCodes, the reader of ECMWF, gives for the same bytes.
// Norway: one report, not compressed, with parts repeated a number of times said in the data.
const FOKSTUGU = Buffer.from(
  'QlVGUgAAuQQAABYAAFgAAAEAAAIAHwAH6gweBgAAAAANAAABgMdPBBkLKgAAigACdyMnpamqKqOqkBAQEBAQEBAQEBAQL9WPGAdA2hJBp9g1ohrWRJU2U9z/' +
  '//////gGQz07MSR///OEADIAA///LHQI0jBYAAPzgAS//8AJ/oQv///////AGR/QABf/AAQDIf0gAaL9/SABmwQPogT+x9Ad++J/wLmmP+B9//////+AGmAL' +
  'QDc3Nzc=', 'base64')
// Crimea, sent by Moscow: four reports, compressed, with the narrower fields of tables version 13.
const CRIMEA = Buffer.from(
  'QlVGUgABwAQAABYAAAQAAAAAAAIADQAH6gweBgAAAAAJAAAEwMdQAAGVAEIHODgCzuUAAAAAAAAAAAAAAAAAAAAAAAAAABiG0N7k3N7a3uTm1sqm0trMyuTe' +
  '4N7YQECWyuTG0EBAQEBAQECC0lqgyujk0kBAQECA/UBgDwBgAAGaXUiOavm8xWC8AAAokjdJgAAD1kVpPZCTwEAQ4AAGrgYa20CAIcAADVwMNbaRPpdW5H0l' +
  'ABPwCLwfAAcYxBAP/wP/8D//4ABkANOaVuD/OsADSllVRJ0EAB/AAMgAMgYyBRQAASwAZAH/+B//4DwYCiOMcAgwHQqjRgRgQh5oKCOpgUMBkAAAAAAH4H/A' +
  '/A/4H4H/A/A//8D//gfgf/+B//wJA8ABwPf/+ACifl8gADH+gBCRAMISIAH/wP/gP0Af/AAMgB/QAAAEHwt/8D//AAMgB/QCAAD//wH9AIAAGlVKmx1ocAAD' +
  '6AIAEA/sAvh8gC1uAUHKFAEb4D+wPf8AIwHmmAe/4AUAPf/+B/+B4H/gf/gf/gf/gf/8D//wP//A//8D/8D/8D/8D//gf/+B//4H//gf/gf/gfgANzc3Nw==', 'base64')

const WANTED = ['001001', '001002', '004003', '004004', '013013']
const read = (message) => decode(message, WANTED).map((report) => WANTED.map((name) => report[name]))

test('BUFR: a report alone, and reports compressed together', () => {
  assert.deepEqual(read(FOKSTUGU), [[1, 238, 30, 6, 18]]) // 18 is 16 cm: the depth is written from -2
  assert.deepEqual(read(CRIMEA), [[33, 924, 30, 6, null], [33, 946, 30, 6, null], [33, 983, 30, 6, null], [33, 998, 30, 6, 14]])
})

test('BUFR: the messages are found between the lines of the bulletins, a broken one is passed over', () => {
  const broken = Buffer.from(FOKSTUGU)
  broken.writeUIntBE(9000, 4, 3) // says it is longer than it is
  const file = Buffer.concat([Buffer.from('ISMD01 ENMI 300600\r\r\n'), broken, Buffer.from('\r\r\n'), FOKSTUGU, Buffer.from('ISMD01 RUMS'), CRIMEA])
  assert.deepEqual([...messages(file)].map((m) => m.length), [FOKSTUGU.length, CRIMEA.length])
})

test('BUFR: what cannot be read with certainty is refused, never guessed', () => {
  const changed = (message, at, byte) => { const copy = Buffer.from(message); copy[at] = byte; return copy }
  const layout = 8 + CRIMEA.readUIntBE(8, 3) + 7 // where the descriptors start, here only 307080
  assert.throws(() => read(changed(CRIMEA, layout + 1, 81)), /descriptor 307081/)
  assert.throws(() => read(changed(CRIMEA, layout, 0x80 | 3)), /descriptor 203080/)
  assert.throws(() => read(changed(CRIMEA, 21, 12)), /version 12/)
  assert.throws(() => read(changed(CRIMEA, 7, 2)), /edition 2/)
  assert.throws(() => read(changed(CRIMEA, 21, 31))) // the fields of other tables do not fill the message
  assert.throws(() => read(changed(FOKSTUGU, layout + 1, 80)))
})
