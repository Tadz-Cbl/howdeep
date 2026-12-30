// Rebuilds data/resorts.json from OpenSkiMap:  npm run resorts
// GitHub Actions runs it twice a month.
// A wrong name or altitude is best corrected in OpenStreetMap itself: it reaches
// OpenSkiMap within a day or so, and this file at the next rebuild.
import { readFile, writeFile } from 'node:fs/promises'
import { toResorts } from '../lib/resorts-from-openskimap.mjs'

const SOURCE = 'https://tiles.openskimap.org/geojson/ski_areas.geojson'

const response = await fetch(SOURCE, { signal: AbortSignal.timeout(60_000) })
if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`)
const corrections = JSON.parse(await readFile(new URL('../data/corrections.json', import.meta.url)))
const resorts = toResorts((await response.json()).features, corrections)
if (resorts.length < 3000) throw new Error(`Only ${resorts.length} resorts: something changed upstream, nothing written`)

const head = {
  license: 'ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/',
  attribution: 'Data from OpenSkiData / OpenSkiMap.org, © OpenStreetMap contributors (ODbL), Skimap.org, Who\'s On First, © Mapterhorn',
  fields: ['id', 'name', 'otherNames', 'country', 'region', 'lat', 'lon', 'base', 'top', 'towns'],
}
const lines = resorts.map((r) => JSON.stringify(r)).join(',\n')
await writeFile(
  new URL('../data/resorts.json', import.meta.url),
  JSON.stringify(head, null, 1).replace(/\n}$/, `,\n "resorts": [\n${lines}\n]}\n`),
)
console.log(`${resorts.length} resorts written`)
