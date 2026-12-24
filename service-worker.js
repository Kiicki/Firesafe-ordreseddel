const CACHE_NAME = 'firesafe-v2789';
const ASSETS = [
    '/Firesafe-ordreseddel/',
    '/Firesafe-ordreseddel/index.html',
    '/Firesafe-ordreseddel/styles.css',
    '/Firesafe-ordreseddel/script.js',
    '/Firesafe-ordreseddel/script-ui.js',
    '/Firesafe-ordreseddel/lang.js',
    '/Firesafe-ordreseddel/icon-192.png',
    '/Firesafe-ordreseddel/firesafe-logo.svg',
    '/Firesafe-ordreseddel/fonts/roboto-latin-wght.woff2',   // appens egen skrift på telefon (styles.css AppRoboto)
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    // Visning av Excel og Word i Dokumenter (lastes først når de trengs, men caches for bruk uten nett)
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    'https://cdn.jsdelivr.net/npm/mammoth@1.13.0/mammoth.browser.min.js'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);

    // Only handle http/https requests (skip chrome-extension, etc.)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return;
    }
    if (event.request.method !== 'GET') {
        return;
    }

    // Nedlasting av Android-appen: rett fra nettet, aldri i cachen (4,6 MB)
    if (url.pathname.endsWith('.apk')) {
        return;
    }

    const isSameOrigin = url.origin === self.location.origin;
    const isKnownExternalAsset = ASSETS.includes(event.request.url);
    if (!isSameOrigin && !isKnownExternalAsset) {
        return;
    }

    // Let Firebase requests go to network always
    if (url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com') || url.hostname.includes('firebaseapp.com')) {
        return;
    }

    // Network-first strategy: always try network, fall back to cache
    event.respondWith(
        fetch(event.request)
            .then(response => {
                // Update cache with fresh response
                if (response.ok) {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                }
                return response;
            })
            .catch(() => {
                // Network failed, try cache
                return caches.match(event.request, { ignoreSearch: true }).then(cached => cached || Response.error());
            })
    );
});
