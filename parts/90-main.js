/* ============================================================
   POST-PROCESSING, INPUT, HUD AND THE MAIN LOOP
   ============================================================ */
const $=id=>document.getElementById(id);
const elUI=$('ui'), elLoader=$('loader'), elLoadFill=$('loadFill'), elLoadStatus=$('loadStatus'), elLoadPct=$('loadPct');
const elModeState=$('modeState'), elModeIndex=$('modeIndex'), elModeText=$('modeText'), elModeSub=$('modeSub'), elDirTitle=$('dirTitle');
const elDirector=$('director'), elCamSegs=$('camSegs'), elCamPrev=$('camPrev'), elCamNext=$('camNext');
const elSoundChip=$('soundChip'), elSoundLabel=$('soundLabel'), elHelpBtn=$('helpBtn');
const elToast=$('toast'), elAudioPrompt=$('audioPrompt'), elControls=$('controls');
const elSpeedo=$('speedo'), elSpeedVal=$('speedVal'), elSpeedNeedle=$('needle'), elSpeedArc=$('speedArc'), elSpeedSub=$('speedSub');
const elSpeedSet=$('speedSet'), elSpeedTicks=$('speedTicks'), elThrottle=$('throttle');
const elPauseOverlay=$('pauseOverlay'), elHelpOverlay=$('helpOverlay');
const elPauseCam=$('pauseCam'), elPauseSpeed=$('pauseSpeed'), elPauseDist=$('pauseDist');
const elEventCard=$('eventCard'), elEvEmoji=$('evEmoji'), elEvTitle=$('evTitle'), elEvSub=$('evSub'), elEvFill=$('evFill');
const elPhotoBadge=$('photoBadge');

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
function hideAudioPrompt(){
  if(elAudioPrompt)elAudioPrompt.classList.remove('show');
  document.body.classList.remove('audio-pending');
}
function updateSoundChip(){
  if(!elSoundChip)return;
  const on=!!(audio.ctx&&audio.enabled), has=!!audio.ctx;
  if(elSoundLabel)elSoundLabel.textContent=on?'SOUND ON':(has?'MUTED':'SOUND OFF');
  elSoundChip.classList.toggle('on',on);
  elSoundChip.classList.toggle('muted',has&&!on);
  elSoundChip.setAttribute('aria-pressed',on?'true':'false');
  elSoundChip.setAttribute('aria-label',on?'声音已开启，点击静音（M）':(has?'声音已静音，点击开启（M）':'开启海岸之声（M）'));
  elSoundChip.title=on?'静音 (M)':(has?'恢复声音 (M)':'开启声音 (M)');
  const sb=ACT_BTN('sound');
  if(sb){sb.classList.toggle('active',on);sb.setAttribute('aria-label',on?'静音（M）':'开启声音（M）');}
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
  document.body.classList.toggle('lowfx',perf.ratio<=.8);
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

/* ---------------- camera director / overlay state ---------------- */
let lastCamKey='intro', lastDirKey='', lastEvKey='', evShown=false, photoTimer=0, helpOpen=false, helpPrevPaused=false;
function camKey(){ return introDone?(camState.manual?'manual':'m'+camState.modeIdx):'intro'; }
function swapTitle(){
  if(!elDirTitle)return;
  elDirTitle.classList.remove('swap');void elDirTitle.offsetWidth;elDirTitle.classList.add('swap');
}
const pad2=n=>String(n).padStart(2,'0');
function updateDirector(){
  if(!elDirector)return;
  let state,title,sub,index,seg=-1,frac=0;
  if(!introDone){
    state='CINEMATIC INTRO';title='OPENING SEQUENCE';sub='电影开场';index='PROLOGUE';
  }else if(camState.manual){
    state='FREE LOOK';title='FREE CAMERA';sub='拖动环绕 · 滚轮缩放 · ESC 返回';index='MANUAL';
  }else{
    const m=MODES[camState.modeIdx];
    state=ride.paused?'PAUSED · AUTO CINEMA':'AUTO CINEMA';
    title=m.en;sub=m.label;index='CAM '+pad2(camState.modeIdx+1)+' / '+pad2(MODES.length);
    seg=camState.modeIdx;frac=clamp(camState.modeT/m.dur,0,1);
  }
  elDirector.classList.toggle('is-free',introDone&&camState.manual);
  elDirector.classList.toggle('is-paused',ride.paused);
  document.body.classList.toggle('in-intro',!introDone);
  if(elCamPrev)elCamPrev.disabled=!introDone;
  if(elCamNext)elCamNext.disabled=!introDone;
  const key=[state,title,sub,index].join('|');
  if(key!==lastDirKey){
    lastDirKey=key;
    if(elModeState&&elModeState.textContent!==state)elModeState.textContent=state;
    if(elModeIndex&&elModeIndex.textContent!==index)elModeIndex.textContent=index;
    if(elModeText&&elModeText.textContent!==title)elModeText.textContent=title;
    if(elModeSub&&elModeSub.textContent!==sub)elModeSub.textContent=sub;
  }
  if(elCamSegs){
    const btns=elCamSegs.children;
    for(let i=0;i<btns.length;i++){
      const b=btns[i],on=i===seg,bar=b.firstElementChild;
      if(b.classList.contains('active')!==on){
        b.classList.toggle('active',on);
        if(on)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
      }
      if(bar){
        const v=on?frac:0,prev=b._v===undefined?-1:b._v;
        if(Math.abs(prev-v)>.004||prev<0){b._v=v;bar.style.transform='scaleX('+v.toFixed(3)+')';}
      }
    }
  }
}
function refreshCameraLabel(){
  updateDirector();
  const key=camKey();
  if(key!==lastCamKey){
    lastCamKey=key;
    if(introDone&&key!=='intro'){
      swapTitle();
      if(camState.manual)showToast('🎥 自由视角 · 拖动环绕 / 滚轮缩放',1700);
      else{const m=MODES[camState.modeIdx];showToast('🎥 '+pad2(camState.modeIdx+1)+' / '+pad2(MODES.length)+' · '+m.label+' — '+m.en,1600);}
    }
  }
}

/* ---------------- interaction state ---------------- */
const keys={up:false,down:false};
let lastSpeedToast=0;
const FUN_LIST=['fish','sneeze','butterfly','puddle','downhill','turtle','seagullLand','pant','bell'];
const EVENT_META={
  glasses:['🤓','墨镜滑落','推一推，看清镜头'],
  bell:['🔔','叮铃铃','借过借过！'],
  fish:['🐟','小鱼抗议','放我下来！！'],
  butterfly:['🦋','蝴蝶歇脚','借你鼻尖停一停'],
  seagullLand:['🕊️','海鸥搭车','这顶头盔不错'],
  pant:['💨','上坡喘气','我没事…还能骑…'],
  downhill:['🌊','下坡起飞','张开双翅，冲！'],
  sneeze:['🤧','阿——嚏','惊天动地的一喷'],
  puddle:['💦','水坑溅花','稳住——'],
  turtle:['🐢','乌龟慢行','年轻人，慢点骑～'],
  glance:['👀','偷瞄镜头','嗯？在拍我？']
};
function ACT_BTN(act){ return elControls?elControls.querySelector('[data-act="'+act+'"]'):null; }
function pulseAct(act,ms=260){
  const b=ACT_BTN(act);if(!b)return;
  b.classList.remove('pulse');void b.offsetWidth;b.classList.add('pulse');
  clearTimeout(b._pulseT);b._pulseT=setTimeout(()=>b.classList.remove('pulse'),ms);
}
function fillPauseStats(){
  if(elPauseCam){
    let txt='开场 · 电影运镜';
    if(introDone)txt=camState.manual?'自由视角':(pad2(camState.modeIdx+1)+' · '+MODES[camState.modeIdx].label);
    elPauseCam.textContent=txt;
  }
  if(elPauseSpeed)elPauseSpeed.textContent=Math.round(ride.speed*3.6)+' KM/H';
  if(elPauseDist)elPauseDist.textContent=(ride.distance/1000).toFixed(2)+' KM';
}
function syncOverlays(){
  const showPause=ride.paused&&!helpOpen;
  if(elPauseOverlay){elPauseOverlay.classList.toggle('show',showPause);elPauseOverlay.setAttribute('aria-hidden',showPause?'false':'true');}
  if(elHelpOverlay){elHelpOverlay.classList.toggle('show',helpOpen);elHelpOverlay.setAttribute('aria-hidden',helpOpen?'false':'true');}
  document.body.classList.toggle('is-paused',showPause);
  document.body.classList.toggle('help-open',helpOpen);
  const pb=ACT_BTN('pause');
  if(pb){
    pb.classList.toggle('active',ride.paused);
    pb.setAttribute('aria-pressed',ride.paused?'true':'false');
    pb.setAttribute('aria-label',ride.paused?'继续骑行（空格）':'暂停（空格）');
    pb.title=ride.paused?'继续骑行（空格）':'暂停（空格）';
  }
  if(showPause)fillPauseStats();
}
function setPaused(v){
  const next=!!v;
  if(next){keys.up=false;keys.down=false;}
  ride.paused=next;syncOverlays();
}
function togglePause(){
  setPaused(!ride.paused);
  pulseAct('pause');
  showToast(ride.paused?'⏸ 已暂停 · 空格继续':'▶ 继续骑行！',1200);
}
function openHelp(){
  if(helpOpen)return;
  helpOpen=true;helpPrevPaused=ride.paused;keys.up=false;keys.down=false;ride.paused=true;syncOverlays();
}
function closeHelp(){
  if(!helpOpen)return;
  helpOpen=false;ride.paused=helpPrevPaused;syncOverlays();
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
  pulseAct('sound');
}
function triggerBell(){
  kickPouch(.05);
  if(ride.paused&&!helpOpen){showToast('⏸ 暂停中 · 先按空格继续骑行',1200);return;}
  if(!activeEvent&&introDone){startEvent('bell');}else{bellShake=1;sfxBell();}
  pulseAct('bell',220);
}
function triggerFun(){
  ensureAudio();
  if(ride.paused&&!helpOpen){showToast('⏸ 暂停中 · 先按空格继续骑行',1200);return;}
  if(!introDone){queuedFun=true;showToast('🎭 趣味桥段排队中…',1400);pulseAct('jump',220);return;}
  if(activeEvent){queuedFun=true;showToast('🎭 已排队 · 下一个整活马上来',1400);pulseAct('jump',220);return;}
  const name=pickFun(FUN_LIST,lastEventName);
  if(!startEvent(name))queuedFun=true;
  pulseAct('jump',220);
}
function toggleFullscreen(){
  if(!document.fullscreenElement){
    const p=stage.requestFullscreen?stage.requestFullscreen():null;
    if(p&&p.catch)p.catch(()=>showToast('⚠️ 全屏不可用',1200));
  }else if(document.exitFullscreen){
    document.exitFullscreen().catch(()=>{});
  }
  pulseAct('full');
}
document.addEventListener('fullscreenchange',()=>{
  const b=ACT_BTN('full');
  if(b){b.classList.toggle('active',!!document.fullscreenElement);b.setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏');}
});
function toggleUI(){
  const hidden=document.body.classList.toggle('ui-hidden');
  clearTimeout(photoTimer);
  if(!hidden){
    if(elPhotoBadge)elPhotoBadge.classList.remove('show');
    showToast('🖥 界面已显示',1000);
  }else if(elPhotoBadge){
    elPhotoBadge.classList.add('show');
    photoTimer=setTimeout(()=>elPhotoBadge.classList.remove('show'),3000);
  }
  pulseAct('hide');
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
  scarfAcc=0;scarfChains.forEach(c=>c.init=false);
  rig.wingWR=0;rig.wingWL=0;rig.jaw=0;rig.slide=0;rig.tilt=0;rig.glassesPush=0;rig.cross=0;rig.eyeTarget=0;rig.eyeYaw=0;rig.eyePitch=0;
  rig.eyeWide=0;rig.brow=.78;rig.forward=0;rig.sitUp=0;rig.rollExtra=0;rig.bobExtra=0;rig.tongue=0;rig.blink=0;
  rig.belly=0;rig.bellyVel=0;rig.bump=0;rig.bumpVel=0;rig.lean=0;rig.leanVel=0;rig.lastJaw=0;
  rig.headPos.set(0,2.875,-.242);rig.headVel.set(0,0,0);
  rig.headRotX=0;rig.headRotY=0;rig.headRotZ=0;rig.headRotVelX=0;rig.headRotVelY=0;rig.headRotVelZ=0;
  pouchJiggle=0;pouchJiggleVel=0;pouchRipple=1;
  keys.up=false;keys.down=false;
  audio.pant=0;audio.pantTarget=0;setPant(0);
  helpOpen=false;helpPrevPaused=false;ride.paused=false;
  lastDirKey='';lastEvKey='';evShown=false;
  if(elEventCard)elEventCard.classList.remove('show','queued');
  document.body.classList.remove('dragging');
  resetCamera();lastCamKey='intro';
  updateRoot(0);bikeRoot.updateMatrixWorld(true);
  updateRig(0);updateCamera(0);camera.updateMatrixWorld(true);
  syncOverlays();updateDirector();
  showToast('🔄 重新开始 · 开场重播',1600);
}

/* ---------------- HUD construction / wiring ---------------- */
function pulseThrottle(dir){
  if(!elThrottle)return;
  const b=elThrottle.querySelector('[data-speed="'+dir+'"]');if(!b)return;
  b.classList.add('held');clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove('held'),150);
}
function initHud(){
  // speedometer tick marks (140° → 400°, same sweep as the arc)
  if(elSpeedTicks&&!elSpeedTicks.children.length){
    const NS='http://www.w3.org/2000/svg',N=45;
    for(let i=0;i<N;i++){
      const big=i%5===0,ang=(GAUGE_START+GAUGE_SWEEP*i/(N-1))*Math.PI/180;
      const r1=big?61:65.5,r2=69.5;
      const ln=document.createElementNS(NS,'line');
      ln.setAttribute('x1',(90+Math.sin(ang)*r1).toFixed(2));ln.setAttribute('y1',(90-Math.cos(ang)*r1).toFixed(2));
      ln.setAttribute('x2',(90+Math.sin(ang)*r2).toFixed(2));ln.setAttribute('y2',(90-Math.cos(ang)*r2).toFixed(2));
      if(big)ln.setAttribute('class','major');
      elSpeedTicks.appendChild(ln);
    }
  }
  // camera selector segments
  if(elCamSegs&&!elCamSegs.children.length){
    MODES.forEach((m,i)=>{
      const b=document.createElement('button');
      b.type='button';b.dataset.cam=String(i);
      b.title=pad2(i+1)+' · '+m.label+' / '+m.en;
      b.setAttribute('aria-label','机位 '+(i+1)+'：'+m.label);
      b.appendChild(document.createElement('b'));
      elCamSegs.appendChild(b);
    });
  }
  if(elCamSegs)elCamSegs.addEventListener('click',e=>{
    const b=e.target.closest?e.target.closest('button[data-cam]'):null;if(!b||!introDone)return;
    setCamera(+b.dataset.cam);lastCamKey='';refreshCameraLabel();pulseAct('cam');
    if(e.detail>0)b.blur();
  });
  if(elCamPrev)elCamPrev.addEventListener('click',e=>{
    if(!introDone)return;prevCamera();lastCamKey='';refreshCameraLabel();
    if(e.detail>0)elCamPrev.blur();
  });
  if(elCamNext)elCamNext.addEventListener('click',e=>{
    if(!introDone)return;nextCamera();lastCamKey='';refreshCameraLabel();
    if(e.detail>0)elCamNext.blur();
  });
  if(elHelpBtn)elHelpBtn.addEventListener('click',e=>{openHelp();if(e.detail>0)elHelpBtn.blur();});
  if(elControls)elControls.addEventListener('click',e=>{
    const btn=e.target.closest?e.target.closest('[data-act]'):null;if(!btn)return;
    const act=btn.dataset.act;
    if(act==='sound'){toggleSound();if(e.detail>0)btn.blur();return;}
    ensureAudio();
    if(act==='cam'){nextCamera();lastCamKey='';refreshCameraLabel();pulseAct('cam');}
    else if(act==='bell')triggerBell();
    else if(act==='jump')triggerFun();
    else if(act==='pause')togglePause();
    else if(act==='full')toggleFullscreen();
    else if(act==='hide')toggleUI();
    if(e.detail>0)btn.blur();
  });
  if(elSoundChip)elSoundChip.addEventListener('click',e=>{toggleSound();if(e.detail>0)elSoundChip.blur();});
  if(elAudioPrompt){
    elAudioPrompt.addEventListener('click',()=>ensureAudio());
    elAudioPrompt.addEventListener('keydown',e=>{if(e.key==='Enter')ensureAudio();});
  }
  if(elPauseOverlay)elPauseOverlay.addEventListener('click',e=>{
    const b=e.target.closest?e.target.closest('[data-overlay]'):null;
    if(b){
      const act=b.dataset.overlay;
      if(act==='resume'){setPaused(false);showToast('▶ 继续骑行！',1200);pulseAct('pause');}
      else if(act==='restart')resetAll();
      else if(act==='help')openHelp();
      return;
    }
    if(e.target===elPauseOverlay){setPaused(false);showToast('▶ 继续骑行！',1200);pulseAct('pause');}
  });
  if(elHelpOverlay)elHelpOverlay.addEventListener('click',e=>{
    const b=e.target.closest?e.target.closest('[data-overlay]'):null;
    if(b&&b.dataset.overlay==='closeHelp'){closeHelp();return;}
    if(e.target===elHelpOverlay)closeHelp();
  });
  // throttle +/- buttons: hold to accelerate / brake, tap = one step
  if(elThrottle){
    elThrottle.querySelectorAll('[data-speed]').forEach(btn=>{
      const up=btn.dataset.speed==='up';
      const step=()=>{
        ensureAudio();
        if(ride.paused||helpOpen)return;
        if(up){keys.up=true;ride.targetSpeed=clamp(ride.targetSpeed+.55,ride.minSpeed,ride.maxSpeed);speedToast(true);pulseThrottle('up');}
        else{keys.down=true;ride.targetSpeed=clamp(ride.targetSpeed-.7,ride.minSpeed,ride.maxSpeed);speedToast(false);pulseThrottle('down');}
      };
      const stop=()=>{btn.classList.remove('held');if(up)keys.up=false;else keys.down=false;};
      btn.addEventListener('pointerdown',e=>{
        if(e.pointerType==='mouse'&&e.button!==0)return;
        step();
        if(ride.paused||helpOpen)return;
        btn.classList.add('held');
        try{btn.setPointerCapture(e.pointerId);}catch(_){}
      });
      btn.addEventListener('pointerup',stop);btn.addEventListener('pointercancel',stop);btn.addEventListener('lostpointercapture',stop);
      btn.addEventListener('click',e=>{
        if(e.detail===0){
          ensureAudio();
          if(ride.paused||helpOpen)return;
          if(up){ride.targetSpeed=clamp(ride.targetSpeed+.55,ride.minSpeed,ride.maxSpeed);speedToast(true);pulseThrottle('up');}
          else{ride.targetSpeed=clamp(ride.targetSpeed-.7,ride.minSpeed,ride.maxSpeed);speedToast(false);pulseThrottle('down');}
        }else btn.blur();
      });
    });
  }
  syncOverlays();
  updateDirector();
}

window.addEventListener('pointerdown',e=>{
  const t=e.target;
  if(t&&t.closest&&t.closest('#soundChip,[data-act="sound"]'))return;
  ensureAudio();
},{capture:true,passive:true});

function normKey(e){
  if(e.code)return e.code;
  const k=(e.key||'').toLowerCase();
  if(k===' '||k==='spacebar')return 'Space';
  if(k==='arrowup')return 'ArrowUp';
  if(k==='arrowdown')return 'ArrowDown';
  if(k==='escape'||k==='esc')return 'Escape';
  if(k==='f1')return 'F1';
  if(k==='?')return 'Slash';
  if(k.length===1&&k>='a'&&k<='z')return 'Key'+k.toUpperCase();
  if(k.length===1&&k>='1'&&k<='9')return 'Digit'+k;
  return '';
}
const lastKeyDown={};
window.addEventListener('keydown',e=>{
  const c=normKey(e);
  const now=performance.now();
  if(c&&now-lastKeyDown[c]<36&&!e.repeat)return; // collapse duplicated keydown deliveries
  if(c)lastKeyDown[c]=now;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  // help sheet is modal: only Esc / ? / F1 close it
  if(helpOpen){
    if(c==='Escape'||((c==='Slash'||c==='F1')&&!e.repeat)){e.preventDefault();closeHelp();}
    return;
  }
  const ae=document.activeElement,onBtn=!!(ae&&ae.tagName==='BUTTON');
  if(onBtn&&(c==='Space'||c==='Enter'))return; // let focused buttons activate natively
  const isDigit=/^Digit[1-9]$/.test(c);
  if(isDigit||['Space','ArrowUp','ArrowDown','KeyW','KeyS','KeyC','KeyB','KeyJ','KeyF','KeyH','KeyM','KeyR','Escape','Slash','F1'].includes(c))e.preventDefault();
  if(c==='Slash'||c==='F1'){if(!e.repeat)openHelp();return;}
  if(c==='Escape'){
    if(!e.repeat){
      if(camState.manual){exitManual();lastCamKey='';}
      else if(ride.paused){setPaused(false);showToast('▶ 继续骑行！',1200);pulseAct('pause');}
    }
    return;
  }
  if(c==='KeyM'){if(!e.repeat)toggleSound();return;}
  if(c==='KeyW'||c==='ArrowUp'){
    ensureAudio();
    if(ride.paused)return;
    keys.up=true;
    if(!e.repeat){ride.targetSpeed=clamp(ride.targetSpeed+.55,ride.minSpeed,ride.maxSpeed);speedToast(true);pulseThrottle('up');}
    return;
  }
  if(c==='KeyS'||c==='ArrowDown'){
    ensureAudio();
    if(ride.paused)return;
    keys.down=true;
    if(!e.repeat){ride.targetSpeed=clamp(ride.targetSpeed-.7,ride.minSpeed,ride.maxSpeed);speedToast(false);pulseThrottle('down');}
    return;
  }
  ensureAudio();
  if(e.repeat)return;
  if(isDigit){
    const n=+c.slice(5);
    if(n>=1&&n<=MODES.length){setCamera(n-1);lastCamKey='';refreshCameraLabel();pulseAct('cam');}
    return;
  }
  switch(c){
    case 'Space':togglePause();break;
    case 'KeyC':nextCamera();lastCamKey='';refreshCameraLabel();pulseAct('cam');break;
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
const GAUGE_MAX_KMH=40,GAUGE_START=225,GAUGE_SWEEP=270;
let lastHudSpeed=-1,lastHudSet=-9,lastHudSub='',lastHudBoost=null,lastHudKmh=-1;
function updateEventCard(){
  const show=!!(introDone&&activeEvent&&!helpOpen);
  if(show){
    const meta=EVENT_META[activeEvent.name]||['🎭','整活中','…'];
    const key=activeEvent.name+'|'+meta.join('|');
    if(key!==lastEvKey){
      lastEvKey=key;
      if(elEvEmoji)elEvEmoji.textContent=meta[0];
      if(elEvTitle)elEvTitle.textContent=meta[1];
      if(elEvSub)elEvSub.textContent=meta[2];
    }
    if(elEvFill){
      const p=clamp(activeEvent.t/Math.max(.01,activeEvent.dur),0,1);
      elEvFill.style.transform='scaleX('+p.toFixed(3)+')';
    }
    if(elEventCard){
      const q=!!queuedFun;
      if(elEventCard.classList.contains('queued')!==q)elEventCard.classList.toggle('queued',q);
    }
  }
  if(evShown!==show){
    evShown=show;
    if(elEventCard){elEventCard.classList.toggle('show',show);if(!show)elEventCard.classList.remove('queued');}
  }
}
function updateHud(dt){
  refreshCameraLabel();
  updateEventCard();
  hudAcc+=dt;
  if(hudAcc<.045)return;
  hudAcc=0;
  const kmh=ride.speed*3.6,frac=clamp(kmh/GAUGE_MAX_KMH,0,1);
  if(elSpeedNeedle)elSpeedNeedle.setAttribute('transform','rotate('+(GAUGE_START+GAUGE_SWEEP*frac).toFixed(1)+' 90 90)');
  if(elSpeedArc)elSpeedArc.setAttribute('stroke-dashoffset',(100*(1-frac)).toFixed(2));
  const shown=Math.round(kmh);
  if(elSpeedVal&&shown!==lastHudSpeed){lastHudSpeed=shown;elSpeedVal.textContent=String(shown).padStart(2,'0');}
  const tf=clamp(ride.targetSpeed*3.6/GAUGE_MAX_KMH,0,1);
  if(elSpeedSet&&Math.abs(tf-lastHudSet)>.003){
    lastHudSet=tf;const a=(GAUGE_START+GAUGE_SWEEP*tf)*Math.PI/180;
    elSpeedSet.setAttribute('cx',(90+74*Math.sin(a)).toFixed(2));elSpeedSet.setAttribute('cy',(90-74*Math.cos(a)).toFixed(2));
  }
  let sub='CRUISING';
  if(ride.paused)sub='PAUSED';
  else if(activeEvent&&activeEvent.name==='pant')sub='PANTING…';
  else if(activeEvent&&activeEvent.name==='downhill')sub='TURBO!';
  else if(ride.boost>.3)sub='BOOSTING';
  else if(ride.downhill>.5)sub='COASTING';
  else if(ride.uphill>.5)sub='CLIMBING';
  else if(ride.speed>ride.targetSpeed+.18)sub='FASTER';
  else if(ride.speed<ride.targetSpeed-.3)sub='BRAKING';
  if(elSpeedSub&&sub!==lastHudSub&&elSpeedSub.textContent!==sub){lastHudSub=sub;elSpeedSub.textContent=sub;}
  const boost=ride.boost>.28||!!(activeEvent&&activeEvent.name==='downhill');
  if(elSpeedo&&boost!==lastHudBoost){lastHudBoost=boost;elSpeedo.classList.toggle('boost',boost);}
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
    if(elLoadPct)elLoadPct.textContent='100%';
    if(elLoadStatus){elLoadStatus.classList.remove('warn');elLoadStatus.textContent='READY · 准备出发';}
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
  camState.fov=a.fov;camState.fovVel=0;lastCamKey='';lastDirKey='';
  helpOpen=false;helpPrevPaused=false;ride.paused=false;
  if(elEventCard)elEventCard.classList.remove('show','queued');evShown=false;
  document.body.classList.remove('dragging');
  syncOverlays();
}

/* ---------------- boot ---------------- */
window.__pelican={
  get ride(){return ride;},get anim(){return anim;},get rig(){return rig;},get camState(){return camState;},
  get activeEvent(){return activeEvent;},get introDone(){return introDone;},get gullPass(){return gullPass;},
  get audio(){return audio;},get perf(){return perf;},get frames(){return framesRendered;},
  get bloomPass(){return bloomPass;},get gradePass(){return gradePass;},get renderPass(){return renderPass;},get bokeh(){return bokehPass;},
  renderer,scene,camera,THREE,sun,hemi,fill,rim,sky,ocean,
  refs:{wingR,wingL,legR,legL,torsoGroup,pedalR,pedalL,BB,GRIP_L,GRIP_R,headGroup,crankGroup,rearWheel,frontWheel,glassesGroup,helmet,upperBeak,jawGroup,scarfChains,fishGroup,fishBodyGroup,pouch,pelican},
  setTime(t){ride.time=t;},startEvent,nextCamera,prevCamera,setCamera,resetAll,triggerBell,triggerFun,togglePause,toggleSound,toggleUI,setPaused,
  openHelp,closeHelp,updateDirector,
  updateRoot,updateCamera,updateRig,debugView
};
resetAnim();
ride.eventBoost=0;
updateRoot(0);
bikeRoot.updateMatrixWorld(true);
updateRig(0);
updateCamera(0);
camera.updateMatrixWorld(true);
initHud();
if(elAudioPrompt){elAudioPrompt.classList.add('show');document.body.classList.add('audio-pending');}
updateSoundChip();
refreshCameraLabel();
requestAnimationFrame(frame);
