/* ============================================================
   THE BICYCLE — retro red roadster, fully mechanical
   ============================================================ */
const bikeRoot=new THREE.Group();bikeRoot.rotation.order='YXZ';scene.add(bikeRoot);
const riderRoot=new THREE.Group();bikeRoot.add(riderRoot);
const bike=new THREE.Group();bikeRoot.add(bike);

const BB=V3(0,.335,.10), RA=V3(0,.36,.78), FA=V3(0,.36,-.82);
const SEAT_TOP=V3(0,.91,.255), HEAD_TOP=V3(0,1.005,-.535), HEAD_BOT=V3(0,.755,-.60);
const GRIP_L=V3(-.375,1.195,-.505), GRIP_R=V3(.375,1.195,-.505);
const CRANK_R=.155, CHAIN_RING_R=.12, COG_R=.05, GEAR_RATIO=2.4;

/* frame tubes */
const frameTubes=[];
function frameTube(pts,r,mat=M.redPaint){const m=tube(pts,r,mat,{segments:18,radial:8});bike.add(m);frameTubes.push(m);return m;}
frameTube([BB,V3(0,.55,.19),V3(0,.76,.23),SEAT_TOP],.022);
frameTube([SEAT_TOP,V3(0,.94,.0),V3(0,.965,-.28),V3(0,.982,-.52)],.019);
frameTube([BB,V3(0,.48,-.16),V3(0,.64,-.42),HEAD_BOT],.024);
frameTube([HEAD_BOT,HEAD_TOP],.027);
for(const side of [-1,1]){
  const x=side*.047;
  frameTube([V3(side*.012,BB.y+.005,BB.z+.02),V3(x*.55,.34,.34),V3(x,.355,.56),V3(x,RA.y,RA.z)],.011);
  frameTube([V3(side*.027,SEAT_TOP.y-.015,SEAT_TOP.z+.015),V3(x*.8,.62,.49),V3(x,RA.y+.004,RA.z)],.0095);
  // fork blade
  frameTube([V3(side*.035,HEAD_BOT.y,HEAD_BOT.z-.01),V3(side*.043,.62,-.73),V3(side*.047,.47,-.81),V3(side*.047,FA.y,FA.z)],.0135,M.chrome);
  // fender struts
  const strut=tube([V3(side*.055,.36,-.82),V3(side*.07,.64,-.75),V3(side*.05,.76,-.62)],.0035,M.chrome,{segments:8,radial:4});bike.add(strut);
}
// chrome lugs and joints
const lugGeo=new THREE.SphereGeometry(.031,10,8);
for(const p of [BB,SEAT_TOP,HEAD_TOP,HEAD_BOT]){
  const l=mesh(lugGeo,M.chrome,true,true);l.position.copy(p);l.scale.set(1.1,1.2,1.1);bike.add(l);
}
// bottom bracket shell
const bbShell=mesh(new THREE.CylinderGeometry(.045,.045,.11,16),M.chrome);bbShell.rotation.z=Math.PI/2;bbShell.position.copy(BB);bike.add(bbShell);
// head badge
const badge=mesh(new THREE.CylinderGeometry(.021,.021,.006,16),M.gold);badge.rotation.z=Math.PI/2;badge.position.set(0,.88,-.57);bike.add(badge);
// seatpost
const seatpost=tube([V3(0,.89,.25),V3(0,1.0,.29),V3(0,1.055,.31)],.015,M.chrome,{segments:8,radial:8});bike.add(seatpost);

/* wheels */
function createWheel(isFront){
  const g=new THREE.Group();
  g.position.copy(isFront?FA:RA);
  const tire=mesh(new THREE.TorusGeometry(ride.wheelR-.034,.034,14,64),M.rubber,true,true);
  tire.rotation.y=Math.PI/2;g.add(tire);
  const rim=mesh(new THREE.TorusGeometry(ride.wheelR-.072,.015,8,64),M.chrome,true,true);
  rim.rotation.y=Math.PI/2;g.add(rim);
  const rim2=mesh(new THREE.TorusGeometry(ride.wheelR-.086,.006,6,64),M.darkChrome,true,true);
  rim2.rotation.y=Math.PI/2;g.add(rim2);
  // tread blocks
  const tread=new THREE.InstancedMesh(new THREE.BoxGeometry(.064,.011,.031),M.rubber,54);
  const tm=new THREE.Matrix4(),tq=new THREE.Quaternion(),tp=V3(),ts=V3(1,1,1);
  for(let i=0;i<54;i++){
    const a=i/54*TAU;
    tp.set(0,Math.cos(a)*(ride.wheelR-.002),Math.sin(a)*(ride.wheelR-.002));
    tq.setFromUnitVectors(V3(0,1,0),V3(0,-Math.sin(a),Math.cos(a)));
    tm.compose(tp,tq,ts);tread.setMatrixAt(i,tm);
  }
  g.add(tread);
  // hub
  const hub=mesh(new THREE.CylinderGeometry(.027,.027,.11,16),M.chrome,true,true);hub.rotation.z=Math.PI/2;g.add(hub);
  for(const s of [-1,1]){
    const fl=mesh(new THREE.CylinderGeometry(.043,.043,.008,18),M.chrome,true,true);fl.rotation.z=Math.PI/2;fl.position.x=s*.033;g.add(fl);
  }
  // spokes
  const spokeGeo=new THREE.CylinderGeometry(.0022,.0022,1,4);
  const spokes=new THREE.InstancedMesh(spokeGeo,M.steel,32);
  const sm=new THREE.Matrix4(),sq=new THREE.Quaternion(),sp=V3(),ss=V3(),dir=V3(),up=V3(0,1,0);
  for(let i=0;i<32;i++){
    const a=i/32*TAU;
    const side=i%2===0?-1:1;
    const hubA=a+side*.12;
    sp.set(side*.031,Math.cos(hubA)*.041,Math.sin(hubA)*.041);
    const end=V3(0,Math.cos(a)*(ride.wheelR-.078),Math.sin(a)*(ride.wheelR-.078));
    dir.copy(end).sub(sp);const len=dir.length();
    sq.setFromUnitVectors(up,dir.normalize());
    ss.set(1,len,1);sm.compose(sp.clone().add(end).multiplyScalar(.5),sq,ss);
    spokes.setMatrixAt(i,sm);
  }
  g.add(spokes);
  // valve
  const valve=mesh(new THREE.CylinderGeometry(.006,.006,.045,6),M.darkChrome,true,true);valve.position.set(0,ride.wheelR-.13,0);g.add(valve);
  bike.add(g);return g;
}
const rearWheel=createWheel(false), frontWheel=createWheel(true);

/* fenders */
function fenderArc(start,arc,radius=ride.wheelR+.064){
  const m=mesh(new THREE.TorusGeometry(radius,.018,5,36,arc),M.redPaint,true,true);
  m.rotation.y=Math.PI/2;m.rotation.z=start;return m;
}
const rearFender=fenderArc(-.25,Math.PI*1.12);rearFender.position.copy(RA);bike.add(rearFender);
const frontFender=fenderArc(.35,Math.PI*.9);frontFender.position.copy(FA);bike.add(frontFender);

/* saddle */
(function(){
  const s=new THREE.Shape();
  s.moveTo(0,.20);
  s.bezierCurveTo(.045,.19,.09,.11,.12,.02);
  s.bezierCurveTo(.16,-.07,.17,-.15,.12,-.18);
  s.bezierCurveTo(.06,-.20,.03,-.18,0,-.18);
  s.bezierCurveTo(-.03,-.18,-.06,-.20,-.12,-.18);
  s.bezierCurveTo(-.17,-.15,-.16,-.07,-.12,.02);
  s.bezierCurveTo(-.09,.11,-.045,.19,0,.20);
  const g=new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:true,bevelSize:.015,bevelThickness:.012,bevelSegments:2,curveSegments:12});
  g.rotateX(-Math.PI/2);
  const saddle=mesh(g,M.leather,true,true);saddle.position.set(0,1.065,.30);bike.add(saddle);
  // rails
  for(const side of [-1,1]){
    const rail=tube([V3(side*.055,1.045,.12),V3(side*.075,1.025,.27),V3(side*.065,1.0,.43)],.005,M.chrome,{segments:10,radial:5});bike.add(rail);
    // springs
    const pts=[];
    for(let i=0;i<44;i++){const t=i/43,a=t*TAU*5;pts.push(V3(side*.075+Math.cos(a)*.022,1.005-t*.095,.40+Math.sin(a)*.022));}
    bike.add(tube(pts,.0045,M.chrome,{segments:44,radial:5}));
  }
  // rivets
  for(const side of [-1,1]){const r=mesh(new THREE.SphereGeometry(.009,6,5),M.gold);r.position.set(side*.105,1.077,.43);bike.add(r);}
})();

/* crank, chainring, pedals */
const crankGroup=new THREE.Group();crankGroup.position.copy(BB);bike.add(crankGroup);
const ring=mesh(gearGeometry(CHAIN_RING_R,38,.008,5),M.chrome,true,true);ring.rotation.y=Math.PI/2;ring.position.x=.074;crankGroup.add(ring);
const ringSpider=mesh(new THREE.CylinderGeometry(.025,.025,.018,10),M.darkChrome);ringSpider.rotation.z=Math.PI/2;ringSpider.position.x=.074;crankGroup.add(ringSpider);
for(const side of [-1,1]){
  const arm=mesh(new THREE.CylinderGeometry(.012,.014,CRANK_R*2,7),M.darkChrome,true,true);
  arm.position.set(side*.095,side*.0,0);arm.scale.y=1;arm.rotation.z=0;
  arm.position.y=side*CRANK_R*.5;
  // arms point in opposite directions by positioning a half-length arm
  arm.scale.y=.5;crankGroup.add(arm);
}
function createPedal(side){
  const pg=new THREE.Group();
  pg.position.set(side*.205,side*CRANK_R,0);
  const spindle=mesh(new THREE.CylinderGeometry(.007,.007,.11,6),M.chrome,true,true);spindle.rotation.z=Math.PI/2;spindle.position.x=-side*.055;pg.add(spindle);
  const platform=mesh(new THREE.BoxGeometry(.09,.022,.075),M.darkChrome,true,true);platform.position.y=.012;pg.add(platform);
  for(const s of [-1,1]){const refl=mesh(new THREE.BoxGeometry(.016,.006,.028),new THREE.MeshStandardMaterial({color:0xffb33d,roughness:.4,emissive:0x2b1600}),true,true);refl.position.set(s*.045,.026,0);pg.add(refl);}
  crankGroup.add(pg);return pg;
}
const pedalR=createPedal(1), pedalL=createPedal(-1);

/* rear cog & derailleur */
const cog=mesh(gearGeometry(COG_R,18,.007,0),M.steel,true,true);cog.rotation.y=Math.PI/2;cog.position.set(.075,0,0);
rearWheel.add(cog);
const derailleur=mesh(new THREE.BoxGeometry(.035,.13,.045),M.darkChrome,true,true);derailleur.position.set(.09,.29,.72);derailleur.rotation.x=.25;bike.add(derailleur);
const jockey=mesh(new THREE.TorusGeometry(.018,.006,5,12),M.steel,true,true);jockey.rotation.y=Math.PI/2;jockey.position.set(.09,.235,.76);bike.add(jockey);

/* chain */
const chainLinks=78;
const chainMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(.016,.024,.011),M.darkChrome,chainLinks);
chainMesh.frustumCulled=false;bike.add(chainMesh);
const chainPieces=[];
(function(){
  const z1=BB.z,y1=BB.y,z2=RA.z,y2=RA.y;
  const top={a:V3(0,y1+CHAIN_RING_R,z1),b:V3(0,y2+COG_R,z2)};
  const bottom={a:V3(0,y1-CHAIN_RING_R,z1),b:V3(0,y2-COG_R,z2)};
  let total=top.a.distanceTo(top.b);
  total+=Math.PI*COG_R+Math.PI*CHAIN_RING_R;
  total+=bottom.a.distanceTo(bottom.b);
  chainPieces.push({type:'line',a:top.a,b:top.b,len:top.a.distanceTo(top.b)});
  chainPieces.push({type:'arc',c:V3(0,y2,z2),r:COG_R,a0:Math.PI*.5,a1:Math.PI*1.5,len:Math.PI*COG_R});
  chainPieces.push({type:'line',a:bottom.b,b:bottom.a,len:bottom.a.distanceTo(bottom.b)});
  chainPieces.push({type:'arc',c:V3(0,y1,z1),r:CHAIN_RING_R,a0:Math.PI*1.5,a1:Math.PI*2.5,len:Math.PI*CHAIN_RING_R});
  chainPieces.total=total;
})();
function chainSample(s){
  const L=chainPieces.total;s=((s%L)+L)%L;
  for(const p of chainPieces){
    if(s<=p.len){
      if(p.type==='line'){const t=s/p.len;const pos=p.a.clone().lerp(p.b,t);const tan=p.b.clone().sub(p.a).normalize();return {pos,tan};}
      else{const a=lerp(p.a0,p.a1,s/p.len);const pos=V3(0,p.c.y+Math.sin(a)*p.r,p.c.z-Math.cos(a)*p.r);const tan=V3(0,Math.cos(a),Math.sin(a));return {pos,tan};}
    }s-=p.len;
  }
  return {pos:V3(),tan:V3(0,1,0)};
}

/* handlebar, levers, cables, bell */
const stem=tube([HEAD_TOP,V3(0,1.08,-.575),V3(0,1.135,-.612)],.017,M.chrome,{segments:10,radial:8});bike.add(stem);
const stemCap=mesh(new THREE.CylinderGeometry(.028,.028,.025,12),M.chrome,true,true);stemCap.rotation.z=Math.PI/2;stemCap.position.set(0,1.02,-.57);bike.add(stemCap);
const barR=tube([V3(0,1.135,-.612),V3(.13,1.14,-.617),V3(.24,1.155,-.60),V3(.32,1.175,-.555),GRIP_R],.014,M.chrome,{segments:16,radial:7});bike.add(barR);
const barL=tube([V3(0,1.135,-.612),V3(-.13,1.14,-.617),V3(-.24,1.155,-.60),V3(-.32,1.175,-.555),GRIP_L],.014,M.chrome,{segments:16,radial:7});bike.add(barL);
const gripR=tube([V3(.31,1.17,-.56),V3(.34,1.183,-.535),GRIP_R],.023,M.leather,{segments:8,radial:8});bike.add(gripR);
const gripL=tube([V3(-.31,1.17,-.56),V3(-.34,1.183,-.535),GRIP_L],.023,M.leather,{segments:8,radial:8});bike.add(gripL);
// brake levers
for(const side of [-1,1]){
  const lever=tube([V3(side*.265,1.155,-.575),V3(side*.285,1.11,-.64),V3(side*.29,1.08,-.60),V3(side*.285,1.065,-.55)],.008,M.chrome,{segments:12,radial:6});bike.add(lever);
}
// brake calipers
for(const [pos,rot] of [[FA,1],[RA,-1]]){
  const cal=new THREE.Group();cal.position.copy(pos);cal.rotation.y=rot>0?0:Math.PI;
  const arc=mesh(new THREE.TorusGeometry(ride.wheelR-.02,.012,5,18,Math.PI*.38),M.chrome,true,true);arc.rotation.y=Math.PI/2;arc.rotation.z=Math.PI*.28;cal.add(arc);
  bike.add(cal);
}
// cables
const cableMat=new THREE.MeshStandardMaterial({color:0x222a2c,roughness:.55,metalness:.2});
const frontCable=tube([V3(.29,1.09,-.60),V3(.3,.98,-.71),V3(.25,.83,-.79),V3(.08,.68,-.80),V3(.03,.62,-.78)],.005,cableMat,{segments:22,radial:5});bike.add(frontCable);
const rearCable=tube([V3(-.29,1.09,-.60),V3(-.3,1.0,-.52),V3(-.2,.98,-.2),V3(-.08,.97,.2),V3(-.03,.9,.58),V3(0,.72,.75)],.005,cableMat,{segments:26,radial:5});bike.add(rearCable);
// bell
const bellGroup=new THREE.Group();bellGroup.position.set(-.235,1.175,-.615);bike.add(bellGroup);
const bellBase=mesh(new THREE.CylinderGeometry(.035,.04,.012,14),M.gold,true,true);bellGroup.add(bellBase);
const bellDome=mesh(new THREE.SphereGeometry(.045,16,8,0,TAU,0,Math.PI*.52),M.gold,true,true);bellDome.position.y=.01;bellGroup.add(bellDome);
const bellLever=mesh(new THREE.BoxGeometry(.035,.008,.012),M.darkChrome,true,true);bellLever.position.set(.045,.018,0);bellLever.rotation.z=.18;bellGroup.add(bellLever);

/* wicker basket */
const basket=new THREE.Group();basket.position.set(0,.73,-.955);bike.add(basket);
const basketTopW=.54,basketBotW=.42,basketTopD=.38,basketBotD=.29,basketH=.35;
(function(){
  // tapered wicker walls
  const walls=[];
  function quad(a,b,c,d,uvs){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeVertexNormals();walls.push(g);
  }
  const y0=0,y1=basketH;
  const bW=basketBotW/2,bD=basketBotD/2,tW=basketTopW/2,tD=basketTopD/2;
  quad([-bW,y0,-bD],[bW,y0,-bD],[tW,y1,-tD],[-tW,y1,-tD],[0,0,1,0,1,1,0,1]);
  quad([bW,y0,bD],[-bW,y0,bD],[-tW,y1,tD],[tW,y1,tD],[0,0,1,0,1,1,0,1]);
  quad([bW,y0,-bD],[bW,y0,bD],[tW,y1,tD],[tW,y1,-tD],[0,0,1,0,1,1,0,1]);
  quad([-bW,y0,bD],[-bW,y0,-bD],[-tW,y1,-tD],[-tW,y1,tD],[0,0,1,0,1,1,0,1]);
  const wallMesh=mesh(mergeGeometries(walls,false),M.wicker,true,true);basket.add(wallMesh);
  const bottom=mesh(new THREE.BoxGeometry(basketBotW,.025,basketBotD),M.wicker,true,true);bottom.position.y=.012;basket.add(bottom);
  // woven hoops + stakes
  const loops=[];
  for(let i=0;i<8;i++){
    const t=i/7, w=lerp(basketBotW,basketTopW,t),d=lerp(basketBotD,basketTopD,t);
    loops.push(makeWickerLoop(w,d,.025+t*(basketH-.03),.0075));
  }
  loops.push(makeWickerLoop(basketTopW+.025,basketTopD+.025,basketH+.015,.014));
  basket.add(mesh(mergeGeometries(loops,false),M.wicker,true,true));
  const stakes=[];
  for(let i=0;i<18;i++){
    const a=i/18*TAU;
    const tx=Math.cos(a),tz=Math.sin(a);
    const w0=Math.abs(tx)>.5?basketBotW/2:Math.abs(tx)*basketBotW/2+basketBotD/2*(1-Math.abs(tx));
    const w1=Math.abs(tx)>.5?basketTopW/2:Math.abs(tx)*basketTopW/2+basketTopD/2*(1-Math.abs(tx));
    const x0=tx*(Math.abs(tx)>.5?basketBotW/2:basketBotW/2), z0=tz*(Math.abs(tz)>.5?basketBotD/2:basketBotD/2);
    const x1=tx*(Math.abs(tx)>.5?basketTopW/2:basketTopW/2), z1=tz*(Math.abs(tz)>.5?basketTopD/2:basketTopD/2);
    const st=new THREE.CylinderGeometry(.006,.008,basketH,5);st.translate((x0+x1)/2,basketH/2,(z0+z1)/2);stakes.push(st);
  }
  basket.add(mesh(mergeGeometries(stakes,false),M.wicker,true,true));
  // leather straps
  for(const side of [-1,1]){
    const strap=tube([V3(side*.19,basketH,-basketTopD/2),V3(side*.23,1.16,-.67),V3(side*.2,1.165,-.64)],.012,M.leather,{segments:10,radial:5});basket.add(strap);
  }
})();
// a tiny fish passenger
const fishGroup=new THREE.Group();fishGroup.position.set(.03,1.045,-.95);fishGroup.rotation.set(.2,.42,-.15);fishGroup.scale.setScalar(1.2);bike.add(fishGroup);
const fishBodyGroup=new THREE.Group();fishGroup.add(fishBodyGroup);
(function(){
  const body=mesh(new THREE.SphereGeometry(1,16,12),M.fish,true,true);body.scale.set(.06,.09,.16);fishBodyGroup.add(body);
  const belly=mesh(new THREE.SphereGeometry(1,12,8),M.fishBelly,true,true);belly.scale.set(.045,.055,.13);belly.position.set(0,-.015,-.01);fishBodyGroup.add(belly);
  const tail=mesh(new THREE.ConeGeometry(.075,.13,3),M.fishFin,true,true);tail.rotation.x=-Math.PI/2;tail.position.set(0,0,.17);tail.scale.set(1.5,.55,1);fishBodyGroup.add(tail);
  const dorsal=mesh(new THREE.ConeGeometry(.035,.07,3),M.fishFin,true,true);dorsal.position.set(0,.09,.03);dorsal.scale.set(.5,1,1.3);fishBodyGroup.add(dorsal);
  for(const side of [-1,1]){
    const eye=mesh(new THREE.SphereGeometry(.017,8,7),M.eyeWhite,true,true);eye.position.set(side*.045,.035,-.10);fishBodyGroup.add(eye);
    const pupil=mesh(new THREE.SphereGeometry(.009,6,6),M.pupil,true,true);pupil.position.set(side*.052,.036,-.112);fishBodyGroup.add(pupil);
    const fin=mesh(new THREE.ConeGeometry(.03,.07,3),M.fishFin,true,true);fin.rotation.z=side*1.2;fin.position.set(side*.055,-.005,.03);fin.scale.set(1,.4,1.2);fishBodyGroup.add(fin);
  }
  const mouth=mesh(new THREE.TorusGeometry(.015,.005,4,10,Math.PI),M.orangeDark,true,true);mouth.rotation.x=Math.PI/2;mouth.position.set(0,-.015,-.15);fishBodyGroup.add(mouth);
})();

/* chain update */
const chainMatrix=new THREE.Matrix4(),chainQ=new THREE.Quaternion(),chainS=V3(1,1,1),chainX=V3(),chainY=V3(),chainZ=V3();
function updateChain(){
  const L=chainPieces.total,spacing=L/chainLinks;
  for(let i=0;i<chainLinks;i++){
    const s=i*spacing-ride.crank*CHAIN_RING_R;
    const {pos,tan}=chainSample(s);
    chainY.copy(tan);chainX.set(1,0,0);
    chainZ.crossVectors(chainX,chainY).normalize();chainX.crossVectors(chainY,chainZ).normalize();
    const m=new THREE.Matrix4().makeBasis(chainX,chainY,chainZ);
    m.setPosition(pos.x+.076,pos.y,pos.z);
    chainMesh.setMatrixAt(i,m);
  }
  chainMesh.instanceMatrix.needsUpdate=true;
}
