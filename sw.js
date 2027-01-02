// Same-origin app shell only. Search and OCR require internet.
const CACHE='smartbulk-shell-v2';
const SHELL=['./','./index.html','./css/style.css','./js/app.js','./js/model.js','./js/db.js','./js/search.js','./js/scanner.js','./manifest.webmanifest','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('smartbulk-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const r=event.request;if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin)return;
 if(r.mode==='navigate'){event.respondWith(fetch(r).catch(()=>caches.match('./index.html')));return;}
 event.respondWith(caches.match(r).then(cached=>cached||fetch(r)));
});
