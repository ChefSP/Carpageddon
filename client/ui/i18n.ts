// Tłumaczy wszystko, co pojawia się na stronie, bez zmieniania reszty kodu.
import { translator, LANGS } from '../../shared/i18n';
import en from '../../shared/lang/en.json';
import de from '../../shared/lang/de.json';
import uk from '../../shared/lang/uk.json';

const dicts:Record<string,(s:string)=>string>={en:translator(en),de:translator(de),uk:translator(uk)};
export let lang=(()=>{ try{ const l=localStorage.getItem('carp.lang'); return l&&dicts[l]?l:'pl'; }catch{ return 'pl'; } })();
export const tr=(s:string)=>dicts[lang]?.(s)??s;

type Rec={src:string;out:string};
const seen=new WeakMap<Node,Record<string,Rec>>();
function swap(node:Node,key:string,value:string,set:(v:string)=>void){
  let all=seen.get(node); if(!all) seen.set(node,all={});
  const rec=all[key], src=rec&&value===rec.out?rec.src:value, out=tr(src);
  all[key]={src,out}; if(out!==value) set(out);
}
function walk(n:Node){
  if(n.nodeType===3){ const t=n as Text; swap(t,'text',t.data,v=>t.data=v); return; }
  if(!(n instanceof Element)||n.closest('[data-raw],script,style')) return;
  for(const a of ['placeholder','title']){ const v=n.getAttribute(a); if(v) swap(n,a,v,x=>n.setAttribute(a,x)); }
  n.childNodes.forEach(walk);
}
export function setLang(l:string){
  lang=dicts[l]?l:'pl'; try{ localStorage.setItem('carp.lang',lang); }catch{}
  document.documentElement.lang=lang; walk(document.body);
}
export function startI18n(){
  new MutationObserver(list=>{ for(const m of list){
    if(m.type==='childList') m.addedNodes.forEach(n=>{ if(!(n.parentElement?.closest('[data-raw]'))) walk(n); });
    else if(!(m.target.parentElement?.closest('[data-raw]'))) walk(m.target);
  } }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title']});
  const c=window.confirm.bind(window), p=window.prompt.bind(window);
  window.confirm=(m?:string)=>c(tr(m||'')); window.prompt=(m?:string,d?:string)=>p(tr(m||''),d);
  setLang(lang);
}
export { LANGS };
