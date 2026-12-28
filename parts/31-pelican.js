/* ============================================================
   THE HERO — a plump, painfully serious white pelican
   ============================================================ */
const pelican=new THREE.Group();riderRoot.add(pelican);
const torsoGroup=new THREE.Group();torsoGroup.position.set(0,1.53,.10);pelican.add(torsoGroup);
const bodyScale=new THREE.Group();torsoGroup.add(bodyScale);

function deformBody(x,y,z,out){
  const lower=Math.max(0,-y), top=Math.max(0,y);
  const widen=1+.20*lower-.18*top;
  out.set(x*.635*widen, y*.70, z*.61*(1+.09*lower)-.035*lower);
  return out;
}
function bodyNormal(p,out){out.set(p.x/.40,p.y/.49,p.z/.37).normalize();return out;}
const bodyGeo=(function(){
  const g=new THREE.SphereGeometry(1,52,38),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const o=deformBody(x,y,z,V3());p.setXYZ(i,o.x,o.y,o.z);}
  g.computeVertexNormals();return g;
})();
const body=mesh(bodyGeo,M.feather,true,true);bodyScale.add(body);

// soft cream belly patch layered onto front
const bellyGeo=(function(){
  const g=new THREE.SphereGeometry(1,36,26),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const t=(z+1)*.5;
    p.setXYZ(i,x*(.46+.04*(1-Math.abs(y))),y*.435-.085,z*.355-.275);
  }
  g.computeVertexNormals();return g;
})();
const belly=mesh(bellyGeo,M.cream,true,true);bodyScale.add(belly);

// layered body feathers (instanced)
(function(){
  const N=330;
  const fg=featherGeometry(.205,.095,.022,0xffffff,0xf0e8da,false);
  const inst=new THREE.InstancedMesh(fg,M.bodyFeather,N);
  inst.castShadow=false;inst.receiveShadow=true;
  const n=V3(),dir=V3(),side=V3(),p=V3(),surf=V3(),pos=V3(),mat=new THREE.Matrix4(),col=new THREE.Color();
  let count=0;
  for(let i=0;i<N*2&&count<N;i++){
    const yy=1-2*(i+.5)/(N*2),rr=Math.sqrt(Math.max(0,1-yy*yy)),ang=i*2.399963;
    p.set(Math.cos(ang)*rr,yy,Math.sin(ang)*rr);
    if(p.y>.78)continue;
    // leave the face/chest bib mostly smooth
    if(p.z<-.30&&p.y<.12&&p.y>-.62&&Math.abs(p.x)<.60)continue;
    bodyNormal(p,n);deformBody(p.x,p.y,p.z,surf);bodyNormal(p,n);
    dir.set(0,-1,.32).addScaledVector(n,-n.dot(V3(0,-1,.32))).normalize();
    side.crossVectors(dir,n).normalize();
    // basis: X=side, Y=dir, Z=n
    const m=new THREE.Matrix4().makeBasis(side,dir,n);
    const sc=rrange(.78,1.18);
    m.scale(V3(sc,sc*rrange(.85,1.2),sc));
    pos.copy(surf).addScaledVector(n,.012);
    m.setPosition(pos);
    inst.setMatrixAt(count,m);
    const l=rrange(.94,1.0);col.setRGB(l,l,l*rrange(.92,.98));inst.setColorAt(count,col);
    count++;
  }
  inst.count=count;inst.instanceMatrix.needsUpdate=true;if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
  bodyScale.add(inst);
})();

// tail feathers
const tailGroup=new THREE.Group();tailGroup.position.set(0,-.10,.47);tailGroup.rotation.x=1.18;bodyScale.add(tailGroup);
const tailFeatherGeo=featherGeometry(.44,.17,.035,0xfffaf0,0x4a535a,true);
for(let i=-3;i<=3;i++){
  const f=mesh(tailFeatherGeo,M.flight,true,true);
  f.rotation.z=i*.155;f.rotation.x=Math.abs(i)*.05;f.scale.setScalar(1-Math.abs(i)*.045);
  f.position.set(i*.018,0,Math.abs(i)*.01-.02);tailGroup.add(f);
}

/* ---------------- neck (dynamic tube) ---------------- */
const neck=makeDynamicTube(26,16,t=>lerp(.255,.135,Math.pow(t,.8)),M.feather);
pelican.add(neck.mesh);

/* ---------------- head ---------------- */
const headGroup=new THREE.Group();headGroup.position.set(0,2.86,-.22);pelican.add(headGroup);
(function(){
  const g=new THREE.SphereGeometry(1,44,32),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // cheeks fuller, slightly flat crown
    const cheek=1+.10*Math.max(0,-y)*Math.max(0,-z);
    p.setXYZ(i,x*.292*cheek,y*.272*(y>0?.94:1.03),z*.315*(1+.04*Math.max(0,-y)));
  }
  g.computeVertexNormals();
  const hm=mesh(g,M.feather,true,true);headGroup.add(hm);
})();
// head feathers at back and cheeks
(function(){
  const N=46,fg=featherGeometry(.135,.07,.02,0xfffdf4,0xeee7d8,false),inst=new THREE.InstancedMesh(fg,M.bodyFeather,N);
  let c=0;const p=V3(),n=V3(),d=V3(),s=V3(),m=new THREE.Matrix4(),col=new THREE.Color();
  for(let i=0;i<N*3&&c<N;i++){
    const yy=1-2*(i+.5)/(N*3),rr=Math.sqrt(1-yy*yy),ang=i*2.399963;
    p.set(Math.cos(ang)*rr,yy,Math.sin(ang)*rr);
    if(p.z<-.15||p.y>.52||p.y<-.72)continue;
    n.set(p.x/.292,p.y/.272,p.z/.315).normalize();
    const base=V3(p.x*.292,p.y*.272*.98,p.z*.315);
    d.set(0,-.5,.65).addScaledVector(n,-n.dot(V3(0,-.5,.65))).normalize();
    s.crossVectors(d,n).normalize();m.makeBasis(s,d,n);const sc=rrange(.7,1.08);m.scale(V3(sc,sc,sc));
    m.setPosition(base.addScaledVector(n,.006));inst.setMatrixAt(c,m);
    const l=rrange(.9,.99);col.setRGB(l,l,l*.95);inst.setColorAt(c,col);c++;
  }
  inst.count=c;inst.instanceMatrix.needsUpdate=true;if(inst.instanceColor)inst.instanceColor.needsUpdate=true;headGroup.add(inst);
})();

/* ---------------- eyes, eyelids, brows ---------------- */
const eyeRigs=[];
function makeEye(side){
  const eg=new THREE.Group();
  const ex=side*.168,ey=.062,ez=-.205;
  eg.position.set(ex,ey,ez);
  const baseYaw=-side*.34;
  eg.rotation.y=baseYaw;
  const white=mesh(new THREE.SphereGeometry(.071,24,20),M.eyeWhite,true,true);eg.add(white);
  const iris=mesh(new THREE.CircleGeometry(.041,28),M.iris,false,false);iris.position.z=-.0698;iris.rotation.y=Math.PI;eg.add(iris);
  const pupil=mesh(new THREE.CircleGeometry(.021,20),M.pupil,false,false);pupil.position.z=-.0708;pupil.rotation.y=Math.PI;eg.add(pupil);
  const glint=mesh(new THREE.SphereGeometry(.0115,10,8),M.eyeShine,false,false);glint.position.set(-.014,.016,-.071);eg.add(glint);
  const glint2=mesh(new THREE.SphereGeometry(.0048,8,6),M.eyeShine,false,false);glint2.position.set(.018,-.013,-.068);eg.add(glint2);
  // upper/lower lids, shells slightly larger than eye
  const lidU=new THREE.Group();const lu=mesh(new THREE.SphereGeometry(.0755,26,12,0,TAU,0,Math.PI*.52),M.lid,false,false);lidU.add(lu);eg.add(lidU);
  const lidL=new THREE.Group();const ll=mesh(new THREE.SphereGeometry(.0752,26,12,0,TAU,Math.PI*.48,Math.PI*.52),M.lid,false,false);lidL.add(ll);eg.add(lidL);
  headGroup.add(eg);
  return {group:eg,iris,pupil,glint,glint2,lidU,lidL,side,baseYaw,baseX:ex,baseY:ey,baseZ:ez};
}
eyeRigs.push(makeEye(-1),makeEye(1));
function makeBrow(side){
  const g=featherGeometry(.155,.056,.013,0x3f4647,0x262c2d,false);
  const b=mesh(g,M.brow,true,false);
  b.position.set(side*.062,.194,-.308);
  b.rotation.z=-side*Math.PI;b.rotation.x=-.2;b.rotation.y=-side*.1;
  headGroup.add(b);return b;
}
const browL=makeBrow(-1),browR=makeBrow(1);

/* ---------------- beak & elastic pouch ---------------- */
const beakBaseZ=-.255;
function upperBeakGeo(){
  const T=34,R=16,pos=[],col=[],uv=[],idx=[];
  const cA=new THREE.Color(0xf7b240),cB=new THREE.Color(0xec6f35),cc=new THREE.Color();
  const wOf=t=>.152*Math.pow(1-.86*t,.8)*(1+.07*Math.sin(Math.PI*t));
  const hOf=t=>(.08*Math.pow(1-.8*t,.7)+.003);
  const yOf=t=>.052-.12*t-.14*t*t+.082*Math.pow(t,6);
  for(let i=0;i<=T;i++){
    const t=i/T,w=wOf(t),h=hOf(t),cy=yOf(t),z=beakBaseZ-1.10*t;
    for(let j=0;j<=R;j++){
      const a=j/R*TAU;
      const top=Math.max(0,Math.sin(a));
      const x=w*Math.cos(a)*(1-.08*top*top),y=cy+h*Math.sin(a);
      pos.push(x,y,z);uv.push(j/R,t);
      cc.copy(cA).lerp(cB,Math.pow(t,2.4));cc.offsetHSL(0,-.02*top,.06*top);col.push(cc.r,cc.g,cc.b);
    }
  }
  for(let i=0;i<T;i++)for(let j=0;j<R;j++){const a=i*(R+1)+j,b=a+R+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
const beakMat=physical({vertexColors:true,roughness:.42,clearcoat:.55,clearcoatRoughness:.28,sheen:.4,sheenColor:new THREE.Color(0xffd27c)});
const upperBeak=mesh(upperBeakGeo(),beakMat,true,true);upperBeak.position.z=0;headGroup.add(upperBeak);
// beak top ridge
(function(){
  const pts=[];for(let i=0;i<=12;i++){const t=i/12;const w=.152*Math.pow(1-.86*t,.8)*(1+.07*Math.sin(Math.PI*t));const h=.08*Math.pow(1-.8*t,.7)+.003;const cy=.052-.12*t-.14*t*t+.082*Math.pow(t,6);pts.push(V3(0,cy+h,zZ(beakBaseZ-1.10*t)));}
  function zZ(z){return z;}
  const ridge=tube(pts,.008,M.orangeDark,{segments:24,radial:6});headGroup.add(ridge);
})();
// nostrils
for(const side of [-1,1]){
  const n=mesh(new THREE.SphereGeometry(1,10,8),M.black,false,false);n.scale.set(.013,.008,.032);n.position.set(side*.082,.088,-.43);n.rotation.y=side*.2;headGroup.add(n);
}

// lower jaw + pouch, pivoted at beak base
const jawGroup=new THREE.Group();jawGroup.position.set(0,.0,beakBaseZ);headGroup.add(jawGroup);
function rimOf(t){const h=.08*Math.pow(1-.8*t,.7)+.003;const cy=.052-.12*t-.14*t*t+.082*Math.pow(t,6);return cy-h;}
function pouchDepth(t){return .365*Math.pow(Math.sin(Math.PI*Math.pow(.035+.965*t,.62)),.92)*(1-.10*t);}
function pouchHalfW(t){return (.146*Math.pow(1-.85*t,.85)+.004)*(1+.06*Math.sin(Math.PI*t));}
const pouchGeo=(function(){
  const T=24,U=18,pos=[],col=[],uv=[],idx=[],c=new THREE.Color(),cA=new THREE.Color(0xffbd52),cB=new THREE.Color(0xe8682a);
  for(let i=0;i<=T;i++){
    const t=i/T,rim=rimOf(t)-.008,d=pouchDepth(t),hw=pouchHalfW(t);
    for(let j=0;j<=U;j++){
      const u=-1+2*j/U,cu=Math.max(0,Math.cos(u*Math.PI*.5)),down=Math.pow(cu,.72);
      const x=hw*u*(1+.07*Math.sin(Math.PI*t));
      const y=rim-d*down+Math.sin(u*3.1+t*22)*.003*down;
      const z=-1.08*t;
      pos.push(x,y,z);uv.push(j/U,t);
      c.copy(cA).lerp(cB,clamp(down*.85+.1*t,0,1));col.push(c.r,c.g,c.b);
    }
  }
  for(let i=0;i<T;i++)for(let j=0;j<U;j++){const a=i*(U+1)+j,b=a+U+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
})();
const pouchMat=physical({vertexColors:true,roughness:.5,sheen:1,sheenColor:new THREE.Color(0xffc377),sheenRoughness:.36,clearcoat:.22,clearcoatRoughness:.42,side:THREE.DoubleSide});
const pouch=mesh(pouchGeo,pouchMat,true,true);jawGroup.add(pouch);
const pouchBase=Float32Array.from(pouchGeo.attributes.position.array);
// dark mouth cavity layer
(function(){
  const T=18,U=12,pos=[],idx=[];
  for(let i=0;i<=T;i++){const t=i/T,rim=rimOf(t)-.004,d=pouchDepth(t)*.30,hw=pouchHalfW(t)*.95;
    for(let j=0;j<=U;j++){const u=-1+2*j/U,cu=Math.max(0,Math.cos(u*Math.PI*.5));pos.push(hw*u,rim-d*cu+.025,-1.06*t);}}
  for(let i=0;i<T;i++)for(let j=0;j<U;j++){const a=i*(U+1)+j,b=a+U+1;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  jawGroup.add(mesh(g,M.mouth,false,true));
})();
// lower mandible rails on both sides of pouch rim
for(const side of [-1,1]){
  const pts=[];for(let i=0;i<=16;i++){const t=i/16;pts.push(V3(side*(pouchHalfW(t)+.004),rimOf(t)-.004,-1.08*t));}
  const rail=tube(pts,.0135,M.orange,{segments:30,radial:7});jawGroup.add(rail);
}
// tongue
const tongue=taperTube([V3(0,-.075,-.10),V3(0,-.105,-.30),V3(0,-.125,-.48),V3(0,-.128,-.62)],[.045,.05,.036,.008],M.tongue,{segments:22,radial:10});
tongue.scale.x=.82;jawGroup.add(tongue);

/* ---------------- aviator sunglasses ---------------- */
const GLASS_BASE=V3(0,.064,-.342);
const glassesGroup=new THREE.Group();glassesGroup.position.copy(GLASS_BASE);headGroup.add(glassesGroup);
(function(){
  const shape=new THREE.Shape();
  shape.moveTo(-.072,.048);
  shape.bezierCurveTo(-.045,.075,.035,.078,.078,.045);
  shape.bezierCurveTo(.088,.005,.072,-.04,.035,-.075);
  shape.bezierCurveTo(.005,-.098,-.035,-.09,-.062,-.062);
  shape.bezierCurveTo(-.088,-.03,-.092,.01,-.072,.048);
  const lensGeo=new THREE.ExtrudeGeometry(shape,{depth:.007,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:2,curveSegments:14});
  lensGeo.translate(0,0,-.0035);
  // slight wrap
  const lp=lensGeo.attributes.position;for(let i=0;i<lp.count;i++){const x=lp.getX(i),y=lp.getY(i);lp.setZ(i,lp.getZ(i)+Math.abs(x)*.11+y*y*.22);}
  lensGeo.computeVertexNormals();
  for(const side of [-1,1]){
    const lens=mesh(lensGeo,M.lens,false,false);lens.position.set(side*.146,.018,-.004);lens.scale.x=side;glassesGroup.add(lens);
    // frame outline
    const pts=shape.getPoints(28).map(p=>V3(side*p.x, p.y, .006+Math.abs(p.x)*.11+p.y*p.y*.22));
    const curve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',.2);
    const frame=mesh(new THREE.TubeGeometry(curve,44,.0055,6,true),M.gold,true,false);frame.position.set(side*.146,.018,-.004);glassesGroup.add(frame);
    // temple arm along the side of the head toward the ear
    const temple=tube([V3(side*.226,.064,-.004),V3(side*.287,.074,.10),V3(side*.303,.060,.23),V3(side*.298,.008,.322),V3(side*.272,-.05,.332)],.0048,M.gold,{segments:20,radial:5});glassesGroup.add(temple);
    const hinge=mesh(new THREE.SphereGeometry(.009,7,6),M.gold,true,false);hinge.position.set(side*.228,.064,-.004);glassesGroup.add(hinge);
  }
  // bridge + top bar
  const bridge=tube([V3(-.066,.068,0),V3(-.03,.084,-.01),V3(0,.088,-.012),V3(.03,.084,-.01),V3(.066,.068,0)],.0062,M.gold,{segments:14,radial:6});bridge.position.y=.018;glassesGroup.add(bridge);
  const topBar=tube([V3(-.224,.064,.0),V3(-.1,.085,-.008),V3(0,.091,-.012),V3(.1,.085,-.008),V3(.224,.064,.0)],.0048,M.gold,{segments:16,radial:5});topBar.position.y=.018;glassesGroup.add(topBar);
})();

/* ---------------- retro helmet ---------------- */
const helmet=new THREE.Group();helmet.position.set(0,.262,.052);helmet.rotation.x=-.13;helmet.rotation.z=.025;headGroup.add(helmet);
(function(){
  const domeGeo=new THREE.SphereGeometry(1,38,20,0,TAU,0,Math.PI*.47);
  const dome=mesh(domeGeo,M.helmet,true,true);dome.scale.set(.335,.272,.375);helmet.add(dome);
  // racing stripes (two white bands)
  for(const off of [-.14,.14]){
    const sg=new THREE.SphereGeometry(1,38,20,Math.PI*.5+off-.043,.086,0,Math.PI*.472);
    const st=mesh(sg,M.helmetWhite,false,true);st.scale.set(.338,.275,.378);helmet.add(st);
  }
  // rim
  const endY=Math.cos(Math.PI*.47)*.272;
  const rim=mesh(new THREE.TorusGeometry(1,.04,7,48),M.helmetWhite,true,true);rim.rotation.x=Math.PI/2;rim.scale.set(.335,.385,.6);rim.position.y=endY-.002;helmet.add(rim);
  const rimDark=mesh(new THREE.TorusGeometry(1,.022,6,48),M.leatherDark,true,true);rimDark.rotation.x=Math.PI/2;rimDark.scale.set(.333,.383,.5);rimDark.position.y=endY-.018;helmet.add(rimDark);
  // vents
  const vents=[];
  const ventPos=[[-.12,.225,-.16],[-.14,.23,.03],[-.12,.22,.18],[.12,.225,-.16],[.14,.23,.03],[.12,.22,.18],[0,.265,-.08],[0,.26,.13]];
  for(const [x,y,z] of ventPos){const v=new THREE.CapsuleGeometry(.013,.07,3,6);const m=new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI*.5,0,x<0?-.45:x>0?.45:0)),V3(1,.45,1));v.applyMatrix4(m);vents.push(v);}
  // rivets
  for(const side of [-1,1])for(let k=0;k<3;k++){const r=new THREE.SphereGeometry(.011,6,5);r.translate(side*.302,.035,-.11+k*.11);vents.push(r);}
  helmet.add(mesh(mergeGeometries(vents,false),M.black,false,true));
  // chin straps
  for(const side of [-1,1]){
    const strap=tube([V3(side*.255,.03,.05),V3(side*.26,-.08,.02),V3(side*.215,-.22,-.04),V3(side*.11,-.34,-.09)],.009,M.leatherDark,{segments:14,radial:5});
    headGroup.add(strap);
  }
  const buckle=mesh(new THREE.BoxGeometry(.035,.026,.012),M.gold,true,false);buckle.position.set(.1,-.345,-.105);headGroup.add(buckle);
})();

/* ---------------- red scarf: neckerchief wrap + two Verlet tails ---------------- */
// The neckerchief wrap is rebuilt around the live neck every frame in pelican space
// (fitScarfBand): a horizontal loop of cloth that rides high on the nape and drapes low
// over the throat, with soft folds baked into vertex shading and a wrapped-cloth knot at
// the back-right. The two tails are Verlet chains that collide with the torso ellipsoid,
// the neck capsule and the head.
const SCARF_N=22,SCARF_SEG=.070,SCARF_NECK_R=t=>lerp(.255,.135,Math.pow(t,.8));
const SCARF_BAND_R=15,SCARF_BAND_C=96,SCARF_BAND_H=.132,SCARF_Y0=2.36,SCARF_TILT=.030,SCARF_DRAPE=.050,SCARF_KNOT_A=1.02;
const SCARF_LUT_M=48,SCARF_LUT=[];
const scarfRig=(function(){
  const rows=SCARF_BAND_R,cols=SCARF_BAND_C+1,idx=[];
  for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){const a=i*cols+j,b=a+cols;idx.push(a,b,a+1,b,b+1,a+1);}
  const bg=new THREE.BufferGeometry();
  bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(rows*cols*3),3));
  bg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(rows*cols*3),3));
  bg.setIndex(idx);
  // cloned material so the baked fold shading (vertex colours) is local to the wrap
  const bandMat=M.scarf.clone();bandMat.vertexColors=true;
  const band=mesh(bg,bandMat,true,true);band.frustumCulled=false;pelican.add(band);
  // tied-cloth knot at the back-right: flattened lump + wrap loop + two gathered ears
  // (knot-local axes: x = outward radial, y = up, z = horizontal tangent)
  const knot=new THREE.Group();pelican.add(knot);
  const ka=SCARF_KNOT_A,kc=Math.cos(ka),ks=Math.sin(ka);
  knot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(kc,0,ks),V3(0,1,0),V3(-ks,0,kc)));
  const k0=mesh(new THREE.SphereGeometry(.046,16,12),M.scarf,true,true);k0.position.x=.010;k0.scale.set(.80,1.02,1.06);knot.add(k0);
  const kLoop=mesh(new THREE.TorusGeometry(.036,.0125,8,20),M.scarf,true,true);kLoop.position.x=.012;kLoop.scale.set(1,1,.84);knot.add(kLoop);
  const eL=mesh(new THREE.SphereGeometry(.026,10,8),M.scarf,true,true);eL.position.set(-.004,.010,-.040);eL.scale.set(.90,.86,.76);knot.add(eL);
  const eR=mesh(new THREE.SphereGeometry(.024,10,8),M.scarf,true,true);eR.position.set(-.004,-.010,.040);eR.scale.set(.90,.82,.72);knot.add(eR);
  return {knot,band};
})();
const scarfChains=[];
function makeRibbonDyn(rows,cols,mat){
  const g=new THREE.BufferGeometry(),pos=new Float32Array(rows*cols*3),uv=new Float32Array(rows*cols*2),idx=[];
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){uv[(i*cols+j)*2]=j/(cols-1);uv[(i*cols+j)*2+1]=i/(rows-1);}
  for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){const a=i*cols+j,b=a+cols;idx.push(a,b,a+1,b,b+1,a+1);}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
  const m=mesh(g,mat,true,true);
  // The ribbon frame is parallel-transported along the chain every update, so the cloth
  // keeps a stable face (never spins or flips) whether it streams back or hangs down.
  const side=V3(),dir=V3(),n=V3(),prevN=V3(),q=V3();
  return {mesh:m,geometry:g,update(points,widths,phase=0){
    prevN.set(0,1,0);
    for(let i=0;i<rows;i++){
      const p=points[i];dir.copy(points[Math.min(rows-1,i+1)]).sub(points[Math.max(0,i-1)]).normalize();
      n.copy(prevN).addScaledVector(dir,-prevN.dot(dir));
      if(n.lengthSq()<1e-4){n.set(0,0,1).addScaledVector(dir,-dir.z);if(n.lengthSq()<1e-4)n.set(1,0,0);}
      n.normalize();prevN.copy(n);
      side.crossVectors(dir,n).normalize();
      const w=widths[i],k=i/(rows-1);
      // gentle travelling twist + soft cup: reads as loose cloth from every angle
      const tw=Math.sin(i*.40-ride.time*4.6+phase)*.66*k+.20*k*Math.sin(phase*1.7);
      const cs=Math.cos(tw),sn=Math.sin(tw);
      for(let j=0;j<cols;j++){
        const u=(j/(cols-1))*2-1,a=u*w*.5,cu=(1-u*u)*w*.10;
        q.copy(p).addScaledVector(side,a*cs).addScaledVector(n,a*sn+cu);
        const kk=(i*cols+j)*3;pos[kk]=q.x;pos[kk+1]=q.y;pos[kk+2]=q.z;
      }
    }
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  }};
}
for(let c=0;c<2;c++){
  const pts=[],prev=[];
  for(let i=0;i<SCARF_N;i++){pts.push(V3(.14,.0,.05+i*SCARF_SEG));prev.push(pts[i].clone());}
  const widths=[];for(let i=0;i<SCARF_N;i++)widths.push(lerp(.095,.168,Math.min(1,i/6))*(1-.22*Math.max(0,(i-16)/6))*(c===0?1:.86)*smooth((i-.3)/3.2));
  const ribbon=makeRibbonDyn(SCARF_N,5,M.scarf);riderRoot.add(ribbon.mesh);
  scarfChains.push({pts,prev,widths,ribbon,phase:c*2.3+rand()*.8,bias:c===0?.55:-.15,rootLocal:c===0?V3(.030,-.010,.026):V3(-.024,-.016,-.022),init:false});
}
let scarfAcc=0;
// tail physics: drag toward the apparent wind (+z, scales with speed) + gravity, with
// strong velocity damping, bending stiffness and body colliders — stable at any speed.
const SCARF_G=8.6,SCARF_KD=.06,SCARF_BEND=.11,SCARF_SKIP=3,SCARF_LIFT=.62;
const _scPts=[V3(),V3(),V3(),V3()];
const _scCurve=new THREE.CatmullRomCurve3(_scPts,false,'catmullrom',.4);
const _scKnot=V3(),_scTmp=V3(),_scTmp2=V3(),_scRoot=V3();
const _scTQ=new THREE.Quaternion(),_scIQ=new THREE.Quaternion(),_scNeckA=V3(),_scNeckB=V3(),_scHead=V3();
function scarfCollide(p){
  // torso: squashed ellipsoid in torso-local space (follows the body's lean and bob)
  _scTmp.copy(p).sub(torsoGroup.position).applyQuaternion(_scIQ);
  const uy=_scTmp.y/.70,lo=Math.max(0,-uy),hi=Math.max(0,uy);
  const rx=.635*(1+.20*lo-.18*hi)+.035,ry=.70+.035,rz=.61*(1+.09*lo)-.035*lo+.050;
  const ex=_scTmp.x/rx,ey=_scTmp.y/ry,ez=_scTmp.z/rz,d2=ex*ex+ey*ey+ez*ez;
  if(d2<1){
    const s=1/Math.sqrt(Math.max(d2,1e-6));
    _scTmp.set(ex*rx*s,ey*ry*s,ez*rz*s).applyQuaternion(_scTQ).add(torsoGroup.position);
    p.copy(_scTmp);
  }
  // neck capsule (same radius profile as the neck tube)
  _scTmp.copy(_scNeckB).sub(_scNeckA);const L2=Math.max(_scTmp.lengthSq(),1e-6);
  const nt=clamp(_scTmp2.copy(p).sub(_scNeckA).dot(_scTmp)/L2,0,1);
  const nr=lerp(.255,.135,Math.pow(nt,.8))+.028;
  _scTmp2.copy(_scNeckA).addScaledVector(_scTmp,nt);
  _scTmp.copy(p).sub(_scTmp2);const nd=_scTmp.length();
  if(nd<nr){if(nd<1e-5)_scTmp.set(0,0,1);else _scTmp.multiplyScalar(1/nd);p.copy(_scTmp2).addScaledVector(_scTmp,nr);}
  // head + helmet
  _scTmp.copy(p).sub(_scHead);const hd=_scTmp.length(),hr=.385;
  if(hd<hr){if(hd<1e-5)_scTmp.set(0,0,1);else _scTmp.multiplyScalar(1/hd);p.copy(_scHead).addScaledVector(_scTmp,hr);}
}
const _scBp=V3(),_scBt=V3(),_scBk=V3(),_scF={Y:0,off:0,shade:1};
function scarfLUT(){
  // sample the live neck curve once per frame so the horizontal slices are cheap
  const M=SCARF_LUT_M;
  for(let k=0;k<=M;k++){
    const t=k/M;
    _scCurve.getPointAt(t,_scBp);_scCurve.getTangentAt(t,_scBt).normalize();
    const e=SCARF_LUT[k]||(SCARF_LUT[k]={});
    e.y=_scBp.y;e.z=_scBp.z;e.ty=Math.max(.45,_scBt.y);e.tz=_scBt.z;e.r=SCARF_NECK_R(t);
  }
}
function scarfSlice(Y,sn,cs,off,out){
  // point on the neck tube (+ radial thickness off) in the horizontal plane y = Y at
  // azimuth (cs,0,sn); the neck leans back, so plug the tube's local frame into the plane
  const M=SCARF_LUT_M;let yt=Y;
  for(let it=0;it<4;it++){
    let lo=0,hi=M;
    while(hi-lo>1){const m=(lo+hi)>>1;if(SCARF_LUT[m].y<yt)lo=m;else hi=m;}
    const a=SCARF_LUT[lo],b=SCARF_LUT[hi],f=clamp((yt-a.y)/Math.max(1e-5,b.y-a.y),0,1);
    const ty=a.ty+(b.ty-a.ty)*f,tz=a.tz+(b.tz-a.tz)*f,r=a.r+(b.r-a.r)*f;
    const rho=r/Math.sqrt(cs*cs+sn*sn*ty*ty);
    yt=clamp(yt+.65*(Y+rho*sn*ty*tz-yt),SCARF_LUT[0].y,SCARF_LUT[M].y);
  }
  let lo=0,hi=M;
  while(hi-lo>1){const m=(lo+hi)>>1;if(SCARF_LUT[m].y<yt)lo=m;else hi=m;}
  const a=SCARF_LUT[lo],b=SCARF_LUT[hi],f=clamp((yt-a.y)/Math.max(1e-5,b.y-a.y),0,1);
  const ty=a.ty+(b.ty-a.ty)*f,tz=a.tz+(b.tz-a.tz)*f,r=a.r+(b.r-a.r)*f,z=a.z+(b.z-a.z)*f;
  const rho=r/Math.sqrt(cs*cs+sn*sn*ty*ty),zAxis=z-(yt-Y)*(tz/ty),rr=rho+off;
  out.set(cs*rr,Y,zAxis+sn*rr);
  return out;
}
function scarfBandField(ph,v,out){
  // cloth wrap at horizontal azimuth ph (0=+right, pi/2=back/nape, -pi/2=front):
  // world height Y, radial thickness off above the neck surface, baked fold shade
  const sn=Math.sin(ph),front=smooth(clamp(-sn*1.35+.25,0,1));
  let d=ph-SCARF_KNOT_A;d=Math.atan2(Math.sin(d),Math.cos(d));
  const gather=Math.exp(-(d*d)/(.55*.55));
  const wave=1+.045*Math.sin(3*ph+1.2)+.028*Math.sin(5*ph-.6)+.03*Math.sin(2*ph+2.4);
  const yc=SCARF_Y0+SCARF_TILT*sn;
  // the nape rides high above the back fluff, the front hangs low and drapes over the throat
  const top=yc+SCARF_BAND_H*.5*(1-.22*front*front)*wave;
  const bot=yc-SCARF_BAND_H*.5*(1+.75*Math.pow(front,1.5))*wave-SCARF_DRAPE*Math.pow(front,1.6);
  out.Y=bot+v*(top-bot);
  const dome=Math.pow(Math.max(0,Math.sin(Math.PI*v)),.62);
  // soft diagonal folds wrapping round the neck + tight gathers converging on the knot
  const f1=Math.sin(6*ph-2.4*v+.9+1.05*Math.sin(3*ph+.4));
  const f2=Math.sin(10*ph+4.0*v+2.3);
  const f3=Math.sin(15*ph-5.2*v+.4);
  const folds=(f1*(.0135+.006*gather+.003*front)+f2*.0055+f3*.0080*gather)*dome;
  // one end of the cloth laps over the other just past the knot
  const lap=.008*smooth((d-.05)/.22);
  // rolled hems along the top and bottom edges so the cloth has a finished edge
  const hem=.0075*(Math.exp(-Math.pow((v-.09)/.055,2))+Math.exp(-Math.pow((v-.91)/.055,2)));
  out.off=.004+dome*(.013+.017*gather+lap)+folds+.011*front*dome*(1-v)+hem;
  const nf=f1*.62+f2*.26+f3*.22;
  out.shade=clamp(.90+nf*(.13+.05*gather)-.11*(1-dome)-.07*gather*Math.max(0,.55-v)+hem*3,.56,1.04);
  return out;
}
function fitScarfBand(){
  // rebuild the neckerchief in pelican space from the live neck curve
  scarfLUT();
  const band=scarfRig.band,g=band.geometry,rows=SCARF_BAND_R,cols=SCARF_BAND_C+1;
  const pos=g.attributes.position.array,col=g.attributes.color.array;
  for(let i=0;i<rows;i++){
    const v=i/(rows-1);
    for(let j=0;j<cols;j++){
      const ph=j/(cols-1)*TAU;
      scarfBandField(ph,v,_scF);
      scarfSlice(_scF.Y,Math.sin(ph),Math.cos(ph),_scF.off,_scBk);
      const kk=(i*cols+j)*3;
      pos[kk]=_scBk.x;pos[kk+1]=_scBk.y;pos[kk+2]=_scBk.z;
      col[kk]=_scF.shade;col[kk+1]=_scF.shade*.985;col[kk+2]=_scF.shade*.972;
    }
  }
  // seat the knot on the cloth at the back-right
  scarfBandField(SCARF_KNOT_A,.55,_scF);
  scarfSlice(_scF.Y,Math.sin(SCARF_KNOT_A),Math.cos(SCARF_KNOT_A),_scF.off,_scBk);
  scarfRig.knot.position.set(_scBk.x+Math.cos(SCARF_KNOT_A)*.010,_scBk.y,_scBk.z+Math.sin(SCARF_KNOT_A)*.010);
  _scKnot.copy(scarfRig.knot.position);
  g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;g.computeVertexNormals();
  // weld the normals of the duplicated seam column (azimuth = 0 / 2pi)
  const nr=g.attributes.normal.array;
  for(let i=0;i<rows;i++){
    const a=i*cols*3,b=(i*cols+cols-1)*3;
    const mx=nr[a]+nr[b],my=nr[a+1]+nr[b+1],mz=nr[a+2]+nr[b+2],ml=Math.hypot(mx,my,mz)||1;
    nr[a]=nr[b]=mx/ml;nr[a+1]=nr[b+1]=my/ml;nr[a+2]=nr[b+2]=mz/ml;
  }
  g.attributes.normal.needsUpdate=true;g.computeBoundingSphere();
}
function updateScarf(dt,p0,midA,midB,hb){
  // fit the wrap + knot to the live neck curve (pelican-local space)
  _scPts[0].copy(p0);_scPts[1].copy(midA);_scPts[2].copy(midB);_scPts[3].copy(hb);
  _scCurve.updateArcLengths();
  fitScarfBand();
  _scNeckA.copy(p0);_scNeckB.copy(hb);_scHead.copy(headGroup.position);_scHead.y-=.01;
  for(let ci=0;ci<2;ci++){
    const ch=scarfChains[ci];if(ch.init)continue;ch.init=true;
    _scRoot.copy(ch.rootLocal).add(_scKnot);
    for(let i=0;i<SCARF_N;i++){ch.pts[i].set(_scRoot.x-.05*ci*i/SCARF_N,_scRoot.y-.25*i*SCARF_SEG,_scRoot.z+.968*i*SCARF_SEG);ch.prev[i].copy(ch.pts[i]);}
  }
  scarfAcc=Math.min(scarfAcc+dt,.1);
  const step=1/90;let iter=0;
  while(scarfAcc>=step&&iter<6){
    scarfAcc-=step;iter++;
    _scTQ.copy(torsoGroup.quaternion);_scIQ.copy(_scTQ).invert();
    const t=ride.time,spd=Math.max(0,ride.speed),h=step*step;
    const wz0=1.40+spd*1.25,amp=.55+spd*.10,liftF=clamp((spd-3)/3,0,1);
    for(let ci=0;ci<2;ci++){
      const ch=scarfChains[ci];
      _scRoot.copy(ch.rootLocal).add(_scKnot);
      const root=_scRoot;
      for(let i=1;i<SCARF_N;i++){
        const p=ch.pts[i],pr=ch.prev[i];
        const vx=p.x-pr.x,vy=p.y-pr.y,vz=p.z-pr.z;
        pr.copy(p);
        const k=i/(SCARF_N-1),ak=amp*(.35+.65*k);
        // coherent travelling-gust wind field (m/s): mostly the apparent headwind, plus a
        // light outward fan and soft turbulence so the tails flutter without curling
        const wx=ch.bias*(.4+spd*.55)*k+Math.sin(t*3.1-k*2.6+ch.phase)*ak*.85+Math.sin(t*1.3+ci*1.9)*ak*.45;
        // at cruising speed a light lift keeps the tails flying just above the back so they
        // read clearly from the chase/side cameras; below ~3 m/s they simply droop and drape
        const wy=.35+spd*.16+SCARF_LIFT*liftF*spd*k+Math.sin(t*3.7-k*2.1+ch.phase*1.4)*ak*.9+Math.cos(t*2.2+ci*1.3)*ak*.35;
        const wz=wz0*(1+.10*Math.sin(t*4.1-k*3.0+ch.phase));
        p.x+=vx*(1-SCARF_KD)+wx*step*SCARF_KD;
        p.y+=vy*(1-SCARF_KD)+wy*step*SCARF_KD-SCARF_G*h;
        p.z+=vz*(1-SCARF_KD)+wz*step*SCARF_KD;
      }
      ch.pts[0].copy(root);ch.prev[0].copy(root);
      for(let it=0;it<5;it++){
        for(let i=1;i<SCARF_N;i++){
          const a=ch.pts[i-1],b=ch.pts[i];const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
          const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||.0001,s=SCARF_SEG/d;
          b.x=a.x+dx*s;b.y=a.y+dy*s;b.z=a.z+dz*s;
        }
        if(it<4)for(let i=1;i<SCARF_N-1;i++){
          const a=ch.pts[i-1],b=ch.pts[i],c=ch.pts[i+1];
          b.x+=(a.x+c.x)*.5*SCARF_BEND-b.x*SCARF_BEND;
          b.y+=(a.y+c.y)*.5*SCARF_BEND-b.y*SCARF_BEND;
          b.z+=(a.z+c.z)*.5*SCARF_BEND-b.z*SCARF_BEND;
        }
        for(let i=SCARF_SKIP;i<SCARF_N;i++)scarfCollide(ch.pts[i]);
        ch.pts[0].copy(root);
      }
    }
  }
  for(let ci=0;ci<2;ci++){const ch=scarfChains[ci];ch.ribbon.update(ch.pts,ch.widths,ch.phase);}
}

/* ---------------- pouch jelly update ---------------- */
let pouchJiggle=0,pouchJiggleVel=0,pouchRipple=1;
function updatePouchMesh(){
  const arr=pouchGeo.attributes.position.array;
  const T=24,U=18;
  for(let i=0;i<=T;i++){
    const t=i/T;const fade=Math.sin(Math.PI*Math.min(1,t*1.1));
    for(let j=0;j<=U;j++){
      const k=(i*(U+1)+j)*3;const u=-1+2*j/U;
      const base=pouchBase[k+1];
      const env=Math.pow(Math.max(0,Math.cos(u*Math.PI*.5)),.85)*fade;
      const wob=pouchRipple*(.045*Math.sin(ride.time*9.2-u*3.1+t*15+ride.crank*.8)+.018*Math.sin(ride.crank*2+u*4));
      arr[k+1]=base+pouchJiggle*env*.9 - wob*env*.55;
      arr[k]=pouchBase[k]*(1+pouchJiggle*.12*env);
    }
  }
  pouchGeo.attributes.position.needsUpdate=true;pouchGeo.computeVertexNormals();
}
