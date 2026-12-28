const V='mpc-0.12.1',FILES=['./','index.html','manifest.webmanifest','config.js','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Caches only this app's own static files. Care records live in localStorage and are never touched here.
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||/\/(care|cards)\//.test(u.pathname))return;
 e.respondWith(e.request.mode==='navigate'?fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put('index.html',c))}return r}).catch(()=>caches.match('index.html')):caches.match(e.request).then(r=>r||fetch(e.request)))});
