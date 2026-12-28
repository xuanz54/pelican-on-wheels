/* ============================================================
   CINEMATIC CAMERA — springs, handheld, opener and nine setups
   ============================================================ */
let introDone=false, bokehPass=null, heroRevealPalm=null;
const INTRO_END=10.2;
const introLookKeys=[
  V3(24,-7.7,-28),V3(20,-7.0,-19),V3(8.5,-2.6,-13),V3(0,1.95,-.25),
  V3(0,2.18,-.10),V3(0,2.80,-.55),V3(0,2.18,-.38),V3(0,1.74,-.15)
];
const introTimes=[0,1.35,2.25,3.15,4.55,6.45,8.35,10.2];
const introFovs=[53,52,49,45,41,33,38,40];
const introPosCurve=new THREE.CatmullRomCurve3([
  V3(34.5,-5.85,25),V3(27.5,-5.12,2.6),V3(17.2,-2.25,-6.7),V3(9.6,1.72,-8.8),
  V3(6.6,1.98,-4.5),V3(1.65,2.52,-3.75),V3(-2.35,2.4,-4.3),V3(-5.32,2.16,-1.02)
],false,'catmullrom',.38);
const introLookCurve=new THREE.CatmullRomCurve3(introLookKeys,false,'catmullrom',.38);
function introAt(t){
  const idx=clamp(t,0,INTRO_END-.0001);
  let i=0;while(i<introTimes.length-2&&idx>=introTimes[i+1])i++;
  const u=smooth((idx-introTimes[i])/(introTimes[i+1]-introTimes[i]));
  const k=(i+u)/(introTimes.length-1);
  return {pos:introPosCurve.getPoint(k),look:introLookCurve.getPoint(k),fov:lerp(introFovs[i],introFovs[i+1],u)};
}

const MODES=[
  {id:'side',label:'侧面跟拍',en:'SIDE TRACK',dur:8.2,fov:40,
    eval:()=>({pos:V3(-6.45,2.42,.95),look:V3(0,2.0,-.1),fov:40})},
  {id:'frontLow',label:'低角度仰拍',en:'FRONT LOW',dur:7.2,fov:45,
    eval:u=>({pos:V3(2.55,.92+.05*Math.sin(u*Math.PI),-4.35),look:V3(0,1.74,-.22),fov:45})},
  {id:'closeup',label:'表情特写',en:'HEAD CLOSE-UP',dur:7.4,fov:31,
    eval:u=>({pos:V3(-1.28+.14*Math.sin(u*3.1),3.0+.03*Math.sin(u*4),-2.88),look:V3(-.02,2.79,-.6),fov:31})},
  {id:'drivetrain',label:'机械特写',en:'DRIVETRAIN',dur:7.2,fov:33,
    eval:u=>({pos:V3(2.5+.1*Math.sin(u*4.2),.7+.04*Math.sin(u*2),.1+.26*Math.sin(u*2.6)),look:V3(0,.47,.2),fov:33})},
  {id:'rear',label:'后方追焦',en:'REAR CHASE',dur:7.4,fov:41,
    eval:u=>({pos:V3(.72+.15*Math.sin(u*2.2),2.62+.04*Math.sin(u*3),5.35),look:V3(0,1.95,-.5),fov:41})},
  {id:'drone',label:'高空航拍',en:'DRONE',dur:8.2,fov:44,
    eval:u=>({pos:V3(-7.6+1.8*u,9.7+.4*Math.sin(u*Math.PI),6.4-1.2*u),look:V3(.3,1.15,-2.9),fov:44})},
  {id:'orbit',label:'360° 环绕',en:'ORBIT',dur:9.2,fov:39,
    eval:u=>{const a=-2.18+u*TAU*.94,r=5.25+.22*Math.sin(u*5.2);return {pos:V3(Math.sin(a)*r,2.46+.32*Math.sin(a*.72+.4),Math.cos(a)*r),look:V3(0,1.74,-.14),fov:39};}},
  {id:'ground',label:'贴地飞行',en:'GROUND SKIM',dur:7.4,fov:53,
    eval:u=>({pos:V3(2.95+.1*Math.sin(u*4),.215+.02*Math.sin(u*8),-4.65),look:V3(0,1.25,-.08),fov:53})},
  {id:'reveal',label:'棕榈揭秘',en:'PALM REVEAL',dur:8.6,fov:42,
    eval:u=>{const s=smooth(u/.8),sl=smooth(u/.72);return {pos:V3(lerp(-10.4,-2.62,s),lerp(2.06,2.08,s),lerp(-11.0,-4.55,s)),look:V3(lerp(-.35,0,sl),lerp(2.72,1.83,sl),lerp(-1.5,-.2,sl)),fov:42};}}
];

const camState={
  modeIdx:0,modeT:0,auto:true,manual:false,dragging:false,
  pos:V3(34.5,-5.85,25),vel:V3(),look:V3(24,-7.7,-28),lookVel:V3(),fov:53,fovVel:0,
  yaw:0,pitch:.25,radius:5.5,lastPointer:null,handheld:0,shakeKick:0,prevMode:'intro'
};
function setManualFromCurrent(){
  const target=V3(0,1.72,-.15);
  const d=camState.pos.clone().sub(target),r=Math.max(.5,d.length());
  camState.radius=clamp(r,1.7,12);camState.yaw=Math.atan2(d.x,d.z);camState.pitch=clamp(Math.asin(clamp(d.y/r,-1,1)),.05,1.32);
  camState.manual=true;camState.auto=false;camState.dragging=true;
}
function skipIntroIfNeeded(){if(!introDone){introDone=true;camState.modeIdx=0;camState.modeT=0;}}
function nextCamera(){
  if(!introDone){introDone=true;camState.auto=true;camState.manual=false;camState.modeIdx=1;camState.modeT=0;camState.shakeKick=.05;return;}
  if(camState.manual){camState.manual=false;camState.auto=true;camState.dragging=false;camState.modeIdx=(camState.modeIdx+1)%MODES.length;camState.modeT=0;camState.shakeKick=.05;return;}
  camState.modeIdx=(camState.modeIdx+1)%MODES.length;camState.modeT=0;camState.shakeKick=.05;
}
function prevCamera(){
  if(!introDone){introDone=true;camState.auto=true;camState.manual=false;camState.modeIdx=MODES.length-1;camState.modeT=0;camState.shakeKick=.05;return;}
  if(camState.manual){camState.manual=false;camState.auto=true;camState.dragging=false;camState.modeIdx=(camState.modeIdx-1+MODES.length)%MODES.length;camState.modeT=0;camState.shakeKick=.05;return;}
  camState.modeIdx=(camState.modeIdx-1+MODES.length)%MODES.length;camState.modeT=0;camState.shakeKick=.05;
}
function setCamera(i){
  introDone=true;camState.manual=false;camState.auto=true;camState.dragging=false;camState.lastPointer=null;
  camState.modeIdx=((i%MODES.length)+MODES.length)%MODES.length;camState.modeT=0;camState.shakeKick=.055;
}
function exitManual(){
  if(!camState.manual)return false;
  camState.manual=false;camState.auto=true;camState.dragging=false;camState.lastPointer=null;camState.modeT=0;
  return true;
}
function resetCamera(){
  camState.modeIdx=0;camState.modeT=0;camState.auto=true;camState.manual=false;camState.dragging=false;
  camState.pos.set(34.5,-5.85,25);camState.vel.set(0,0,0);camState.look.set(24,-7.7,-28);camState.lookVel.set(0,0,0);
  camState.fov=53;camState.fovVel=0;camState.handheld=0;camState.shakeKick=0;
}
function currentCamLabel(){
  if(!introDone)return {main:'CINEMATIC INTRO',sub:'电影开场',auto:true};
  if(camState.manual)return {main:'FREE LOOK',sub:'自由视角',auto:false};
  const m=MODES[camState.modeIdx];return {main:'AUTO · '+m.en,sub:m.label,auto:true};
}
function currentDof(){
  if(!introDone)return {ap:.00010,blur:.005};
  if(camState.manual)return {ap:.00012,blur:.005};
  const id=MODES[camState.modeIdx].id;
  if(id==='closeup')return {ap:.00065,blur:.009};
  if(id==='drivetrain')return {ap:.00055,blur:.008};
  if(id==='frontLow'||id==='ground'||id==='orbit')return {ap:.00026,blur:.006};
  if(id==='drone')return {ap:.00008,blur:.004};
  return {ap:.00016,blur:.0055};
}
function springVec(pos,vel,target,k,d,dt){
  const n=dt>0.022?2:1,h=dt/n;
  for(let i=0;i<n;i++){
    vel.x+=( (target.x-pos.x)*k - vel.x*d )*h;
    vel.y+=( (target.y-pos.y)*k - vel.y*d )*h;
    vel.z+=( (target.z-pos.z)*k - vel.z*d )*h;
    pos.addScaledVector(vel,h);
  }
}
const _camDesPos=V3(),_camDesLook=V3();
function updateCamera(dt){
  if(!introDone&&!camState.manual&&ride.time>=INTRO_END){introDone=true;camState.modeIdx=0;camState.modeT=0;}
  let desPos=_camDesPos,desLook=_camDesLook,desFov=40,k=14,d=7.4,kl=20,dl=9.2;
  const t=ride.time;
  if(!introDone&&!camState.manual){
    const a=introAt(t);desPos.copy(a.pos);desLook.copy(a.look);desFov=a.fov;k=95;d=19;kl=80;dl=18;camState.handheld=0;
    camState.prevMode='intro';
  }else if(camState.manual){
    const target=V3(0,1.72+ride.bump*.32,-.15);
    const cp=Math.cos(camState.pitch),sp=Math.sin(camState.pitch);
    desPos.set(target.x+camState.radius*cp*Math.sin(camState.yaw),target.y+camState.radius*sp,target.z+camState.radius*cp*Math.cos(camState.yaw));
    desLook.copy(target);desFov=40;k=34;d=11;kl=34;dl=11;camState.handheld=1;camState.prevMode='manual';
  }else{
    const m=MODES[camState.modeIdx];
    if(!ride.paused)camState.modeT+=dt;
    if(camState.modeT>=m.dur){camState.modeIdx=(camState.modeIdx+1)%MODES.length;camState.modeT=0;}
    const m2=MODES[camState.modeIdx];const u=clamp(camState.modeT/m2.dur,0,1);
    const a=m2.eval(u);desPos.copy(a.pos);desLook.copy(a.look);desFov=a.fov;
    if(camState.prevMode!==m2.id){camState.shakeKick=.045;camState.prevMode=m2.id;}
    camState.handheld=1;
    const iso=(m2.id==='closeup'||m2.id==='drivetrain');
    k=iso?13:16;d=7.6;kl=18+(iso?4:0);dl=8.8;
  }
  // foot/hill safety: never sink into terrain
  if(desPos.x<-4.2){const e=-desPos.x-4.2;const floor=elevRel(desPos.z)+hillY(e)+.42;if(desPos.y<floor)desPos.y=floor;}
  // organic handheld / speed vibration
  const hh=camState.handheld;
  if(hh>0){
    const speedN=clamp(ride.speed/8,0,1);
    const amp=.0065+.004*speedN+ride.boost*.004;
    desPos.x+=Math.sin(t*1.13)*amp*.8+Math.sin(t*2.71+1.2)*amp*.35;
    desPos.y+=Math.sin(t*1.47+.6)*amp*.6+Math.sin(t*3.3)*amp*.22;
    desPos.z+=Math.sin(t*.93+2.1)*amp*.7;
    desLook.x+=Math.sin(t*1.27+.3)*amp*.22;desLook.y+=Math.sin(t*1.61+1.4)*amp*.18;
    desFov+=clamp((ride.speed-6.5)*.32,-.8,2.2)+ride.boost*.35;
  }
  if(camState.shakeKick>0){camState.shakeKick=Math.max(0,camState.shakeKick-dt*.8);}
  // spring-damper
  springVec(camState.pos,camState.vel,desPos,k,d,dt);
  springVec(camState.look,camState.lookVel,desLook,kl,dl,dt);
  camState.fovVel+=((desFov-camState.fov)*38-camState.fovVel*11)*dt;camState.fov+=camState.fovVel*dt;
  // emergency ground floor on final camera, keeps free orbit and transitions from clipping
  if(camState.pos.x<-4.1){const e=-camState.pos.x-4.1;const floor=elevRel(camState.pos.z)+hillY(e)+.26;if(camState.pos.y<floor){camState.pos.y=floor;camState.vel.y=Math.max(0,camState.vel.y);}}
  if(camState.pos.y<.18)camState.pos.y=.18;
  // keep camera from entering the hero's personal space
  const focus=V3(0,1.8,-.15),dvec=camState.pos.clone().sub(focus),dl2=dvec.length();
  if(dl2<1.05&&introDone){camState.pos.copy(focus).addScaledVector(dvec.normalize(),1.05);}
  camera.position.copy(camState.pos);camera.lookAt(camState.look);
  camera.fov=clamp(camState.fov,24,70);camera.updateProjectionMatrix();
  // DOF
  if(bokehPass){
    const dof=currentDof();
    const fd=camState.pos.distanceTo(V3(0,2.0,-.35));
    bokehPass.uniforms['focus'].value=clamp(fd,1.2,16);
    bokehPass.uniforms['aperture'].value=dof.ap;
    bokehPass.uniforms['maxblur'].value=dof.blur;
  }
  // reveal palm
  if(introDone&&!camState.manual&&MODES[camState.modeIdx].id==='reveal'){
    if(!heroRevealPalm){
      heroRevealPalm=palmVariants[1].clone(true);heroRevealPalm.scale.setScalar(1.04);heroRevealPalm.rotation.y=1.1;scene.add(heroRevealPalm);
    }
    const z=-7.0,px=-4.95,py=elevRel(z)+hillY(-px-4.2)+.02;
    heroRevealPalm.position.set(px,py,z);heroRevealPalm.visible=true;
  }else if(heroRevealPalm)heroRevealPalm.visible=false;
}

/* ----- pointer / wheel input ----- */
canvas.addEventListener('pointerdown',e=>{
  if(window.__pelicanCamLock)return;
  if(e.button!==0&&e.pointerType==='mouse')return;
  canvas.setPointerCapture(e.pointerId);
  skipIntroIfNeeded();setManualFromCurrent();camState.lastPointer={x:e.clientX,y:e.clientY};
  document.body.classList.add('dragging');
});
canvas.addEventListener('pointermove',e=>{
  if(!camState.dragging||!camState.lastPointer)return;
  const dx=e.clientX-camState.lastPointer.x,dy=e.clientY-camState.lastPointer.y;
  camState.lastPointer={x:e.clientX,y:e.clientY};
  camState.yaw-=dx*.0058;camState.pitch=clamp(camState.pitch-dy*.0042,.045,1.34);
});
function endDrag(e){camState.dragging=false;camState.lastPointer=null;document.body.classList.remove('dragging');}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);
canvas.addEventListener('lostpointercapture',endDrag);
canvas.addEventListener('dblclick',()=>{if(camState.manual){exitManual();lastCamKey='';}});
canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  if(window.__pelicanCamLock)return;
  if(!camState.manual){skipIntroIfNeeded();setManualFromCurrent();camState.dragging=false;}
  camState.radius=clamp(camState.radius*Math.exp(e.deltaY*.0009),1.55,12.5);
},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
