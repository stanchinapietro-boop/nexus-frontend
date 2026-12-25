// Caricato dal service worker generato: riceve il buongiorno anche ad app chiusa.
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data.json(); } catch { /* iOS richiede comunque una notifica visibile. */ }
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title || "NEXUS", {
      body: data.body || "Apri NEXUS per vedere la tua giornata.",
      tag: data.tag, icon: "/pwa-192.png", badge: "/pwa-192.png", lang: "it",
      data: { url: data.url || "/today" },
    }),
    self.navigator.setAppBadge?.().catch(() => {}),
  ]));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/today", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (!open) return self.clients.openWindow(url.href);
    await open.focus();
    // La navigazione avviene nell'app, così le bozze aperte non vengono perse da un ricaricamento.
    open.postMessage({ type: "nexus:open", path: url.pathname + url.search });
  })());
});
