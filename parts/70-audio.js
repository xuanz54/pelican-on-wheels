/* ============================================================
   PROCEDURAL AUDIO — everything synthesized with Web Audio
   ============================================================ */
const AudioCtor = window.AudioContext || window.webkitAudioContext;
const audio = {
  ctx:null, master:null, comp:null, sfxBus:null, ambBus:null, musicBus:null,
  noise:null, ready:false, enabled:true,
  surf:null, hiss:null, wind:null, roll:null, chain:null, pantGain:null,
  pant:0, pantTarget:0, gullTimer:5.5,
  musicNext:0, musicStep:0
};
const BPM=102, STEP_DUR=60/BPM/2;

function makeNoiseBuffer(ctx, seconds, type){
  const len=Math.max(1,Math.floor(ctx.sampleRate*seconds));
  const buf=ctx.createBuffer(1,len,ctx.sampleRate);
  const d=buf.getChannelData(0);
  let b0=0,b1=0,b2=0;
  for(let i=0;i<len;i++){
    const w=Math.random()*2-1;
    if(type==='brown'){
      b0=(b0+.02*w)/1.02; d[i]=b0*3.4;
    }else if(type==='pink'){
      b0=.99765*b0+w*.0990460; b1=.96300*b1+w*.2965164; b2=.57*b2+w*1.0526913;
      d[i]=(b0+b1+b2+w*.1848)*.19;
    }else{
      d[i]=w;
    }
  }
  // little cross-fade at loop seam
  const fade=Math.min(600,Math.floor(len/8));
  for(let i=0;i<fade;i++){const k=i/fade;d[i]=lerp(d[len-fade+i],d[i],k);}
  return buf;
}

function noiseChain(name,dest,type,freq,q){
  const ctx=audio.ctx;
  const src=ctx.createBufferSource();src.buffer=audio.noise[name];src.loop=true;
  const flt=ctx.createBiquadFilter();flt.type=type;flt.frequency.value=freq;flt.Q.value=q||.7;
  const g=ctx.createGain();g.gain.value=0;
  src.connect(flt);flt.connect(g);g.connect(dest);src.start();
  return {src,flt,g};
}

function buildAmbient(){
  const ctx=audio.ctx, amb=audio.ambBus;
  // slow ocean swell: deep wash + breathing foam hiss
  audio.surf=noiseChain('brown',amb,'lowpass',360,.45);
  audio.surf.g.gain.value=.06;
  audio.surf.flt.frequency.value=340;
  audio.hiss=noiseChain('white',amb,'bandpass',1250,.38);
  // sea breeze
  audio.wind=noiseChain('pink',amb,'bandpass',560,.55);
  // tyres on asphalt
  audio.roll=noiseChain('pink',amb,'lowpass',330,.8);
  // chain whirr
  audio.chain=noiseChain('white',amb,'bandpass',3100,4.2);
  audio.chain.g.gain.value=0;
  // panting breath channel
  audio.pantGain=noiseChain('white',amb,'bandpass',980,1.15);
}

function ensureAudio(){
  if(audio.ctx){
    if(audio.ctx.state==='suspended') audio.ctx.resume().catch(()=>{});
    hideAudioPrompt();
    updateSoundChip();
    return;
  }
  if(!AudioCtor) return;
  try{
    const ctx=new AudioCtor();
    audio.ctx=ctx;
    const comp=ctx.createDynamicsCompressor();
    comp.threshold.value=-15;comp.knee.value=22;comp.ratio.value=4;comp.attack.value=.005;comp.release.value=.22;
    comp.connect(ctx.destination);
    const master=ctx.createGain();master.gain.value=.0001;master.connect(comp);
    audio.master=master;audio.comp=comp;
    const sfx=ctx.createGain();sfx.gain.value=.95;sfx.connect(master);audio.sfxBus=sfx;
    const amb=ctx.createGain();amb.gain.value=.9;amb.connect(master);audio.ambBus=amb;
    const mus=ctx.createGain();mus.gain.value=.72;mus.connect(master);audio.musicBus=mus;
    audio.noise={
      white:makeNoiseBuffer(ctx,2.4,'white'),
      pink:makeNoiseBuffer(ctx,2.6,'pink'),
      brown:makeNoiseBuffer(ctx,3.0,'brown')
    };
    buildAmbient();
    audio.ready=true;
    audio.musicNext=ctx.currentTime+.18;
    if(audio.enabled){
      master.gain.setValueAtTime(.0001,ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(.62,ctx.currentTime+1.4);
    }
    if(ctx.state==='suspended') ctx.resume().catch(()=>{});
    hideAudioPrompt();
    updateSoundChip();
  }catch(err){
    console.warn('Audio init failed:',err);
    audio.ctx=null;audio.ready=false;
  }
}

/* ----- tiny synth helpers ----- */
function aOK(){ return !!(audio.ctx && audio.enabled); }

function tone(type,f0,f1,t0,dur,vol,opts={}){
  const ctx=audio.ctx;if(!ctx)return;
  const o=ctx.createOscillator();o.type=type;
  o.frequency.setValueAtTime(Math.max(20,f0),t0);
  if(f1&&f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+dur*(opts.slide||1));
  const g=ctx.createGain();
  const a=opts.attack??.006;
  g.gain.setValueAtTime(.0001,t0);
  g.gain.linearRampToValueAtTime(Math.max(.0002,vol),t0+a);
  if(opts.hold)g.gain.setValueAtTime(Math.max(.0002,vol),t0+a+opts.hold);
  g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  let node=o;o.connect(g);
  if(opts.lp){
    const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(opts.lp,t0);
    f.Q.value=opts.q??.7;g.connect(f);node=f;
  }
  if(ctx.createStereoPanner && opts.pan){
    const p=ctx.createStereoPanner();p.pan.value=opts.pan;node.connect(p);p.connect(opts.dest||audio.sfxBus);
  }else{
    node.connect(opts.dest||audio.sfxBus);
  }
  o.start(t0);o.stop(t0+dur+.05);
}

function noiseBurst(t0,dur,vol,bufName,filterType,f0,f1,q,attack=.004,pan=0,dest){
  const ctx=audio.ctx;if(!ctx)return;
  const src=ctx.createBufferSource();
  src.buffer=audio.noise[bufName]||audio.noise.white;src.loop=true;
  const flt=ctx.createBiquadFilter();flt.type=filterType;flt.frequency.setValueAtTime(Math.max(20,f0),t0);
  if(f1)flt.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+dur);
  flt.Q.value=q??.8;
  const g=ctx.createGain();
  g.gain.setValueAtTime(.0001,t0);
  g.gain.linearRampToValueAtTime(Math.max(.0002,vol),t0+Math.min(attack,dur*.9));
  g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  src.connect(flt);flt.connect(g);
  if(ctx.createStereoPanner && pan){
    const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(dest||audio.sfxBus);
  }else{
    g.connect(dest||audio.sfxBus);
  }
  src.start(t0,Math.random()*1.1);src.stop(t0+dur+.06);
  return {src,flt,g};
}

/* ----- sound effects used by events / UI ----- */
function sfxBell(){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.012;
  const partials=[[2093,.30,1.05],[3160,.20,.78],[4790,.13,.52],[6420,.08,.34],[8240,.04,.22]];
  [0,.15,.36].forEach((dt,i)=>{
    const t0=t+dt, v=i===0?1:.68;
    for(const [f,a,dur] of partials) tone('sine',f,f,t0,dur,a*v*.55,{attack:.0015,dest:audio.sfxBus});
    noiseBurst(t0,.028,.09*v,'white','highpass',4800,0,.7,.001);
  });
}

function sfxFish(){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.02;
  for(let i=0;i<4;i++){
    const t0=t+i*.23, p=1+ (i%2)*.18;
    tone('sine',350*p,780*p,t0,.13,.10,{attack:.012,slide:.55});
    tone('triangle',200*p,132*p,t0,.17,.045,{attack:.01});
    noiseBurst(t0,.055,.05,'white','bandpass',1900*p,850*p,1.4,.004);
  }
}

function sfxButterfly(){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.02;
  [1318.5,1568,1975.5,2349.3,2637,3136].forEach((f,i)=>{
    tone('sine',f,f,t+i*.085,.42,.045*(1-i*.07),{attack:.008,pan:-.35+i*.14});
  });
  noiseBurst(t,.5,.02,'white','bandpass',5200,6200,.7,.15);
}

function sfxButterflyLand(){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.01;
  tone('sine',2480,3100,t,.14,.055,{attack:.004});
  tone('sine',3720,3900,t+.03,.12,.03,{attack:.004});
  noiseBurst(t,.03,.035,'white','highpass',5000,0,.7,.002);
}

function gullCry(t0,vol,pitch,pan,calls){
  const ctx=audio.ctx;if(!ctx)return;
  for(let c=0;c<calls;c++){
    const s=t0+c*.47, d=.38;
    const o=ctx.createOscillator();o.type='sawtooth';
    o.frequency.setValueAtTime(760*pitch,s);
    o.frequency.exponentialRampToValueAtTime(1420*pitch,s+.085);
    o.frequency.exponentialRampToValueAtTime(820*pitch,s+d);
    const lfo=ctx.createOscillator();lfo.type='sine';lfo.frequency.setValueAtTime(27,s);
    const lg=ctx.createGain();lg.gain.setValueAtTime(48*pitch,s);lg.gain.linearRampToValueAtTime(20*pitch,s+d);
    lfo.connect(lg);lg.connect(o.frequency);lfo.start(s);lfo.stop(s+d+.05);
    const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1550*pitch;bp.Q.value=.85;
    const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=600;
    const g=ctx.createGain();
    g.gain.setValueAtTime(.0001,s);
    g.gain.linearRampToValueAtTime(vol,s+.03);
    g.gain.setValueAtTime(vol*.88,s+.13);
    g.gain.exponentialRampToValueAtTime(.0001,s+d);
    o.connect(bp);bp.connect(hp);hp.connect(g);
    if(ctx.createStereoPanner){
      const p=ctx.createStereoPanner();p.pan.value=clamp(pan+c*.08,-1,1);g.connect(p);p.connect(audio.sfxBus);
    }else g.connect(audio.sfxBus);
    o.start(s);o.stop(s+d+.06);
  }
}

function sfxGull(quiet){
  if(!aOK())return;
  const ctx=audio.ctx;
  if(quiet) gullCry(ctx.currentTime+.05,.032,rrange(.86,1.14),rrange(-.7,.7),2);
  else gullCry(ctx.currentTime+.03,.085,1.04,.22,3);
}

function sfxGullLand(){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.02;
  gullCry(t,.062,1.16,-.05,1);
  tone('sine',128,72,t+.02,.15,.09,{attack:.006});
  noiseBurst(t+.02,.09,.035,'white','lowpass',420,0,.6,.01);
}

function sfxSneeze(){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.02;
  // "ahhh..." rising breath then "CHOO!"
  noiseBurst(t,.34,.17,'white','bandpass',700,2300,.7,.28);
  tone('sine',300,560,t+.05,.26,.028,{attack:.14,slide:.85});
  noiseBurst(t+.22,.42,.34,'white','bandpass',2900,700,.55,.008);
  noiseBurst(t+.24,.15,.14,'white','highpass',2800,0,.6,.004);
  tone('sawtooth',540,110,t+.24,.34,.055,{lp:1200,attack:.006});
  tone('sine',190,60,t+.27,.3,.09,{attack:.01});
}

function sfxSplash(scale=1){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.15;
  noiseBurst(t,.46,.27*scale,'white','bandpass',1500,430,.75,.012);
  noiseBurst(t,.17,.11*scale,'white','highpass',3200,0,.6,.004);
  tone('sine',170,62,t,.2,.07*scale,{attack:.008});
}

function sfxSmug(){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.02;
  tone('triangle',196,186,t,.24,.085,{lp:720,attack:.028,hold:.05});
  tone('triangle',164.8,154,t+.27,.36,.085,{lp:720,attack:.028,hold:.08});
  tone('sine',98,96,t,.3,.045,{attack:.03});
  tone('sine',82.4,80,t+.27,.4,.04,{attack:.03});
}

function sfxEventEnd(name){
  if(!aOK())return;
  const ctx=audio.ctx,t=ctx.currentTime+.02;
  tone('sine',880,990,t,.16,.016,{attack:.01});
  tone('sine',1320,1320,t+.06,.22,.011,{attack:.01});
}

function setPant(level){
  audio.pantTarget=clamp(level||0,0,1.2);
}

/* ----- gentle seaside music loop ----- */
const mtof=m=>440*Math.pow(2,(m-69)/12);
const PROG=[
  {bass:43,chord:[55,59,62,67]},          // G
  {bass:48,chord:[55,60,64,67]},          // C
  {bass:45,chord:[57,60,64,67]},          // Am7
  {bass:50,chord:[57,62,66,69]},          // D
  {bass:43,chord:[55,59,62,67]},          // G
  {bass:40,chord:[52,55,59,64]},          // Em
  {bass:48,chord:[55,60,64,67]},          // C
  {bass:50,chord:[57,60,62,66]}           // D7
];
const MELODY=[
  [74,null,71,null,67,null,69,71],
  [72,null,76,null,74,null,72,null],
  [69,null,72,74,72,null,69,null],
  [66,null,69,null,74,76,74,null],
  [71,null,74,null,79,null,78,74],
  [76,null,74,72,71,null,67,null],
  [72,74,76,null,79,76,74,72],
  [69,null,72,74,76,74,71,null]
];

function pluck(type,freq,t,dur,vol,lp,pan,dest){
  const ctx=audio.ctx;if(!ctx)return;
  const o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(freq,t);
  const g=ctx.createGain();
  g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(vol,t+.012);
  g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol*.42),t+dur*.32);
  g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  const f=ctx.createBiquadFilter();f.type='lowpass';f.Q.value=.6;
  f.frequency.setValueAtTime(lp,t);
  f.frequency.exponentialRampToValueAtTime(Math.max(320,lp*.45),t+dur);
  o.connect(g);g.connect(f);
  if(ctx.createStereoPanner && pan){
    const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);f.connect(p);p.connect(dest||audio.musicBus);
  }else f.connect(dest||audio.musicBus);
  o.start(t);o.stop(t+dur+.05);
}

function shaker(t,vol,pan){
  const ctx=audio.ctx;if(!ctx)return;
  noiseBurst(t,.055,vol,'white','highpass',5600,0,.7,.004,pan,audio.musicBus);
}

function scheduleStep(step,t){
  const bar=(step/8)|0, pos=step%8, P=PROG[bar];
  // bass: lazy bossa walk
  const bassHits=[[0,P.bass,1.7],[3,P.bass+7,1.0],[4,P.bass,1.5],[6,P.bass+7,1.0]];
  for(const [p,m,ln] of bassHits){
    if(pos===p){
      const f=mtof(m);
      pluck('triangle',f,t,STEP_DUR*ln*1.15,.085,360,0);
      pluck('sine',f,t,STEP_DUR*ln*1.1,.06,300,0);
    }
  }
  if(pos===7 && bar%2===1) pluck('sine',mtof(P.bass+12),t,STEP_DUR*1.2,.035,420,0);
  // nylon-ish chord comping
  if(pos===2 || pos===6){
    const notes=pos===2?P.chord.slice(1):P.chord.slice(0,3);
    notes.forEach((m,i)=>{
      pluck('triangle',mtof(m),t+i*.016,STEP_DUR*(pos===2?1.35:1.1),pos===2?.025:.018,1750,.14-i*.14);
    });
  }
  // melody: music-box flute
  const m=MELODY[bar][pos];
  if(m!==null && m!==undefined){
    const f=mtof(m), pan=.16*Math.sin(step*.73);
    pluck('sine',f,t,.56,.042,3200,pan);
    pluck('triangle',f,t,.32,.018,2400,pan);
    if(pos===0 || pos===4){
      pluck('sine',f*2,t+.02,.28,.011,3600,-pan);
    }
  }
  // bossa shaker
  if(pos%2===1) shaker(t,.012*(pos===3||pos===7?1.35:1),.28*Math.sin(step*1.9));
  else if(pos===2||pos===6) shaker(t+STEP_DUR*.5,.008,-.22);
  // soft kick-ish thump on downbeat
  if(pos===0) tone('sine',118,48,t,.2,.055,{attack:.008,dest:audio.musicBus});
  if(pos===4) tone('sine',104,46,t,.16,.032,{attack:.008,dest:audio.musicBus});
}

function updateMusic(){
  const ctx=audio.ctx;if(!ctx||!audio.ready)return;
  const now=ctx.currentTime;
  if(audio.musicNext<now-.45) audio.musicNext=now+.06;
  let guard=0;
  while(audio.musicNext<now+.28 && guard++<12){
    scheduleStep(audio.musicStep,audio.musicNext);
    audio.musicStep=(audio.musicStep+1)%64;
    audio.musicNext+=STEP_DUR;
  }
}

function updateAudio(dt){
  audio.pant=damp(audio.pant,audio.pantTarget,7,dt);
  const ctx=audio.ctx;if(!ctx||!audio.ready)return;
  const now=ctx.currentTime;
  const target=audio.enabled?.62:.0001;
  audio.master.gain.setTargetAtTime(target,now,.1);
  const speedN=clamp(ride.speed/12,0,1.25);
  const ct=now;
  const swell=.55+.45*Math.sin(ct*.42+Math.sin(ct*.17)*1.3);
  if(audio.surf)audio.surf.g.gain.setTargetAtTime(.045+swell*.07,ct,.35);
  if(audio.hiss)audio.hiss.g.gain.setTargetAtTime(.005+swell*swell*.032*(.65+.35*Math.sin(ct*.31+1.1)),ct,.3);
  if(audio.wind)audio.wind.g.gain.setTargetAtTime(.012+speedN*.05,ct,.35);
  const moving=ride.paused?0:1;
  if(audio.roll)audio.roll.g.gain.setTargetAtTime((.008+speedN*.075)*moving,ct,.25);
  if(audio.chain){
    const c=.4+.6*Math.abs(Math.sin(ride.crank));
    audio.chain.g.gain.setTargetAtTime(speedN*speedN*c*.032*moving,ct,.07);
  }
  if(audio.pantGain){
    const p=.5+.5*Math.sin(ride.time*11.5);
    audio.pantGain.g.gain.setTargetAtTime(clamp(audio.pant,0,1.2)*(.32+.68*p*p)*.085*moving,ct,.04);
  }
  if(audio.enabled && !ride.paused) updateMusic();
  else if(ride.paused) audio.musicNext=ct+.08;
  audio.gullTimer-=dt;
  if(audio.gullTimer<=0){
    audio.gullTimer=rrange(7,15);
    if(audio.enabled && !ride.paused) gullCry(ct+.05,.034,rrange(.85,1.16),rrange(-.65,.65),2);
  }
}
