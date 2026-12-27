// Zawsze najpierw sieć (aktualizacje widać od razu), kopia z pamięci tylko gdy brak internetu.
const C='carp-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/owner')) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok){ const copy=r.clone(); e.waitUntil(caches.open(C).then(c=>c.put(e.request,copy))); } return r; }).catch(()=>caches.match(e.request).then(r=>r||Response.error())));
});
self.addEventListener('push',e=>{
  let d={}; try{ d=e.data.json(); }catch{}
  e.waitUntil(self.registration.showNotification(d.title||'Carpageddon',{body:d.body||'',icon:'icon-192.png',badge:'icon-192.png',data:{url:d.url||'./'}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const url=new URL(e.notification.data?.url||'./',self.registration.scope);
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    const c=list.find(x=>!x.url.includes('owner'));
    if(!c) return self.clients.openWindow(url.href);
    const join=url.searchParams.get('join'); if(join) c.postMessage({join});
    return c.focus();
  }));
});
