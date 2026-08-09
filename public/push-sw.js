/* x8pulse push notification service worker.
   Handles background push delivery + notification clicks.
   This is NOT an offline app-shell worker: it never caches or intercepts fetches. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "New message", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "New message";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/favicon.ico",
    badge: payload.icon || "/favicon.ico",
    tag: payload.tag || undefined,
    renotify: Boolean(payload.tag),
    data: { url: payload.url || "/chat", conversationId: payload.conversationId || null },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = new URL(data.url || "/chat", self.location.origin).href;

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clientList) {
        if (new URL(client.url).origin === self.location.origin) {
          // Focus the existing tab and tell the app which conversation to open.
          await client.focus();
          client.postMessage({ type: "open-conversation", conversationId: data.conversationId });
          return;
        }
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});
