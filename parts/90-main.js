/* ============================================================
   POST-PROCESSING, INPUT, HUD AND THE MAIN LOOP
   ============================================================ */
const $=id=>document.getElementById(id);
const elUI=$('ui'), elLoader=$('loader'), elLoadFill=$('loadFill'), elLoadStatus=$('loadStatus');
const elModeText=$('modeText'), elSoundChip=$('soundChip'), elSoundIcon=$('soundIcon');
const elSoundLabel=elSoundChip?elSoundChip.querySelectorAll('span')[1]:null;
const elToast=$('toast'), elAudioPrompt=$('audioPrompt'), elControls=$('controls');
const elSpeedVal=$('speedVal'), elSpeedNeedle=$('needle'), elSpeedArc=$('speedArc'), elSpeedSub=$('speedSub');

window.addEventListener('unhandledrejection',e=>{
  const b=document.getElementById('errorBox');
  if(b){b.style.display='block';b.textContent='Runtime error: '+((e.reason&&e.reason.message)||e.reason);}
});

/* ---------------- HUD helpers ---------------- */
let toastTimer=0;
function showToast(text,duration=2000){
  if(!elToast)return;
  elToast.textContent=text;
  elToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>elToast.classList.remove('show'),Math.max(700,duration));
}
function hideAudioPrompt(){ if(elAudioPrompt)elAudioPrompt.classList.remove('show'); }
function updateSoundChip(){
  if(!elSoundChip)return;
  const on=!!(audio.ctx&&audio.enabled);
  if(elSoundIcon)elSoundIcon.textContent=on?'🔊':(audio.ctx?'🔇':'♪');
  if(elSoundLabel)elSoundLabel.textContent=on?'SOUND ON':(audio.ctx?'MUTED':'SOUND OFF');
  elSoundChip.classList.toggle('active',on);
  elSoundChip.style.opacity=audio.ctx?.95:.9;
}

/* ---------------- post-processing ---------------- */
const perf={
  maxRatio:Math.min(Math.max(window.devicePixelRatio||1,1),2.0),
  ratio:0,acc:0,frames:0,bad:0,good:0,warm:0
};
perf.ratio=Math.min(perf.maxRatio,1.5);

const composer=new EffectComposer(renderer);
const renderPass=new RenderPass(scene,camera);
composer.addPass(renderPass);
bokehPass=new BokehPass(scene,camera,{focus:5.0,aperture:.00016,maxblur:.0055});
composer.addPass(bokehPass);
const bloomPass=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.24,.42,1.32);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
const gradeShader={
  uniforms:{tDiffuse:{value:null},uTime:{value:0},uVignette:{value:.15}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`
    uniform sampler2D tDiffuse;uniform float uTime;uniform float uVignette;varying vec2 vUv;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec2 uv=vUv;
      vec3 col=texture2D(tDiffuse,uv).rgb;
      float l=dot(col,vec3(.2126,.7152,.0722));
      // split-tone: cool teal shadows, warm sunlit highlights
      col=mix(col,col*vec3(.935,.995,1.03),smoothstep(.48,.02,l)*.55);
      col=mix(col,col*vec3(1.03,1.0,.945),smoothstep(.5,.98,l)*.6);
      // gentle saturation + contrast
      col=mix(vec3(l),col,1.06);
      col=(col-.5)*1.025+.5;
      // lens vignette
      vec2 q=uv-.5;
      col*=1.0-uVignette*smoothstep(.24,.85,length(q*vec2(1.03,1.0)));
      // fine film grain
      float g=hash(uv*vec2(1280.0,720.0)+fract(uTime*.37)*vec2(31.7,17.3));
      col+=(g-.5)*.016;
      gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
    }`
};
const gradePass=new ShaderPass(gradeShader);
composer.addPass(gradePass);

function applyRenderSize(ratio){
  perf.ratio=clamp(ratio,.62,perf.maxRatio);
  renderer.setPixelRatio(perf.ratio);
  renderer.setSize(innerWidth,innerHeight,false);
  composer.setPixelRatio(perf.ratio);
  composer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/Math.max(1,innerHeight);
  camera.updateProjectionMatrix();
}
applyRenderSize(perf.ratio);
window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/Math.max(1,innerHeight);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(perf.ratio);
  renderer.setSize(innerWidth,innerHeight,false);
  composer.setPixelRatio(perf.ratio);
  composer.setSize(innerWidth,innerHeight);
});

function updateDynamicRes(raw){
  if(raw>.25||document.hidden)return; // tab was backgrounded; ignore stall
  perf.warm+=raw;
  perf.acc+=raw;perf.frames++;
  if(perf.acc>=1.35){
    const fps=perf.frames/perf.acc;perf.acc=0;perf.frames=0;
    if(perf.warm<2.2)return;
    if(fps<40){perf.bad++;perf.good=0;}else if(fps>56){perf.good++;perf.bad=0;}else{perf.bad=0;perf.good=0;}
    if(perf.bad>=2&&perf.ratio>.64){perf.bad=0;applyRenderSize(perf.ratio-.12);}
    else if(perf.good>=4&&perf.ratio<perf.maxRatio-.01){perf.good=0;applyRenderSize(perf.ratio+.07);}
  }
}

/* ---------------- camera label / toasts ---------------- */
let lastCamKey='intro';
function camKey(){ return introDone?(camState.manual?'manual':'m'+camState.modeIdx):'intro'; }
function refreshCameraLabel(){
  const lab=currentCamLabel();
  if(elModeText&&elModeText.textContent!==lab.main)elModeText.textContent=lab.main;
  const key=camKey();
  if(key!==lastCamKey){
    lastCamKey=key;
    if(introDone){
      if(camState.manual)showToast('🎥 自由视角 · 拖动环绕 / 滚轮缩放',1500);
      else{const m=MODES[camState.modeIdx];showToast('🎥 '+m.label+' · '+m.en,1500);}
    }
  }
}

/* ---------------- interaction state ---------------- */
const keys={up:false,down:false};
let lastSpeedToast=0;
const FUN_LIST=['fish','sneeze','butterfly','puddle','downhill','turtle','seagullLand','pant','bell'];

function togglePause(){
  ride.paused=!ride.paused;
  const b=elControls?elControls.querySelector('[data-act="pause"]'):null;
  if(b)b.classList.toggle('active',ride.paused);
  showToast(ride.paused?'⏸ 已暂停 · 空格 / SPACE 继续':'▶ 继续骑行！',1500);
}
function toggleSound(){
  if(!audio.ctx){
    ensureAudio();
    if(audio.ctx){audio.enabled=true;updateSoundChip();showToast('🔊 海岸之声已开启 · 建议佩戴耳机',1600);}
    else showToast('🔇 当前环境无法播放声音',1500);
    return;
  }
  audio.enabled=!audio.enabled;
  if(audio.enabled&&audio.ctx.state==='suspended')audio.ctx.resume().catch(()=>{});
  updateSoundChip();
  showToast(audio.enabled?'🔊 声音开启':'🔇 已静音',1200);
}
function triggerBell(){
  kickPouch(.05);
  if(!activeEvent&&introDone){startEvent('bell');}
  else{bellShake=1;sfxBell();}
}
function triggerFun(){
  ensureAudio();
  if(!introDone){queuedFun=true;showToast('🎭 趣味桥段排队中…',1400);return;}
  if(activeEvent){queuedFun=true;showToast('🎭 已排队 · 下一个整活马上来',1400);return;}
  const name=pickFun(FUN_LIST,lastEventName);
  if(!startEvent(name))queuedFun=true;
}
function toggleFullscreen(){
  if(!document.fullscreenElement){
    const p=stage.requestFullscreen?stage.requestFullscreen():null;
    if(p&&p.catch)p.catch(()=>showToast('⚠️ 全屏不可用',1200));
  }else if(document.exitFullscreen){
    document.exitFullscreen().catch(()=>{});
  }
}
document.addEventListener('fullscreenchange',()=>{
  const b=elControls?elControls.querySelector('[data-act="full"]'):null;
  if(b)b.classList.toggle('active',!!document.fullscreenElement);
});
function toggleUI(){
  if(!elUI)return;
  const hidden=elUI.classList.toggle('hidden');
  if(!hidden)showToast('🖥 界面已显示',1000);
}
function speedToast(up){
  const now=performance.now();
  if(now-lastSpeedToast<650)return;
  lastSpeedToast=now;
  showToast(up?'⚡ 加速！':'🐢 慢一点～',850);
}

function resetAll(){
  ride.distance=0;ride.speed=6.5;ride.targetSpeed=6.5;ride.crank=0;ride.wheel=0;
  ride.paused=false;ride.boost=0;ride.brake=0;ride.effort=.6;ride.bump=0;ride.bumpVel=0;
  ride.lean=0;ride.leanVel=0;ride.pitch=0;ride.pitchVel=0;ride.yaw=0;ride.eventBoost=0;ride.time=0;
  ride.uphill=0;ride.downhill=0;
  activeEvent=null;nextEventIn=2.6;lastEventName='';queuedFun=false;bellShake=0;
  introFlags.glasses=false;introFlags.gull=false;gullPass.t=-1;introDone=false;
  butterfly.visible=false;turtle.visible=false;puddle.visible=false;heroGull.visible=false;
  fishBodyGroup.position.set(0,0,0);fishBodyGroup.rotation.set(0,0,0);
  bellGroup.rotation.set(0,0,0);
  resetAnim();
  rig.wingWR=0;rig.wingWL=0;rig.jaw=0;rig.slide=0;rig.tilt=0;rig.glassesPush=0;rig.cross=0;rig.eyeTarget=0;rig.eyeYaw=0;rig.eyePitch=0;
  rig.eyeWide=0;rig.brow=.78;rig.forward=0;rig.sitUp=0;rig.rollExtra=0;rig.bobExtra=0;rig.tongue=0;rig.blink=0;
  rig.belly=0;rig.bellyVel=0;rig.bump=0;rig.bumpVel=0;rig.lean=0;rig.leanVel=0;rig.lastJaw=0;
  rig.headPos.set(0,2.875,-.242);rig.headVel.set(0,0,0);
  rig.headRotX=0;rig.headRotY=0;rig.headRotZ=0;rig.headRotVelX=0;rig.headRotVelY=0;rig.headRotVelZ=0;
  pouchJiggle=0;pouchJiggleVel=0;pouchRipple=1;
  keys.up=false;keys.down=false;
  audio.pant=0;audio.pantTarget=0;setPant(0);
  resetCamera();lastCamKey='intro';
  const bb=elControls?elControls.querySelector('[data-act="pause"]'):null;
  if(bb)bb.classList.remove('active');
  const hb=elControls?elControls.querySelector('[data-act="hide"]'):null;
  updateRoot(0);bikeRoot.updateMatrixWorld(true);
  updateRig(0);updateCamera(0);camera.updateMatrixWorld(true);
  showToast('🔄 重新开始 · 开场重播',1600);
}

/* ---------------- event / input wiring ---------------- */
window.addEventListener('pointerdown',e=>{
  const t=e.target;
  if(t&&t.closest&&t.closest('#soundChip,[data-act="sound"]'))return;
  ensureAudio();
},{capture:true,passive:true});

if(elControls){
  elControls.addEventListener('click',e=>{
    const btn=e.target.closest?e.target.closest('[data-act]'):null;
    if(!btn)return;
    const act=btn.dataset.act;
    if(act==='sound'){toggleSound();return;}
    ensureAudio();
    if(act==='cam'){
      nextCamera();
      btn.classList.add('active');setTimeout(()=>btn.classList.remove('active'),260);
    }
    else if(act==='bell'){triggerBell();btn.classList.add('active');setTimeout(()=>btn.classList.remove('active'),220);}
    else if(act==='jump'){triggerFun();btn.classList.add('active');setTimeout(()=>btn.classList.remove('active'),220);}
    else if(act==='pause')togglePause();
    else if(act==='full')toggleFullscreen();
    else if(act==='hide')toggleUI();
  });
}
if(elSoundChip)elSoundChip.addEventListener('click',()=>toggleSound());
if(elAudioPrompt)elAudioPrompt.addEventListener('click',()=>ensureAudio());

function normKey(e){
  if(e.code)return e.code;
  const k=(e.key||'').toLowerCase();
  if(k===' '||k==='spacebar')return 'Space';
  if(k==='arrowup')return 'ArrowUp';
  if(k==='arrowdown')return 'ArrowDown';
  if(k.length===1&&k>='a'&&k<='z')return 'Key'+k.toUpperCase();
  return '';
}
const lastKeyDown={};
window.addEventListener('keydown',e=>{
  const c=normKey(e);
  const now=performance.now();
  if(c&&now-lastKeyDown[c]<36&&!e.repeat)return; // collapse duplicated keydown deliveries
  if(c)lastKeyDown[c]=now;
  if(c==='Space'||c==='ArrowUp'||c==='ArrowDown'||c==='KeyW'||c==='KeyS'||c==='KeyC'||c==='KeyB'||c==='KeyJ'||c==='KeyF'||c==='KeyH'||c==='KeyM'||c==='KeyR'){
    e.preventDefault();
  }
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(c==='KeyM'){
    if(!e.repeat)toggleSound();
    return;
  }
  if(c==='KeyW'||c==='ArrowUp'){
    ensureAudio();
    keys.up=true;
    if(!e.repeat){ride.targetSpeed=clamp(ride.targetSpeed+.55,ride.minSpeed,ride.maxSpeed);speedToast(true);}
    return;
  }
  if(c==='KeyS'||c==='ArrowDown'){
    ensureAudio();
    keys.down=true;
    if(!e.repeat){ride.targetSpeed=clamp(ride.targetSpeed-.7,ride.minSpeed,ride.maxSpeed);speedToast(false);}
    return;
  }
  ensureAudio();
  if(e.repeat)return;
  switch(c){
    case 'Space':togglePause();break;
    case 'KeyC':nextCamera();break;
    case 'KeyB':triggerBell();break;
    case 'KeyJ':triggerFun();break;
    case 'KeyF':toggleFullscreen();break;
    case 'KeyH':toggleUI();break;
    case 'KeyR':resetAll();break;
  }
});
window.addEventListener('keyup',e=>{
  const c=normKey(e);
  if(c)delete lastKeyDown[c];
  if(c==='KeyW'||c==='ArrowUp')keys.up=false;
  if(c==='KeyS'||c==='ArrowDown')keys.down=false;
});
window.addEventListener('blur',()=>{keys.up=false;keys.down=false;});

/* ---------------- simulation pieces ---------------- */
function updatePhysics(dt){
  if(keys.up)ride.targetSpeed=clamp(ride.targetSpeed+3.1*dt,ride.minSpeed,ride.maxSpeed);
  if(keys.down)ride.targetSpeed=clamp(ride.targetSpeed-4.4*dt,ride.minSpeed,ride.maxSpeed);
  const gradeAhead=(elevRel(-1.1)-elevRel(-.15))/.95; // + = climbing ahead
  ride.uphill=damp(ride.uphill,clamp(gradeAhead*60,0,1),4.5,dt);
  ride.downhill=damp(ride.downhill,clamp(-gradeAhead*60,0,1),4.5,dt);
  const desired=clamp(ride.targetSpeed+ride.eventBoost-gradeAhead*1.6,ride.minSpeed,ride.maxSpeed+2.7);
  const diff=desired-ride.speed;
  const rate=diff>0?(2.0+Math.max(0,ride.eventBoost)*.8+ride.boost*.5):(3.4+ride.brake);
  const step=rate*dt;
  ride.speed+=clamp(diff,-step,step);
  ride.speed=clamp(ride.speed,ride.minSpeed,ride.maxSpeed+2.8);
  ride.distance+=ride.speed*dt;
  ride.wheel=ride.distance/ride.wheelR;
  ride.crank=ride.wheel/GEAR_RATIO;
  ride.effort=clamp((ride.speed-1.5)/8.8,.24,1.12);
  ride.boost=damp(ride.boost,clamp((ride.speed-Math.max(ride.targetSpeed,6.5))/2.1,0,1),3,dt);
}

function updateRoot(dt){
  // mechanical drive-train sync
  rearWheel.rotation.x=-ride.wheel;
  frontWheel.rotation.x=-ride.wheel;
  crankGroup.rotation.x=-ride.crank;
  pedalR.rotation.x=ride.crank;
  pedalL.rotation.x=ride.crank;
  updateChain();
  // road-following pose: yaw from centreline slope, pitch from grade ahead, roll from curvature + pedal sway
  const slope=centerSlope(-.9);
  const curveAhead=centerSlope(-.55)-centerSlope(-2.1);
  const gradeAhead=(elevRel(-1.15)-elevRel(-.15))/1.0;
  const weave=Math.sin(ride.crank+.4)*.018*ride.effort;
  const roll=curveAhead*9.5+Math.sin(ride.crank)*.026*ride.effort*(1-rig.sitUp*.5)+rig.lean*.45+rig.rollExtra*.30;
  const yaw=Math.atan(slope)+weave*(1-rig.sitUp*.38);
  const pitch=Math.atan2(gradeAhead*1.05,1)+Math.sin(ride.crank*2)*.006*ride.effort+rig.bumpVel*.014-rig.sitUp*.012;
  bikeRoot.position.set(0,elevRel(0)+rig.bump*.18,0);
  bikeRoot.rotation.set(pitch,yaw,roll);
  bikeRoot.updateMatrixWorld(true);
}

function updateScenery(dt){
  const t=ride.time;
  for(const s of scrollers){
    if(!s.pinned){
      s.z+=ride.speed*dt*s.speedFactor;
      if(s.z>WRAP_MAX)s.z-=WRAP_SPAN;
    }
    const x=centerRel(s.z)+s.offX;
    const y=elevRel(s.z)+groundOffset(s.offX)+s.yExtra;
    s.obj.position.set(x,y,s.z);
    if(s.sway){
      s.obj.rotation.set(Math.cos(t*1.05+s.phase*.7)*s.sway*.45,s.rotY+Math.sin(t*.62+s.phase)*s.sway*.4,Math.sin(t*1.25+s.phase)*s.sway);
    }else{
      s.obj.rotation.set(0,s.rotY,0);
    }
    const crown=s.obj.userData.crown;
    if(crown){
      crown.rotation.x=Math.cos(t*.62+s.phase)*.032;
      crown.rotation.z=Math.sin(t*.8+s.phase)*.048;
    }
  }
}

function updateSailboats(){
  const t=ride.time;
  for(const sb of sailboats){
    sb.g.position.set(sb.x+Math.sin(t*.045+sb.ph)*.8,sb.baseY+Math.sin(t*.9+sb.ph)*.07,sb.g.position.z);
    const ry=sb.rot+Math.sin(t*.11+sb.ph)*.05;
    sb.g.rotation.set(Math.sin(t*.55+sb.ph)*.022,ry,Math.sin(t*.7+sb.ph*1.3)*.038);
  }
}

let framesRendered=0,hudAcc=0;
function updateHud(dt){
  refreshCameraLabel();
  hudAcc+=dt;
  if(hudAcc<.045)return;
  hudAcc=0;
  const frac=clamp(ride.speed/14.5,0,1);
  if(elSpeedNeedle)elSpeedNeedle.setAttribute('transform','rotate('+(232+frac*256).toFixed(1)+' 79 79)');
  if(elSpeedArc)elSpeedArc.setAttribute('stroke-dashoffset',(273*(1-frac)).toFixed(1));
  if(elSpeedVal)elSpeedVal.textContent=String(Math.round(ride.speed*3.6)).padStart(2,'0');
  let sub='CRUISING';
  if(ride.paused)sub='PAUSED';
  else if(activeEvent&&activeEvent.name==='pant')sub='PANTING…';
  else if(activeEvent&&activeEvent.name==='downhill')sub='TURBO!';
  else if(ride.boost>.3)sub='BOOSTING';
  else if(ride.downhill>.5)sub='COASTING';
  else if(ride.uphill>.5)sub='CLIMBING';
  else if(ride.speed>ride.targetSpeed+.18)sub='FASTER';
  else if(ride.speed<ride.targetSpeed-.3)sub='BRAKING';
  if(elSpeedSub&&elSpeedSub.textContent!==sub)elSpeedSub.textContent=sub;
}

function frame(){
  requestAnimationFrame(frame);
  const raw=clock.getDelta();
  const dt=ride.paused?0:Math.min(raw,.05);
  if(dt>0)ride.time+=dt;

  // animation targets are rebuilt every frame by events, then smoothed by the rig
  resetAnim();
  ride.eventBoost=0;
  updateEvents(dt);

  if(dt>0)updatePhysics(dt);
  updateRoot(dt);
  updateRig(dt);

  const t=ride.time;
  skyUniforms.uTime.value=t;
  oceanUniforms.uTime.value=t;
  foamMat.uniforms.uTime.value=t;

  updateTerrain();
  updateScenery(dt);
  updateWildflowers(dt);
  updateRails(dt);
  updateRocks(dt);
  updateFlocks(dt);
  updateDolphins(dt);
  updateSplash(dt);
  updateSailboats();

  updateCamera(dt);
  camera.updateMatrixWorld(true);

  updateAudio(raw);
  updateHud(raw);
  gradePass.uniforms.uTime.value=t;

  composer.render();

  framesRendered++;
  if(framesRendered===1){
    window.__pelicanReady=true;
    if(elLoadFill)elLoadFill.style.width='100%';
    if(elLoadStatus)elLoadStatus.textContent='READY · 准备出发';
    setTimeout(()=>{if(elLoader)elLoader.classList.add('done');},700);
    setTimeout(()=>{if(elLoader)elLoader.style.display='none';},2300);
  }
  updateDynamicRes(raw);
}

/* ---------------- debug / photo-mode helper ---------------- */
function debugView(modeIdx=0,t=12){
  activeEvent=null;nextEventIn=1e9;queuedFun=false;
  introFlags.glasses=true;introFlags.gull=true;gullPass.t=-1;
  heroGull.visible=false;butterfly.visible=false;turtle.visible=false;puddle.visible=false;
  fishBodyGroup.position.set(0,0,0);fishBodyGroup.rotation.set(0,0,0);
  ride.time=t;ride.paused=false;ride.speed=6.5;ride.targetSpeed=6.5;ride.boost=0;ride.eventBoost=0;
  introDone=true;camState.manual=false;camState.auto=true;camState.dragging=false;
  camState.modeIdx=clamp(modeIdx|0,0,MODES.length-1);camState.modeT=0;camState.prevMode='';
  const a=MODES[camState.modeIdx].eval(0);
  camState.pos.copy(a.pos);camState.look.copy(a.look);camState.vel.set(0,0,0);camState.lookVel.set(0,0,0);
  camState.fov=a.fov;camState.fovVel=0;lastCamKey='';
  const bb=elControls?elControls.querySelector('[data-act="pause"]'):null;if(bb)bb.classList.remove('active');
}

/* ---------------- boot ---------------- */
window.__pelican={
  get ride(){return ride;},get anim(){return anim;},get rig(){return rig;},get camState(){return camState;},
  get activeEvent(){return activeEvent;},get introDone(){return introDone;},get gullPass(){return gullPass;},
  get audio(){return audio;},get perf(){return perf;},get frames(){return framesRendered;},
  get bloomPass(){return bloomPass;},get gradePass(){return gradePass;},get renderPass(){return renderPass;},get bokeh(){return bokehPass;},
  renderer,scene,camera,THREE,sun,hemi,fill,rim,sky,ocean,
  refs:{wingR,wingL,legR,legL,torsoGroup,pedalR,pedalL,BB,GRIP_L,GRIP_R,headGroup,crankGroup,rearWheel,frontWheel,glassesGroup,helmet,upperBeak,jawGroup,scarfChains,fishGroup,fishBodyGroup,pouch,pelican},
  setTime(t){ride.time=t;},startEvent,nextCamera,resetAll,triggerBell,triggerFun,togglePause,toggleSound,updateRoot,updateCamera,updateRig,debugView
};
resetAnim();
ride.eventBoost=0;
updateRoot(0);
bikeRoot.updateMatrixWorld(true);
updateRig(0);
updateCamera(0);
camera.updateMatrixWorld(true);
if(elAudioPrompt)elAudioPrompt.classList.add('show');
updateSoundChip();
refreshCameraLabel();
requestAnimationFrame(frame);
