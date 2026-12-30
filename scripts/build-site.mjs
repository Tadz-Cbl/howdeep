// Copies what the browser needs into _site/, the folder that goes online.
import { cp, rm, stat } from 'node:fs/promises'

const root = new URL('..', import.meta.url)
const site = new URL('_site/', root)
const FILES = ['index.html', 'app.css', 'app.js', 'sw.js', 'manifest.webmanifest', 'i18n', 'icons', 'LICENSE',
  'lib/format.js', 'lib/stations.js', 'lib/weather.js', 'data/resorts.json', 'data/measurements.json']

await rm(site, { recursive: true, force: true })
for (const file of FILES) await cp(new URL(file, root), new URL(file, site), { recursive: true })
const { size } = await stat(new URL('data/measurements.json', site))
console.log(`_site ready, ${Math.round(size / 1024)} KB of measurements`)
