const CACHE_NAME = "foodflow-cache-v2";
const OFFLINE_URL = "/offline.html";

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/apple-touch-icon.png",
  "/brand/foodflow-mark.svg",
];

function isAuthOrOAuthUrl(url) {
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/__/") ||
    url.pathname === "/login" ||
    url.pathname === "/signup" ||
    url.pathname.startsWith("/auth") ||
    url.pathname === "/forgot-password" ||
    url.pathname === "/reset-password"
  ) {
    return true;
  }
  return (
    url.searchParams.has("oobCode") ||
    url.searchParams.has("code") ||
    url.searchParams.has("state") ||
    url.searchParams.has("apiKey")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return undefined;
          }),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never intercept cross-origin requests (Firebase Auth, Google OAuth, Firestore, Razorpay, fonts),
  // non-GET requests, API routes, auth routes, or OAuth callback parameters.
  if (url.origin !== self.location.origin || request.method !== "GET" || isAuthOrOAuthUrl(url)) {
    return;
  }

  // Handle app navigation requests: network first with guaranteed Response offline fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then(
          (cached) =>
            cached ||
            new Response("You appear to be offline.", {
              status: 503,
              statusText: "Offline",
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            }),
        ),
      ),
    );
    return;
  }

  // Static assets: cache-first with network fallback for pre-cached icons and images
  if (
    url.pathname.startsWith("/pwa-") ||
    url.pathname === "/apple-touch-icon.png" ||
    url.pathname.startsWith("/brand/")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      }),
    );
  }
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
