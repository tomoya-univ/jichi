// TOBIRA（ポータル）：ホーム画面追加・通知用のサービスワーカー
// 画面ファイルはネット優先（更新がすぐ反映される）、オフライン時のみキャッシュを使う。
// 申請データ（Apps Script への通信）はキャッシュしない。
const CACHE = "tobira-v17";
const SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./qrcode.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    // ブラウザのキャッシュを使わず毎回サーバーに確認する（更新がすぐ反映されるように）
    fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" })
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});

// ---------- 通知（中継サーバーから届いたものを表示し、押したらそのページを開く） ----------
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: "自治会アプリ", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "自治会アプリ", {
    body: d.body || "", icon: "icon-192.png", badge: "icon-192.png", lang: "ja",
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || "/tobira/" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/tobira/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.location.origin));
    if (w) return w.focus().then(c => c && c.navigate ? c.navigate(url) : self.clients.openWindow(url)).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
