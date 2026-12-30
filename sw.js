// Offline copy. The files of the app come as one block, always of the same version: `npm run site`
// writes the version below. The measurements come from the network first.
const VERSION = 'dev'
const APP = ['./', 'app.css', 'app.js', 'lib/format.js', 'lib/latin.js', 'lib/stations.js', 'lib/weather.js',
  'i18n/index.js', 'i18n/en.js', 'i18n/fr.js', 'data/resorts.json', 'manifest.webmanifest', 'icons/icon.svg']
const FRESH = 'data/measurements.json'
const DATA = 'howdeep-data'

self.addEventListener('install', (event) => {
  if (VERSION === 'dev') return // while coding, every file comes from the disk
  event.waitUntil(Promise.all([
    caches.open(VERSION).then((cache) => cache.addAll(APP.map((file) => new Request(file, { cache: 'reload' })))),
    caches.open(DATA).then((cache) => cache.add(FRESH)).catch(() => {}),
  ]))
})
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== VERSION && name !== DATA) await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('message', ({ data }) => { if (data === 'replace') self.skipWaiting() })

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (VERSION === 'dev' || request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  event.respondWith(request.url.endsWith(FRESH) ? fresh(request) : app(request))
})

const app = async (request) =>
  (await (await caches.open(VERSION)).match(request, { ignoreSearch: true })) ?? fetch(request)

// On a chairlift the network is often there but useless: 4 seconds, then the last copy.
async function fresh(request) {
  const cache = await caches.open(DATA)
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone())
    return response
  })
  const slow = new Promise((resolve) => setTimeout(resolve, 4000))
  const first = await Promise.race([network, slow]).catch(() => null)
  return first?.ok ? first : (await cache.match(request)) ?? network
}
