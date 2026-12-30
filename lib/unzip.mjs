import { inflateRawSync } from 'node:zlib'

// One file of a zip archive held in memory: the first whose name starts with `prefix`.
export function unzip(archive, prefix = '') {
  const zip = Buffer.from(archive)
  const end = zip.lastIndexOf('PK\x05\x06', zip.length, 'latin1')
  if (end < 0) throw new Error('not a zip archive')
  let entry = zip.readUInt32LE(end + 16)
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const size = zip.readUInt32LE(entry + 20), nameLength = zip.readUInt16LE(entry + 28)
    const local = zip.readUInt32LE(entry + 42)
    if (zip.toString('latin1', entry + 46, entry + 46 + nameLength).startsWith(prefix)) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
      const data = zip.subarray(start, start + size)
      return zip.readUInt16LE(entry + 10) === 8 ? inflateRawSync(data) : data
    }
    entry += 46 + nameLength + zip.readUInt16LE(entry + 30) + zip.readUInt16LE(entry + 32)
  }
  throw new Error(`no ${prefix} file in the zip archive`)
}
