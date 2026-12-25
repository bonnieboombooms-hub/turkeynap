/* Turkey Nap service worker — installable + offline. Root scope.
   Relative paths throughout so the app installs from the canonical
   apex (turkeynap.com) and still works from any mirror.
   v4: Brocc's clips moved to -v3 filenames and audio is
   network-first, so a stale cache can never serve the old
   recordings again; the cache is only the offline fallback. */
var CACHE = "turkey-nap-v4-voice-queue";
var CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/manifest.webmanifest",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/favicon-32.png",
  "./assets/three.min.js",
  "./assets/brocc-hair-brocc-1-v3.mp3",
  "./assets/brocc-hair-brocc-2-v3.mp3",
  "./assets/brocc-hair-you-1-v3.mp3",
  "./assets/brocc-hair-you-2-v3.mp3",
  "./assets/brocc-tap-1-v3.mp3",
  "./assets/brocc-tap-2-v3.mp3",
  "./assets/brocc-tap-3-v3.mp3",
  "./assets/brocc-tap-4-v3.mp3",
  "./assets/brocc-win-brocc-1-v3.mp3",
  "./assets/brocc-win-brocc-2-v3.mp3",
  "./assets/brocc-win-you-1-v3.mp3",
  "./assets/brocc-win-you-2-v3.mp3"
];
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        /* cache:"reload" bypasses the HTTP cache, so the new
           cache is filled with the bytes just uploaded, never
           with whatever an older version left lying around */
        return cache.add(new Request(url, { cache: "reload" }))
          .catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    /* network-first so a fresh upload shows up; cache is the offline
       fallback, so a cold start with no signal still opens the game */
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("./index.html");
      })
    );
    return;
  }
  if (/\.mp3$/.test(new URL(req.url).pathname)) {
    /* Brocc's voice: network-first, always. Fresh clips win over
       anything cached; the cache only answers when offline.
       Range requests pass through untouched online (audio
       elements ask for byte ranges), and only whole 200
       responses are stored — a 206 partial cannot be cached. */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res.status === 200 &&
            new URL(req.url).origin === self.location.origin) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok && new URL(req.url).origin === self.location.origin) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});
