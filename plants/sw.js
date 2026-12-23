// plants per-app service worker — scope /plants/ (registered as 'sw.js', script-relative)
// rules: nav = network-first (self-healing updates), assets = cache-first + bg revalidate.
// UPDATE RULE: bump VERSION on every change to SHELL-listed files (runbook: plan/runbook.md)

const VERSION = 'plants-v1.0.0-m1.1'

// './' = scope-relative app files; site-root paths for shared repo libs
const SHELL = [
    './', './index.html', './plants.js',
    './manifest.webmanifest',
    './icon-192.png', './icon-512.png', './icon-512-maskable.png',
    '/lib/ui/web/van-wrapper.js', '/lib/ui/web/van.js', '/lib/infra/environment.js',
]

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(VERSION)
            .then((cache) => cache.addAll(SHELL))
            .then(() => self.skipWaiting()),
    )
})

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((k) => k.startsWith('plants-') && k !== VERSION)
                    .map((k) => caches.delete(k)),
            ))
            .then(() => self.clients.claim()),
    )
})

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url)
    const appAsset = url.origin === self.location.origin
        && (url.pathname.startsWith('/plants/') || url.pathname === '/plants')
    const sharedLib = url.origin === self.location.origin && url.pathname.startsWith('/lib/')
    if (!(event.request.mode === 'navigate' || appAsset || sharedLib)) return
    event.respondWith(handle(event.request))
})

async function handle(request) {
    const cache = await caches.open(VERSION)

    if (request.mode === 'navigate') {
        try {
            const response = await fetch(request)
            if (response.ok) cache.put(request, response.clone())
            return response
        } catch {
            return (await cache.match(request, { ignoreSearch: true })) || (await cache.match('./'))
        }
    }

    const cached = await cache.match(request)
    if (cached) {
        revalidate(request, cache)
        return cached
    }
    try {
        const response = await fetch(request)
        if (response.ok) cache.put(request, response.clone())
        return response
    } catch {
        return new Response('offline (plants)', { status: 503, headers: { 'Content-Type': 'text/plain' } })
    }
}

function revalidate(request, cache) {
    void fetch(request)
        .then((response) => response.ok && cache.put(request, response.clone()))
        .catch(() => { /* offline: cached copy stays */ })
}
