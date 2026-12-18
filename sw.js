/* 電子スタンプラリー用サービスワーカー
   ・ページを開くときは、まずネットから最新版を取りにいく（更新はすぐ反映される）
   ・電波がないとき／5秒たっても返事がないときは、前に開いたときの保存分を表示する
   ・ページ以外（フォント・フォームなど）には手を出さない
   止めたいときは、このファイルの中身を「self.registration.unregister();」だけにして公開する */
const CACHE = "stampcard-page-v1";
const PAGE_KEY = new URL("./", self.registration.scope).href;

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.add(PAGE_KEY)).catch(() => {}));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith("stampcard-page-") && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;
  const scopePath = new URL(self.registration.scope).pathname;
  if (path !== scopePath && path !== scopePath + "index.html") return;
  e.respondWith((async () => {
    let saveDone = Promise.resolve();
    const net = fetch(req).then(res => {
      if (res && res.ok && res.type === "basic") {
        const copy = res.clone();
        saveDone = caches.open(CACHE).then(c => c.put(PAGE_KEY, copy)).catch(() => {});
      }
      return res;
    });
    // 保存分を先に返しても、最新版の保存が終わるまで止めさせない
    e.waitUntil(net.then(() => saveDone, () => {}));
    const timeout = new Promise(resolve => setTimeout(() => resolve("timeout"), 5000));
    try {
      const first = await Promise.race([net, timeout]);
      if (first !== "timeout") return first;
    } catch (err) { /* 電波なし：保存分へ */ }
    const hit = await caches.match(PAGE_KEY);
    if (hit) return hit;
    return net; // 保存分がなければ、ネットの返事を待つ
  })());
});
