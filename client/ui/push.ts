// Powiadomienia na telefon i komputer (Web Push). Działają po włączeniu w ustawieniach, na koncie.
const KEY='carp.push';
const get=()=>{ try{ return localStorage.getItem(KEY); }catch{ return null; } };
export const pushSupported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
export const pushOn=()=>get()==='1'&&pushSupported()&&Notification.permission==='granted';
const post=async(token:string,body:unknown)=>fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)});
const registration=()=>Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,no)=>setTimeout(()=>no(new Error('Spróbuj ponownie za chwilę.')),4000))]);

export async function enablePush(token:string,lang:string):Promise<string>{
  if(!pushSupported()) return 'Ta przeglądarka nie obsługuje powiadomień. Na iPhonie najpierw dodaj grę do ekranu początkowego.';
  if(await Notification.requestPermission()!=='granted') return 'Powiadomienia są zablokowane. Odblokuj je w ustawieniach przeglądarki.';
  try{
    const reg=await registration();
    const {key}=await (await fetch('/api/push')).json();
    const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/'));
    const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))});
    const r=await post(token,{do:'sub',sub:sub.toJSON(),lang});
    if(!r.ok) return (await r.json()).error||'Nie udało się włączyć powiadomień.';
    try{ localStorage.setItem(KEY,'1'); }catch{}
    return 'Powiadomienia włączone.';
  }catch{ return 'Nie udało się włączyć powiadomień.'; }
}
export async function disablePush(token:string|null){
  try{ localStorage.removeItem(KEY); }catch{}
  try{ const sub=await (await registration()).pushManager.getSubscription(); if(sub){ if(token) await post(token,{do:'unsub',endpoint:sub.endpoint}); await sub.unsubscribe(); } }catch{}
}
