const CACHE_NAME = 'ikamy-pwa-v4';
const BOOTSTRAP = '/public/css/bootstrap.css';
const LEGACY_BOOTSTRAP = '/public/css/bootstrap.min.css';
const OFFLINE_URL = '/public/offline.html';

const PRECACHE_URLS = [
  OFFLINE_URL,
  '/favicon.ico',
  '/public/manifest.webmanifest',
  '/public/favicon-16x16.png',
  '/public/favicon-32x32.png',
  '/public/apple-touch-icon.png',
  '/public/favicon.png',
  '/public/pwa-icon-192.png',
  BOOTSTRAP,
  '/public/css/custom.css',
  '/public/css/ikamy-home.css',
  '/public/css/styles.css'
];

function isCacheableStaticAsset(url) {
  const pathname = url.pathname;
  if (pathname.startsWith('/jeux/') && pathname.endsWith('.css')) return true;

  if (pathname === '/favicon.ico') {
    return true;
  }

  if (/^\/public\/(?:favicon|apple-touch-icon|pwa-icon)-.*\.png$/.test(pathname)) {
    return true;
  }

  return /^\/public\/(?:css|js|myjs|font-awesome)\//.test(pathname) &&
    /\.(?:css|js|png|jpg|jpeg|gif|svg|webp|ico|woff2?|ttf|eot)$/i.test(pathname);
}

async function validStyle(response, pathname) {
  if (!response || response.status !== 200 || response.redirected ||
      !/^text\/css\b/i.test(response.headers.get('Content-Type') || '')) return false;
  const css = await response.clone().text();
  // Source maps can contain all selectors as escaped JSON text.
  if (!css.includes('}') || /^\s*[<{]/.test(css)) return false;
  return (pathname !== BOOTSTRAP && pathname !== LEGACY_BOOTSTRAP) ||
    (/\.sr-only\s*\{\s*position\s*:\s*absolute\b/.test(css) && /\.navbar-toggle\s*\{/.test(css));
}

async function staticAsset(request) {
  // Revalidate code even if its URL did not change between releases.
  const {pathname, searchParams} = new URL(request.url);
  const style = pathname.endsWith('.css');
  const code = style || pathname.endsWith('.js');
  const cache = await caches.open(CACHE_NAME).catch(() => null);
  if (!cache) return fetch(request);
  // Only the public stylesheets with filemtime URLs are immutable per version.
  if (style && pathname.startsWith('/public/css/') && /^\d{10,}$/.test(searchParams.get('v'))) {
    const hit = await cache.match(request);
    if (hit && request.cache !== 'reload' && await validStyle(hit, pathname)) return hit;
  }
  if (!code && request.cache !== 'reload') {
    const hit = await cache.match(request);
    if (hit) return hit;
  }
  let response;
  try {
    response = await fetch(request, {cache: request.cache === 'reload' ? 'reload' : 'no-cache'});
    if (style && !await validStyle(response, pathname)) {
      throw new Error('Invalid stylesheet');
    }
  } catch (error) {
    // A failed deployment may return an error page with HTTP 200. Never cache it
    // as CSS. The last usable stylesheet can also have a different version URL.
    const fallback = await cache.match(request) || (style && await cache.match(request, {ignoreSearch:true}));
    if (fallback && (!style || await validStyle(fallback, pathname))) return fallback;
    if (pathname === LEGACY_BOOTSTRAP) {
      const replacement = await cache.match(BOOTSTRAP);
      if (await validStyle(replacement, BOOTSTRAP)) return replacement;
    }
    if (response) return response;
    throw error;
  }
  if (response.ok && response.type === 'basic' && !response.redirected &&
      !/no-store/i.test(response.headers.get('Cache-Control') || '')) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        await cache.addAll(PRECACHE_URLS.map(path => new Request(path, {cache:'reload'})));
        for (const path of PRECACHE_URLS.filter(path => path.endsWith('.css'))) {
          if (!await validStyle(await cache.match(path), path)) throw new Error('Invalid precached stylesheet');
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((cacheName) => cacheName.startsWith('ikamy-pwa-') && cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  if (isCacheableStaticAsset(url)) {
    event.respondWith(staticAsset(request));
  }
});
