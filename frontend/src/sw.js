import { precacheAndRoute } from "workbox-precaching";

// Workbox injects the list of build assets to precache here
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Daybook", body: event.data.text() };
  }

  const title = payload.title || "Daybook";
  const options = {
    body: payload.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: payload.tag || "daybook-notification",
    data: {
      url: payload.url || "/",
      itemId: payload.itemId,
    },
    requireInteraction: false,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const client of wins) {
        if (client.url.includes(self.location.origin)) {
          client.focus();
          client.navigate(target);
          return;
        }
      }
      return clients.openWindow(target);
    })
  );
});