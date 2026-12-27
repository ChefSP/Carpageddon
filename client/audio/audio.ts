/// <reference types="vite/client" />
// Audio jest syntezowane w WebAudio; plik o pasującej nazwie w client/sounds/ zastępuje dany dźwięk (patrz PRZECZYTAJ.md).
// Dubbing w innym języku: client/sounds/en/cutscenka-1.mp3 itd. (brak pliku = nagranie polskie).
const FILES=Object.fromEntries(Object.entries(import.meta.glob(['../sounds/*.{mp3,ogg,wav,m4a}','../sounds/*/*.{mp3,ogg,wav,m4a}'],{eager:true,query:'?url',import:'default'}) as Record<string,string>)
  .map(([path,url])=>[path.split('/sounds/')[1].replace(/\.[^.]+$/,'').toLowerCase(),url]));
export class AudioSys {
  private ctx?:AudioContext; private sfxG!:GainNode; private musG!:GainNode; private noise!:AudioBuffer; private timer=0; private step=0; private next=0; private last:Record<string,number>={};
  sfxVol=.7; musicVol=.45; key=45; bpm=128; intensity=0; // 0 menu, 1 jazda, 2 boss
  cine=false; private buf:Record<string,AudioBuffer>={}; private loop?:{name:string;src:AudioBufferSourceNode}; private talk?:AudioBufferSourceNode;
  private async load(c:AudioContext){ for(const [name,url] of Object.entries(FILES)) try{ this.buf[name]=await c.decodeAudioData(await (await fetch(url)).arrayBuffer()); }catch{ console.warn('Nie mogę odtworzyć pliku dźwięku:',name); } }
  private source(b:AudioBuffer,out:GainNode){ const s=this.ctx!.createBufferSource(); s.buffer=b; s.connect(out); return s; }
  /** Nagranie do podpisu w finale; zwraca długość w sekundach (0 = brak). */
  lang='pl';
  voice(name:string){ this.stopVoice(); const b=this.buf[this.lang+'/'+name]||this.buf[name]; if(!b||!this.ctx||this.sfxVol<=0) return 0; this.talk=this.source(b,this.sfxG); this.talk.start(); return b.duration; }
  stopVoice(){ this.talk?.stop(); this.talk=undefined; }
  private music(){
    const name=this.cine?'cutscenka-muzyka':['muzyka-menu','muzyka','muzyka-boss'][this.intensity];
    const b=this.musicVol>0?this.buf[name]||(this.intensity===2&&!this.cine?this.buf.muzyka:undefined):undefined;
    if(this.loop&&(!b||this.loop.src.buffer!==b)){ this.loop.src.stop(); this.loop=undefined; }
    if(b&&!this.loop){ const src=this.source(b,this.musG); src.loop=true; src.start(); this.loop={name,src}; }
    return !!b;
  }
  unlock(){
    if(this.ctx){ if(this.ctx.state==='suspended') this.ctx.resume(); return; }
    try{
      const c=this.ctx=new AudioContext();
      const comp=c.createDynamicsCompressor(); comp.connect(c.destination);
      this.sfxG=c.createGain(); this.musG=c.createGain(); this.sfxG.connect(comp); this.musG.connect(comp); this.volumes();
      this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate); const d=this.noise.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
      this.load(c); this.next=c.currentTime; this.timer=window.setInterval(()=>this.schedule(),40);
    }catch(e){ console.warn('Audio niedostępne',e); }
  }
  volumes(){ if(!this.ctx) return; this.sfxG.gain.value=this.sfxVol*.6; this.musG.gain.value=this.musicVol*.45; }
  private tone(type:OscillatorType,f0:number,f1:number,dur:number,vol:number,out=this.sfxG,at=this.ctx!.currentTime){
    const c=this.ctx!, o=c.createOscillator(), g=c.createGain(); o.type=type; o.frequency.setValueAtTime(f0,at); o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),at+dur);
    g.gain.setValueAtTime(vol,at); g.gain.exponentialRampToValueAtTime(.001,at+dur); o.connect(g).connect(out); o.start(at); o.stop(at+dur+.02);
  }
  private hiss(dur:number,vol:number,freq:number,type:BiquadFilterType='lowpass',out=this.sfxG,at=this.ctx!.currentTime){
    const c=this.ctx!, s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=this.noise; f.type=type; f.frequency.setValueAtTime(freq,at); f.frequency.exponentialRampToValueAtTime(Math.max(40,freq*.25),at+dur);
    g.gain.setValueAtTime(vol,at); g.gain.exponentialRampToValueAtTime(.001,at+dur); s.connect(f).connect(g).connect(out); s.start(at,Math.random()*.5); s.stop(at+dur+.02);
  }
  /** Rybie „blup”: sinus z podbiciem i wibrato. */
  private blub(base:number,vol:number,dur=.18){ const t=this.ctx!.currentTime; this.tone('sine',base,base*2.6,dur*.6,vol); this.tone('sine',base*1.5,base*.6,dur,vol*.7,this.sfxG,t+dur*.45); }
  play(name:string,a=0){
    if(!this.ctx||this.sfxVol<=0) return;
    const t=this.ctx.currentTime; if(t-(this.last[name]||0)<(name==='hit'?.05:.035)) return; this.last[name]=t;
    const own=(name==='shot'&&this.buf['shot-'+a])||this.buf[name];
    if(own){ this.source(own,this.sfxG).start(); return; }
    const r=.85+Math.random()*.3;
    switch(name){
      case 'shot':
        if(a===1){ this.hiss(.28,.9,2600); this.tone('square',180*r,40,.18,.35); }
        else if(a===3){ this.hiss(.5,.6,900); this.tone('sawtooth',140,45,.45,.4); }
        else if(a===5){ this.tone('sawtooth',1900*r,120,.2,.25); this.hiss(.18,.3,5000,'highpass'); }
        else { this.hiss(.09,a===4?.28:.45,3800); this.tone('square',(a===2?420:300)*r,70,.08,.22); }
        break;
      case 'hit': this.tone('triangle',520*r,180,.05,.18); break;
      case 'die': this.blub(170*r,.4); this.hiss(.12,.25,1400); break;
      case 'blub': this.blub((a?70:200)*r,a?.8:.35,a?.6:.2); break;
      case 'flop': this.hiss(.07,.2,700); break;
      case 'jumpout': this.hiss(.25,.35,1800,'bandpass'); this.blub(260*r,.25); break;
      case 'boom': this.hiss(.7,1,900); this.tone('sine',110,28,.6,.8); break;
      case 'vexplode': this.hiss(1.3,1.1,1500); this.tone('sine',90,24,1.1,1); this.tone('square',300,40,.4,.3); break;
      case 'hurt': this.tone('sawtooth',160,55,.25,.45); this.hiss(.15,.4,600); break;
      case 'pickup': [523,659,880].forEach((f,i)=>this.tone('square',f,f,.09,.18,this.sfxG,t+i*.06)); break;
      case 'reload': this.hiss(.04,.3,3000,'highpass'); this.hiss(.05,.35,2000,'highpass',this.sfxG,t+.18); break;
      case 'switch': this.tone('square',900,600,.04,.12); break;
      case 'dash': this.hiss(.35,.7,4200,'bandpass'); this.tone('sawtooth',160,620,.22,.25); break;
      case 'strong': for(let i=0;i<4;i++) this.tone('sawtooth',[110,110,147,196][i],90,.25,.4,this.sfxG,t+i*.22); break;
      case 'jumped': this.tone('square',880,1760,.14,.16); break;
      case 'gas': this.tone('sawtooth',70,240,.7,.35); this.hiss(.8,.4,2500,'bandpass'); break;
      case 'heart': this.tone('sine',75,40,.14,.9); this.tone('sine',68,38,.14,.7,this.sfxG,t+.18); break;
      case 'jump': this.tone('square',180,420,.18,.16); break;
      case 'horn': this.tone('square',370,365,.45,.3); this.tone('square',466,460,.45,.3); break;
      case 'aim': this.tone('sine',1400,2400,.5,.14); break;
      case 'spit': this.hiss(.14,.35,2500,'bandpass'); this.blub(320*r,.18,.1); break;
      case 'throw': this.tone('triangle',300,700,.15,.14); break;
      case 'zap': this.tone('sawtooth',1200*r,200,.1,.2); break;
      case 'laser': this.tone('sawtooth',220,200,1,.35); this.tone('sawtooth',1760,1500,.8,.12); break;
      case 'slam': this.tone('sine',80,30,.5,1); this.hiss(.4,.5,500); break;
      case 'crash': this.hiss(.3,.8,1200); this.tone('square',120,40,.2,.3); break;
      case 'splash': this.hiss(.3,.4,1600,'bandpass'); break;
      case 'shield': this.tone('sine',900,1400,.15,.2); break;
      case 'wave': [220,277,330,440].forEach((f,i)=>this.tone('sawtooth',f,f,.22,.2,this.sfxG,t+i*.1)); break;
      case 'bossintro': for(let i=0;i<6;i++) this.tone('sawtooth',110+i*3,55,.4,.35,this.sfxG,t+i*.45); break;
      case 'roar': this.tone('sawtooth',95,38,1.2,.8); this.tone('square',143,50,1,.35); this.blub(60,.9,.9); break;
      case 'phase': this.tone('sawtooth',100,600,.7,.4); this.blub(80,.8,.5); break;
      case 'bossdead': [392,494,587,784,988].forEach((f,i)=>this.tone('square',f,f,.3,.25,this.sfxG,t+.5+i*.13)); this.hiss(2,1,1200); break;
      case 'down': this.tone('sawtooth',300,60,.8,.4); break;
      case 'revive': [330,440,660].forEach((f,i)=>this.tone('triangle',f,f*1.02,.2,.3,this.sfxG,t+i*.09)); break;
      case 'logo': [392,523,659,784,1047].forEach((f,i)=>this.tone('triangle',f,f,.35,.3,this.sfxG,t+.25+i*.14)); this.hiss(1,.25,3000,'bandpass'); break;
      case 'ui': this.tone('square',660,880,.05,.1); break;
      case 'buy': [660,990,1320].forEach((f,i)=>this.tone('triangle',f,f,.1,.22,this.sfxG,t+i*.07)); break;
    }
  }
  private schedule(){
    const c=this.ctx!; if(c.state!=='running') return;
    if(this.music()){ this.next=c.currentTime; return; } // własna muzyka zamiast syntezatora
    const sl=60/(this.intensity?this.bpm+(this.intensity>1?14:0):96)/4;
    if(this.next<c.currentTime-.2) this.next=c.currentTime;
    while(this.next<c.currentTime+.15){ this.note(this.step++,this.next); this.next+=sl; }
  }
  // Oryginalny „rybi surf-rock”: progresja i – VI – III – VII w skali molowej.
  private note(s:number,t:number){
    if(this.musicVol<=0) return;
    const b=s%16, bar=Math.floor(s/16), root=this.key+[0,-4,3,-2][Math.floor(bar/2)%4];
    const hz=(n:number)=>440*Math.pow(2,(n-69)/12), I=this.intensity, o=this.musG;
    if(I){
      if(b%4===0||(I>1&&b===14)) this.tone('sine',140,40,.13,.9,o,t);
      if(b%8===4) { this.hiss(.14,.45,3000,'bandpass',o,t); this.tone('triangle',200,120,.08,.3,o,t); }
      if(I>1||b%2===0) this.hiss(.035,b%4===2?.22:.11,9000,'highpass',o,t);
      if([0,2,3,6,8,10,11,14].includes(b)) this.tone('sawtooth',hz(root-12+(b===14?7:b===11?10:0)),hz(root-12),.12,.22,o,t);
    } else if(b===0){ this.tone('sine',hz(root-12),hz(root-12),1.2,.3,o,t); }
    const scale=[0,3,5,7,10,12,15,17];
    const phrase=[[0,-1,3,-1,4,3,-1,2,0,-1,-1,3,4,-1,5,-1],[5,-1,4,3,-1,4,-1,-1,3,2,-1,0,-1,2,3,-1],[7,6,-1,5,4,-1,5,6,-1,4,3,-1,4,-1,2,-1]][Math.floor(bar/4)%3];
    if(bar%8>=2||!I){ const n=phrase[b]; if(n>=0&&(I||b%2===0)){ const f=hz(root+12+scale[n]); this.tone(I>1?'sawtooth':'square',f*1.012,f,I?.14:.5,I?.075:.05,o,t); } }
    else if(b%2===0) this.tone('triangle',hz(root+scale[(b/2)%5]),hz(root+scale[(b/2)%5]),.1,.14,o,t);
  }
}
