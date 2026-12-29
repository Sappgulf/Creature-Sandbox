// Local player showers: one compact GPU field, animated by actual simulation
// time. Terrain and shelter contacts are rebuilt only after geometry changes.
import * as THREE from 'three';
import { U, LIGHT } from './light.js';
import { clamp } from '../core/math.js';

const LIMIT=6, POINTS=128, QUAD=new Float32Array([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0]);
const hash=n=>{const t=Math.sin(n*127.1+311.7)*43758.5453;return t-Math.floor(t);};
const phaseGLSL=`
  uniform vec4 uStorm[6];
  // A drop falls from the cloud and ends exactly on its sampled surface.
  vec4 rainPhase(vec4 point, vec4 meta) {
    float age=uStorm[int(meta.y)].x, weight=uStorm[int(meta.y)].y;
    float fall=max(0.08,(point.w-point.z)/11.5), hang=0.24;
    float clock=mod(age+meta.x*(fall+hang),fall+hang);
    return vec4(clamp(clock/fall,0.,1.), clamp((clock-fall)/hang,0.,1.), weight*step(0.045,age),step(fall,clock));
  }`;
const CLOUD_VERT=`
  attribute vec4 iCloud; attribute vec4 iShape;
  uniform vec4 uStorm[6]; varying vec2 vQ; varying float vAge,vWeight,vSeed,vD; varying vec3 vP;
  void main(){ vec4 state=uStorm[int(iShape.x)]; vAge=state.x; vWeight=state.y; vSeed=iShape.y; vQ=position.xy;
    vP=iCloud.xyz; vec4 m=viewMatrix*vec4(vP,1.);
    float swell=(.74+.26*smoothstep(0.,.55,vAge))*(0.96+0.04*sin(vAge*1.5+vSeed*6.));
    m.xy+=position.xy*vec2(iCloud.w*swell,iShape.z*(0.96+0.04*cos(vAge*1.1)));
    vD=-m.z;gl_Position=projectionMatrix*m;
  }`;
const CLOUD_FRAG=`${LIGHT}
  varying vec2 vQ; varying float vAge,vWeight,vSeed,vD; varying vec3 vP;
  float puff(vec2 p,vec2 c,vec2 r){return 1.-length((p-c)/r);}
  void main(){
    vec2 p=vQ; float wob=(texture2D(uNoise,p*.68+vec2(vSeed,vAge*.022)).a-.5)*.12;
    float d=max(puff(p,vec2(-.58,-.06),vec2(.37,.48)),puff(p,vec2(-.31,.14),vec2(.4,.65)));
    d=max(d,puff(p,vec2(.02,.24),vec2(.46,.66)));
    d=max(d,puff(p,vec2(.41,.05),vec2(.42,.57)));
    d=max(d,puff(p,vec2(.67,-.13),vec2(.3,.39)));
    d=max(d,puff(p,vec2(.01,-.28),vec2(.84,.32)));
    float a=smoothstep(-.10,.13,d+wob)*vWeight;
    if(a<.005)discard;
    float crown=smoothstep(-.38,.72,p.y), volume=smoothstep(-.06,.47,d);
    float detail=texture2D(uNoise,p*.92+vec2(vAge*.015,vSeed)).g;
    vec3 belly=vec3(.38,.49,.62),top=vec3(.96,.98,1.);
    vec3 col=mix(belly,top,clamp(crown*.86+volume*.13+wob*.65,0.,1.));
    col*=.87+.16*detail;col=col*col*(uSky*.85+uSunC*.42)+uSky*.09;
    // Lit crowns with a blue-gray rain belly, soft non-uniform silhouette.
    gl_FragColor=vec4(haze(col,vP,vD),a*.90);
  }`;
const DROP_VERT=`
  attribute vec4 iDrop; attribute vec4 iMeta; varying vec2 vQ; varying float vA,vD; varying vec3 vP;
  ${phaseGLSL}
  void main(){
    vec4 phase=rainPhase(iDrop,iMeta); float y=mix(iDrop.w,iDrop.z,phase.x);
    vP=vec3(iDrop.x,y,iDrop.y); vQ=position.xy;
    float halfLen=min(.235,max(0.,y-iDrop.z)), taper=smoothstep(0.,.12,iDrop.w-y);
    vA=phase.z*(1.-phase.w)*taper;
    vec4 m=viewMatrix*vec4(vP+vec3(0.,position.y*halfLen,0.),1.);
    m.xy+=vec2(position.x*.021+max(position.y,0.)*.055,0.);
    vD=-m.z;gl_Position=projectionMatrix*m;
  }`;
const DROP_FRAG=`${LIGHT}
 varying vec2 vQ;varying float vA,vD;varying vec3 vP;
 void main(){ float line=(1.-smoothstep(.1,1.,abs(vQ.x)))*smoothstep(-1.,-.65,vQ.y)*smoothstep(1.,.18,vQ.y);
   float a=line*vA*.73;if(a<.006)discard;
   gl_FragColor=vec4(haze(vec3(.60,.82,1.)*(uSky*1.1+uSunC*.48),vP,vD),a);
 }`;
const IMPACT_VERT=`
 attribute vec4 iDrop;attribute vec4 iMeta; varying vec2 vQ;varying float vA,vD,vK;varying vec3 vP;
 ${phaseGLSL}
 void main(){vec4 phase=rainPhase(iDrop,iMeta);vQ=position.xy;vK=phase.y;
   float r=mix(.07,iMeta.z>.5?.34:.105,phase.y);
   // Roofs terminate drops but do not paint ground rings in midair.
   vA=phase.z*phase.w*(1.-phase.y)*step(iMeta.w,.5)*mix(.24,1.,iMeta.z);
   vP=vec3(iDrop.x,iDrop.z+.025,iDrop.y);
   vec4 m=viewMatrix*vec4(vP+vec3(position.x*r,0.,position.y*r),1.);vD=-m.z;gl_Position=projectionMatrix*m;
 }`;
const IMPACT_FRAG=`${LIGHT}
 varying vec2 vQ;varying float vA,vD,vK;varying vec3 vP;
 void main(){float d=length(vQ);float a=(1.-smoothstep(.06,.21,abs(d-.78)))*vA*.85;
   if(a<.005)discard;gl_FragColor=vec4(haze(vec3(.74,.92,1.)*(uSky*.8+uSunC*.3),vP,vD),a);
 }`;

function batch(scene,n,attrs,vertexShader,fragmentShader,uniforms,order){
  const geo=new THREE.InstancedBufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(QUAD,3));geo.setIndex([0,1,2,0,2,3]);
  for(const key of attrs){const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute(key,a);}
  geo.instanceCount=0;
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geo,material);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=order;scene.add(mesh);return mesh;
}
function roofAt(w,x,z,ground){
  let floor=ground,roof=false;
  for(const [kind,radius,height] of [['cottage',1.8,2.7],['shade',1.6,2.15]]){
    for(const p of w.yard[kind]){
      const d=(p.x-x)**2+(p.z-z)**2;
      if(d>=radius*radius)continue;
      const y=w.land.height(p.x,p.z)+height;
      if(y>floor){floor=y;roof=true;}
    }
  }
  for(const p of w.dens)if((p.x-x)**2+(p.z-z)**2<p.r*p.r && w.land.height(p.x,p.z)>0){
    const y=w.land.height(p.x,p.z)+.95;if(y>floor){floor=y;roof=true;}
  }
  return {floor,roof};
}
function layout(w,cloud,n){
  const L=w.land,seed=hash(cloud.x*.31+cloud.z*.79+w.seed*.017),out=[];
  let top=Math.max(0,L.height(cloud.x,cloud.z));
  for(let i=0;i<n;i++){
    const a=i*2.399963+seed*6.283, d=cloud.r*Math.sqrt((i+.5)/n)*.985;
    const x=cloud.x+Math.cos(a)*d,z=cloud.z+Math.sin(a)*d,h=Math.max(0,L.height(x,z));
    const {floor,roof}=roofAt(w,x,z,h);
    out.push({x,z,floor,roof,water:L.height(x,z)<-.015,seed:hash(i+seed*71)});
    top=Math.max(top,floor);
  }
  top+=2.7;
  for(const p of out)p.top=top;
  return {out,top,seed};
}
export class LocalRain {
  constructor(scene){
    this.storms=Array.from({length:LIMIT},()=>new THREE.Vector4());
    this.uniforms={...U,uStorm:{value:this.storms}};
    this.cloud=batch(scene,LIMIT,['iCloud','iShape'],CLOUD_VERT,CLOUD_FRAG,this.uniforms,8);
    this.drop=batch(scene,LIMIT*POINTS,['iDrop','iMeta'],DROP_VERT,DROP_FRAG,this.uniforms,8.2);
    this.impact=batch(scene,LIMIT*POINTS,[],IMPACT_VERT,IMPACT_FRAG,this.uniforms,8.1);
    // Same static point data for drops and ripples; only uniform ages animate.
    for(const k of ['iDrop','iMeta'])this.impact.geometry.setAttribute(k,this.drop.geometry.getAttribute(k));
    this.revision=0;this.reset();
  }
  reset(){
    this.cache=new WeakMap();this.visible=[];this.points=[];this.counts={clouds:0,points:0};
    this.land=null;this.yard=null;this.denCount=-1;this.mode=-1;
    for(const m of [this.cloud,this.drop,this.impact]){m.visible=false;m.geometry.instanceCount=0;}
  }
  update(w,focus,dist,calm=false,light=false){
    const n=calm?40:light?80:POINTS, range=dist*1.25+14;
    const next=w.clouds.filter(c=>c.left>0 && (c.x-focus.x)**2+(c.z-focus.z)**2<(range+c.r)**2)
      .sort((a,b)=>(a.x-focus.x)**2+(a.z-focus.z)**2-(b.x-focus.x)**2-(b.z-focus.z)**2).slice(0,LIMIT);
    const changed=this.land!==w.land ||this.version!==w.land.version||this.yard!==w.yard||this.denCount!==w.dens.length||this.mode!==n;
    if(changed){this.cache=new WeakMap();this.land=w.land;this.version=w.land.version;this.yard=w.yard;this.denCount=w.dens.length;this.mode=n;}
    if(changed||next.length!==this.visible.length||next.some((c,i)=>c!==this.visible[i])){
      this.visible=next;this.points=[];let count=0;
      const A=this.cloud.geometry.getAttribute('iCloud'),B=this.cloud.geometry.getAttribute('iShape'),C=this.drop.geometry.getAttribute('iDrop'),D=this.drop.geometry.getAttribute('iMeta');
      next.forEach((cloud,slot)=>{
        let q=this.cache.get(cloud);if(!q){q=layout(w,cloud,n);this.cache.set(cloud,q);}
        A.setXYZW(slot,cloud.x,q.top+.32,cloud.z,cloud.r*.53);
        B.setXYZW(slot,slot,q.seed,cloud.r*.205,0);
        for(const p of q.out){C.setXYZW(count,p.x,p.z,p.floor,p.top);D.setXYZW(count,p.seed,slot,+p.water,+p.roof);this.points.push(p);count++;}
      });
      for(const a of [A,B,C,D]){a.clearUpdateRanges();const len=(a===A||a===B?next.length:count)*4;if(len){a.addUpdateRange(0,len);a.needsUpdate=true;}}
      this.counts={clouds:next.length,points:count};
      this.cloud.geometry.instanceCount=next.length;this.drop.geometry.instanceCount=this.impact.geometry.instanceCount=count;
      for(const m of [this.cloud,this.drop,this.impact])m.visible=m.geometry.instanceCount>0;
      this.revision++;
    }
    next.forEach((c,i)=>{
      const age=clamp(9-c.left,0,9),weight=Math.min(1,.7+age*1.1)*Math.min(1,c.left/.7);
      this.storms[i].set(age,weight*(calm?.76:1),0,0);
    });
    this.drop.visible=this.impact.visible=next.some(c=>c.left<8.955);
  }
  inspect(){return this.points;}
  ageAt(i){return this.storms[i].x;}
}
