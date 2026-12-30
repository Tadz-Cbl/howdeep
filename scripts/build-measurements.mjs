// Reads every source and writes data/measurements.json:  npm run measure
// When a source is down, its last published values are kept, with their own dates:
// the site stops using a value by itself once it is too old.
import { writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'
import { gunzip as unzip } from 'node:zlib'
import sources from '../sources/index.mjs'
import { clean, together, withLastKnown } from '../lib/clean-measurements.mjs'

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
  bytes: async (url) => Buffer.from(await (await get(url)).arrayBuffer()),
  gunzip: async (url) => (await promisify(unzip)(Buffer.from(await (await get(url)).arrayBuffer()))).toString('utf8'),
  // One request per station: a few at a time, and one that fails does not lose the others.
  async many(items, read, atOnce = 16) {
    const queue = [...items], found = []
    let failed = 0
    await Promise.all(Array.from({ length: atOnce }, async () => {
      while (queue.length) await read(queue.shift()).then((r) => found.push(r), () => { failed++ })
    }))
    if (failed > items.length / 4) throw new Error(`${failed} requests out of ${items.length} failed`)
    return found.filter((r) => r != null)
  },
  // The height of the ground, for a network that does not give the altitude of its stations.
  // Copernicus terrain model (90 m), served by Open-Meteo, a hundred places at a time.
  async elevations(places) {
    const batches = Array.from({ length: Math.ceil(places.length / 100) }, (_, i) => places.slice(i * 100, i * 100 + 100))
    const all = await Promise.all(batches.map((b) => tools.json(
      `https://api.open-meteo.com/v1/elevation?latitude=${b.map((p) => p.lat)}&longitude=${b.map((p) => p.lon)}`)))
    return all.flatMap((a) => a.elevation)
  },
  daysAgo: (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10),
}

const previous = PUBLISHED ? await tools.json(PUBLISHED).catch(() => null) : null
let failed = 0

const LONGEST = 150_000 // a network that hangs must not hold the others back
const late = () => new Promise((_, no) => setTimeout(no, LONGEST, new Error('too slow')).unref())

// npm run measure -- iceland norway: only these, and nothing is written.
const asked = process.argv.slice(2)
const chosen = sources.filter((s) => !asked.length || asked.includes(s.id))

const read = await Promise.all(chosen.map(async (source) => {
  const { id, country, name, url, license } = source
  const start = Date.now()
  const old = previous?.sources.find((s) => s.id === id)
  try {
    const { good, refused } = clean(await Promise.race([source.read(tools), late()]))
    if (!good.length) throw new Error('no usable station')
    console.log(`${name}: ${good.length} stations${refused.length ? `, ${refused.length} refused` : ''}, ${((Date.now() - start) / 1000).toFixed(1)} s`)
    for (const line of refused.slice(0, 5)) console.log(`  ${line}`)
    return { id, country, name, url, license, stations: withLastKnown(good, old?.stations) }
  } catch (error) {
    failed++
    console.error(`${name}: FAILED, ${error.message}${old ? ', last published values kept' : ''}`)
    return old ?? { id, country, name, url, license, stations: [] }
  }
}))

const { results, odd } = together(read, new Set(sources.filter((s) => s.fallback).map((s) => s.id)))
for (const line of odd) console.log(`left out, far from its neighbours: ${line}`)
const all = results.flatMap((r) => r.stations)
console.log(`${all.length} stations in all`)

if (asked.length) process.exit(failed ? 1 : 0)

await writeFile(
  new URL('../data/measurements.json', import.meta.url),
  JSON.stringify({ generated: new Date().toISOString(), sources: results }),
)
process.exit(failed === sources.length ? 1 : 0) // also ends what a slow network left open
