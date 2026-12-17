/* ============================================================
   WORLD STATE, LIGHT, SKY, OCEAN AND COAST
   ============================================================ */
const ride = {
  distance:0, speed:6.5, targetSpeed:6.5, minSpeed:2.0, maxSpeed:11.8,
  crank:0, wheel:0, paused:false, boost:0, brake:0, effort:.6,
  bump:0, bumpVel:0, lean:0, leanVel:0, pitch:0, pitchVel:0, yaw:0,
  uphill:0, downhill:0, gearRatio:2.42, wheelR:.36, time:0
};
const ROAD_W = 8.4;
const ROAD_Z_MIN=-290, ROAD_Z_MAX=58;
const WRAP_MIN=-305, WRAP_MAX=58, WRAP_SPAN=WRAP_MAX-WRAP_MIN;

function curveWorld(s){ return 2.65*Math.sin(s*.0315) + .9*Math.sin(s*.011+.8); }
function elevWorld(s){ return .55*Math.sin(s*.018+.4) + .24*Math.sin(s*.047+1.7); }
function centerRel(z){ return curveWorld(z-ride.distance)-curveWorld(-ride.distance); }
function elevRel(z){ return elevWorld(z-ride.distance)-elevWorld(-ride.distance); }
function centerSlope(z=0){ return (centerRel(z+.15)-centerRel(z-.15))/.3; }
function roadGrade(z=0){ return (elevRel(z+.15)-elevRel(z-.15))/.3; }
function hillY(e){ return .055*e + .026*Math.pow(Math.max(0,e),1.62); }
function cliffDrop(off){
  const d=Math.max(0,off-4.2);
  return Math.max(-9.8,-.08*d-.36*Math.pow(d,1.68));
}
function groundOffset(off){
  if(off>4.2) return cliffDrop(off);
  if(off<-4.2) return hillY(-off-4.2);
  return 0;
}
function terrainNoise(x,z){
  return Math.sin(x*.41+z*.23)*.35 + Math.sin(x*.93-z*.37+1.4)*.16 + Math.sin(x*1.7+z*.81)*.06;
}

/* ---------------- lighting ---------------- */
const sunDir = new THREE.Vector3(42,52,28).normalize();
const sun = new THREE.DirectionalLight(0xffe6bd, 3.15);
sun.position.set(42,52,28);
sun.target.position.set(0,1.2,0);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.near=.5;sun.shadow.camera.far=120;
sun.shadow.camera.left=-12;sun.shadow.camera.right=12;
sun.shadow.camera.top=12;sun.shadow.camera.bottom=-12;
sun.shadow.bias=-0.00025;sun.shadow.normalBias=.025;
sun.shadow.radius=3.5;
scene.add(sun,sun.target);
const hemi = new THREE.HemisphereLight(0xc4e6ff,0x94764f,.74);
scene.add(hemi);
const fill = new THREE.DirectionalLight(0x9fd4ef,.46);
fill.position.set(-22,16,-28);scene.add(fill);
const rim = new THREE.PointLight(0xffd39a,4.2,8,2);
rim.position.set(1.2,2.4,1.4);scene.add(rim);
scene.environmentIntensity=.64;

/* ---------------- sky dome ---------------- */
const skyUniforms = {
  uTime:{value:0}, uSun:{value:sunDir}
};
const skyMat = new THREE.ShaderMaterial({
  uniforms:skyUniforms, side:THREE.BackSide, depthWrite:false, fog:false,
  vertexShader:`
    varying vec3 vDir;
    void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }
  `,
  fragmentShader:`
    precision highp float;
    varying vec3 vDir; uniform float uTime; uniform vec3 uSun;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(13.1,7.7);a*=.5;}return v;}
    void main(){
      vec3 d=normalize(vDir); float h=d.y;
      vec3 zen=vec3(.028,.145,.46), hor=vec3(.40,.66,.86);
      vec3 col=mix(hor,zen,pow(clamp(h,0.,1.),.48));
      col=mix(vec3(.50,.68,.80),col,smoothstep(-.04,.15,h));
      float sd=max(dot(d,uSun),0.);
      col+=vec3(1.,.78,.46)*pow(sd,1500.)*14.;
      col+=vec3(1.,.70,.36)*pow(sd,90.)*.42;
      col+=vec3(1.,.80,.52)*pow(sd,6.)*.11;
      float sunAz=max(dot(normalize(vec3(d.x,0.,d.z)+1e-5),normalize(vec3(uSun.x,0.,uSun.z)+1e-5)),0.);
      col+=vec3(.24,.13,.03)*pow(1.-clamp(h,0.,1.),5.)*sunAz;
      vec2 cp=d.xz/(max(h,.035)+.11);
      float n=fbm(cp*1.05+vec2(uTime*.0035,0.))*.72 + fbm(cp*2.6-vec2(uTime*.0015,.2))*.28;
      float cl=smoothstep(.56,.81,n)*smoothstep(.015,.16,h)*smoothstep(.95,.40,h);
      vec3 cloud=mix(vec3(.63,.70,.79),vec3(1.,.95,.86),pow(max(dot(d,uSun),0.),.7));
      col=mix(col,cloud,cl*.70);
      gl_FragColor=vec4(col,1.);
    }
  `
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(900,48,28), skyMat);
sky.renderOrder=-10;
scene.add(sky);

/* ---------------- ocean ---------------- */
const oceanUniforms = THREE.UniformsUtils.merge([
  THREE.UniformsLib.fog,
  { uTime:{value:0}, uSun:{value:sunDir}, uDeep:{value:new THREE.Color(0x073f5a)}, uShallow:{value:new THREE.Color(0x1797a2)} }
]);
const oceanMat = new THREE.ShaderMaterial({
  uniforms:oceanUniforms, fog:true,
  vertexShader:`
    #include <common>
    #include <fog_pars_vertex>
    varying vec3 vWorld;
    void main(){
      vec4 wp=modelMatrix*vec4(position,1.0); vWorld=wp.xyz;
      vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }
  `,
  fragmentShader:`
    precision highp float;
    #include <common>
    #include <fog_pars_fragment>
    varying vec3 vWorld; uniform float uTime; uniform vec3 uSun; uniform vec3 uDeep,uShallow;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    void main(){
      vec2 p=vWorld.xz; float t=uTime;
      float dhx=0.,dhz=0.;
      vec2 dirs[5]; dirs[0]=normalize(vec2(.82,.57));dirs[1]=normalize(vec2(-.43,.90));
      dirs[2]=normalize(vec2(.21,-.98));dirs[3]=normalize(vec2(-.91,-.42));dirs[4]=normalize(vec2(.99,.13));
      float amps[5]; amps[0]=.16;amps[1]=.10;amps[2]=.065;amps[3]=.042;amps[4]=.025;
      float frqs[5]; frqs[0]=.16;frqs[1]=.27;frqs[2]=.46;frqs[3]=.77;frqs[4]=1.38;
      float spds[5]; spds[0]=.72;spds[1]=.95;spds[2]=1.35;spds[3]=1.8;spds[4]=2.5;
      for(int i=0;i<5;i++){
        float ph=dot(p,dirs[i])*frqs[i]+t*spds[i]+float(i)*1.7;
        dhx+=amps[i]*frqs[i]*dirs[i].x*cos(ph);
        dhz+=amps[i]*frqs[i]*dirs[i].y*cos(ph);
      }
      float fine=noise(p*1.7+vec2(t*.32,-t*.22));
      dhx+=fine*.09; dhz+=noise(p*1.7+vec2(31.,7.)-t*.18)*.09;
      vec3 n=normalize(vec3(-dhx,1.,-dhz));
      vec3 V=normalize(cameraPosition-vWorld);
      float fres=pow(1.-max(dot(n,V),0.),5.);
      vec3 R=reflect(-V,n);
      vec3 skyRef=mix(vec3(.30,.58,.78),vec3(.05,.24,.58),pow(clamp(R.y,0.,1.),.6));
      float shallow=smoothstep(20.,70.,vWorld.x);
      vec3 base=mix(uShallow,uDeep,shallow*.82);
      float sunSpec=pow(max(dot(R,uSun),0.),420.);
      float sunGlint=pow(max(dot(R,uSun),0.),32.);
      float sparkle=pow(noise(p*8.5+vec2(t*2.1,t*.7)),16.)*pow(max(dot(R,uSun),0.),18.);
      vec3 col=mix(base,skyRef,clamp(.22+fres*.78,0.,1.));
      col+=vec3(1.,.79,.48)*(sunSpec*4.5+sunGlint*.18);
      col+=vec3(1.,.95,.77)*sparkle*1.7;
      float white=smoothstep(.78,.95,noise(p*.55+vec2(t*.08,t*.05)))*smoothstep(.3,.9,dhx+dhz);
      col=mix(col,vec3(.85,.94,.92),white*.12);
      gl_FragColor=vec4(col,1.);
      #include <fog_fragment>
    }
  `
});
const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1700,1700,1,1),oceanMat);
ocean.rotation.x=-Math.PI/2;ocean.position.set(150,-8.65,-260);
ocean.receiveShadow=false;scene.add(ocean);

/* ---------------- dynamic road / hillside / cliff ---------------- */
function buildGrid(cols,rows,mat){
  const count=cols*rows,pos=new Float32Array(count*3),uv=new Float32Array(count*2),idx=[];
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const k=i*cols+j;uv[k*2]=j/(cols-1);uv[k*2+1]=i/(rows-1);}
  for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){const a=i*cols+j,b=a+cols;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(idx);
  const m=mesh(g,mat,true,true);return m;
}
const roadMat = new THREE.MeshPhysicalMaterial({map:TEX.asphalt.map,bumpMap:TEX.asphalt.bump,bumpScale:.018,roughness:.82,metalness:.02,clearcoat:.08,clearcoatRoughness:.8});
const road = buildGrid(7,100,roadMat);
road.receiveShadow=true;scene.add(road);
const roadRows=100,roadCols=7;

function grassTexture(){
  const [c,g]=makeCanvas(512,512);
  g.fillStyle='#6f8649';g.fillRect(0,0,512,512);
  const cols=['rgba(72,100,56,.55)','rgba(126,146,80,.46)','rgba(156,150,92,.34)','rgba(56,88,52,.42)','rgba(168,158,100,.26)','rgba(96,112,62,.42)'];
  for(let i=0;i<240;i++){
    const x=rand()*512,y=rand()*512,r=rrange(14,70),col=cols[i%cols.length];
    for(const dx of [-512,0,512])for(const dy of [-512,0,512]){
      if(x+dx+r<0||x+dx-r>512||y+dy+r<0||y+dy-r>512)continue;
      const grd=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r);
      grd.addColorStop(0,col);grd.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=grd;g.beginPath();g.arc(x+dx,y+dy,r,0,TAU);g.fill();
    }
  }
  for(let i=0;i<11000;i++){
    const x=rand()*512,y=rand()*512;
    g.fillStyle=`rgba(${rrange(55,125)|0},${rrange(85,140)|0},${rrange(40,80)|0},${rrange(.08,.3)})`;
    g.fillRect(x,y,rrange(.6,1.7),rrange(1.2,3.6));
  }
  // tiny wildflower specks for meadow richness
  for(let i=0;i<170;i++){
    const x=rand()*512,y=rand()*512;
    g.fillStyle=i%3===0?'rgba(244,236,206,.75)':(i%3===1?'rgba(238,206,96,.7)':'rgba(220,190,224,.62)');
    g.beginPath();g.arc(x,y,rrange(.7,1.6),0,TAU);g.fill();
  }
  return texFromCanvas(c,{repeat:[3,15]});
}
const hillMat = new THREE.MeshStandardMaterial({map:grassTexture(),vertexColors:true,roughness:.96,metalness:0});
const hill = buildGrid(22,80,hillMat);
hill.receiveShadow=true;hill.castShadow=true;scene.add(hill);
const hillCols=22,hillRows=80;
(function(){
  // grid columns run toward -x here, so flip the winding to make the hillside face up
  const idx=hill.geometry.index.array;
  for(let i=0;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t;}
  hill.geometry.index.needsUpdate=true;
  const g=hill.geometry,n=hillRows*hillCols,c=new Float32Array(n*3),col=new THREE.Color();
  for(let i=0;i<hillRows;i++)for(let j=0;j<hillCols;j++){
    const e=j/(hillCols-1), near=1-Math.min(1,e*2.6), nz=Math.sin(i*.73+j*1.7)*.5+.5;
    col.setRGB(
      lerp(.80,.97,near)+.07*nz,
      lerp(.88,.93,near)+.05*nz,
      lerp(.74,.78,near)+.05*nz
    );
    c[(i*hillCols+j)*3]=col.r;c[(i*hillCols+j)*3+1]=col.g;c[(i*hillCols+j)*3+2]=col.b;
  } g.setAttribute('color',new THREE.BufferAttribute(c,3));
})();

const cliffMat = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.98,metalness:0,flatShading:true});
const cliff = buildGrid(15,80,cliffMat);
cliff.receiveShadow=true;cliff.castShadow=true;scene.add(cliff);
const cliffCols=15,cliffRows=80;
(function(){const n=cliffRows*cliffCols,c=new Float32Array(n*3),col=new THREE.Color();
  for(let i=0;i<n;i++){
    const t=i%cliffCols/(cliffCols-1);
    col.setHSL(.09,.17,.31+rand()*.11-t*.05);c[i*3]=col.r;c[i*3+1]=col.g;c[i*3+2]=col.b;
  }cliff.geometry.setAttribute('color',new THREE.BufferAttribute(c,3));
})();

const foamMat = new THREE.ShaderMaterial({
  uniforms:{uTime:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`varying vec2 vUv; varying vec3 vW; void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`precision highp float;varying vec2 vUv;varying vec3 vW;uniform float uTime;
    float n(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    void main(){
      float bands=sin(vUv.y*110.+uTime*2.2+sin(vUv.x*20.+uTime*.7)*2.2)*.5+.5;
      float wash=smoothstep(.15,.9,bands)*smoothstep(0.,.2,vUv.x)*smoothstep(1.,.55,vUv.x);
      float sparkle=smoothstep(.72,1.,n(floor(vW.xz*7.+uTime)))*.35;
      gl_FragColor=vec4(vec3(.92,.97,.94),wash*(.23+sparkle));
    }`
});
const foam = buildGrid(5,90,foamMat);foam.receiveShadow=false;scene.add(foam);
const foamRows=90,foamCols=5;

function updateTerrain(){
  // road
  let p=road.geometry.attributes.position.array;
  for(let i=0;i<roadRows;i++){
    const z=ROAD_Z_MIN+(ROAD_Z_MAX-ROAD_Z_MIN)*i/(roadRows-1);
    const cx=centerRel(z),ey=elevRel(z);
    for(let j=0;j<roadCols;j++){
      const u=j/(roadCols-1), x=cx+(u-.5)*ROAD_W;
      const k=(i*roadCols+j)*3;
      p[k]=x;p[k+1]=ey-.025*Math.pow((u-.5)*2,2);p[k+2]=z;
    }
  }
  road.geometry.attributes.position.needsUpdate=true;road.geometry.computeVertexNormals();road.geometry.computeBoundingSphere();
  // hill
  p=hill.geometry.attributes.position.array;
  for(let i=0;i<hillRows;i++){
    const z=ROAD_Z_MIN+(ROAD_Z_MAX-ROAD_Z_MIN)*i/(hillRows-1);
    const cx=centerRel(z),ey=elevRel(z);
    for(let j=0;j<hillCols;j++){
      const e=j/(hillCols-1), off=-4.2-e*74;
      const k=(i*hillCols+j)*3;
      p[k]=cx+off;
      p[k+1]=ey+hillY(-off-4.2)+terrainNoise(cx+off,z)*(.25+e*.8)-.03;
      p[k+2]=z;
    }
  }
  hill.geometry.attributes.position.needsUpdate=true;hill.geometry.computeVertexNormals();hill.geometry.computeBoundingSphere();
  // cliff
  p=cliff.geometry.attributes.position.array;
  for(let i=0;i<cliffRows;i++){
    const z=ROAD_Z_MIN+(ROAD_Z_MAX-ROAD_Z_MIN)*i/(cliffRows-1);
    const cx=centerRel(z),ey=elevRel(z);
    for(let j=0;j<cliffCols;j++){
      const t=j/(cliffCols-1), off=4.2+t*27;
      const k=(i*cliffCols+j)*3;
      p[k]=cx+off+terrainNoise(cx*.5,z)*t*.5;
      p[k+1]=ey+cliffDrop(off)+terrainNoise(cx+off*2,z)*(.25+t*1.2);
      p[k+2]=z;
    }
  }
  cliff.geometry.attributes.position.needsUpdate=true;cliff.geometry.computeVertexNormals();cliff.geometry.computeBoundingSphere();
  // foam ribbon
  p=foam.geometry.attributes.position.array;
  for(let i=0;i<foamRows;i++){
    const z=ROAD_Z_MIN+(ROAD_Z_MAX-ROAD_Z_MIN)*i/(foamRows-1);
    const cx=centerRel(z);
    for(let j=0;j<foamCols;j++){
      const t=j/(foamCols-1), k=(i*foamCols+j)*3;
      p[k]=cx+9.5+t*10;p[k+1]=-8.60+Math.sin(i*.7)*.03;p[k+2]=z;
    }
  }
  foam.geometry.attributes.position.needsUpdate=true;foam.geometry.computeBoundingSphere();
  roadMat.map.offset.y=-ride.distance/8;
  roadMat.bumpMap.offset.y=-ride.distance/8;
}

/* ---------------- guardrail, rocks, scrollers ---------------- */
const scrollers=[];
function addScroller(obj,offX,z,opts={}){
  const s={obj,offX,z,yExtra:opts.yExtra||0,speedFactor:opts.speedFactor===undefined?1:opts.speedFactor,rotY:opts.rotY||0,phase:opts.phase||rand()*TAU,sway:opts.sway||0,pinned:!!opts.pinned};
  scrollers.push(s);obj.rotation.y=s.rotY;scene.add(obj);return s;
}
const railMat = new THREE.MeshStandardMaterial({color:0x8d8272,roughness:.94});
const railWall = new THREE.InstancedMesh(new THREE.BoxGeometry(.28,.5,3.95),railMat,92);
const railPost = new THREE.InstancedMesh(new THREE.BoxGeometry(.5,.72,.5),railMat,92);
railWall.castShadow=railPost.castShadow=true;railWall.receiveShadow=railPost.receiveShadow=true;
scene.add(railWall,railPost);
const railState=[];
for(let i=0;i<92;i++){
  railState.push({z:-304+i*4+(rand()-.5)*.2,post:i%2===0,ph:rand()*TAU});
}
const dummy=new THREE.Object3D();
function updateRails(dt){
  for(let i=0;i<railState.length;i++){
    const r=railState[i];r.z+=ride.speed*dt;
    if(r.z>WRAP_MAX)r.z-=WRAP_SPAN;
    const x=centerRel(r.z)+4.48,y=elevRel(r.z)+.20;
    dummy.position.set(x,y,r.z);dummy.rotation.set(0,0,0);
    dummy.updateMatrix();railWall.setMatrixAt(i,dummy.matrix);
    dummy.position.set(x,y+.32,r.z);dummy.scale.set(1,1,1);dummy.updateMatrix();railPost.setMatrixAt(i,dummy.matrix);
  }
  railWall.instanceMatrix.needsUpdate=true;railPost.instanceMatrix.needsUpdate=true;
}
railWall.frustumCulled=false;railPost.frustumCulled=false;

// rocks on the cliff and shore
const rockGeo=new THREE.DodecahedronGeometry(1,0);
const rockMat=new THREE.MeshStandardMaterial({color:0x8a7c68,roughness:.97,flatShading:true});
const rockMesh=new THREE.InstancedMesh(rockGeo,rockMat,70);
rockMesh.castShadow=true;rockMesh.receiveShadow=true;rockMesh.frustumCulled=false;scene.add(rockMesh);
const rockState=[];
for(let i=0;i<70;i++){
  const side=i<45?1:-1;
  const off=side>0?rrange(5.0,12.5):rrange(-7,-15);
  rockState.push({z:rrange(WRAP_MIN,WRAP_MAX),off,sc:rrange(.12,.55),rx:rand()*TAU,ry:rand()*TAU,side});
}
function updateRocks(dt){
  for(let i=0;i<rockState.length;i++){
    const r=rockState[i];r.z+=ride.speed*dt;if(r.z>WRAP_MAX)r.z-=WRAP_SPAN;
    const x=centerRel(r.z)+r.off,y=elevRel(r.z)+groundOffset(r.off)+r.sc*.45;
    dummy.position.set(x,y,r.z);dummy.rotation.set(r.rx,r.ry,r.rx*.6);dummy.scale.set(r.sc,r.sc*.8,r.sc);
    dummy.updateMatrix();rockMesh.setMatrixAt(i,dummy.matrix);
  }
  rockMesh.instanceMatrix.needsUpdate=true;
}
updateTerrain();updateRails(0);updateRocks(0);

/* ---------------- layered mountains ---------------- */
function mountainRing(radius,height,seedAdd,color,centerZ=-70,base=-10){
  const seg=88,start=Math.PI*1.05,end=Math.PI*1.95;
  const pos=[],col=[],idx=[];const cTop=new THREE.Color(color),cBot=new THREE.Color(color).multiplyScalar(.72);
  for(let i=0;i<=seg;i++){
    const t=i/seg,a=lerp(start,end,t);
    const n=Math.sin(t*21+seedAdd)*.22+Math.sin(t*47+seedAdd*2)*.11+Math.sin(t*9+seedAdd*.7)*.16;
    const h=height*(.66+n+.12*Math.sin(t*Math.PI))*Math.pow(Math.sin(Math.PI*clamp(t,0,1)),.55);
    const x=Math.cos(a)*radius,z=centerZ+Math.sin(a)*radius;
    pos.push(x,base,z);col.push(cBot.r,cBot.g,cBot.b);
    pos.push(x,base+h,z);col.push(cTop.r,cTop.g,cTop.b);
  }
  for(let i=0;i<seg;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide,fog:true});
  const m=mesh(g,mat,false,false);scene.add(m);return m;
}
mountainRing(155,30,1.2,0x6f8f78,-80);
mountainRing(235,46,3.9,0x78979a,-95);
mountainRing(335,64,7.4,0x9cb3b8,-110);

/* ---------------- distant lighthouse ---------------- */
function makeLighthouse(){
  const g=new THREE.Group();
  const base=mesh(new THREE.CylinderGeometry(2.6,3.4,2.2,9),new THREE.MeshStandardMaterial({color:0x8b7c63,roughness:1,flatShading:true}));
  base.position.y=1.1;g.add(base);
  const bands=6;
  for(let i=0;i<bands;i++){
    const r0=1.6-i*.15,r1=1.5-i*.15;
    const seg=mesh(new THREE.CylinderGeometry(r1,r0,2.1,16),i%2===0?new THREE.MeshStandardMaterial({color:0xf6ead2,roughness:.65}):new THREE.MeshStandardMaterial({color:0xc43834,roughness:.6}));
    seg.position.y=2.2+i*2.08;g.add(seg);
  }
  const gallery=mesh(new THREE.CylinderGeometry(1.05,1.15,.3,16),M.darkChrome);gallery.position.y=15.0;g.add(gallery);
  const rail=mesh(new THREE.TorusGeometry(.98,.035,5,24),M.darkChrome);rail.rotation.x=Math.PI/2;rail.position.y=15.5;g.add(rail);
  const lamp=mesh(new THREE.CylinderGeometry(.72,.72,1.15,12),new THREE.MeshPhysicalMaterial({color:0xbfeaf2,roughness:.1,metalness:.2,transparent:true,opacity:.72,emissive:0xffd27a,emissiveIntensity:.4}));
  lamp.position.y=15.85;g.add(lamp);
  const dome=mesh(new THREE.SphereGeometry(.82,16,8,0,TAU,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x8a2727,roughness:.5}));dome.position.y=16.4;g.add(dome);
  const finial=mesh(new THREE.SphereGeometry(.12,8,8),M.gold);finial.position.y=17.2;g.add(finial);
  g.position.set(28,-8.2,-188);g.scale.setScalar(1.35);scene.add(g);
  const island=mesh(new THREE.DodecahedronGeometry(9,1),new THREE.MeshStandardMaterial({color:0x6f6d5f,roughness:1,flatShading:true}));
  island.position.set(28,-11.5,-188);island.scale.set(1.5,.8,1.2);scene.add(island);
  return g;
}
makeLighthouse();
