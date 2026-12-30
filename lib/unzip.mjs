import { inflateRawSync } from 'node:zlib'

// The first file of a zip archive, as text. Enough for open data services, which wrap one file.
export function unzipFirst(archive) {
  const zip = Buffer.from(archive)
  const directory = zip.indexOf('PK\x01\x02', zip.length - 65_600 < 0 ? 0 : zip.length - 65_600, 'latin1')
  if (zip.readUInt32LE(0) !== 0x04034b50 || directory < 0) throw new Error('not a zip archive')
  const size = zip.readUInt32LE(directory + 20) // the local header may leave it at 0
  const start = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28)
  const data = zip.subarray(start, start + size)
  return (zip.readUInt16LE(8) === 0 ? data : inflateRawSync(data)).toString('utf8')
}
