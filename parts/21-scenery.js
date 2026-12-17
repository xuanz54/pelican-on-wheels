/* ============================================================
   COASTAL SCENERY, TOWN, PALMS, FLOWERS, BOATS, BIRDS
   ============================================================ */
const leafMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,side:THREE.DoubleSide});
const flowerMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:THREE.DoubleSide});
const purpleMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85});

/* ----- palms ----- */
function makePalmVariant(vs){
  const group=new THREE.Group();
  const lean=rrange(-.35,.35);
  const top=V3(lean,3.72,4.1);
  const trunk=taperTube([V3(0,0,0),V3(lean*.12,.82,1.0),V3(lean*.42,1.86,2.15),V3(lean*.82,2.86,3.2),top],[.24,.20,.155,.12,.085],M.trunk,{segments:18,radial:8});
  trunk.castShadow=true;group.add(trunk);
  const frondGeos=[];
  const count=10;
  for(let i=0;i<count;i++){
    const g=featherGeometry(rrange(1.8,2.4),rrange(.42,.58),rrange(.28,.55),0x4a8546,0x9abf63,true);
    const q=new THREE.Quaternion().setFromAxisAngle(V3(0,1,0),i/count*TAU+vs*.7);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),rrange(.95,1.42)));
    const m=new THREE.Matrix4().compose(top.clone().add(V3(0,rrange(-.1,.15),0)),q,V3(1,1,1));
    g.applyMatrix4(m);frondGeos.push(g);
  }
  const crown=new THREE.Group();
  const crownMesh=mesh(mergeGeometries(frondGeos,false),leafMat,true,true);
  crown.add(crownMesh);crown.name='palmCrown';group.add(crown);
  // coconuts
  const nutG=[];
  for(let i=0;i<3;i++){const ng=new THREE.SphereGeometry(.09,8,6);ng.translate(Math.cos(i*2.1)*.13,top.y-.08,top.z+Math.sin(i*2.1)*.13);nutG.push(ng);}
  const nuts=mesh(mergeGeometries(nutG,false),M.leatherDark);group.add(nuts);
  return group;
}
const palmVariants=[makePalmVariant(.3),makePalmVariant(1.9),makePalmVariant(4.2)];
for(let i=0;i<11;i++){
  const v=palmVariants[i%3].clone(true);
  v.scale.setScalar(rrange(.75,1.16));
  v.rotation.y=rand()*TAU;
  const sea=i%3===0;
  const off=sea?rrange(5.15,6.5):rrange(-7.5,-15);
  const s=addScroller(v,off,rrange(WRAP_MIN,WRAP_MAX),{rotY:rand()*TAU,sway:sea?.015:.025,phase:rand()*TAU});
  v.userData.crown=v.getObjectByName('palmCrown');
  s.obj.userData.crown.rotation.z=rrange(-.08,.08);
}

/* ----- cypress trees ----- */
function cypressGeo(seed){
  const pts=[];
  const n=18;
  for(let i=0;i<=n;i++){
    const t=i/n;
    const r=(.06+.35*Math.sin(Math.PI*Math.pow(t,.74)))*(1-t*.45);
    const jag=1+Math.sin(t*27+seed)*.12+Math.sin(t*51+seed*2)*.05;
    pts.push(new THREE.Vector2(Math.max(.02,r*jag),t*4.2));
  }
  const g=new THREE.LatheGeometry(pts,12);
  g.computeVertexNormals();
  return g;
}
const cypressMat=new THREE.MeshStandardMaterial({color:0x315c3d,roughness:.92});
const cyGeos=[cypressGeo(1.3),cypressGeo(5.6)];
for(let i=0;i<12;i++){
  const m=mesh(cyGeos[i%2],cypressMat,true,true);
  m.scale.setScalar(rrange(.65,1.1));
  m.rotation.y=rand()*TAU;
  const off=rrange(-9,-30);
  const s=addScroller(m,off,rrange(WRAP_MIN,WRAP_MAX),{rotY:rand()*TAU,sway:.008,phase:rand()*TAU});
}

/* ----- lavender and roadside flowers ----- */
function lavenderGeo(){
  const geos=[];
  for(let i=0;i<18;i++){
    const x=rrange(-.42,.42),z=rrange(-.32,.32),h=rrange(.28,.56);
    const stem=new THREE.CylinderGeometry(.006,.008,h,4);stem.translate(x,h/2,z);
    const col=new Float32Array(stem.attributes.position.count*3),c=new THREE.Color(0x4a6d3e);
    for(let k=0;k<col.length;k+=3){col[k]=c.r;col[k+1]=c.g;col[k+2]=c.b;}stem.setAttribute('color',new THREE.BufferAttribute(col,3));
    geos.push(stem);
    const spike=new THREE.ConeGeometry(.028,rrange(.1,.17),5);spike.translate(x,h,z);
    const col2=new Float32Array(spike.attributes.position.count*3),c2=new THREE.Color().setHSL(rrange(.72,.79),rrange(.45,.62),rrange(.42,.58));
    for(let k=0;k<col2.length;k+=3){col2[k]=c2.r;col2[k+1]=c2.g;col2[k+2]=c2.b;}spike.setAttribute('color',new THREE.BufferAttribute(col2,3));
    geos.push(spike);
  }
  return mergeGeometries(geos,false);
}
const lavGeo=lavenderGeo();
for(let i=0;i<14;i++){
  const m=mesh(lavGeo,purpleMat,true,true);
  m.scale.setScalar(rrange(.8,1.25));
  const s=addScroller(m,rrange(-4.7,-6.3),rrange(WRAP_MIN,WRAP_MAX),{rotY:rand()*TAU,sway:.03,phase:rand()*TAU});
}

function bougainvilleaGeo(){
  const geos=[];
  for(let i=0;i<34;i++){
    const g=new THREE.IcosahedronGeometry(rrange(.05,.12),0);
    const p=V3(rrange(-.45,.45),rrange(0,.7),rrange(-.3,.3));g.translate(p.x,p.y,p.z);
    const c=new THREE.Color().setHSL(rrange(.90,.98),rrange(.55,.82),rrange(.44,.62));
    const col=new Float32Array(g.attributes.position.count*3);
    for(let k=0;k<col.length;k+=3){col[k]=c.r;col[k+1]=c.g;col[k+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(col,3));geos.push(g);
  }
  for(let i=0;i<10;i++){
    const g=new THREE.IcosahedronGeometry(rrange(.08,.15),0);g.translate(rrange(-.45,.45),rrange(0,.4),rrange(-.3,.3));
    const c=new THREE.Color(0x416d3d);const col=new Float32Array(g.attributes.position.count*3);
    for(let k=0;k<col.length;k+=3){col[k]=c.r;col[k+1]=c.g;col[k+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(col,3));geos.push(g);
  }
  return mergeGeometries(geos,false);
}
const bougGeo=bougainvilleaGeo();
for(let i=0;i<7;i++){
  const m=mesh(bougGeo,flowerMat,true,true);m.scale.setScalar(rrange(.8,1.35));
  addScroller(m,rrange(-4.7,-8.5),rrange(WRAP_MIN,WRAP_MAX),{rotY:rand()*TAU,sway:.018,phase:rand()*TAU});
}

/* ----- instanced wildflowers ----- */
function wildflowerGeo(){
  const geos=[];
  const stem=new THREE.CylinderGeometry(.005,.007,.19,4);stem.translate(0,.095,0);
  const sc=new Float32Array(stem.attributes.position.count*3),green=new THREE.Color(0x527b3f);
  for(let k=0;k<sc.length;k+=3){sc[k]=green.r;sc[k+1]=green.g;sc[k+2]=green.b;}stem.setAttribute('color',new THREE.BufferAttribute(sc,3));geos.push(stem);
  for(let i=0;i<5;i++){
    const p=new THREE.SphereGeometry(.025,5,4);p.scale(1,.45,.65);p.translate(Math.cos(i/5*TAU)*.036,.20,Math.sin(i/5*TAU)*.036);
    const pc=new Float32Array(p.attributes.position.count*3);for(let k=0;k<pc.length;k+=3){pc[k]=1;pc[k+1]=1;pc[k+2]=1;}p.setAttribute('color',new THREE.BufferAttribute(pc,3));geos.push(p);
  }
  const center=new THREE.SphereGeometry(.018,6,5);center.translate(0,.205,0);
  const cc=new Float32Array(center.attributes.position.count*3);for(let k=0;k<cc.length;k+=3){cc[k]=.95;cc[k+1]=.73;cc[k+2]=.18;}center.setAttribute('color',new THREE.BufferAttribute(cc,3));geos.push(center);
  return mergeGeometries(geos,false);
}
const wfGeo=wildflowerGeo();
const wfMesh=new THREE.InstancedMesh(wfGeo,flowerMat,190);
wfMesh.castShadow=false;wfMesh.receiveShadow=true;wfMesh.frustumCulled=false;scene.add(wfMesh);
const wfState=[];
const wfColors=[0xfff5dc,0xffd0df,0xffe06a,0xffffff,0xf6a8cf,0xd9c7ff];
for(let i=0;i<190;i++){
  const off=rrange(-4.45,-6.7);
  wfState.push({z:rrange(WRAP_MIN,WRAP_MAX),off,sc:rrange(.6,1.35),ry:rand()*TAU,ph:rand()*TAU});
  wfMesh.setColorAt(i,new THREE.Color(wfColors[i%wfColors.length]));
}
wfMesh.instanceColor.needsUpdate=true;
function updateWildflowers(dt){
  for(let i=0;i<wfState.length;i++){
    const w=wfState[i];w.z+=ride.speed*dt;if(w.z>WRAP_MAX)w.z-=WRAP_SPAN;
    dummy.position.set(centerRel(w.z)+w.off,elevRel(w.z)+groundOffset(w.off),w.z);
    dummy.rotation.set(Math.sin(ride.time*2.2+w.ph)*.08,w.ry,Math.sin(ride.time*1.7+w.ph)*.06);
    dummy.scale.setScalar(w.sc);dummy.updateMatrix();wfMesh.setMatrixAt(i,dummy.matrix);
  }
  wfMesh.instanceMatrix.needsUpdate=true;
}

/* ----- retro street lamps ----- */
function makeLamp(){
  const g=new THREE.Group();
  const base=mesh(new THREE.CylinderGeometry(.14,.2,.25,10),M.lampMetal);base.position.y=.12;g.add(base);
  const post=tube([V3(0,.18,0),V3(0,1.2,0),V3(0,2.5,0),V3(-.1,3.2,0),V3(-.55,3.35,0),V3(-.95,3.28,0)],.033,M.lampMetal,{segments:18,radial:6});
  g.add(post);
  const cage=mesh(new THREE.CylinderGeometry(.17,.12,.34,6),new THREE.MeshPhysicalMaterial({color:0xffe4a6,roughness:.18,metalness:.2,transparent:true,opacity:.72,emissive:0xffc96e,emissiveIntensity:1.3}));
  cage.position.set(-.98,3.07,0);g.add(cage);
  const cap=mesh(new THREE.ConeGeometry(.25,.18,6),M.lampMetal);cap.position.set(-.98,3.33,0);g.add(cap);
  const finial=mesh(new THREE.SphereGeometry(.035,6,6),M.gold);finial.position.set(-.98,3.44,0);g.add(finial);
  const collar=mesh(new THREE.CylinderGeometry(.06,.08,.09,8),M.gold);collar.position.y=1.1;g.add(collar);
  g.scale.setScalar(.95);return g;
}
const lampProto=makeLamp();
for(let i=0;i<8;i++){
  const l=lampProto.clone(true);
  addScroller(l,4.95,WRAP_MIN+i*45,{rotY:Math.PI*.5,sway:0,phase:rand()*TAU});
}

/* ----- Mediterranean houses ----- */
function boxGeo(w,h,d,x,y,z,ry=0){
  const g=new THREE.BoxGeometry(w,h,d);
  const m=new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromAxisAngle(V3(0,1,0),ry),V3(1,1,1));
  g.applyMatrix4(m);return g;
}
function createHouse(seedN){
  const g=new THREE.Group();
  const w=rrange(2.2,3.4),d=rrange(2.3,3.6),h=rrange(2.1,3.2);
  const bodyMats=[M.houseWhite,M.houseCream,M.housePink];
  const body=mesh(new THREE.BoxGeometry(w,h,d),bodyMats[seedN%3],true,true);body.position.y=h/2;g.add(body);
  const terrace=mesh(new THREE.BoxGeometry(w*1.12,1.2,d*1.1),new THREE.MeshStandardMaterial({color:0x9d8f78,roughness:.98}));
  terrace.position.y=-.48;g.add(terrace);
  const roofH=rrange(.65,1.0);
  const roof=mesh(new THREE.ConeGeometry(1,1,4,1),M.roof,true,true);
  roof.rotation.y=Math.PI/4;roof.scale.set(w*.82,roofH,d*.82);roof.position.y=h+roofH/2-.03;g.add(roof);
  const blue=[],glass=[],white=[],dark=[],terracotta=[],flowers=[];
  const floors=h>2.7?2:1;
  for(let f=0;f<floors;f++){
    const yy=.75+f*1.05;
    const nWin=f===0?2:2;
    for(let k=0;k<nWin;k++){
      const zz=(k-(nWin-1)/2)*(d*.42);
      glass.push(boxGeo(.035,.52,.36,w/2+.018,yy,zz));
      blue.push(boxGeo(.035,.55,.15,w/2+.045,yy,zz-.28));
      blue.push(boxGeo(.035,.55,.15,w/2+.045,yy,zz+.28));
      white.push(boxGeo(.04,.62,.47,w/2+.025,yy,zz));
      terracotta.push(boxGeo(.13,.13,.42,w/2+.16,yy-.39,zz));
      for(let q=0;q<5;q++){
        const pg=new THREE.SphereGeometry(rrange(.05,.09),6,5);
        pg.translate(w/2+.17,yy-.28+rrange(0,.12),zz+rrange(-.18,.18));flowers.push(pg);
      }
    }
    if(f===1){
      white.push(boxGeo(.7,.07,d*.48,w/2+.32,yy-.7,0));
      dark.push(boxGeo(.035,.55,.035,w/2+.63,yy-.38,d*.21));
      dark.push(boxGeo(.035,.55,.035,w/2+.63,yy-.38,-d*.21));
      dark.push(boxGeo(.6,.035,.035,w/2+.63,yy-.1,0));
      for(let q=0;q<4;q++)dark.push(boxGeo(.025,.5,.025,w/2+.63,yy-.4,-d*.18+q*d*.12));
    }
  }
  glass.push(boxGeo(.04,.7,.52,w/2+.02,.42,0));
  const blueMesh=mesh(mergeGeometries(blue,false),M.shutter);g.add(blueMesh);
  const glassMesh=mesh(mergeGeometries(glass,false),new THREE.MeshPhysicalMaterial({color:0x14282e,roughness:.2,metalness:.35,clearcoat:.6}));g.add(glassMesh);
  const whiteMesh=mesh(mergeGeometries(white,false),M.houseWhite);g.add(whiteMesh);
  if(dark.length)g.add(mesh(mergeGeometries(dark,false),M.darkChrome));
  const door=mesh(new THREE.BoxGeometry(.06,.76,.55),M.leatherDark);door.position.set(w/2+.03,.4,0);g.add(door);
  const potMesh=mesh(mergeGeometries(terracotta,false),new THREE.MeshStandardMaterial({color:0xae5e3e,roughness:.9}));g.add(potMesh);
  const flowerMesh=mesh(mergeGeometries(flowers,false),new THREE.MeshStandardMaterial({vertexColors:false,color:0xd94f7d,roughness:.75}));g.add(flowerMesh);
  // chimney
  const ch=mesh(new THREE.BoxGeometry(.28,.62,.28),bodyMats[seedN%3]);ch.position.set(-w*.2,h+roofH*.55,-d*.15);g.add(ch);
  // bougainvillea on one corner
  const b=mesh(bougGeo,flowerMat,true,true);b.scale.setScalar(.85);b.position.set(w/2+.12,1.4,-d*.35);g.add(b);
  g.userData.height=h+roofH;
  return g;
}
for(let i=0;i<11;i++){
  const h=createHouse(i);
  h.scale.setScalar(rrange(.85,1.12));
  const off=rrange(-9.5,-27);
  const s=addScroller(h,off,rrange(WRAP_MIN,WRAP_MAX),{rotY:rrange(-.18,.18),sway:0,phase:rand()*TAU});
  s.yExtra=.06;
}

/* ----- tiny distant town on the hillside ----- */
function makeDistantTown(){
  const bodies=[],roofs=[];
  for(let i=0;i<26;i++){
    const w=rrange(1.1,2.2),d=rrange(1.1,2.2),h=rrange(.9,2.1);
    const x=rrange(-32,-74),z=rrange(-112,-252),y=hillY(-x-4.2)-.85;
    bodies.push(boxGeo(w,h,d,x,y+h/2,z,rrange(0,1)));
    const rg=new THREE.ConeGeometry(1,1,4,1);const rm=new THREE.Matrix4().compose(V3(x,y+h+.25,z),new THREE.Quaternion().setFromAxisAngle(V3(0,1,0),.78),V3(w*.8,.5,d*.8));rg.applyMatrix4(rm);roofs.push(rg);
  }
  const bm=mesh(mergeGeometries(bodies,false),new THREE.MeshStandardMaterial({color:0xf1e4cd,roughness:.9}),false,false);
  const rm=mesh(mergeGeometries(roofs,false),new THREE.MeshStandardMaterial({color:0x9e4c33,roughness:.9}),false,false);
  scene.add(bm,rm);
}
makeDistantTown();

/* ----- sailboats ----- */
const sailboats=[];
function makeSailboat(scale=1){
  const g=new THREE.Group();
  const hullMat=new THREE.MeshPhysicalMaterial({color:0xf7f3e8,roughness:.35,clearcoat:.5});
  const hull=mesh(new THREE.CapsuleGeometry(.34,2.2,4,10),hullMat,true,true);
  hull.rotation.x=Math.PI/2;hull.scale.set(1,.48,.72);hull.position.y=.2;g.add(hull);
  const stripe=mesh(new THREE.BoxGeometry(.7,.05,2.35),M.redPaintDeep);stripe.position.y=.36;g.add(stripe);
  const deck=mesh(new THREE.BoxGeometry(.55,.08,1.9),M.leather);deck.position.y=.42;g.add(deck);
  const mast=mesh(new THREE.CylinderGeometry(.035,.045,4.8,8),M.chrome);mast.position.set(0,2.75,.2);g.add(mast);
  const boom=mesh(new THREE.CylinderGeometry(.025,.025,2.4,6),M.darkChrome);boom.rotation.x=Math.PI/2;boom.position.set(0,2.45,1.2);g.add(boom);
  const sailGeo=new THREE.BufferGeometry();
  sailGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,2.55,.2,0,5.0,.2,1.55,2.7,1.55,0,2.55,.2,1.55,2.7,1.55,1.7,2.55,1.55],3));
  sailGeo.computeVertexNormals();const sail=mesh(sailGeo,M.sail,true,true);g.add(sail);
  const jibGeo=new THREE.BufferGeometry();
  jibGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,4.7,-.5,0,2.4,-1.15,.8,2.45,-.7],3));jibGeo.computeVertexNormals();
  const jib=mesh(jibGeo,M.sail,true,true);g.add(jib);
  g.scale.setScalar(scale);return g;
}
for(let i=0;i<5;i++){
  const b=makeSailboat(rrange(.9,1.7));
  b.position.set(rrange(35,150),-8.2,rrange(-35,-230));
  b.rotation.y=rrange(-.8,.8);scene.add(b);
  sailboats.push({g:b,baseY:-8.2,ph:rand()*TAU,z:b.position.z,x:b.position.x,rot:b.rotation.y,spd:rrange(.02,.07)});
}

/* ----- gulls ----- */
function wingGeometry(side=1){
  const pos=[0,0,0, side*.58,.10,.10, side*1.18,-.02,.02, side*.55,-.20,.16, side*.12,-.18,.12];
  const idx=[0,1,4,1,3,4,1,2,3];
  const col=[];const c0=new THREE.Color(0xfffbf0),c1=new THREE.Color(0x8d979c);
  for(let i=0;i<pos.length/3;i++){const c=c0.clone().lerp(c1,Math.min(1,Math.abs(pos[i*3])/.9));col.push(c.r,c.g,c.b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
const gullWingMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,side:THREE.DoubleSide});
function createGull(scale=1){
  const g=new THREE.Group();
  const body=mesh(new THREE.SphereGeometry(1,14,10),M.feather);body.scale.set(.17,.14,.38);g.add(body);
  const head=mesh(new THREE.SphereGeometry(.13,12,10),M.feather);head.position.set(0,.10,-.30);g.add(head);
  const beak=mesh(new THREE.ConeGeometry(.045,.19,8),M.orangeDark);beak.rotation.x=-Math.PI/2;beak.position.set(0,.075,-.46);g.add(beak);
  const eyeL=mesh(new THREE.SphereGeometry(.018,6,6),M.pupil);eyeL.position.set(-.08,.14,-.38);g.add(eyeL);
  const eyeR=eyeL.clone();eyeR.position.x=.08;g.add(eyeR);
  const tail=mesh(new THREE.ConeGeometry(.12,.28,3),M.feather);tail.rotation.x=Math.PI/2;tail.position.set(0,.01,.38);g.add(tail);
  for(const side of [-1,1]){
    const leg=mesh(new THREE.CylinderGeometry(.014,.012,.13,6),M.orangeDark);leg.position.set(side*.055,-.16,.01);g.add(leg);
    const foot=mesh(new THREE.BoxGeometry(.065,.018,.11),M.orangeDark);foot.position.set(side*.055,-.225,-.015);g.add(foot);
  }
  const wl=mesh(wingGeometry(-1),gullWingMat);wl.position.set(-.06,.06,-.04);g.add(wl);
  const wr=mesh(wingGeometry(1),gullWingMat);wr.position.set(.06,.06,-.04);g.add(wr);
  g.scale.setScalar(scale);g.userData={wl,wr,ph:rand()*TAU};
  return g;
}
const flock=[];
for(let i=0;i<7;i++){
  const g=createGull(rrange(.5,.85));
  g.position.set(rrange(-25,30),rrange(8,22),rrange(-70,-15));
  scene.add(g);flock.push({g,ph:rand()*TAU,r:rrange(8,20),x0:g.position.x,y0:g.position.y,z0:g.position.z,spd:rrange(.06,.12)});
}
const heroGull=createGull(1.05);heroGull.visible=false;scene.add(heroGull);

/* ----- dolphins ----- */
function createDolphin(){
  const g=new THREE.Group();
  const mat=new THREE.MeshPhysicalMaterial({color:0x7798a2,roughness:.28,metalness:.1,clearcoat:.7});
  const body=mesh(new THREE.SphereGeometry(1,18,12),mat);body.scale.set(.24,.28,.85);g.add(body);
  const head=mesh(new THREE.SphereGeometry(.22,12,10),mat);head.position.set(0,.04,-.73);g.add(head);
  const snout=mesh(new THREE.ConeGeometry(.07,.32,8),mat);snout.rotation.x=-Math.PI/2;snout.position.set(0,0,-1.02);g.add(snout);
  const dorsalGeo=new THREE.BufferGeometry();dorsalGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.03,0,.05,-.03,0,-.3,.0,.38,-.17,.03,0,.05,.03,0,-.3,0,.38,-.17],3));dorsalGeo.computeVertexNormals();
  const dorsal=mesh(dorsalGeo,mat);dorsal.position.y=.2;g.add(dorsal);
  const tail=mesh(new THREE.ConeGeometry(.18,.4,3),mat);tail.rotation.x=Math.PI/2;tail.position.set(0,0,.92);tail.scale.set(1.4,.5,1);g.add(tail);
  const eyeL=mesh(new THREE.SphereGeometry(.02,6,6),M.pupil);eyeL.position.set(-.16,.08,-.84);g.add(eyeL);
  const eyeR=eyeL.clone();eyeR.position.x=.16;g.add(eyeR);
  g.visible=false;scene.add(g);return g;
}
const dolphins=[];
for(let i=0;i<2;i++)dolphins.push({g:createDolphin(),timer:rrange(4,10),t:-1,dur:2.4,x0:rrange(28,48),z0:rrange(-25,-75),dir:rand()<.5?-1:1});
function updateDolphins(dt){
  for(const d of dolphins){
    if(d.t<0){d.timer-=dt;if(d.timer<0){d.t=0;d.g.visible=true;d.x0=rrange(25,52);d.z0=rrange(-30,-95);}}
    else{
      d.t+=dt/d.dur;
      if(d.t>=1){d.t=-1;d.timer=rrange(8,16);d.g.visible=false;continue;}
      const t=d.t;
      d.g.position.set(d.x0+t*3.2*d.dir,-8.6+Math.sin(t*Math.PI)*3.4,d.z0-t*4.2);
      d.g.rotation.x=Math.cos(t*Math.PI)*.55;
      d.g.rotation.z=.12*d.dir;
    }
  }
}
function updateFlocks(dt){
  for(const f of flock){
    const t=ride.time*f.spd+f.ph;
    f.g.position.set(f.x0+Math.cos(t)*f.r,f.y0+Math.sin(t*.7)*1.2,f.z0+Math.sin(t)*f.r*.7);
    f.g.rotation.y=-t+Math.PI*.5;
    const flap=Math.sin(ride.time*5.4+f.ph)*.55;
    f.g.userData.wl.rotation.z=-flap;f.g.userData.wr.rotation.z=flap;
    f.g.rotation.z=Math.sin(t*.8)*.08;
  }
}

/* ----- splash particle pool ----- */
const SPLASH_MAX=160;
const splashPos=new Float32Array(SPLASH_MAX*3);
const splashVel=new Float32Array(SPLASH_MAX*3);
const splashLife=new Float32Array(SPLASH_MAX);
for(let i=0;i<SPLASH_MAX;i++)splashPos[i*3+1]=-100;
const splashGeo=new THREE.BufferGeometry();
splashGeo.setAttribute('position',new THREE.BufferAttribute(splashPos,3));
const splashMat=new THREE.PointsMaterial({color:0xe6fbff,size:.075,map:TEX.glow,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});
const splashPts=new THREE.Points(splashGeo,splashMat);splashPts.frustumCulled=false;scene.add(splashPts);
let splashCursor=0;
function spawnSplash(pos,count=26,spread=.45,up=2.6){
  for(let n=0;n<count;n++){
    const i=splashCursor=(splashCursor+1)%SPLASH_MAX;
    splashPos[i*3]=pos.x+rrange(-spread,spread);
    splashPos[i*3+1]=pos.y+rrange(0,.1);
    splashPos[i*3+2]=pos.z+rrange(-spread,spread);
    splashVel[i*3]=rrange(-1.1,1.1);
    splashVel[i*3+1]=rrange(.8,up);
    splashVel[i*3+2]=rrange(-.5,.8);
    splashLife[i]=rrange(.35,.85);
  }
  splashGeo.attributes.position.needsUpdate=true;
}
function updateSplash(dt){
  let any=false;
  for(let i=0;i<SPLASH_MAX;i++){
    if(splashLife[i]<=0)continue;any=true;
    splashLife[i]-=dt;
    splashVel[i*3+1]-=9.8*dt;
    splashPos[i*3]+=splashVel[i*3]*dt;
    splashPos[i*3+1]+=splashVel[i*3+1]*dt;
    splashPos[i*3+2]+=splashVel[i*3+2]*dt;
    if(splashLife[i]<=0)splashPos[i*3+1]=-100;
  }
  if(any)splashGeo.attributes.position.needsUpdate=true;
}

/* ----- butterfly & turtle props for events ----- */
function createButterfly(){
  const g=new THREE.Group();
  const body=mesh(new THREE.CapsuleGeometry(.012,.08,3,6),M.black);body.rotation.x=Math.PI/2;g.add(body);
  const wingShape=new THREE.Shape();
  wingShape.moveTo(0,0);wingShape.bezierCurveTo(.07,.09,.16,.1,.15,.02);wingShape.bezierCurveTo(.13,-.05,.06,-.04,0,0);
  const wg=new THREE.ShapeGeometry(wingShape,8);
  const wmat=new THREE.MeshPhysicalMaterial({color:0xffab3e,roughness:.5,side:THREE.DoubleSide,emissive:0x4a1800,emissiveIntensity:.2});
  const wl=mesh(wg,wmat,false,false);wl.scale.set(1,1,1);g.add(wl);
  const wr=mesh(wg,wmat,false,false);wr.scale.x=-1;g.add(wr);
  const wl2=wl.clone();wl2.scale.set(.7,.7,.7);wl2.position.set(0,0,.04);g.add(wl2);
  const wr2=wr.clone();wr2.scale.set(-.7,.7,.7);wr2.position.set(0,0,.04);g.add(wr2);
  g.userData={wl,wr,wl2,wr2};g.visible=false;scene.add(g);return g;
}
const butterfly=createButterfly();
function createTurtle(){
  const g=new THREE.Group();
  const shell=mesh(new THREE.SphereGeometry(.32,16,10,0,TAU,0,Math.PI*.55),new THREE.MeshStandardMaterial({color:0x72502d,roughness:.7,flatShading:true}));
  shell.scale.set(1,.55,1.2);shell.rotation.x=-.1;g.add(shell);
  const head=mesh(new THREE.SphereGeometry(.1,10,8),M.turtle);head.position.set(0,.08,-.38);g.add(head);
  const neck=mesh(new THREE.CylinderGeometry(.06,.07,.18,7),M.turtle);neck.rotation.x=Math.PI/2;neck.position.set(0,.05,-.28);g.add(neck);
  for(let i=0;i<4;i++){
    const leg=mesh(new THREE.CapsuleGeometry(.05,.12,3,7),M.turtle);
    leg.rotation.z=Math.PI/2;leg.position.set(i<2?-.27:.27,.02,i%2===0?-.18:.18);g.add(leg);
  }
  const tail=mesh(new THREE.ConeGeometry(.04,.15,5),M.turtle);tail.rotation.x=Math.PI/2;tail.position.set(0,.02,.37);g.add(tail);
  const eyeL=mesh(new THREE.SphereGeometry(.015,5,5),M.pupil);eyeL.position.set(-.05,.12,-.46);g.add(eyeL);
  const eyeR=eyeL.clone();eyeR.position.x=.05;g.add(eyeR);
  g.visible=false;scene.add(g);return g;
}
const turtle=createTurtle();

/* ----- water puddle ----- */
const puddleMat=new THREE.MeshPhysicalMaterial({color:0x4f7780,roughness:.05,metalness:.45,transparent:true,opacity:.72,clearcoat:1,clearcoatRoughness:.02});
const puddle=new THREE.Mesh(new THREE.CircleGeometry(1,28),puddleMat);
puddle.rotation.x=-Math.PI/2;puddle.scale.set(.85,1.25,1);puddle.visible=false;scene.add(puddle);
