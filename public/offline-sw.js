// Scope /offline. Cache only the public app shell and its own static assets, never APIs or customer records.
const CACHE='ultra-offline-shell-v1';
const allowed=u=>u.origin===self.location.origin&&(u.pathname==='/offline'||u.pathname.startsWith('/_next/static/')||['/ultra-logo.png','/favicon.svg','/offline-icon.svg','/offline-192.png','/offline-512.png','/manifest.webmanifest'].includes(u.pathname));
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('message',e=>{
 if(e.data?.type!=='PREPARE')return;
 e.waitUntil((async()=>{
 try {
 const cache=await caches.open(CACHE);
 const urls=[...new Set(['/offline','/offline-192.png','/offline-512.png','/manifest.webmanifest',...e.data.urls])].map(path=>new URL(path,self.location.origin)).filter(allowed);
 await Promise.all(urls.map(async u=>{const r=await fetch(u.href,{cache:'reload'});if(!r.ok)throw Error('Falha ao guardar recurso');await cache.put(u.pathname==='/offline'?'/offline':u.href,r)}));
 e.ports[0]?.postMessage({ok:true});
 }catch(err){e.ports[0]?.postMessage({ok:false})}
 })());
});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||!allowed(u))return;
 if(e.request.mode==='navigate'&&u.pathname==='/offline'){
 e.respondWith((async()=>{const c=await caches.open(CACHE);try{const r=await fetch(e.request);if(r.ok)await c.put('/offline',r.clone());return r}catch{ return await c.match('/offline')||Response.error()}})());return;
 }
 // Do not cache RSC requests for the route; only immutable downloaded resources.
 if(u.pathname==='/offline')return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)await c.put(e.request,r.clone());return r})());
});
