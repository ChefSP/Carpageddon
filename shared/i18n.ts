// Tłumaczenie po polskim tekście: słownik shared/lang/<język>.json ma pary "po polsku": "w obcym".
// {0}, {1}… w kluczu to zmienne fragmenty (liczby, nicki), przenoszone do tłumaczenia.
export const LANGS:[string,string][]=[['pl','Polski'],['en','English'],['de','Deutsch'],['uk','Українська']];
export function translator(dict:Record<string,string>):(s:string)=>string{
  const cache=new Map<string,string>();
  const patterns=Object.keys(dict).filter(k=>/\{\d\}/.test(k)).sort((a,b)=>b.replace(/\{\d\}/g,'').length-a.replace(/\{\d\}/g,'').length).map(k=>{
    const order:number[]=[], src=k.split(/(\{\d\})/).map(part=>{ const m=/^\{(\d)\}$/.exec(part); if(!m) return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); order.push(+m[1]); return '(.+?)'; }).join('');
    return {re:new RegExp('^'+src+'$'),order,out:dict[k]};
  });
  const find=(s:string,depth:number):string|undefined=>{
    if(dict[s]!==undefined) return dict[s];
    // ikonka lub strzałka na początku („▶ PLAY”, „🏅 Nazwa”)
    const icon=/^([^\p{L}\p{N}„"(…]+)(.+)$/u.exec(s);
    if(icon&&dict[icon[2]]!==undefined) return icon[1]+dict[icon[2]];
    for(const p of patterns){ const m=p.re.exec(s); if(!m) continue;
      const vals:string[]=[]; p.order.forEach((n,i)=>vals[n]=m[i+1]);
      return p.out.replace(/\{(\d)\}/g,(_,n)=>depth<2?find(vals[+n],depth+1)??vals[+n]:vals[+n]); }
    if(icon&&depth<2){ const r=find(icon[2],depth+1); if(r!==undefined) return icon[1]+r; }
    if(s.includes(' · ')){ const parts=s.split(' · '), done=parts.map(x=>find(x,depth+1)??x); if(done.some((x,i)=>x!==parts[i])) return done.join(' · '); }
  };
  return s=>{
    let r=cache.get(s); if(r!==undefined) return r;
    const core=s.trim();
    r=s; if(/\p{L}/u.test(core)){ const t=find(core.replace(/\s+/g,' '),0); if(t!==undefined) r=s.replace(core,()=>t); }
    if(cache.size>4000) cache.clear(); cache.set(s,r); return r;
  };
}
