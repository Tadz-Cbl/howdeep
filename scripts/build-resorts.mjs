// Rebuilds data/resorts.json from OpenSkiMap and the villages of GeoNames:  npm run resorts
// GitHub Actions runs it twice a month.
// A wrong name or altitude is best corrected in OpenStreetMap itself: it reaches
// OpenSkiMap within a day or so, and this file at the next rebuild.
import { readFile, writeFile } from 'node:fs/promises'
import { toResorts } from '../lib/resorts-from-openskimap.mjs'
import { unzip } from '../lib/unzip.mjs'

const SOURCE = 'https://tiles.openskimap.org/geojson/ski_areas.geojson'

const VILLAGES = 'https://download.geonames.org/export/dump/cities500.zip'

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response
}
const [map, archive] = await Promise.all([get(SOURCE).then((r) => r.json()), get(VILLAGES).then((r) => r.arrayBuffer())])
const villages = unzip(archive).toString('utf8').split('\n').map((line) => line.split('\t'))
  .filter((c) => c[6] === 'P' && !['PPLX', 'PPLH', 'PPLQ', 'PPLW'].includes(c[7]))
  .map((c) => ({ name: c[1], lat: +c[4], lon: +c[5], country: c[8] }))
if (villages.length < 100_000) throw new Error(`Only ${villages.length} villages: something changed upstream, nothing written`)
const corrections = JSON.parse(await readFile(new URL('../data/corrections.json', import.meta.url)))
const resorts = toResorts(map.features, corrections, villages, console.warn)
if (resorts.length < 3000) throw new Error(`Only ${resorts.length} resorts: something changed upstream, nothing written`)

const head = {
  license: 'ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/',
  attribution: 'Data from OpenSkiData / OpenSkiMap.org, © OpenStreetMap contributors (ODbL), Skimap.org, Who\'s On First, © Mapterhorn. Village names: GeoNames (CC BY 4.0)',
  fields: ['id', 'name', 'otherNames', 'country', 'region', 'lat', 'lon', 'base', 'top', 'towns'],
}
const lines = resorts.map((r) => JSON.stringify(r)).join(',\n')
await writeFile(
  new URL('../data/resorts.json', import.meta.url),
  JSON.stringify(head, null, 1).replace(/\n}$/, `,\n "resorts": [\n${lines}\n]}\n`),
)
console.log(`${resorts.length} resorts written`)
