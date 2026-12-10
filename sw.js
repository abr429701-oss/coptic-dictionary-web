// يخزّن ملفات الفهرس والتفاصيل والخطوط محليًا: الزيارات التالية والكلمات المتكررة تعمل فورًا وبدون إنترنت.
// رقم النسخة (v) يأتي من عنوان هذا الملف، فيتغيّر الكاش تلقائيًا كلما تغيّر القاموس.
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = `khmi-${VERSION}`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !/\/(i|d|fonts|audio-appscript|audio-human)\//u.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  })());
});

/* ⲭⱨⲙⲓ — service worker: يستقبل إشعارات الويب ويعرضها، ويفتح الصفحة عند الضغط. */
const ICON = "assets/site-logo-192.png";




self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data ? event.data.text() : "" }; }
  const title = (data && data.title) || "ⲭⱨⲙⲓ — القاموس القبطي";
  const options = {
    body: (data && data.body) || "",
    icon: data && typeof data.icon === "string" && /^(https?:)?\//.test(data.icon) ? data.icon : ICON,
    badge: ICON,
    dir: "rtl",
    lang: "ar",
    tag: (data && data.tag) || "khmi-notification",
    renotify: true,
    data: { url: (data && data.url) || "./" },
  };
  event.waitUntil((async () => {
    try { await self.registration.showNotification(title, options); } catch (e) {}
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of list) client.postMessage({ type: "khmi-push", payload: data });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil((async () => {
    const url = new URL(target, self.location.origin).href;
    const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of list) {
      if (client.url.split("#")[0] === url.split("#")[0] && "focus" in client) return client.focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow(url);
  })());
});
