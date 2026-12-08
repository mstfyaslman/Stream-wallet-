/* Stream Wallet service worker — PWA lifecycle and push notifications. */
"use strict";

const CACHE_NAME = "stream-wallet-shell-v1";
const SHELL_URLS = ["/", "/index.html", "/manifest.webmanifest", "/assets/stream-shield.css", "/assets/stream-shield.js", "/assets/stream-wallet-icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_URLS);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("stream-wallet-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put("/index.html", response.clone());
        }
        return response;
      } catch (_) {
        return (await caches.match("/index.html")) || Response.error();
      }
    })());
    return;
  }

  if (SHELL_URLS.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch (_) {
        return (await cache.match(request)) || Response.error();
      }
    })());
  }
});

async function displayNetworkNotification(title, body) {
  await self.registration.showNotification(title, {
    body,
    icon: "/assets/stream-wallet-icon.svg",
    badge: "/assets/stream-wallet-icon.svg",
    tag: "stream-wallet-network",
    renotify: false,
    data: { url: "/" }
  });
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "STREAM_WALLET_NETWORK_NOTIFICATION" && typeof data.title === "string" && typeof data.body === "string") {
    event.waitUntil(displayNetworkNotification(data.title.slice(0, 80), data.body.slice(0, 240)));
  }
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { body: event.data ? event.data.text() : "لديك إشعار جديد من Stream Wallet." };
  }
  const title = typeof payload.title === "string" ? payload.title : "Stream Wallet";
  const body = typeof payload.body === "string" ? payload.body : "لديك تحديث جديد.";
  event.waitUntil(displayNetworkNotification(title, body));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data && event.notification.data.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) return client.focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});
