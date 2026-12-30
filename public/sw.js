// V158.0 Voice Chat ET Background Call Service Worker
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "INCOMING_CALL") {
    const caller = e.data.fromName || "Voice Chat ET";
    self.registration.showNotification("📞 Incoming Voice Call", {
      body: caller + " is calling you on Voice Chat ET! Tap to Answer.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      vibrate: [500, 250, 500, 250, 500],
      tag: "v158-incoming-call",
      renotify: true,
      requireInteraction: true
    });
  }
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("/");
    })
  );
});
