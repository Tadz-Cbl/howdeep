// Network first, last copy when there is none: a new version never needs a version number.
const CACHE = 'howdeep'
const SHELL = ['./', 'app.css', 'app.js', 'lib/format.js', 'lib/stations.js', 'lib/weather.js',
  'i18n/index.js', 'i18n/en.js', 'i18n/fr.js', 'data/resorts.json', 'data/measurements.json',
  'manifest.webmanifest', 'icons/icon.svg']

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
})
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  event.respondWith(answer(request))
})

async function answer(request) {
  const cache = await caches.open(CACHE)
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone())
    return response
  })
  // On a chairlift the network is often there but useless: 4 seconds, then the copy.
  const slow = new Promise((resolve) => setTimeout(resolve, 4000))
  try {
    const first = await Promise.race([network, slow])
    if (first) return first
  } catch { /* offline: the copy below */ }
  return (await cache.match(request, { ignoreSearch: true })) ?? network
}
