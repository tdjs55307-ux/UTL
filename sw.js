var CACHE_NAME = 'union-local-admin-v170';
var APP_FILES = [
  './manifest.webmanifest',
  './site.webmanifest',
  './sw.js',
  './bottom-nav.css',
  './bottom-nav.js',
  './yellow-header.css',
  './site-content.js',
  './gallery.js',
  './archive.html',
  './achievements.html',
  './index.html',
  './news.html',
  './union-eye.html',
  './union-eye.js',
  './chat.html',
  './request.html',
  './professional-registration.html',
  './registration.js',
  './language.js',
  './news-speech.js',
  './arabic-speech.js',
  './news-speech.css',
  './aws-config.js',
  './aws-api.js',
  './popup-announcement.js',
  './maps/iraq-3d-map-pro.html',
  './maps/logo.png',
  './images/الاتحاد.png',
  './images/union-photo.png',
  './images/34.png',
  './images/icon-192.png',
  './images/icon-512.png'
];

// استجابة قابلة للتخزين: ناجحة (200-299) وليست جزئية (206) وليست إعادة توجيه معتمة
function isCacheable(response) {
  return response
    && response.status !== 206
    && response.status !== 0          // opaque
    && response.ok;                   // 200-299
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return Promise.all(APP_FILES.map(function (file) {
          return cache.add(file).catch(function (error) {
            console.warn('Skipped caching ' + file, error);
          });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key.indexOf('union-local-admin-') === 0 && key !== CACHE_NAME
          ? caches.delete(key)
          : Promise.resolve(false);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;

  // الطلبات من نطاق مختلف (API، S3...) أو غير GET: دعها تمر مباشرة
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.split('/').indexOf('admin-panel') !== -1) return;

  // صفحات التنقل: cache-first مع تحديث خلفي، وإصلاح redirect mode
  if (request.mode === 'navigate') {
    // أعد بناء الطلب بـ redirect:'follow' لتجنب خطأ opaqueredirect
    var navRequest = new Request(request.url, {
      method: 'GET',
      headers: request.headers,
      mode: 'same-origin',
      credentials: request.credentials,
      redirect: 'follow'
    });

    var networkPromise = fetch(navRequest).then(function (response) {
      if (!isCacheable(response)) return response;
      var cloned = response.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        cache.put(request, cloned);
      });
      return response;
    });

    event.respondWith(
      caches.match(request).then(function (cached) {
        // ابدأ تحديث الشبكة في الخلفية حتى لو كان هناك كاش
        event.waitUntil(networkPromise.catch(function () {}));
        return cached || networkPromise;
      })
    );
    return;
  }

  // ملفات JS/CSS/HTML: network-first مع كاش احتياطي
  var isAppFile =
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js')   ||
    url.pathname.endsWith('.css');

  if (isAppFile) {
    event.respondWith(
      fetch(request).then(function (response) {
        if (isCacheable(response)) {
          var cloned = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, cloned);
          });
        }
        return response;
      }).catch(function () {
        return caches.match(request);
      })
    );
    return;
  }

  // بقية الموارد (صور، manifests): cache-first
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (isCacheable(response)) {
          var cloned = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, cloned);
          });
        }
        return response;
      });
    })
  );
});
