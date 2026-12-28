// Okienko „wyślij znajomym”: WhatsApp pozwala wybrać osobę albo grupę.
export function openShare(title:string,text:string,url:string){
  document.querySelector('#share')?.remove();
  const d=document.createElement('div'); d.className='modal'; d.id='share';
  const q=encodeURIComponent, full=`${text} ${url}`;
  d.innerHTML=`<h2></h2><p data-raw class="sharetext"></p>
    <a class="btn wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${q(full)}">WhatsApp (osoba lub grupa)</a>
    <a class="btn" target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?url=${q(url)}&text=${q(text)}">Telegram</a>
    ${'share' in navigator?'<button data-share="more">Inne aplikacje…</button>':''}<button data-share="copy">Kopiuj</button><button data-share="close">Zamknij</button>`;
  d.querySelector('h2')!.textContent=title; d.querySelector('.sharetext')!.textContent=full;
  d.addEventListener('click',e=>{
    const b=(e.target as HTMLElement).closest('[data-share]') as HTMLElement|null; if(!b) return;
    if(b.dataset.share==='close') d.remove();
    else if(b.dataset.share==='more') navigator.share({text,url}).catch(()=>{});
    else navigator.clipboard?.writeText(full).then(()=>{ b.textContent='Skopiowano!'; }).catch(()=>{});
  });
  document.body.appendChild(d);
}
