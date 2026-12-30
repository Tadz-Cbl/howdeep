// Reads every source and writes data/measurements.json:  npm run measure
// When a source is down, its last published values are kept, with their own dates:
// the site stops using a value by itself once it is too old.
import { writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { gunzip as unzip } from 'node:zlib'
import sources from '../sources/index.mjs'
import { clean, withoutRepeats } from '../lib/clean-measurements.mjs'

const PUBLISHED = process.env.PUBLISHED_MEASUREMENTS // address of the file already online

async function get(url) {
  let last
  for (const wait of [0, 2000, 6000]) {
    await new Promise((r) => setTimeout(r, wait))
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'howdeep' } })
      if (!response.ok) throw new Error(`${response.status}`)
      return response
    } catch (error) { last = error }
  }
  throw new Error(`${url}: ${last.message}`)
}
const tools = {
  json: async (url) => (await get(url)).json(),
  text: async (url) => (await get(url)).text(),
  gunzip: async (url) => (await promisify(unzip)(Buffer.from(await (await get(url)).arrayBuffer()))).toString('utf8'),
  daysAgo: (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10),
}

const previous = PUBLISHED ? await tools.json(PUBLISHED).catch(() => null) : null
let failed = 0

const read = await Promise.all(sources.map(async (source) => {
  const { id, country, name, url, license } = source
  try {
    const { good, refused } = clean(await source.read(tools))
    if (!good.length) throw new Error('no usable station')
    console.log(`${name}: ${good.length} stations${refused.length ? `, ${refused.length} refused` : ''}`)
    for (const line of refused.slice(0, 5)) console.log(`  ${line}`)
    return { id, country, name, url, license, stations: good }
  } catch (error) {
    failed++
    const old = previous?.sources.find((s) => s.id === id)
    console.error(`${name}: FAILED, ${error.message}${old ? ', last published values kept' : ''}`)
    return old ?? { id, country, name, url, license, stations: [] }
  }
}))

const results = withoutRepeats(read, new Set(sources.filter((s) => s.fallback).map((s) => s.id)))
const all = results.flatMap((r) => r.stations)
console.log(`${all.length} stations in all`)

await writeFile(
  new URL('../data/measurements.json', import.meta.url),
  JSON.stringify({ generated: new Date().toISOString(), sources: results }),
)
if (failed === sources.length) process.exit(1)
