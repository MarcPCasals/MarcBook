self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("push", (event) => {
  let thread = "";
  try {
    thread = event.data.json().thread;
  } catch {}
  if (!/^[A-Za-z0-9]{20}$/.test(thread)) thread = "";
  event.waitUntil(
    self.registration.showNotification("Àgora · Avís al professor", {
      body: "Tens un missatge pendent al fòrum de classe.",
      tag: "agora-" + thread,
      icon: new URL("agora-192.png", self.registration.scope).href,
      data: { thread },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(self.registration.scope);
  const id = event.notification.data?.thread;
  if (/^[A-Za-z0-9]{20}$/.test(id)) url.hash = "avis=" + id;
  event.waitUntil(self.clients.openWindow(url.href));
});
