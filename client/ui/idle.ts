// Darmowy hosting liczy godziny, w których serwer nie śpi — zapomniana karta nie może go budzić.
let last=Date.now();
for(const e of ['pointerdown','pointermove','keydown','touchstart','wheel']) addEventListener(e,()=>{ last=Date.now(); },{passive:true,capture:true});
/** Karta schowana albo nikt nic nie robi od podanej liczby minut. */
export const idle=(minutes=5)=>document.hidden||Date.now()-last>minutes*60_000;
export const idleFor=(minutes:number)=>Date.now()-last>minutes*60_000;
