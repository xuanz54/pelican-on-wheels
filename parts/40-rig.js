/* ============================================================
   RIG: wing IK, leg IK, planted webbed feet, secondary motion
   ============================================================ */
const WING_L1=.57, WING_L2=.63, LEG_L1=.52, LEG_L2=.54;
function clampToReach(from,target,L1,L2,out){
  out.copy(target).sub(from);const d=out.length(),mx=L1+L2-.008,mn=Math.abs(L1-L2)+.02;
  if(d>mx)out.multiplyScalar(mx/d);else if(d<mn&&d>.0001)out.multiplyScalar(mn/d);
  return out;
}
function solveTwoBone(a,target,L1,L2,pole,outElbow,outEnd){
  // NOTE: never alias an out param with the direction temp — keep everything in scalars
  let dx=target.x-a.x,dy=target.y-a.y,dz=target.z-a.z;
  let d=Math.sqrt(dx*dx+dy*dy+dz*dz)||.0001;const mx=L1+L2-.006;if(d>mx)d=mx;
  const ux=dx/d,uy=dy/d,uz=dz/d;
  const x=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(0,L1*L1-x*x));
  const pd=pole.x*ux+pole.y*uy+pole.z*uz;
  let px=pole.x-ux*pd,py=pole.y-uy*pd,pz=pole.z-uz*pd;
  const pl=Math.sqrt(px*px+py*py+pz*pz);
  if(pl<.0001){px=0;py=-1;pz=0;}else{px/=pl;py/=pl;pz/=pl;}
  outElbow.set(a.x+ux*x+px*h, a.y+uy*x+py*h, a.z+uz*x+pz*h);
  outEnd.set(a.x+ux*d, a.y+uy*d, a.z+uz*d);
}

/* ---------------- target state (events write, rig smooths) ---------------- */
const anim={
  lookYaw:0,lookPitch:0,lookRoll:0,
  jaw:0,tongue:0,blinkForce:0,eyeWide:0,brow:.78,crossEye:0,
  eyeYaw:0,eyePitch:0,eyeTarget:0,
  glassesSlide:0,glassesTilt:0,glassesPush:0,
  forward:0,sitUp:0,rollExtra:0,bobExtra:0,
  wingR:{target:V3(),weight:0,pole:V3(.85,.22,.5)},
  wingL:{target:V3(),weight:0,pole:V3(-.85,.22,.5)},
  pouchRipple:1,bodySquash:0,
  cameraAttention:0
};
function resetAnim(){
  anim.lookYaw=0;anim.lookPitch=0;anim.lookRoll=0;
  anim.jaw=0;anim.tongue=0;anim.blinkForce=0;anim.eyeWide=0;anim.brow=.78;anim.crossEye=0;
  anim.eyeYaw=0;anim.eyePitch=0;anim.eyeTarget=0;
  anim.glassesSlide=0;anim.glassesTilt=0;anim.glassesPush=0;
  anim.forward=0;anim.sitUp=0;anim.rollExtra=0;anim.bobExtra=0;
  anim.wingR.weight=0;anim.wingL.weight=0;anim.pouchRipple=1;anim.bodySquash=0;
  anim.cameraAttention=0;
  anim.wingR.pole.set(.85,.22,.5);anim.wingL.pole.set(-.85,.22,.5);
}
const rig={
  wingWR:0,wingWL:0,jaw:0,slide:0,tilt:0,glassesPush:0,cross:0,eyeTarget:0,eyeYaw:0,eyePitch:0,
  brow:.78,eyeWide:0,forward:0,sitUp:0,rollExtra:0,bobExtra:0,tongue:0,blink:0,
  headPos:V3(0,2.875,-.242),headVel:V3(),headRotX:0,headRotY:0,headRotZ:0,
  headRotVelX:0,headRotVelY:0,headRotVelZ:0,
  belly:0,bellyVel:0,bump:0,bumpVel:0,lean:0,leanVel:0,
  blinkTimer:2.2,blinkPulse:0,angryTwitch:0,
  pouchRipple:1,lastJaw:0,headBase:V3(),neckStart:V3(),scarfAnchor:V3(),
  wingTargetR:V3(),wingTargetL:V3()
};

/* ---------------- wings ---------------- */
const wingFeatherGeo=featherGeometry(1,.31,.09,0xffffff,0x3d454d,true);
function buildWing(side){
  const upper=capsuleMesh(M.feather,7,16);upper.receiveShadow=true;riderRoot.add(upper);
  const fore=new THREE.Group();riderRoot.add(fore);
  const foreCap=capsuleMesh(M.feather,7,16);foreCap.receiveShadow=true;
  foreCap.position.set(0,WING_L2*.5,0);foreCap.scale.set(.108,WING_L2/3,.094);fore.add(foreCap);
  // wrist / wing-hand
  const hand=mesh(new THREE.SphereGeometry(1,18,14),M.feather,true,true);hand.scale.set(.092,.084,.108);hand.position.set(0,WING_L2-.005,0);fore.add(hand);
  const knuckle=mesh(new THREE.SphereGeometry(.06,12,10),M.feather,true,true);knuckle.position.set(side*.045,WING_L2-.04,-.025);fore.add(knuckle);
  // long flight feathers with charcoal tips
  const N=10,feathers=new THREE.InstancedMesh(wingFeatherGeo,M.flight,N);
  feathers.castShadow=true;feathers.receiveShadow=true;
  const m=new THREE.Matrix4(),X=V3(),Y=V3(),Z=V3(),p=V3();
  for(let k=0;k<N;k++){
    const f=k/(N-1);
    const len=lerp(.34,.49,f);
    p.set(side*lerp(.012,.055,f),lerp(.13,WING_L2-.06,f),.022);
    Y.set(side*lerp(.14,.30,f),-(.26+.46*f),.92).normalize();
    Z.set(0,0,1).addScaledVector(Y,-Y.z);if(Z.lengthSq()<.01)Z.set(0,1,0);Z.normalize();
    X.crossVectors(Y,Z).normalize();
    m.makeBasis(X,Y,Z);m.scale(V3(len,len,len));m.setPosition(p);feathers.setMatrixAt(k,m);
  }
  fore.add(feathers);
  // soft scapular coverts on upper arm
  const coverts=new THREE.InstancedMesh(wingFeatherGeo,M.flight,4);
  const upperGroup=new THREE.Group();riderRoot.add(upperGroup);
  for(let k=0;k<4;k++){
    const f=k/3;Y.set(side*(.06+.08*f),-.45,.88).normalize();Z.set(0,0,1).addScaledVector(Y,-Y.z).normalize();X.crossVectors(Y,Z).normalize();
    m.makeBasis(X,Y,Z);const sc=lerp(.27,.36,f);m.scale(V3(sc,sc,sc));m.setPosition(side*(.07+.03*f),.10+f*.20,.075+f*.025);
    coverts.setMatrixAt(k,m);
  }
  upperGroup.add(coverts);
  return {side,upper,fore,hand,feathers,upperGroup};
}
const wingR=buildWing(1),wingL=buildWing(-1);
// Hide the simple lower arm capsule's hard intersection with upper arm via a feather shoulder puff
for(const side of [-1,1]){
  const puff=mesh(new THREE.SphereGeometry(1,18,14),M.feather,true,true);puff.scale.set(.18,.22,.19);
  riderRoot.add(puff);(side>0?wingR:wingL).puff=puff;
}
const _sh=V3(),_tg=V3(),_el=V3(),_wr=V3(),_pole=V3(),_dir=V3(),_X=V3(),_Y=V3(),_Z=V3(),_mat4=new THREE.Matrix4();
function updateWing(w,wingAnim,wt,dt){
  const side=w.side;
  const sr=V3(side*.445,.33,.0).applyEuler(torsoGroup.rotation).add(torsoGroup.position);
  const grip=side>0?GRIP_R:GRIP_L;
  _tg.copy(grip).lerp(wingAnim.target,wt);
  _pole.set(side*.85,.22,.52).lerp(wingAnim.pole,wt).normalize();
  clampToReach(sr,_tg,WING_L1,WING_L2,_dir);
  _tg.copy(sr).add(_dir);
  solveTwoBone(sr,_tg,WING_L1,WING_L2,_pole,_el,_wr);
  setSegment(w.upper,sr,_el,.138,.118);
  const puffPos=sr.clone().lerp(_el,.28);w.puff.position.copy(puffPos);
  // forearm group basis
  _Y.copy(_wr).sub(_el).normalize();
  _Z.set(0,0,1).addScaledVector(_Y,-_Y.z);if(_Z.lengthSq()<.01)_Z.set(0,1,0);_Z.normalize();
  _X.crossVectors(_Y,_Z).normalize();_mat4.makeBasis(_X,_Y,_Z);
  w.fore.position.copy(_el);w.fore.quaternion.setFromRotationMatrix(_mat4);
  // coverts follow upper arm roughly
  w.upperGroup.position.copy(sr);w.upperGroup.quaternion.setFromUnitVectors(V3(0,1,0),_el.clone().sub(sr).normalize());
}

/* ---------------- legs and webbed feet ---------------- */
function footGeometry(){
  const s=new THREE.Shape();
  s.moveTo(0,-.062);
  s.bezierCurveTo(.055,-.068,.086,-.032,.074,.014);
  s.bezierCurveTo(.112,.055,.152,.122,.132,.196);
  s.bezierCurveTo(.122,.236,.078,.226,.046,.176);
  s.bezierCurveTo(.038,.214,.024,.246,0,.252);
  s.bezierCurveTo(-.024,.246,-.038,.214,-.046,.176);
  s.bezierCurveTo(-.078,.226,-.122,.236,-.132,.196);
  s.bezierCurveTo(-.152,.122,-.112,.055,-.074,.014);
  s.bezierCurveTo(-.086,-.032,-.055,-.068,0,-.062);
  const g=new THREE.ExtrudeGeometry(s,{depth:.022,bevelEnabled:true,bevelSize:.009,bevelThickness:.008,bevelSegments:2,curveSegments:10});
  g.rotateX(-Math.PI/2);
  return g;
}
const footGeo=footGeometry();
function buildLeg(side){
  const thigh=capsuleMesh(M.feather,7,16);thigh.receiveShadow=true;riderRoot.add(thigh);
  const shin=capsuleMesh(M.orange,6,12);shin.receiveShadow=true;riderRoot.add(shin);
  const knee=mesh(new THREE.SphereGeometry(.062,14,10),M.orange,true,true);riderRoot.add(knee);
  const ankle=mesh(new THREE.SphereGeometry(.05,12,9),M.orange,true,true);riderRoot.add(ankle);
  const fg=new THREE.Group();riderRoot.add(fg);
  const foot=mesh(footGeo,M.orange,true,true);foot.position.y=.008;fg.add(foot);
  // toe ridges and little claws
  const toes=[[-.112,-.205],[-.002,-.252],[.108,-.205]];
  for(const [tx,tz] of toes){
    const pts=[V3(0,.036,.045),V3(tx*.45,.036,-.05),V3(tx*.82,.032,tz*.72),V3(tx,.028,tz)];
    fg.add(tube(pts,.0085,M.orangeDark,{segments:10,radial:6}));
    const claw=mesh(new THREE.ConeGeometry(.013,.05,6),M.orangeDark,true,false);claw.rotation.x=-Math.PI/2;claw.position.set(tx,.029,tz-.02);fg.add(claw);
  }
  // scaly ankle cuff
  const cuff=mesh(new THREE.CylinderGeometry(.05,.06,.075,10),M.orangeDark,true,true);cuff.position.set(0,.075,.045);fg.add(cuff);
  return {side,thigh,shin,knee,ankle,fg};
}
const legR=buildLeg(1),legL=buildLeg(-1);

function updateLeg(leg,dt){
  const side=leg.side;
  const a=ride.crank;
  const hip=V3(side*.205,-.27,.0).applyEuler(torsoGroup.rotation).add(torsoGroup.position);
  // exact pedal center in bike local coordinates
  const ped=V3(side*.205,BB.y+side*CRANK_R*Math.cos(a),BB.z-side*CRANK_R*Math.sin(a));
  // foot plane stays flat on the pedal platform (tiny natural ankling only)
  const tilt=.045*Math.sin(a+.35*side)*ride.effort;
  const footPos=V3(ped.x,ped.y+.026,ped.z+.002);
  leg.fg.position.copy(footPos);
  leg.fg.rotation.set(tilt,side*.06,0);
  const ankle=footPos.clone().add(V3(0,.073,.052).applyEuler(new THREE.Euler(tilt,0,0)));
  const pole=V3(side*.22,.1,-1);
  const target=ankle.clone();
  const dir=clampToReach(hip,target,LEG_L1,LEG_L2,V3());
  const reach=hip.clone().add(dir);
  const knee=V3(),end=V3();
  solveTwoBone(hip,reach,LEG_L1,LEG_L2,pole,knee,end);
  // if ankle target is slightly beyond reach, foot still planted on pedal while shin meets it visually via ankle sphere bridging
  setSegment(leg.thigh,hip,knee,.155,.145);
  setSegment(leg.shin,knee,ankle,.053,.05);
  leg.knee.position.copy(knee);leg.ankle.position.copy(ankle);
}

/* ---------------- face & secondary motion ---------------- */
function updateFace(dt){
  const t=ride.time;
  // blink automation
  rig.blinkTimer-=dt;
  if(rig.blinkTimer<=0){rig.blinkTimer=rrange(2.0,5.2);rig.blinkPulse=.17;}
  let auto=0;
  if(rig.blinkPulse>0){rig.blinkPulse-=dt;const p=clamp(1-rig.blinkPulse/.17,0,1);auto=Math.sin(p*Math.PI);}
  rig.blink=Math.max(auto,clamp(anim.blinkForce,0,1));
  rig.wingWR=damp(rig.wingWR,anim.wingR.weight,7.5,dt);rig.wingWL=damp(rig.wingWL,anim.wingL.weight,7.5,dt);
  rig.jaw=damp(rig.jaw,anim.jaw,11,dt);
  rig.slide=damp(rig.slide,anim.glassesSlide,8,dt);
  rig.tilt=damp(rig.tilt,anim.glassesTilt,7,dt);
  rig.glassesPush=damp(rig.glassesPush,anim.glassesPush,9,dt);
  rig.cross=damp(rig.cross,anim.crossEye,10,dt);
  rig.eyeTarget=damp(rig.eyeTarget,anim.eyeTarget,9,dt);
  rig.eyeYaw=damp(rig.eyeYaw,anim.eyeYaw,11,dt);rig.eyePitch=damp(rig.eyePitch,anim.eyePitch,11,dt);
  rig.brow=damp(rig.brow,anim.brow,9,dt);
  rig.eyeWide=damp(rig.eyeWide,anim.eyeWide,10,dt);
  rig.tongue=damp(rig.tongue,anim.tongue,8,dt);
  // eyes
  for(const e of eyeRigs){
    const base=e.baseYaw;
    const crossYaw=e.side*.4;
    const yaw=lerp(lerp(base,crossYaw,rig.cross),rig.eyeYaw,rig.eyeTarget);
    e.group.rotation.y=yaw+Math.sin(t*.7+e.side)*.012*(1-rig.cross);
    e.group.rotation.x=rig.eyePitch*(rig.eyeTarget)+Math.sin(t*.9+e.side)*.01;
    // pupil darting micro-motion
    e.iris.position.x=Math.sin(t*1.3+e.side*1.7)*.004*(1-rig.eyeTarget);
    e.pupil.position.x=e.iris.position.x;
    e.group.scale.setScalar(1+rig.eyeWide*.075);
    e.lidU.rotation.x=lerp(.82,-1.47,rig.blink)+rig.eyeWide*.12;
    e.lidL.rotation.x=lerp(-.72,.62,rig.blink);
  }
  // brows: anger -1 worried (up) .. +1 serious (down/angled)
  const anger=clamp(rig.brow,-1.3,1.3);
  for(const [b,side] of [[browL,-1],[browR,1]]){
    const v=clamp(.26*anger,-.4,.4);
    b.rotation.z=side*(-Math.PI*.5+v);
    b.rotation.x=-.2-v*.2;
    b.position.y=.194+Math.max(0,-anger)*.04-Math.max(0,anger)*.006+Math.sin(t*1.1+side)*.003;
    b.position.x=side*(.062+Math.max(0,-anger)*.012);
    b.position.z=-.308+Math.sin(t*1.3+side*.7)*.002;
  }
  // glasses
  glassesGroup.position.set(GLASS_BASE.x+Math.sin(t*1.2)*.0015*rig.slide, GLASS_BASE.y-rig.slide*.105, GLASS_BASE.z+rig.slide*.018);
  glassesGroup.rotation.x=rig.slide*.20+rig.tilt*.3;
  glassesGroup.rotation.z=rig.tilt*.22+Math.sin(t*2.3)*.006;
  glassesGroup.rotation.y=-rig.glassesPush*.13;
  // jaw/pouch/tongue
  jawGroup.rotation.x=-rig.jaw;
  tongue.rotation.x=-.18+Math.sin(t*11.5)*.22*rig.tongue*Math.min(1,rig.jaw*2+rig.tongue);
  tongue.position.y=-.02*rig.tongue;tongue.scale.x=.82+Math.sin(t*13)*.05*rig.tongue;
}

function updateTailPouch(dt){
  const t=ride.time;
  tailGroup.rotation.x=1.18+Math.sin(t*13+ride.crank)*.055+ride.speed*.012;
  tailGroup.rotation.z=Math.sin(t*8.2)*.10+Math.sin(ride.crank)*.035;
  tailGroup.rotation.y=Math.sin(t*6.4)*.08;
  // pouch jiggle driven by head/bike acceleration
  const dj=rig.jaw-rig.lastJaw;rig.lastJaw=rig.jaw;
  pouchJiggleVel+=(-pouchJiggle*105-pouchJiggleVel*8.5)*dt + (rig.bumpVel*.0045+dj*.85)*dt*60;
  pouchJiggle+=pouchJiggleVel*dt;pouchJiggle=clamp(pouchJiggle,-.35,.55);
  rig.pouchRipple=damp(rig.pouchRipple,anim.pouchRipple,5,dt);
  pouchRipple=rig.pouchRipple;
  // subtle constant ride ripple from speed
  pouchJiggle*= (1-.5*dt);
  updatePouchMesh();
}

/* ---------------- root springs ---------------- */
function kickRide(v){rig.bumpVel+=v;}
function kickPouch(v){pouchJiggleVel+=v;}
function updateSprings(dt){
  rig.bumpVel+=(-rig.bump*165-rig.bumpVel*13.5)*dt;rig.bump+=rig.bumpVel*dt;rig.bump=clamp(rig.bump,-.11,.13);
  rig.bellyVel+=(-rig.belly*145-rig.bellyVel*9+(-rig.bumpVel*.045-rig.bump*.5)*12)*dt;rig.belly+=rig.bellyVel*dt;rig.belly=clamp(rig.belly,-.2,.22);
  rig.leanVel+=(-rig.lean*85-rig.leanVel*9)*dt;rig.lean+=rig.leanVel*dt;
  ride.bump=rig.bump;
}

/* ---------------- main rig update ---------------- */
const _p0=V3(),_hb=V3(),_hrot=new THREE.Euler(),_torsoRot=new THREE.Euler(),_v1=V3(),_v2=V3(),_q1=new THREE.Quaternion(),_q2=new THREE.Quaternion();
function torsoLocalPoint(local,out){return out.copy(local).applyEuler(torsoGroup.rotation).add(torsoGroup.position);}
function headLocalToRider(local,out){
  out.copy(local).applyEuler(headGroup.rotation).add(headGroup.position);return out;
}
function updateRig(dt){
  const t=ride.time;
  updateSprings(dt);
  rig.forward=damp(rig.forward,anim.forward,5,dt);rig.sitUp=damp(rig.sitUp,anim.sitUp,5,dt);
  rig.rollExtra=damp(rig.rollExtra,anim.rollExtra,6,dt);rig.bobExtra=damp(rig.bobExtra,anim.bobExtra,8,dt);
  // body pose
  const sway=Math.sin(ride.crank+.35)*.048*ride.effort*(1-rig.sitUp*.72);
  const bob=-.016*Math.cos(ride.crank*2+.2)*ride.effort;
  torsoGroup.position.set(
    Math.sin(ride.crank+.2)*.022*ride.effort*(1-rig.sitUp*.6),
    1.53+bob+rig.bump*.55+rig.bobExtra*.055*(1-rig.sitUp*.4)+rig.sitUp*.03,
    .10+Math.sin(ride.crank*2)*.012*ride.effort+rig.forward*.05-rig.sitUp*.035
  );
  torsoGroup.rotation.set(-.23-rig.forward*.22+rig.sitUp*.30+Math.sin(t*1.7)*.008, Math.sin(ride.crank)*.022*ride.effort*(1-rig.sitUp), sway+rig.rollExtra);
  torsoGroup.updateMatrix();
  // squashy belly & feathers
  bodyScale.scale.set(1+rig.belly*.055,1-rig.belly*.085,1+rig.belly*.05);
  bodyScale.position.y=-rig.belly*.02;
  // torso-local neck start
  torsoLocalPoint(V3(0,.36,-.23),_p0);
  torsoLocalPoint(V3(0,.50,-.26),rig.neckStart);
  // head is stabilised with damped springs; target follows torso while air-time lags
  const torsoQ=_q1.setFromEuler(torsoGroup.rotation);
  const off=V3(0,.89,.22).applyQuaternion(torsoQ);
  const targetHead=_v1.copy(rig.neckStart).add(off);
  targetHead.y+=Math.sin(ride.crank*2+.7)*.008*ride.effort+rig.bobExtra*.02;
  // head position spring
  const kp=115,kd=17;
  rig.headVel.x+=( (targetHead.x-rig.headPos.x)*kp - rig.headVel.x*kd )*dt;
  rig.headVel.y+=( (targetHead.y-rig.headPos.y)*kp - rig.headVel.y*kd )*dt;
  rig.headVel.z+=( (targetHead.z-rig.headPos.z)*kp - rig.headVel.z*kd )*dt;
  rig.headPos.addScaledVector(rig.headVel,dt);
  headGroup.position.copy(rig.headPos);
  // rotation target + spring
  const basePitch=.02 + Math.sin(ride.crank*2+.5)*.012*ride.effort - rig.forward*.12+rig.sitUp*.12;
  const nrx=anim.lookPitch+basePitch, nry=anim.lookYaw+Math.sin(t*.6)*.022, nrz=anim.lookRoll+Math.sin(ride.crank+.6)*.022*ride.effort;
  const kr=105,kdr=14;
  rig.headRotVelX+=( (nrx-rig.headRotX)*kr - rig.headRotVelX*kdr )*dt;
  rig.headRotVelY+=( (nry-rig.headRotY)*kr - rig.headRotVelY*kdr )*dt;
  rig.headRotVelZ+=( (nrz-rig.headRotZ)*kr - rig.headRotVelZ*kdr )*dt;
  rig.headRotX+=rig.headRotVelX*dt;rig.headRotY+=rig.headRotVelY*dt;rig.headRotZ+=rig.headRotVelZ*dt;
  headGroup.rotation.set(rig.headRotX,rig.headRotY,rig.headRotZ);
  // neck curve
  _hb.copy(rig.headPos).add(_v2.set(0,-.175,.055).applyEuler(headGroup.rotation));
  const midA=_v1.copy(_p0).lerp(_hb,.36);midA.z-=.165+rig.forward*.04;
  const midB=_v2.copy(_p0).lerp(_hb,.72);midB.z+=.055;midB.y+=.015;
  neck.update([_p0,midA,midB,_hb]);
  // scarf anchor at the back/side of the neck base
  rig.scarfAnchor.copy(_p0).add(_v1.set(.15,.12,.15).applyQuaternion(torsoQ));
  updateScarf(dt,rig.scarfAnchor);
  // pouch, face, tail
  updateFace(dt);updateTailPouch(dt);
  // wings and legs
  updateWing(wingR,anim.wingR,rig.wingWR,dt);
  updateWing(wingL,anim.wingL,rig.wingWL,dt);
  updateLeg(legR,dt);updateLeg(legL,dt);
  // rig chest lighting / rim follows
  rim.position.set(1.4,rig.headPos.y-.3,1.6);
}
