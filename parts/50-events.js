/* ============================================================
   COMEDY DIRECTOR — scripted opening & spontaneous seaside bits
   ============================================================ */
bikeRoot.add(butterfly,turtle,puddle);
let activeEvent=null,nextEventIn=2.6,lastEventName='',queuedFun=false;
let bellShake=0;
const introFlags={glasses:false,gull:false};
const gullPass={t:-1,dur:4.8};

const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const win=(t,a,b,c,d)=>smooth((t-a)/Math.max(.001,b-a))*(1-smooth((t-c)/Math.max(.001,d-c)));
function camAnglesFromLocal(origin){
  const p=bikeRoot.worldToLocal(camera.position.clone());
  const dx=p.x-origin.x,dy=p.y-origin.y,dz=p.z-origin.z;
  return {yaw:clamp(Math.atan2(-dx,-dz),-1.42,1.42),pitch:clamp(Math.atan2(dy,Math.hypot(dx,dz)),-.5,.36),dist:Math.hypot(dx,dy,dz)};
}
function beakTipRider(out){
  return headLocalToRider(V3(0,-.195,-1.36),out||V3());
}
function helmetTopRider(out){
  return headLocalToRider(V3(0,.50,.035),out||V3());
}
function localToWorld(v){bikeRoot.updateMatrixWorld(true);return bikeRoot.localToWorld(v.clone());}
function ringBellVisual(){
  bellShake=1;sfxBell();
}

function pickAutoEvent(){
  const pool=[['fish',2.0],['butterfly',1.7],['seagullLand',1.35],['pant',1.7],['downhill',1.45],['sneeze',2.0],['puddle',1.7],['turtle',1.45],['bell',1.15],['glance',1.6]];
  let total=0;const opts=pool.filter(([n,w])=>{if(n===lastEventName)return false;total+=w;return true;});
  let r=rand()*total;
  for(const [n,w] of opts){r-=w;if(r<=0)return n;}
  return opts.length?opts[0][0]:'sneeze';
}
function startEvent(name,opts={}){
  if(activeEvent)return false;
  const e={name,t:0,dur:3,opts,kickDone:false,prevZ:0};
  switch(name){
    case 'glasses':e.dur=5.15;break;
    case 'bell':e.dur=1.75;ringBellVisual();break;
    case 'fish':e.dur=2.85;sfxFish();break;
    case 'butterfly':e.dur=5.0;sfxButterfly();break;
    case 'seagullLand':e.dur=6.4;break;
    case 'pant':e.dur=4.8;break;
    case 'downhill':e.dur=5.5;break;
    case 'sneeze':e.dur=2.8;break;
    case 'puddle':e.dur=8.5;e.zRel=-8.5;e.linger=1.0;e.frontDone=false;e.rearDone=false;e.jolt=0;puddle.visible=true;puddle.position.set(centerRel(e.zRel),elevRel(e.zRel)+.02,e.zRel);break;
    case 'turtle':e.dur=7.0;e.zRel=-8.6;e.offX=2.2;turtle.visible=true;break;
    case 'glance':e.dur=3.0;break;
  }
  activeEvent=e;lastEventName=name;
  const toasts={
    glasses:'🤓 墨镜：咦？谁在看我？',bell:'🔔 叮铃铃——借过借过！',fish:'🐟 小鱼：放我下来！！',
    butterfly:'🦋 蝴蝶：借你鼻尖歇歇脚',seagullLand:'🕊️ 海鸥：这顶头盔不错，借坐一下',
    pant:'💨 上坡…我没事…我还能骑…',downhill:'🌊 下坡啦——张开翅膀，起飞！',
    sneeze:'🤧 阿——嚏！！',puddle:'💦 前面有水坑！稳住——',turtle:'🐢 乌龟：年轻人，慢点骑～',
    glance:'👀 嗯？镜头在拍我？'
  };
  if(toasts[name])showToast(toasts[name],name==='seagullLand'?2600:2000);
  return true;
}
function finishEvent(){
  const e=activeEvent;if(!e)return;
  if(e.name==='puddle')puddle.visible=false;
  if(e.name==='turtle')turtle.visible=false;
  if(e.name==='butterfly')butterfly.visible=false;
  if(e.name==='seagullLand'){heroGull.visible=false;}
  sfxEventEnd(e.name);
  activeEvent=null;nextEventIn=rrange(1.5,3.2);
  if(queuedFun){queuedFun=false;const list=['fish','sneeze','butterfly','puddle','downhill','turtle','seagullLand','pant','bell'];startEvent(pickFun(list));}
}
function pickFun(list,exclude){let a=list.filter(n=>n!==exclude);return a[Math.floor(rand()*a.length)];}

/* ----- event implementations ----- */
function evGlasses(e,dt){
  const t=e.t;
  const ap=camAnglesFromLocal(headGroup.position.clone().add(V3(0,0,-.12)));
  const away=1-smooth((t-4.15)/.42);
  const look=ease(t/.55)*away;
  anim.lookYaw=ap.yaw*look;anim.lookPitch=ap.pitch*look;
  anim.lookRoll=(.07*Math.sin(t*1.9)+.06)*look;
  anim.brow=lerp(.82,-1.08,look);anim.eyeWide=.95*look;
  anim.eyeTarget=look;anim.eyeYaw=0;anim.eyePitch=0;
  anim.forward=.03*look;
  const slideUp=smooth((t-.82)/.72);
  const pushT=t-2.92;
  const pushW=smooth(pushT/.42)*(1-smooth((pushT-.86)/.5));
  const slideBack=1-smooth((pushT-.35)/.32);
  anim.glassesSlide=slideUp*slideBack;
  anim.glassesTilt=slideUp*(.03*Math.sin(t*5.2)+.09*Math.sin(pushT*3.0))*(1-smooth((pushT-.6)/.35));
  anim.glassesPush=pushW;
  anim.jaw=.055*look*(1-pushW*.7);
  if(pushT>0){
    anim.wingR.weight=pushW;
    const tgt=headLocalToRider(V3(.236,.026+.036*smooth((pushT-.25)/.3),-.265),V3());
    anim.wingR.target.copy(tgt);
    anim.wingR.pole.set(.72,.08,.24);
  }
  if(t>4.5){
    const rec=1-smooth((t-4.5)/.5);
    anim.lookPitch+=Math.sin((t-4.5)*24)*.025*rec;
    anim.brow=lerp(.86,.82,rec);
    anim.eyeWide=.18*rec;
  }
  if(t>.9&&!e.kickDone){e.kickDone=true;kickPouch(-.14);}
}
function evBell(e,dt){
  const t=e.t,d=1-smooth((t-1.15)/.6);
  anim.brow=.52;anim.lookRoll=Math.sin(t*11)*.06*d;anim.lookPitch=-.06*Math.sin(t*8)*d;
  anim.jaw=.05*d;anim.eyeWide=.1*d;anim.rollExtra=Math.sin(t*22)*.014*d;
}
function evFish(e,dt){
  const t=e.t;
  const j0=.36,jd=1.22;const u=clamp((t-j0)/jd,0,1);
  const air=Math.sin(Math.PI*u);const jumping=t>j0&&t<j0+jd;
  let jy=air*.66,jx=air*.16,jz=-air*.10;
  if(!jumping&&t<=j0){const a=smooth(t/.35);jy=.015*a+.012*Math.sin(t*26)*a;jx=.008*Math.sin(t*22)*a;}
  else if(!jumping){const settle=1-ease((t-j0-jd)/.25);jy=.012*Math.abs(Math.sin(t*16))*(1-smooth((t-1.9)/.6));jx=0;}
  fishBodyGroup.position.set(jx,jy,jz);
  const spin=jumping?-smooth(u)*TAU*.92:0;
  fishBodyGroup.rotation.x=spin+(jumping?.35*air*Math.sin(t*12):.06*Math.sin(t*3));
  fishBodyGroup.rotation.z=.28*Math.sin(t*19)*(jumping?1:1-smooth((t-1.9)/.7));
  fishBodyGroup.rotation.y=jumping?.4*Math.sin(u*Math.PI*2):0;
  // startled pelican
  const startle=smooth((t-.44)/.2)*(1-smooth((t-1.75)/.52));
  const r=startle;
  anim.brow=lerp(.82,-1.12,r);anim.eyeWide=.98*r;anim.jaw=.34*r+.05*Math.abs(Math.sin(t*18))*r;
  anim.lookYaw=-.2*r;anim.lookPitch=.15*r;anim.lookRoll=.07*Math.sin(t*21)*r;
  anim.glassesSlide=-.17*r;anim.glassesTilt=.5*r;anim.forward=-.13*r;
  anim.rollExtra=.035*Math.sin(t*24)*r;anim.pouchRipple=1+.34*r;
  anim.eyeTarget=r;anim.eyeYaw=-.18;anim.eyePitch=.12;
  if(t>.5&&!e.kickDone){e.kickDone=true;kickRide(-.11);kickPouch(.26);}
}
function evButterfly(e,dt){
  const t=e.t;
  const tip=beakTipRider(V3());tip.y+=.032;
  const start=V3(4.2,4.0,-3.4),ctrl=V3(1.9,3.8,-1.4);
  let pos=V3(),flying=false,flapAmp=.8,flapSpd=28;
  if(t<1.25){
    const u=ease(t/1.25);flying=true;
    pos.set((1-u)*(1-u)*start.x+2*(1-u)*u*ctrl.x+u*u*tip.x,(1-u)*(1-u)*start.y+2*(1-u)*u*ctrl.y+u*u*tip.y,(1-u)*(1-u)*start.z+2*(1-u)*u*ctrl.z+u*u*tip.z);
  }else if(t<3.75){
    pos.copy(tip);flapAmp=.32;flapSpd=10;flying=false;
  }else{
    const v=ease((t-3.75)/1.15);flying=true;flapAmp=.9;flapSpd=26;
    const end=V3(4.6,4.5,-4.2);const ctl=V3(1.2,4.0,-2.4);
    pos.set((1-v)*(1-v)*tip.x+2*(1-v)*v*ctl.x+v*v*end.x,(1-v)*(1-v)*tip.y+2*(1-v)*v*ctl.y+v*v*end.y,(1-v)*(1-v)*tip.z+2*(1-v)*v*ctl.z+v*v*end.z);
  }
  if(t<3.3)pos.y+=.004*Math.sin(t*9);
  butterfly.visible=t<4.95;
  butterfly.position.copy(pos);
  butterfly.rotation.set(-.48+.16*Math.sin(t*2.2),.3*Math.sin(t*1.4),.12*Math.sin(t*3.1));
  const flap=Math.sin(t*flapSpd)*(.45+.55*Math.sin(t*1.9+.5))*flapAmp;
  const u=butterfly.userData;u.wl.rotation.z=flap;u.wr.rotation.z=-flap;u.wl2.rotation.z=flap*.8;u.wr2.rotation.z=-flap*.8;
  const cross=win(t,1.05,1.42,3.55,3.95);
  const after=win(t,3.6,3.85,4.5,4.95);
  anim.crossEye=cross;anim.eyeWide=.25*cross+.4*after;anim.brow=lerp(.82,-.28,cross)-.3*after;
  anim.jaw=.055*cross+.03*after;anim.lookRoll=.045*Math.sin(t*2.4+1)*cross-.06*after;
  anim.lookPitch=.055*cross+.3*after;anim.lookYaw=.35*after;
  anim.eyeTarget=after;anim.eyeYaw=.4;anim.eyePitch=.32;anim.pouchRipple=1+.15*cross;
  if(t>1.26&&!e.kickDone){e.kickDone=true;kickPouch(-.05);sfxButterflyLand();}
}
function setGullFolded(g,fold,waddle=0){
  const u=g.userData;
  u.wl.rotation.y=fold*1.18;u.wr.rotation.y=-fold*1.18;
  u.wl.rotation.z=-.22*fold+waddle;u.wr.rotation.z=.22*fold-waddle;
  u.wl.scale.setScalar(1-.16*fold);u.wr.scale.setScalar(1-.16*fold);
}
function evSeagullLand(e,dt){
  const t=e.t;const flightIn=1.5,leaveAt=5.1,leaveDur=1.25;
  const perch=helmetTopRider(V3()).add(V3(0,.215,-.02));
  const startL=perch.clone().add(V3(-5.4,1.9,3.2)),endL=perch.clone().add(V3(4.8,2.2,-3.8));
  let posL=V3(),mode='fly',u=0;
  if(t<flightIn){u=ease(t/flightIn);posL.copy(startL).lerp(perch,u);posL.y+=Math.sin(Math.PI*u)*.85;posL.x+=Math.sin(Math.PI*u)*.6;mode='fly';}
  else if(t<leaveAt){posL.copy(perch);posL.y+=Math.sin(t*4.2)*.008;posL.z+=Math.sin(t*3.1)*.012;mode='perch';}
  else{u=clamp((t-leaveAt)/leaveDur,0,1);const s=ease(u);posL.copy(perch).lerp(endL,s);posL.y+=Math.sin(Math.PI*s)*.75;mode='leave';if(u>=1)e.finished=true;}
  heroGull.visible=true;
  heroGull.position.copy(bikeRoot.localToWorld(posL));
  const waddle=mode==='perch'?.05*Math.sin(t*5.2):0;
  heroGull.rotation.set(mode==='perch'?-.08:-.05, mode==='perch'?.22+.08*Math.sin(t*2.2):(mode==='fly'?.75:-.4), mode==='perch'?.05*Math.sin(t*3.7):.1*Math.sin(t*4));
  const u2=heroGull.userData;
  if(mode==='perch'){
    const fold=smooth((t-flightIn)/.28)*(1-smooth((t-leaveAt)/.2));
    setGullFolded(heroGull,fold,waddle);
    if(t>flightIn+.2&&t<leaveAt-.05){heroGull.rotation.y=.22+.14*Math.sin(t*1.7);}
  }else{
    const flap=Math.sin(t*15)*(mode==='fly'?.62:.78);
    u2.wl.rotation.set(0,0,-flap);u2.wr.rotation.set(0,0,flap);
    u2.wl.scale.setScalar(1);u2.wr.scale.setScalar(1);
  }
  const landed=smooth((t-flightIn)/.16);
  const onBoard=landed*(1-smooth((t-leaveAt)/.35));
  const leaving=win(t,leaveAt+.05,leaveAt+.3,leaveAt+.8,leaveAt+1.15);
  const annoyed=smooth((t-2.7)/.55);
  anim.brow=lerp(lerp(-.95,.38,annoyed),.75,leaving);
  anim.eyeWide=(.6-.35*annoyed)*onBoard+.4*leaving;
  anim.lookPitch=(.3*onBoard+.32*leaving)-.02;
  anim.lookYaw=(-.28*annoyed+.36*leaving)*onBoard;
  anim.lookRoll=(.035*Math.sin(t*3.6)*onBoard-.06*leaving);
  anim.jaw=.11*onBoard+.06*leaving;
  anim.eyeTarget=.85*(onBoard+leaving);anim.eyeYaw=-.2*onBoard+.32*leaving;anim.eyePitch=.38;
  anim.forward=-.04*onBoard;anim.bobExtra=-.24*onBoard;anim.pouchRipple=1+.15*onBoard;
  if(t>flightIn&&!e.kickDone){e.kickDone=true;kickRide(-.075);kickPouch(.16);sfxGullLand();}
}
function evPant(e,dt){
  const t=e.t;const w=win(t,.25,.7,e.dur-.75,e.dur-.15);
  const pant=Math.sin(t*11.5)*.5+.5;
  anim.jaw=w*(.18+.34*pant);anim.tongue=w;anim.pouchRipple=1+1.05*w;
  anim.forward=.82*w;anim.bobExtra=.22*w;anim.brow=lerp(.82,-.25,w);
  anim.eyeWide=.36*w;anim.lookPitch=.1*w+.045*pant*w;anim.lookRoll=Math.sin(t*5.6)*.035*w;anim.lookYaw=.06*Math.sin(t*1.3)*w;
  ride.eventBoost=1.22*w;setPant(w);
  if(t>.6&&t<e.dur-.6&&Math.floor((t-.6)*2.2)!==Math.floor((t-.6-dt)*2.2)&&t>1)kickPouch(.06);
}
function evDownhill(e,dt){
  const t=e.t;const w=win(t,.25,.78,e.dur-.8,e.dur-.18);
  anim.sitUp=w;
  anim.wingR.weight=w;anim.wingL.weight=w;
  anim.wingR.target.set(1.59,2.07+.045*Math.sin(t*3.4),.0);anim.wingL.target.set(-1.59,2.07+.045*Math.sin(t*3.4+.6),.0);
  anim.wingR.pole.set(.18,1,.05);anim.wingL.pole.set(-.18,1,.05);
  anim.brow=lerp(.82,-.58,w);anim.jaw=w*(.17+.06*Math.sin(t*4.3));anim.tongue=.45*w;
  anim.lookPitch=.13*w;anim.eyeWide=.22*w;anim.forward=-.05*w;anim.pouchRipple=1+.7*w;
  anim.lookRoll=Math.sin(t*2.2)*.055*w;anim.lookYaw=.06*Math.sin(t*1.1)*w;
  ride.eventBoost=2.35*w;
  if(t>.5&&t<e.dur-.5&&Math.floor(t*3.1)!==Math.floor((t-dt)*3.1))kickPouch(-.04);
}
function evSneeze(e,dt){
  const t=e.t;
  const build=smooth(t/.95)*(1-smooth((t-1.28)/.2));
  const burstStart=1.32,burstEnd=1.92;
  const burst=smooth((t-burstStart)/.1)*(1-smooth((t-burstEnd)/.55));
  const rec=1-smooth((t-burstEnd)/.65);
  anim.lookPitch=.38*build-.58*burst+.02*Math.sin(t*3)*rec;
  anim.forward=-.25*build+.95*burst;
  anim.brow=-.75*build+.95*burst+.6*rec;
  anim.blinkForce=Math.max(.58*build,.9*burst,.22*rec);
  anim.eyeWide=.25*rec;
  anim.jaw=.05*build+.42*burst+.07*rec;
  anim.tongue=.8*burst+.15*rec;
  anim.glassesSlide=-.04*build-.22*burst;
  anim.glassesTilt=.55*burst;
  anim.pouchRipple=1+.8*build+.9*burst;
  anim.rollExtra=Math.sin(t*39)*.075*burst;
  anim.lookRoll=Math.sin(t*44)*.09*burst;
  anim.eyeTarget=0;
  ride.eventBoost=.5*build-.5*burst;
  if(t>burstStart&&!e.kickDone){
    e.kickDone=true;kickRide(.19);kickPouch(.95);sfxSneeze();
    const tip=localToWorld(beakTipRider(V3()).add(V3(0,.02,.12)));
    spawnSplash(tip,46,.3,3.8);
  }
}
function evPuddle(e,dt){
  const t=e.t;
  const prev=e.zRel;e.zRel+=ride.speed*dt;
  e.zRel=Math.min(e.zRel,2.8);
  puddle.visible=true;
  puddle.position.set(centerRel(e.zRel),elevRel(e.zRel)+.022,e.zRel);
  puddle.scale.set(.9+.03*Math.sin(t*4),1.3,.7);
  if(!e.frontDone&&prev<=-.82&&e.zRel>-.82){
    e.frontDone=true;e.jolt=1;
    spawnSplash(localToWorld(V3(0,.03,-.82)),36,.42,3.2);sfxSplash(.9);kickRide(.155);kickPouch(-.3);
  }
  if(!e.rearDone&&prev<=.78&&e.zRel>.78){
    e.rearDone=true;e.jolt=1;
    spawnSplash(localToWorld(V3(0,.03,.78)),26,.35,2.5);sfxSplash(.6);kickRide(.11);kickPouch(.16);
  }
  e.jolt=Math.max(0,e.jolt-dt*1.9);
  const brace=win(t,.55,1.0,e.dur-1.05,e.dur-.45);
  anim.forward=.28*brace;anim.brow=lerp(.82,.98,brace);anim.eyeWide=.35*brace+.45*e.jolt;
  anim.lookPitch=-.16*brace+.06*e.jolt;anim.jaw=.07*brace+.18*e.jolt;
  anim.rollExtra=Math.sin(t*27)*.075*e.jolt+Math.sin(t*7.3)*.025*e.jolt;
  anim.glassesSlide=-.08*e.jolt;anim.bobExtra=.15*e.jolt;
  ride.eventBoost=.35*brace-.5*e.jolt;
  if(e.rearDone){e.linger-=dt;if(e.linger<=0)e.finished=true;}
  if(t>e.dur-.6)e.finished=true;
}
function evTurtle(e,dt){
  const t=e.t;
  e.zRel+=(ride.speed*.88)*dt;
  turtle.visible=true;
  const x=centerRel(e.zRel)+e.offX;
  turtle.position.set(x,elevRel(e.zRel)+.105,e.zRel);
  turtle.rotation.set(.03*Math.sin(t*7),0,.06*Math.sin(t*8.5));
  turtle.scale.setScalar(.95);
  const back=win(e.zRel,.6,2.0,14,18)*win(t,1.0,1.5,e.dur-.9,e.dur-.4);
  anim.lookYaw=-1.6*back;anim.lookPitch=-.26*back;anim.lookRoll=-.1*back;
  anim.brow=lerp(.82,.58,back);anim.jaw=.16*back;anim.eyeWide=.16*back;
  anim.eyeTarget=back*.9;anim.eyeYaw=-1.35;anim.eyePitch=-.33;
  anim.lookRoll+=.04*Math.sin(t*2.8)*back;
  anim.forward=.06*back;
  if(e.zRel>11.5)e.finished=true;
  if(t>e.dur-.7)e.finished=true;
  if(back>.3&&!e.kickDone){e.kickDone=true;sfxSmug();}
}
function evGlance(e,dt){
  const t=e.t;const w=ease(t/.55)*(1-smooth((t-e.dur+.7)/.5));
  const ap=camAnglesFromLocal(headGroup.position.clone().add(V3(0,0,-.1)));
  anim.lookYaw=ap.yaw*w;anim.lookPitch=ap.pitch*w;anim.lookRoll=.055*Math.sin(t*2.2)*w;
  anim.brow=lerp(.82,-.35,w);anim.eyeWide=.32*w;anim.eyeTarget=w;anim.eyeYaw=0;anim.eyePitch=0;
  anim.jaw=.045*w;
  if(t>e.dur-.55&&!e.kickDone){e.kickDone=true;anim.rollExtra=Math.sin((t-e.dur+.55)*20)*.03;}
}
const EV={glasses:evGlasses,bell:evBell,fish:evFish,butterfly:evButterfly,seagullLand:evSeagullLand,pant:evPant,downhill:evDownhill,sneeze:evSneeze,puddle:evPuddle,turtle:evTurtle,glance:evGlance};

/* ----- intro seagull fly-by ----- */
function updateGullPass(dt){
  if(gullPass.t<0)return;
  gullPass.t+=dt/gullPass.dur;
  if(gullPass.t>=1){gullPass.t=-1;if(activeEvent?.name!=='seagullLand')heroGull.visible=false;return;}
  if(activeEvent?.name==='seagullLand')return;
  const t=gullPass.t,s=ease(t);
  const x=lerp(-2.6,4.4,s)+.45*Math.sin(t*4.6);
  const y=lerp(2.45,3.55,t)+.32*Math.sin(t*Math.PI)+.12*Math.sin(t*10.5);
  const z=lerp(5.4,-8.2,s)-.55*Math.sin(t*Math.PI);
  heroGull.visible=true;
  heroGull.position.set(x,y,z);
  heroGull.rotation.set(-.05,.28+.18*Math.sin(t*4.2),.16*Math.sin(t*3.2));
  const glide=.55+.45*Math.sin(ride.time*.85+1.2);
  const fl=Math.sin(ride.time*4.8)*.36*glide;
  const u=heroGull.userData;u.wl.rotation.set(0,0,-fl);u.wr.rotation.set(0,0,fl);u.wl.scale.setScalar(1);u.wr.scale.setScalar(1);
}

function updateEvents(dt){
  // opening script
  if(!introFlags.glasses&&ride.time>=4.75){introFlags.glasses=true;startEvent('glasses',{intro:true});}
  if(!introFlags.gull&&ride.time>=10.35){introFlags.gull=true;gullPass.t=0;sfxGull();showToast('🕊️ 海鸥：让一让，我赶时间～',2400);}
  updateGullPass(dt);
  // fixed-step-ish event
  if(activeEvent){
    activeEvent.t+=dt;
    const fn=EV[activeEvent.name];
    if(fn)fn(activeEvent,dt);
    if(activeEvent.finished||activeEvent.t>=activeEvent.dur)finishEvent();
  }else if(introFlags.glasses&&introDone&&gullPass.t<0){
    nextEventIn-=dt;
    if(nextEventIn<=0)startEvent(pickAutoEvent());
  }
  // bell visual
  bellShake=Math.max(0,bellShake-dt*1.35);
  const bs=bellShake*bellShake;
  bellGroup.rotation.z=Math.sin(ride.time*42)*.36*bs;
  bellGroup.rotation.x=Math.sin(ride.time*35)*.18*bs;
  // fish routine when not performing
  if(activeEvent?.name!=='fish'){
    fishBodyGroup.position.set(.008*Math.sin(ride.time*1.4),.004+.014*Math.max(0,Math.sin(ride.time*1.7+.4)),0);
    fishBodyGroup.rotation.set(.06*Math.sin(ride.time*2.1),0,.06*Math.sin(ride.time*3.3));
  }
  if(activeEvent?.name!=='turtle')turtle.visible=false;
  if(activeEvent?.name!=='puddle')puddle.visible=false;
  if(activeEvent?.name!=='butterfly')butterfly.visible=false;
  if(activeEvent?.name!=='seagullLand'&&gullPass.t<0)heroGull.visible=false;
  if(activeEvent?.name!=='pant')setPant(0);
}
