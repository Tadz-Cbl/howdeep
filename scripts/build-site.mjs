// Copies what the browser needs into _site/, the folder that goes online.
import { createHash } from 'node:crypto'
import { cp, readFile, rm, stat, writeFile } from 'node:fs/promises'

const root = new URL('..', import.meta.url)
const site = new URL('_site/', root)
const FILES = ['index.html', 'app.css', 'app.js', 'sw.js', 'manifest.webmanifest', 'i18n', 'icons', 'LICENSE',
  'lib/format.js', 'lib/latin.js', 'lib/stations.js', 'lib/weather.js', 'data/resorts.json', 'data/measurements.json']

await rm(site, { recursive: true, force: true })
for (const file of FILES) await cp(new URL(file, root), new URL(file, site), { recursive: true })

// The version of the offline copy changes when one of its files does.
const worker = await readFile(new URL('sw.js', root), 'utf8')
const hash = createHash('sha256').update(worker)
for (const [, file] of worker.match(/const APP = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)) {
  hash.update(await readFile(new URL(file === './' ? 'index.html' : file, site)))
}
const version = `howdeep-${hash.digest('hex').slice(0, 10)}`
await writeFile(new URL('sw.js', site), worker.replace("VERSION = 'dev'", `VERSION = '${version}'`))

const { size } = await stat(new URL('data/measurements.json', site))
console.log(`_site ready, ${Math.round(size / 1024)} KB of measurements, version ${version}`)
