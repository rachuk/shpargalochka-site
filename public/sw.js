// Browser notifications for the Shpargalochka cabinet (Web Push).
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { title: 'Шпаргалочка', body: event.data && event.data.text() }; }
  const scope = self.registration.scope;
  event.waitUntil(self.registration.showNotification(data.title || 'Шпаргалочка', {
    body: data.body || '',
    tag: data.tag || undefined,
    renotify: !!data.tag,
    icon: scope + 'icon-192.png',
    badge: scope + 'icon-192.png',
    data: { url: data.url || scope + 'dashboard' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.split('#')[0] === url && 'focus' in c) return c.focus();
    }
    for (const c of all) {
      if ('navigate' in c && c.url.startsWith(self.registration.scope)) { await c.navigate(url); return c.focus(); }
    }
    return clients.openWindow(url);
  })());
});
