<script type="module">
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ============================================================
   PELICAN ON WHEELS — a procedural seaside comedy
   Everything below is generated at runtime. No external art.
   ============================================================ */

const clamp = (x,a,b)=>Math.max(a,Math.min(b,x));
const lerp = (a,b,t)=>a+(b-a)*t;
const smooth = t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const damp = (a,b,lambda,dt)=>lerp(a,b,1-Math.exp(-lambda*dt));
const TAU = Math.PI*2;
let seed = 84317;
function rand(){ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; }
function rrange(a,b){ return a+(b-a)*rand(); }
function pick(arr){ return arr[Math.floor(rand()*arr.length)]; }
const V3 = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance', alpha:false, stencil:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
renderer.setSize(innerWidth,innerHeight,false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xa9cbd6, 0.00145);
const camera = new THREE.PerspectiveCamera(42, innerWidth/innerHeight, 0.06, 1400);
camera.position.set(18,3,10);

const clock = new THREE.Clock();
let elapsed = 0;

/* ---------------- procedural textures ---------------- */
function makeCanvas(w,h){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  return [c,c.getContext('2d')];
}
function texFromCanvas(c,{srgb=true,repeat=[1,1],aniso=8}={}){
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.repeat.set(repeat[0],repeat[1]);
  t.anisotropy=Math.min(aniso,renderer.capabilities.getMaxAnisotropy());
  if(srgb) t.colorSpace=THREE.SRGBColorSpace;
  t.needsUpdate=true;
  return t;
}

function asphaltTextures(){
  const [c,g]=makeCanvas(512,512);
  g.fillStyle='#3d3d3a'; g.fillRect(0,0,512,512);
  for(let i=0;i<14000;i++){
    const v=Math.floor(rrange(35,95)); const a=rrange(.06,.34);
    g.fillStyle=`rgba(${v},${v},${v-2},${a})`;
    const s=rrange(.5,2.4); g.fillRect(rand()*512,rand()*512,s,s);
  }
  // faint aggregate and cracks
  for(let i=0;i<24;i++){
    g.strokeStyle=`rgba(18,18,17,${rrange(.04,.15)})`; g.lineWidth=rrange(.4,1.2);
    g.beginPath(); let x=rand()*512,y=rand()*512; g.moveTo(x,y);
    for(let k=0;k<5;k++){x+=rrange(-18,18);y+=rrange(8,28);g.lineTo(x,y);} g.stroke();
  }
  // edge lines, slightly worn
  function wornLine(x,w){
    for(let y=0;y<512;y+=3){
      const a=rrange(.55,.95); g.fillStyle=`rgba(244,241,225,${a})`;
      g.fillRect(x+rrange(-.8,.8),y,w+rrange(-.7,.7),2.6);
    }
  }
  wornLine(27,7); wornLine(478,7);
  // dashed centre
  for(let y=0;y<196;y+=3){
    g.fillStyle=`rgba(250,247,232,${rrange(.62,.92)})`;
    g.fillRect(252+rrange(-.6,.6),y,8+rrange(-.5,.5),2.8);
  }
  // tiny pebbles on shoulders
  for(let i=0;i<160;i++){
    const x=rand()<.5?rrange(4,20):rrange(492,508); const y=rand()*512;
    g.fillStyle=`rgba(${rrange(90,150)|0},${rrange(85,140)|0},${rrange(70,110)|0},${rrange(.2,.5)})`;
    g.beginPath(); g.ellipse(x,y,rrange(1,3),rrange(.6,1.6),rand()*3,0,TAU); g.fill();
  }
  const map=texFromCanvas(c,{repeat:[1,1]});
  const [bc,bg]=makeCanvas(256,256);
  bg.fillStyle='#808080'; bg.fillRect(0,0,256,256);
  for(let i=0;i<6000;i++){const v=Math.floor(rrange(85,160));bg.fillStyle=`rgb(${v},${v},${v})`;bg.fillRect(rand()*256,rand()*256,rrange(.5,2),rrange(.5,2));}
  bg.fillStyle='rgba(205,205,205,.7)'; bg.fillRect(13,0,4,256); bg.fillRect(238,0,4,256);
  const bump=texFromCanvas(bc,{srgb:false,repeat:[1,1]});
  return {map,bump};
}

function featherBumpTexture(){
  const [c,g]=makeCanvas(256,256);
  g.fillStyle='#888'; g.fillRect(0,0,256,256);
  for(let row=0;row<8;row++){
    for(let col=0;col<9;col++){
      const x=col*30+(row%2)*15, y=row*33;
      g.strokeStyle='rgba(210,210,210,.42)'; g.lineWidth=2;
      g.beginPath(); g.arc(x,y+8,17,Math.PI*1.1,Math.PI*1.9); g.stroke();
      g.strokeStyle='rgba(40,40,40,.28)'; g.lineWidth=1.2;
      g.beginPath(); g.arc(x,y+11,17,Math.PI*1.12,Math.PI*1.88); g.stroke();
    }
  }
  return texFromCanvas(c,{srgb:false,repeat:[3,3]});
}
function leatherTexture(){
  const [c,g]=makeCanvas(256,256);
  g.fillStyle='#6b3b24'; g.fillRect(0,0,256,256);
  for(let i=0;i<9000;i++){
    const v=rrange(-22,22); g.fillStyle=`rgba(${110+v|0},${63+v*.6|0},${34+v*.4|0},${rrange(.05,.24)})`;
    g.fillRect(rand()*256,rand()*256,rrange(.5,2.5),rrange(.5,2.5));
  }
  for(let i=0;i<160;i++){
    g.fillStyle='rgba(30,15,8,.18)'; g.beginPath(); g.arc(rand()*256,rand()*256,rrange(.4,1.4),0,TAU); g.fill();
  }
  return texFromCanvas(c,{repeat:[2,2]});
}
function wickerTexture(){
  const [c,g]=makeCanvas(256,256);
  g.fillStyle='#b98a52'; g.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=16){
    g.fillStyle=y%32===0?'#c99a60':'#a97743'; g.fillRect(0,y,256,9);
    g.strokeStyle='rgba(80,48,22,.32)'; g.lineWidth=1; g.beginPath(); g.moveTo(0,y+9); g.lineTo(256,y+9); g.stroke();
  }
  for(let x=0;x<256;x+=18){
    for(let y=0;y<256;y+=16){
      g.fillStyle='rgba(245,210,150,.28)'; g.fillRect(x+((y/16)%2)*4,y+2,5,6);
      g.fillStyle='rgba(70,40,15,.22)'; g.fillRect(x+((y/16)%2)*4+5,y+8,2,6);
    }
  }
  return texFromCanvas(c,{repeat:[3,2]});
}
function irisTexture(){
  const [c,g]=makeCanvas(128,128);
  const grd=g.createRadialGradient(64,64,8,64,64,62);
  grd.addColorStop(0,'#1b1510');grd.addColorStop(.25,'#7d4d13');grd.addColorStop(.58,'#d69b3a');
  grd.addColorStop(.78,'#9a641f');grd.addColorStop(1,'#2b1b0d');
  g.fillStyle=grd;g.fillRect(0,0,128,128);
  for(let i=0;i<90;i++){g.strokeStyle=`rgba(${rrange(90,230)|0},${rrange(130,190)|0},${rrange(40,100)|0},${rrange(.05,.22)})`;
    g.lineWidth=.7;g.beginPath();g.moveTo(64,64);g.lineTo(64+Math.cos(rand()*TAU)*rrange(20,61),64+Math.sin(rand()*TAU)*rrange(20,61));g.stroke();}
  const t=texFromCanvas(c,{repeat:[1,1]});t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t;
}
function glowTexture(){
  const [c,g]=makeCanvas(128,128);
  const grd=g.createRadialGradient(64,64,0,64,64,64);
  grd.addColorStop(0,'rgba(255,255,255,1)');grd.addColorStop(.2,'rgba(255,255,255,.8)');
  grd.addColorStop(.55,'rgba(255,255,255,.18)');grd.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=grd;g.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function environmentTexture(){
  const [c,g]=makeCanvas(1024,512);
  const sky=g.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#207ac1');sky.addColorStop(.45,'#79c7e4');sky.addColorStop(.82,'#e5f2ef');sky.addColorStop(1,'#f9e9c8');
  g.fillStyle=sky;g.fillRect(0,0,1024,256);
  const sea=g.createLinearGradient(0,256,0,512);
  sea.addColorStop(0,'#73b7b8');sea.addColorStop(.15,'#277d88');sea.addColorStop(1,'#0a3440');
  g.fillStyle=sea;g.fillRect(0,256,1024,256);
  // warm sun bloom
  let sg=g.createRadialGradient(720,160,4,720,160,150);
  sg.addColorStop(0,'rgba(255,255,238,1)');sg.addColorStop(.06,'rgba(255,245,205,.95)');
  sg.addColorStop(.28,'rgba(255,219,150,.36)');sg.addColorStop(1,'rgba(255,210,130,0)');
  g.fillStyle=sg;g.fillRect(0,0,1024,512);
  // soft clouds
  for(let i=0;i<40;i++){
    const x=rand()*1024,y=rrange(60,220),w=rrange(30,110),h=rrange(8,24);
    const cg=g.createRadialGradient(x,y,0,x,y,w);
    cg.addColorStop(0,`rgba(255,255,255,${rrange(.06,.18)})`);cg.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=cg;g.save();g.translate(x,y);g.scale(1,h/w);g.beginPath();g.arc(0,0,w,0,TAU);g.fill();g.restore();
  }
  // horizon haze
  const hz=g.createLinearGradient(0,220,0,310);
  hz.addColorStop(0,'rgba(255,245,218,0)');hz.addColorStop(.55,'rgba(255,242,214,.72)');hz.addColorStop(1,'rgba(200,228,226,0)');
  g.fillStyle=hz;g.fillRect(0,220,1024,90);
  const t=new THREE.CanvasTexture(c);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;
  return t;
}

const TEX = {
  asphalt: asphaltTextures(),
  featherBump: featherBumpTexture(),
  leather: leatherTexture(),
  wicker: wickerTexture(),
  iris: irisTexture(),
  glow: glowTexture()
};
TEX.featherBump.repeat.set(2.5,2.5);

const envSource = environmentTexture();
const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
const envMap = pmrem.fromEquirectangular(envSource).texture;
scene.environment = envMap;
pmrem.dispose();
envSource.dispose();

/* ---------------- materials ---------------- */
function physical(opts){ return new THREE.MeshPhysicalMaterial(opts); }
const M = {
  feather: physical({color:0xfff8ec, roughness:.8, metalness:0, sheen:.85, sheenColor:new THREE.Color(0xfff1d8), sheenRoughness:.55, bumpMap:TEX.featherBump, bumpScale:.012}),
  featherWarm: physical({color:0xf7efdf, roughness:.84, sheen:.85, sheenColor:0xfff0d2, sheenRoughness:.6, bumpMap:TEX.featherBump, bumpScale:.01}),
  cream: physical({color:0xfff2d6, roughness:.74, sheen:.75, sheenColor:0xffedc8}),
  featherDark: new THREE.MeshStandardMaterial({color:0x39424a, roughness:.82, side:THREE.DoubleSide}),
  flight: new THREE.MeshStandardMaterial({vertexColors:true, roughness:.72, side:THREE.DoubleSide, metalness:0}),
  bodyFeather: new THREE.MeshStandardMaterial({vertexColors:true, roughness:.82, side:THREE.DoubleSide}),
  orange: physical({color:0xf2a13a, roughness:.48, clearcoat:.28, clearcoatRoughness:.5, sheen:.5, sheenColor:new THREE.Color(0xffcf7b)}),
  orangeDark: physical({color:0xd97a22, roughness:.55, clearcoat:.2}),
  pouch: physical({color:0xf08a2c, roughness:.5, sheen:1, sheenColor:new THREE.Color(0xffbb6b), sheenRoughness:.38, clearcoat:.22, clearcoatRoughness:.4, side:THREE.DoubleSide}),
  mouth: new THREE.MeshStandardMaterial({color:0x7b241e, roughness:.72, side:THREE.DoubleSide}),
  tongue: physical({color:0xc84d42, roughness:.45, clearcoat:.5}),
  eyeWhite: physical({color:0xfff9eb, roughness:.16, clearcoat:1, clearcoatRoughness:.05}),
  iris: physical({map:TEX.iris, roughness:.22, metalness:.15, clearcoat:1, clearcoatRoughness:.03}),
  pupil: physical({color:0x050607, roughness:.12, clearcoat:1}),
  eyeShine: new THREE.MeshBasicMaterial({color:0xffffff}),
  brow: physical({color:0x464c4d, roughness:.85}),
  lid: physical({color:0xf7efdf, roughness:.72, sheen:.8, sheenColor:0xfff5e0}),
  redPaint: physical({color:0xb8141e, roughness:.22, metalness:.55, clearcoat:1, clearcoatRoughness:.06}),
  redPaintDeep: physical({color:0x7e0d16, roughness:.3, metalness:.45, clearcoat:1}),
  chrome: physical({color:0xf4f5f2, roughness:.09, metalness:1, clearcoat:1, envMapIntensity:1.35}),
  darkChrome: physical({color:0x6d7478, roughness:.2, metalness:.95}),
  steel: physical({color:0xb6b9b4, roughness:.27, metalness:.9}),
  rubber: physical({color:0x141516, roughness:.86, metalness:0, bumpMap:TEX.asphalt.bump, bumpScale:.025}),
  leather: physical({color:0x6f3a22, roughness:.58, clearcoat:.25, clearcoatRoughness:.55, bumpMap:TEX.leather, bumpScale:.02}),
  leatherDark: physical({color:0x3f2417, roughness:.7, bumpMap:TEX.leather, bumpScale:.018}),
  wicker: physical({color:0xc49358, roughness:.8, map:TEX.wicker, bumpMap:TEX.wicker, bumpScale:.02, side:THREE.DoubleSide}),
  gold: physical({color:0xffc95c, roughness:.16, metalness:1, clearcoat:1, envMapIntensity:1.5}),
  lens: physical({color:0x16222e, roughness:.06, metalness:.88, clearcoat:1, clearcoatRoughness:.02, envMapIntensity:1.7, side:THREE.DoubleSide}),
  scarf: physical({color:0xc81f25, roughness:.7, sheen:1, sheenColor:new THREE.Color(0xff6058), sheenRoughness:.42, side:THREE.DoubleSide}),
  helmet: physical({color:0xcf2026, roughness:.24, metalness:.2, clearcoat:1, clearcoatRoughness:.07}),
  helmetWhite: physical({color:0xfff7e4, roughness:.3, clearcoat:1}),
  black: new THREE.MeshStandardMaterial({color:0x111416, roughness:.72}),
  glassDark: new THREE.MeshPhysicalMaterial({color:0x0d1d22, roughness:.08, metalness:.5, transparent:true, opacity:.62, clearcoat:1}),
  houseWhite: physical({color:0xf7eddb, roughness:.88}),
  houseCream: physical({color:0xf0ddb9, roughness:.9}),
  housePink: physical({color:0xe8c6b8, roughness:.9}),
  roof: physical({color:0xa94e32, roughness:.85, bumpMap:TEX.leather, bumpScale:.006}),
  shutter: physical({color:0x2e6d83, roughness:.68}),
  green: new THREE.MeshStandardMaterial({color:0x3e6b3b, roughness:.9}),
  palm: new THREE.MeshStandardMaterial({color:0x3f7d42, roughness:.78, side:THREE.DoubleSide}),
  trunk: new THREE.MeshStandardMaterial({color:0x7c5c3d, roughness:.95}),
  stone: new THREE.MeshStandardMaterial({color:0xa6967d, roughness:.95, vertexColors:true}),
  whiteLine: new THREE.MeshBasicMaterial({color:0xfff4d8, transparent:true, opacity:.8}),
  lampMetal: physical({color:0x24302e, roughness:.5, metalness:.65}),
  lampGlow: new THREE.MeshBasicMaterial({color:0xffe3a0}),
  sail: new THREE.MeshStandardMaterial({color:0xfffbef, roughness:.8, side:THREE.DoubleSide}),
  waterFoam: new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:.65, depthWrite:false, side:THREE.DoubleSide}),
  fish: physical({color:0x8fc9d7, roughness:.28, metalness:.55, clearcoat:1, clearcoatRoughness:.08}),
  fishBelly: physical({color:0xe8f4ef, roughness:.35, metalness:.2}),
  fishFin: physical({color:0xe99c42, roughness:.5, side:THREE.DoubleSide}),
  butterfly: new THREE.MeshStandardMaterial({color:0xffb04a, roughness:.55, side:THREE.DoubleSide}),
  turtle: new THREE.MeshStandardMaterial({color:0x50733f, roughness:.8}),
  turtleShell: new THREE.MeshStandardMaterial({color:0x76522d, roughness:.75, vertexColors:true})
};

/* ---------------- geometry helpers ---------------- */
function mesh(geo,mat,cast=true,receive=true){
  const m=new THREE.Mesh(geo,mat); m.castShadow=cast; m.receiveShadow=receive; return m;
}
function tube(points,radius,mat,{segments=24,radial=8,closed=false,cast=true}={}){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>p.clone?p.clone():new THREE.Vector3(...p)),closed,'catmullrom',.4);
  const g=new THREE.TubeGeometry(curve,segments,radius,radial,closed);
  return mesh(g,mat,cast,true);
}
function taperTube(points,radii,mat,{segments=30,radial=10}={}){
  const curve=new THREE.CatmullRomCurve3(points,false,'catmullrom',.35);
  const frames=curve.computeFrenetFrames(segments,false);
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,p=curve.getPointAt(t),r=radii[Math.min(radii.length-1,Math.round(t*(radii.length-1)))];
    const N=frames.normals[i],B=frames.binormals[i];
    for(let j=0;j<=radial;j++){
      const a=j/radial*TAU, s=Math.sin(a),c=-Math.cos(a);
      pos.push(p.x+N.x*c*r+B.x*s*r,p.y+N.y*c*r+B.y*s*r,p.z+N.z*c*r+B.z*s*r);
      uv.push(j/radial,t);
    }
  }
  for(let i=0;i<segments;i++) for(let j=0;j<radial;j++){
    const a=i*(radial+1)+j,b=a+radial+1;
    idx.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  return mesh(g,mat);
}
function makeDynamicTube(segments,radial,radiusFn,mat){
  const count=(segments+1)*(radial+1);
  const g=new THREE.BufferGeometry();
  const pos=new Float32Array(count*3), uv=new Float32Array(count*2), idx=[];
  for(let i=0;i<=segments;i++) for(let j=0;j<=radial;j++){uv[(i*(radial+1)+j)*2]=j/radial;uv[(i*(radial+1)+j)*2+1]=i/segments;}
  for(let i=0;i<segments;i++)for(let j=0;j<radial;j++){const a=i*(radial+1)+j,b=a+radial+1;idx.push(a,b,a+1,b,b+1,a+1);}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
  const m=mesh(g,mat,true,true);
  const curve=new THREE.CatmullRomCurve3([V3(),V3(0,1,0),V3(0,2,0)],false,'catmullrom',.4);
  const side=V3(),up=V3(),tangent=V3(),p=V3();
  function update(points){
    curve.points=points.map(p=>p.clone());
    // refresh arc lengths every frame so getPointAt()/radiusFn(t) always match the live curve
    curve.updateArcLengths();
    for(let i=0;i<=segments;i++){
      const t=i/segments;curve.getPointAt(t,p);curve.getTangentAt(t,tangent).normalize();
      side.crossVectors(tangent,V3(0,0,1));
      if(side.lengthSq()<.001) side.set(1,0,0); else side.normalize();
      up.crossVectors(side,tangent).normalize();
      const r=radiusFn(t);
      for(let j=0;j<=radial;j++){
        const a=j/radial*TAU,s=Math.sin(a),c=-Math.cos(a);
        const k=(i*(radial+1)+j)*3;
        pos[k]=p.x+side.x*c*r+up.x*s*r;
        pos[k+1]=p.y+side.y*c*r+up.y*s*r;
        pos[k+2]=p.z+side.z*c*r+up.z*s*r;
      }
    }
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
  }
  return {mesh:m,update};
}
function capsuleMesh(mat,seg=6,rad=14){return mesh(new THREE.CapsuleGeometry(1,1,seg,rad),mat);}
function setSegment(obj,a,b,rx,rz=rx){
  const mid=a.clone().add(b).multiplyScalar(.5), d=b.clone().sub(a), len=d.length();
  obj.position.copy(mid);obj.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize());
  obj.scale.set(rx,len/3,rz);
}
function featherGeometry(len,wid,bend=.05,baseColor=0xffffff,tipColor=0x9aa0a3,gradient=true){
  const rows=9,cols=4,pos=[],col=[],uv=[],idx=[];
  const c0=new THREE.Color(baseColor),c1=new THREE.Color(tipColor);
  for(let i=0;i<=rows;i++){
    const t=i/rows;
    const w=wid*Math.pow(Math.sin(Math.PI*(.07+.93*t)),.62)*(1-.22*t);
    for(let j=0;j<=cols;j++){
      const u=j/cols*2-1;
      const ridge=(1-Math.abs(u))*.012;
      pos.push(u*w*.5,t*len,bend*t*t+ridge);
      uv.push(j/cols,t);
      const c=gradient?c0.clone().lerp(c1,Math.pow(t,1.6)):c0;
      col.push(c.r,c.g,c.b);
    }
  }
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,b,a+1,b,b+1,a+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  return g;
}
function gearGeometry(radius,teeth,depth=0.006,holes=0){
  const s=new THREE.Shape();
  const steps=teeth*4;
  for(let i=0;i<=steps;i++){
    const a=i/steps*TAU;
    const phase=i%4;
    const r=radius-(phase===1||phase===2?0:radius*.055);
    const x=Math.cos(a)*r,y=Math.sin(a)*r;
    if(i===0)s.moveTo(x,y);else s.lineTo(x,y);
  }
  for(let i=0;i<holes;i++){
    const a=i/holes*TAU+.3;
    const h=new THREE.Path();h.absarc(Math.cos(a)*radius*.55,Math.sin(a)*radius*.55,radius*.13,0,TAU,true);s.holes.push(h);
  }
  const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:1,curveSegments:10});
  g.translate(0,0,-depth/2);g.computeVertexNormals();return g;
}
function roundedRectPoints(w,h,r,n=8){
  const pts=[];const hw=w/2,hh=h/2;
  const corners=[[hw-r,hh-r,0],[-hw+r,hh-r,Math.PI/2],[-hw+r,-hh+r,Math.PI],[hw-r,-hh+r,Math.PI*1.5]];
  for(const [cx,cy,a0] of corners){for(let i=0;i<=n;i++){const a=a0+i/n*Math.PI/2;pts.push(new THREE.Vector2(cx+Math.cos(a)*r,cy+Math.sin(a)*r));}}
  return pts;
}
function makeWickerLoop(w,d,y,r=.008){
  const pts=roundedRectPoints(w,d,.06,5).map(p=>V3(p.x,y,p.y));
  const curve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',.1);
  return new THREE.TubeGeometry(curve,64,r,5,true);
}
function clothRibbon(points,widths,mat){
  // points: array of Vector3; widths: array
  const rows=points.length,cols=3,pos=[],uv=[],idx=[];
  const side=V3(),dir=V3(),up=V3(0,1,0),n=V3();
  for(let i=0;i<rows;i++){
    const p=points[i];
    dir.copy(points[Math.min(rows-1,i+1)]).sub(points[Math.max(0,i-1)]).normalize();
    n.crossVectors(dir,up).normalize();
    if(n.lengthSq()<.01)n.set(1,0,0);
    side.crossVectors(n,dir).normalize();
    for(let j=0;j<cols;j++){
      const u=j/(cols-1)*2-1;
      const q=p.clone().addScaledVector(n,u*widths[i]);
      pos.push(q.x,q.y,q.z);uv.push(j/(cols-1),i/(rows-1));
    }
  }
  for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){const a=i*cols+j,b=a+cols;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  return mesh(g,mat,true,true);
}
function mergeGroup(geos,mat,cast=true){
  const g=mergeGeometries(geos,false);const m=mesh(g,mat,cast,true);return m;
}
function lineMat(color=0xffffff,opacity=1){return new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity});}
