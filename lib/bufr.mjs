// Reads BUFR (WMO code FM 94), the binary form of the weather reports, as far as reports from
// land stations need. A message carries its own layout, a list of descriptors "FXXYYY":
//   0XXYYY  one value, whose width in bits is in WIDTHS
//   1XXYYY  the XX descriptors that follow come YYY times; 000: the next value says how many
//   3XXYYY  a sequence, spelled out in SEQUENCES
//   2XXYYY  changes how the values that follow are written. European reports have none.
// Whatever is not in these tables makes the whole message unreadable: one wrong width would
// shift everything after it. Tables: https://github.com/wmo-im/BUFR4 (MIT), those of 2026.

import { isUtf8 } from 'node:buffer'

// By class XX, "YYY:bits". Anything wider than 32 bits is text.
const WIDTHS = `
01 1:7 2:10 15:160 23:9 101:10 102:30 125:4 126:16 127:16 128:128
02 1:2 2:4 4:4 38:4 175:4 176:4 177:4 178:4 179:4 180:4 181:21 182:4 183:4 184:4 185:4 186:30 187:18 188:21 189:12
04 1:12 2:4 3:6 4:5 5:6 15:12 24:12 25:12
05 1:25 21:16
06 1:26
07 4:14 21:15 30:17 31:17 32:16 33:12 61:14 63:20
08 2:6 10:5 21:5 23:6
10 4:14 9:17 51:14 61:10 62:11 63:4
11 1:9 2:12 16:9 17:9 41:12 42:12 43:9
12 49:6 101:16 103:16 111:16 112:16 113:16 120:16 130:16
13 3:7 11:14 12:12 13:16 19:14 20:14 23:14 33:10 58:7 59:7 155:16
14 2:17 4:17 16:15 28:20 29:20 30:20 31:11
20 1:13 3:9 4:5 5:5 10:7 11:4 12:6 13:11 14:11 17:4 21:30 22:4 23:18 24:3 25:21 26:4 27:9 31:7 32:3 33:4 34:5 35:4 36:5 37:5 38:12 40:4 54:9 58:13 62:5 63:10 66:8 67:9 90:4
22 1:9 2:9 3:9 11:6 12:6 13:6 21:10 22:10 23:10 43:15 61:4
26 20:11
31 0:1 1:8 2:16
33 5:30 6:3 41:2`

const SEQUENCES = `
301004 001001 001002 001015 002001
301011 004001 004002 004003
301012 004004 004005
301021 005001 006001
301089 001101 001102
301090 301004 301011 301012 301021 007030 007031
301091 002180 002181 002182 002183 002184 002179 002186 002187 002188 002189
301150 001125 001126 001127 001128
302001 010004 010051 010061 010063
302004 020010 008002 020011 020013 020012 020012 020012
302005 008002 020011 020012 020013
302021 022001 022011 022021
302022 022002 022012 022022
302023 022003 022013 022023
302031 302001 010062 007004 010009
302032 007032 012101 012103 013003
302033 007032 020001
302034 007032 013023
302035 302032 302033 302034 007032 302004 101000 031001 302005
302036 105000 031001 008002 020011 020012 020014 020017
302037 020062 013013 012113
302038 020003 004024 020004 020005
302039 004024 014031
302040 007032 102002 004024 013011
302041 007032 004024 004024 012111 004024 004024 012112
302042 007032 002002 008021 004025 011001 011002 008021 103002 004025 011043 011041
302043 302038 101002 302039 302040 302041 302042 007032
302044 004024 002004 013033
302045 004024 014002 014004 014016 014028 014029 014030
302046 004024 004024 012049
302047 102003 008002 020054
302048 005021 007021 020012 005021 007021
302055 020031 020032 020033 020034 020035 020036 020037 020038
302056 002038 007063 022043 007063
302066 020023 020024 020027 020054 020023 020027 020054 020025 020026 020027 020040 020066 020027 020021 020067 020027
302069 007032 007033 033041 020001
302072 007032 007033 012101 012103 013003
302076 020021 020022 026020 020023 020024 020025 020026
302077 007032 007033 004025 012111 012112 007032 004025 012112
302078 002176 020062 002177 013013
302083 004025 008023 010004 011001 011002 012101 013003 008023
302084 302031 302072 103000 031000 101005 307063 007061 101000 031000 302069 007032 007033 105000 031000 020031 020032 002038 022043 302021 101000 031000 302078 012113 101000 031000 302004 105000 031001 008002 020011 020012 033041 020013 302036 101000 031000 302047 008002 101000 031000 302048
302085 105000 031000 020003 103002 004024 020004 020005 101000 031000 302175 102000 031000 004025 302076 102000 031000 004025 013059 007032 007033 008021 004025 011001 011002 008021 103003 004025 011043 011041 004025 011016 011017 302077 007033 302041 106000 031000 007032 002175 002178 102005 004024 013011 007032 103000 031000 002185 101002 302044 102000 031000 101002 302039 102000 031000 101002 302045 101000 031000 302046 101000 031000 302083
302175 008021 004025 013155 013058 008021
307063 007061 012130
307079 301090 302031 302035 302036 101000 031000 302047 008002 101000 031000 302048 302037 102000 031000 022061 020058 101000 031000 302056 101000 031000 302055 302043 302044 101000 031001 302045 101000 031000 302046
307080 301090 302031 302035 302036 302047 008002 302048 302037 302043 302044 101002 302045 302046
307086 301090 302031 302035 302036 008002 302037 302066 302043 302044 101002 302045
307096 301090 301089 008010 301091 302084 302085 033005 033006`

const rows = (table) => table.trim().split('\n').map((line) => line.split(' '))
const widths = new Map(rows(WIDTHS).flatMap(([x, ...cells]) => cells.map((cell) => {
  const [y, bits] = cell.split(':')
  return [`0${x}${y.padStart(3, '0')}`, Number(bits)]
})))
// Radiation took less room before version 14 of the tables. Older than 13: never met, not checked.
const widths13 = new Map([...widths, ['014002', 12], ['014004', 12], ['014028', 16], ['014029', 16], ['014030', 16]])
const sequences = new Map(rows(SEQUENCES).map(([name, ...list]) => [name, list]))

// The messages of a file, whatever stands between them.
export function* messages(file) {
  for (let i = file.indexOf('BUFR'); i >= 0; i = file.indexOf('BUFR', i)) {
    const end = i + file.readUIntBE(i + 4, 3)
    const whole = file.toString('latin1', end - 4, end) === '7777'
    if (whole) yield file.subarray(i, end)
    i = whole ? end : i + 4
  }
}

// What `wanted` descriptors say in each report of a message: [{ '013013': 129, … }], text or whole
// numbers as they are written, before scale and reference; null when missing. Of a value that
// comes several times, the first stays. Throws when the message cannot be read with certainty.
export function decode(message, wanted) {
  const edition = message[7]
  if (edition !== 3 && edition !== 4) throw new Error(`edition ${edition}`)
  const version = message[edition === 4 ? 21 : 18]
  if (version < 13) throw new Error(`tables of version ${version}`)
  const bitsOf = version === 13 ? widths13 : widths
  const first = 8 + message.readUIntBE(8, 3)
  const hasSecond = message[8 + (edition === 4 ? 9 : 7)] & 0x80
  const third = first + (hasSecond ? message.readUIntBE(first, 3) : 0)
  const fourth = third + message.readUIntBE(third, 3)
  const count = message.readUInt16BE(third + 4)
  const compressed = message[third + 6] & 0x40
  const layout = []
  for (let i = third + 7; i + 1 < fourth; i += 2) {
    const [f, x, y] = [message[i] >> 6, message[i] & 0x3f, message[i + 1]]
    layout.push(`${f}${String(x).padStart(2, '0')}${String(y).padStart(3, '0')}`)
  }

  const end = 8 * (fourth + message.readUIntBE(fourth, 3))
  let at = 8 * (fourth + 4)
  const skip = (bits) => { if ((at += bits) > end) throw new Error('the data ends too soon') }
  const read = (bits) => {
    let value = 0
    for (let left = bits, from = at; left > 0;) {
      const take = Math.min(left, 8 - from % 8)
      value = value * 2 ** take + ((message[from >> 3] >> (8 - from % 8 - take)) & (2 ** take - 1))
      from += take
      left -= take
    }
    skip(bits)
    return value
  }
  const readText = (bits) => Buffer.from(Array.from({ length: bits / 8 }, () => read(8)))
  const orMissing = (value, bits) => (value === 2 ** bits - 1 ? null : value)
  const textOrMissing = (value) => {
    if (value.every((byte) => byte === 0xff)) return null
    // Plain letters by the rule. In fact also accents, in one alphabet or the other.
    return value.toString(isUtf8(value) ? 'utf8' : 'latin1').replaceAll('\0', ' ').trim() || null
  }

  // One value, or one per report when they are compressed: the lowest, then what each one adds.
  const element = (name, reports) => {
    const bits = bitsOf.get(name)
    if (!bits) throw new Error(`descriptor ${name}`)
    const keep = wanted.includes(name) && !(name in reports[0])
    if (!compressed) {
      if (!keep) return skip(bits)
      reports[0][name] = bits > 32 ? textOrMissing(readText(bits)) : orMissing(read(bits), bits)
      return
    }
    if (keep && bits > 32) {
      const shared = readText(bits), letters = read(6)
      for (const report of reports) report[name] = textOrMissing(letters ? readText(letters * 8) : shared)
      return
    }
    const lowest = keep ? orMissing(read(bits), bits) : skip(bits)
    const extra = read(6)
    if (!keep) return skip(extra * (bits > 32 ? 8 : 1) * reports.length)
    for (const report of reports) {
      const more = extra ? orMissing(read(extra), extra) : 0
      report[name] = lowest == null || more == null ? null : lowest + more
    }
  }
  const times = (name) => {
    if (!/^03100[012]$/.test(name)) throw new Error(`descriptor ${name} after a replication`)
    const value = read(bitsOf.get(name))
    if (compressed && read(6)) throw new Error('reports of unequal length, compressed')
    return value
  }
  const walk = (list, reports) => {
    for (let i = 0; i < list.length; i++) {
      const name = list[i]
      if (name[0] === '0') element(name, reports)
      else if (name[0] === '3' && sequences.has(name)) walk(sequences.get(name), reports)
      else if (name[0] === '1') {
        const delayed = name.endsWith('000')
        const turns = delayed ? times(list[++i]) : Number(name.slice(3))
        const group = list.slice(i + 1, i + 1 + Number(name.slice(1, 3)))
        for (let turn = 0; turn < turns; turn++) walk(group, reports)
        i += group.length
      } else throw new Error(`descriptor ${name}`)
    }
  }

  const reports = Array.from({ length: count }, () => ({}))
  if (compressed) walk(layout, reports)
  else for (const report of reports) walk(layout, [report])
  // Zeros fill the last bytes: more left than that, and the layout was not the right one.
  if (end - at >= 24) throw new Error(`${end - at} bits left`)
  return reports
}
