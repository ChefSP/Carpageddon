// Zawsze najpierw sieć (aktualizacje widać od razu), kopia z pamięci tylko gdy brak internetu.
const C='carp-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/owner')) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok){ const copy=r.clone(); e.waitUntil(caches.open(C).then(c=>c.put(e.request,copy))); } return r; }).catch(()=>caches.match(e.request).then(r=>r||Response.error())));
});
