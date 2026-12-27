// Trwały zapis: Postgres (DATABASE_URL, np. Neon) albo plik JSON przy uruchomieniu lokalnym.
import { readFileSync } from 'node:fs';
import { writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

export interface User { key:string; nick:string; salt:string; hash:string; tokens:string[]; created:number; seen:number; save:Record<string,any>|null; rev:number; banned?:boolean; gift?:number; did?:string; msg?:string; friends?:string[]; requests?:string[]; push?:{sub:{endpoint:string;keys:{p256dh:string;auth:string}};lang:string}[]; }
export interface Store { kind:string; users:Map<string,User>; kv:Record<string,any>; saveUser(u:User):Promise<void>; deleteUser(key:string):Promise<void>; setKV(k:string,v:unknown):Promise<void>; }

export async function openStore(dataDir:string):Promise<Store>{
  const users=new Map<string,User>(), kv:Record<string,any>={};
  const url=process.env.DATABASE_URL;
  if(url){
    const pool=new pg.Pool({connectionString:url, max:3, ssl:process.env.DATABASE_SSL==='false'?false:{rejectUnauthorized:false}});
    pool.on('error',e=>console.error('Baza:',e.message));
    // przedrostek carp_ — można dzielić bazę z inną grą bez kolizji
    await pool.query('CREATE TABLE IF NOT EXISTS carp_users (key text PRIMARY KEY, data jsonb NOT NULL); CREATE TABLE IF NOT EXISTS carp_kv (key text PRIMARY KEY, data jsonb NOT NULL)');
    for(const r of (await pool.query('SELECT data FROM carp_users')).rows) users.set(r.data.key,r.data);
    for(const r of (await pool.query('SELECT key,data FROM carp_kv')).rows) kv[r.key]=r.data;
    return { kind:'Postgres', users, kv,
      async saveUser(u){ users.set(u.key,u); await pool.query('INSERT INTO carp_users VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET data=$2',[u.key,JSON.stringify(u)]); },
      async deleteUser(k){ users.delete(k); await pool.query('DELETE FROM carp_users WHERE key=$1',[k]); },
      async setKV(k,v){ kv[k]=v; await pool.query('INSERT INTO carp_kv VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET data=$2',[k,JSON.stringify(v)]); } };
  }
  const file=path.join(dataDir,'db.json');
  try{ const d=JSON.parse(readFileSync(file,'utf8')); for(const u of d.users||[]) users.set(u.key,u); Object.assign(kv,d.kv); }catch(e){ if((e as NodeJS.ErrnoException).code!=='ENOENT') throw e; }
  let chain=Promise.resolve();
  const flush=()=>chain=chain.then(async()=>{ await mkdir(dataDir,{recursive:true}); await writeFile(file+'.tmp',JSON.stringify({users:[...users.values()],kv})); await rename(file+'.tmp',file); }).catch(e=>console.error('Nie można zapisać danych',e));
  return { kind:'plik (znika po restarcie hostingu!)', users, kv,
    saveUser(u){ users.set(u.key,u); return flush(); }, deleteUser(k){ users.delete(k); return flush(); }, setKV(k,v){ kv[k]=v; return flush(); } };
}
