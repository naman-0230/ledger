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

  event.waitUntil(
    self.registration.showNotification(title, options).catch((err) => {
      // Report the real error so we can see it without remote debugging
      return fetch("https://ledger-production-5edf.up.railway.app/daybook/push/client-error", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: err?.message || String(err),
          name: err?.name,
          stack: err?.stack,
          title,
          options,
        }),
      }).catch(() => {}); // don't let logging itself throw
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((wins) => {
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