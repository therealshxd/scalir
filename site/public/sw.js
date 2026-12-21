// Clean-up worker. The old site registered a Workbox worker at this address that cached the whole
// app; this one replaces it, deletes every cache on the origin, unregisters itself and reloads the
// open pages. scalir.org then has no service worker and shows admin edits at once. (The full app,
// with its own worker, is on app.scalir.org, another origin.)
self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await self.caches.keys()
      await Promise.all(names.map((name) => self.caches.delete(name)))
      await self.registration.unregister()
      const windows = await self.clients.matchAll({ type: 'window' })
      await Promise.all(windows.map((client) => client.navigate(client.url)))
    })(),
  )
})
