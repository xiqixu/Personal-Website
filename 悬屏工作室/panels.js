import * as THREE from 'three';
import { GLTFLoader } from './vendor/gltf.js';
import { studioSet } from './orbit.js?v=projection1';
import { glassGlints } from './photography.js?v=projection1';

const DEGREES=Math.PI/180;
const vertexShader = /* glsl */`
  varying vec2 vUV;
  varying vec3 vPosition;
  varying vec3 vNormal;
  void main() {
    vUV = uv;
    vec4 world = modelMatrix * vec4(position,1.);
    vPosition = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const fragmentShader = /* glsl */`
  varying vec2 vUV;
  varying vec3 vPosition;
  varying vec3 vNormal;
  uniform sampler2D uImage, uRoom;
  uniform vec3 uMin, uMax, uProbe, uEye, uTone;
  uniform float uSelected, uArtwork, uDaylight;
  uniform vec2 uFit;
  uniform float uGain, uPower, uFocus, uShine, uReflectance, uBrightness;
  const float PI2 = 6.28318530718;
  #ifdef PRACTICALS
    ${glassGlints}
  #endif

  // Parallax-correct the equirectangular probe against the actual six walls.
  // Camera space is in metres. Each panel gets its own radiance capture.
  vec3 sampleRoom(vec3 R) {
    vec3 hit = (mix(uMin,uMax,step(vec3(0.), R))-vPosition) / (R+vec3(0.0000001));
    vec3 P = normalize(vPosition + R*min(min(hit.x,hit.y),hit.z) - uProbe);
    vec2 st = vec2(.5+atan(P.z,P.x)/PI2, .5+asin(clamp(P.y,-1.,1.))*2./PI2);
    vec3 here = textureLod(uRoom,st,1.02).rgb;
    vec3 soft = textureLod(uRoom,st,2.64).rgb;
    vec3 capture=mix(here,soft,.24)*uGain;
    #ifdef PRACTICALS
      capture+=lightReflection(vPosition,R);
    #endif
    return capture;
  }
  void main() {
    vec3 V=normalize(cameraPosition+uEye-vPosition);
    vec3 N=normalize(vNormal);
    float edge=clamp(1.-dot(N,V),0.,1.);
    float fresnel=uReflectance + (1.-uReflectance)*pow(edge,5.);
    vec3 reflectance = sampleRoom(reflect(-V,N))*fresnel*uShine;
    // Keep the overcast window visible without washing out the image at
    // grazing angles. Standby keeps the full, untreated reflection.
    reflectance/=1.+uDaylight*uPower*reflectance*7.;
    // Resolve the subpixel rows only when magnification allows it.
    float phase = vUV.y*540.;
    float pwm = 1. + .037*cos(phase*PI2)*(1.-smoothstep(.33,.9,fwidth(phase)));
    vec2 q=(vUV-.5)*2.;
    float falloff = 1.-.058*dot(q,q);
    vec2 uv = (vUV-.5)*uFit+.5;
    float within = step(max(abs(uv.x-.5),abs(uv.y-.5)),.5);
    vec3 signal = texture2D(uImage,uv).rgb*1.5157*pwm*falloff*within;
    // A colour channel is opened only by the current screen. Old screens
    // can rotate back at their own speed without a second colour lingering.
    vec3 weights=vec3(.2126,.7152,.0722);
    float level=dot(signal,weights);
    float amount=uSelected*smoothstep(0.,.56,uFocus);
    vec3 ink=uTone*(.022*falloff+pow(max(0.,level),.82)*1.96);
    ink+=vec3(.17)*smoothstep(.54,1.10,level);
    // Original artwork keeps its own palette, including multicolour photos.
    ink=mix(ink,signal,uArtwork);
    vec3 light=mix(vec3(level),ink,amount)*uPower*uBrightness;
    gl_FragColor=vec4(light+vec3(.0013)+reflectance,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Keep photographic glints even on a fully desaturated display.
    vec3 mono=vec3(dot(gl_FragColor.rgb,weights));
    gl_FragColor.rgb=clamp(mix(mono,gl_FragColor.rgb,1.16*amount*uPower),0.,1.);
  }
`;

const params = {reflection:1,brightness:1,travel:1,speed:1,parallax:1,sideLens:1.14,approach:1.12};
const assetBase=new URL('./assets/',import.meta.url);
const url = path => {
  const href=new URL(path,assetBase).href;
  if (href.startsWith('file:')) {
    const key=decodeURIComponent(href.slice(assetBase.href.length));
    const data=href.startsWith(assetBase.href) && window.xerionFileAssets?.[key];
    if (!data) throw new Error('Missing local texture: '+key);
    return data;
  }
  return href;
};
const panelGeometry = new GLTFLoader().loadAsync(url('panel.glb'));
const images = new THREE.TextureLoader();
const channels = new Map();
let renderer;
const p = new THREE.Vector3();
const gl = new THREE.Matrix4();
const up = new THREE.Vector3(0,1,0);

function designControls(dirty,orbit) {
  if(!['127.0.0.1','localhost','[::1]'].includes(location.hostname) ||
      !new URLSearchParams(location.search).has('debug')) return;
  const panel=document.createElement('details');
  panel.open=true;
  panel.style.cssText='position:fixed;z-index:20;top:86px;right:14px;width:228px;padding:14px;background:#171817e8;color:#fff;font:12px/2.1 system-ui;';
  panel.innerHTML='<summary>Studio controls</summary>';
  const controls=[['Reflectance','reflection',2.1],['Luminance','brightness',2],['Travel','travel',1.3],['Response','speed',2],['Eye shift','parallax',2]];
  if(orbit)controls.push(['Side lens','sideLens',1.5],['Approach (s)','approach',2]);
  for (const [title,key,max] of controls) {
    const label=document.createElement('label');
    label.style.cssText='display:grid;grid-template-columns:1fr 82px 27px;gap:6px;';
    const min=key==='sideLens'?.8:key==='approach'?.45:key==='speed'?.15:0;
    label.innerHTML='<span>'+title+'</span><input type="range" min="'+min+'" max="'+max+'" step=".01" value="'+params[key]+'"><output>'+params[key]+'</output>';
    label.querySelector('input').oninput=e=>{
      params[key]=Number(e.target.value);
      label.querySelector('output').value=params[key].toFixed(2);
      dirty();
    };
    panel.append(label);
  }
  document.body.append(panel);
  return panel;
}

async function texture(path) {
  const tex=await images.loadAsync(url(path));
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  return tex;
}
function feed(id, path) {
  if (!channels.has(id)) channels.set(id,(async()=>{
    if (path) {
      try {
        const signal=await texture(new URL(path,document.baseURI).href);
        return {signal,artwork:1};
      } catch {
        console.warn('Cannot load artwork for '+id+'. Using the built-in feed.');
      }
    }
    return {signal:await texture(id+'.webp'),artwork:0};
  })());
  return channels.get(id);
}

export async function install(canvas, view, place, motion, projects, placeLight, switches) {
  const tall=view.name==='narrow'||view.name==='stage-tall';
  const ring=view.name.startsWith('stage');
  if (!renderer) {
    renderer=new THREE.WebGLRenderer({ canvas,alpha:true,antialias:true,powerPreference:'high-performance' });
    renderer.setClearColor(0x000000,0);
    renderer.toneMapping=THREE.AgXToneMapping;
    renderer.toneMappingExposure=Math.pow(2,-.09);
  }
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera();
  camera.matrix.set(...view.camera).decompose(camera.position,camera.quaternion,camera.scale);
  camera.updateMatrixWorld(true);
  const pm=new THREE.Matrix4().set(...view.projection);
  const set=ring ? null : studioSet(view,texture,url).catch(error=>{
    console.warn('Using fixed studio viewpoint.',error);
    return null;
  });
  const hullTemplate=(await panelGeometry).scene;
  const geo=new THREE.PlaneGeometry(1,1);
  const tube=new THREE.CylinderGeometry(.034,.034,1,16);
  const joint=new THREE.MeshStandardMaterial({color:0x28282a,metalness:.68,roughness:.34});
  const hemisphere=new THREE.HemisphereLight(0xfffdfb,0xb6aba6,1.06);
  const windowLight=new THREE.DirectionalLight(0xecf2ff,2.8);
  windowLight.position.set(-5.98,3.25,1.33);
  const bounce=new THREE.DirectionalLight(0xf5eada,1.4);
  bounce.position.set(4,2,6);
  scene.add(hemisphere,windowLight,bounce);
  const roomMin = new THREE.Vector3(...view.box[0]), roomMax=new THREE.Vector3(...view.box[1]);
  const eye = new THREE.Vector3();
  const cursor = new THREE.Vector3();
  const parts=await Promise.all(view.monitors.map(async data=>{
    const work=projects[data.id];
    const [{signal,artwork},room]=await Promise.all([feed(data.id,work.screen),texture(view.name+'/'+data.id+'.webp'+(!ring && location.protocol!=='file:'?'?v=orbit5':''))]);
    const aspect=signal.image.width/signal.image.height/(16/9);
    room.wrapS=THREE.RepeatWrapping;
    const root=new THREE.Group();
    root.name=data.id;
    scene.add(root);
    const hull=hullTemplate.clone(true);
    const [w,h]=data.size;
    const width=w+.072,height=h+.072;
    // The 75-inch donor case has the same depth and pivot as the other four.
    // The glass always overlaps the inner gasket, without changing its depth.
    hull.scale.set(width/1.73235139822,height/1.0059476615,1);
    root.add(hull);
    const U={
      uImage:{value:signal},uRoom:{value:room},uProbe:{value:new THREE.Vector3(...data.probe)},
      uMin:{value:roomMin},uMax:{value:roomMax},uGain:{value:view.probeGain},
      uEye:{value:eye},uShine:{value:1},uBrightness:{value:1},uFocus:{value:0},uPower:{value:1},
      uReflectance:{value:ring?.033:(data.id==='tessera'?.0106:.041)},
      uTone:{value:new THREE.Color(work.tone)},uSelected:{value:0},uArtwork:{value:artwork},
      uFit:{value:new THREE.Vector2(Math.max(1,1/aspect),Math.max(1,aspect))},
      uDaylight:{value:ring?0:1}
    };
    const glass=new THREE.Mesh(geo,new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:U}));
    glass.position.z=.172;
    // Fit the visible aperture of the shared case to within the rubber lip.
    glass.scale.set(width-.069*hull.scale.x,height-.069*hull.scale.y,1);
    root.add(glass);
    const anchor=new THREE.Vector3(...data.position);
    const rod=new THREE.Mesh(tube,joint);
    scene.add(rod);
    return {root,glass,rod,anchor,data,U,room,width,height,f:0,last:-1};
  }));
  const attach=await set;
  const installation=attach?.(scene,parts[0].room);
  const lights=installation?.lights;
  if(lights){
    lights.values.set(switches);
    for(const {glass,U} of parts){
      glass.material.defines.PRACTICALS=1;
      Object.assign(U,lights.uniforms);
    }
  }
  const tau=2*Math.PI;
  const wrap=a=>a-tau*Math.round(a/tau);
  const pivotZ=tall?-1.24:-1.48;
  const radius=camera.position.z-pivotZ;
  const eyeHeight=camera.position.y;
  const limitPitch=a=>THREE.MathUtils.clamp(a,-6.5*DEGREES,10*DEGREES);
  let yaw=0,goal=0,pitch=0,tilt=0,dolly=0,zoom=0,dragging=false,coasting=false;
  let inspectLamps=attach && new URLSearchParams(location.search).get('view')==='lights';
  if(inspectLamps)yaw=goal=-Math.PI*.5;
  for(const item of parts){
    item.pitch=item.data.angles[0]*DEGREES;
    item.heading=(installation?.headings?.[item.data.id]??item.data.angles[1])*DEGREES;
    item.rest=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(item.pitch,item.heading,0,'YXZ')).setPosition(item.anchor);
    item.normal=new THREE.Vector3().setFromMatrixColumn(item.rest,2);
    item.crown=[-1,1].map(sign=>new THREE.Vector3(sign*item.width*.5,item.height*.5,.172).applyMatrix4(item.rest));
    if(installation)item.cable=installation.bindCable(item.data.id,item.rest);
    if(attach) item.U.uProbe.value.copy(item.anchor).addScaledVector(item.normal,.209);
  }

  let size=null,target=null,lit=1,power=1,request=0,previous=0,disposed=false;
  let flight=null;
  const diagnostics=designControls(()=>{if(size)project(size);refresh();},!!attach);
  if(attach && diagnostics){
    diagnostics.insertAdjacentHTML('beforeend','<div>Azimuth <output id="orbit-azimuth"></output>° · Elevation <output id="orbit-elevation"></output>°</div>');
  }
  const clipPoints=[[-1,1],[1,1],[1,-1],[-1,-1]];
  const sight=new THREE.Matrix4(), facing=new THREE.Quaternion();
  const destination=new THREE.Vector3();
  function approach(f,m){
    // Compute the shot in metres from the actual glass and its pivot, even
    // when starting with a pitched camera or a partly extended display.
    const {item,blend}=f, {anchor,normal,width,height}=item;
    const aspect=camera.aspect;
    const finalX=tall?2.78:Math.min(2.15,3.66/aspect);
    const finalY=finalX*aspect;
    // The reader fills the real LCD. Leave a little air above the bezel for
    // the title and exit control, and keep the full casing on narrower screens.
    const reader=projects[item.data.id].embed;
    const depth=Math.max(finalX*width/(reader ? .91 : .84),finalY*height/(reader ? .84 : .76))*.5;
    destination.copy(anchor).addScaledVector(normal,depth+.172);
    camera.position.lerp(destination,blend);
    // Centre the optical axis a little ahead of the dolly. Interpolating
    // rotations rather than Euler angles keeps the 360° seam invisible.
    const aim=1-(1-blend)**2;
    sight.lookAt(camera.position,anchor,up);
    camera.quaternion.slerp(facing.setFromRotationMatrix(sight),aim);
    camera.updateMatrixWorld(true);
    m[0]+=(finalX-m[0])*blend;
    m[5]+=(finalY-m[5])*blend;
    m[9]*=1-aim;
  }
  // Reject a lamp obscured by the back of a monitor, where the glass
  // button is deliberately inactive. Front-facing glass has DOM priority.
  const ray=new THREE.Vector3(),localHit=new THREE.Vector3(),inverse=new THREE.Matrix4();
  function behindScreen(center){
    ray.subVectors(center,camera.position);
    return parts.some(item=>{
      const angle=ray.dot(item.normal);
      if(Math.abs(angle)<1e-6)return false;
      const u=(localHit.subVectors(item.anchor,camera.position).dot(item.normal)+.172)/angle;
      if(u<=0 || u>=1)return false;
      localHit.copy(camera.position).addScaledVector(ray,u).applyMatrix4(inverse.copy(item.rest).invert());
      return Math.abs(localHit.x)<item.width/2 && Math.abs(localHit.y)<item.height/2;
    });
  }
  function projectLights(s){
    for(const head of lights.heads){
      const distance=camera.position.distanceTo(head.center);
      const clip=p.copy(head.center).project(camera);
      if(clip.z>1 || clip.z<0 || Math.abs(clip.x)>1.26 || Math.abs(clip.y)>1.26 ||
         distance<.72 || behindScreen(head.center)){
        placeLight(head,null);
        continue;
      }
      const points=head.corners.map(c=>{
        p.copy(c).project(camera);
        return [(p.x+1)*s.w/2,(1-p.y)*s.h/2];
      });
      placeLight(head,points,distance);
    }
  }
  function project(s){
    camera.aspect=s.w/s.h;
    camera.projectionMatrix.copy(gl.makeScale(s.plateW/s.w,s.plateH/s.h,1).multiply(pm));
    camera.projectionMatrix.elements[9] += 2*s.shiftY/s.h;
    if(attach){
      // Follow a rounded rectangular rail. Retain more stand-off at the
      // flanks, staying inside the wall and clear of the east softboxes.
      const x=Math.sin(yaw), z=Math.cos(yaw);
      const side=x*x;
      const aisle=x>0 ? 5.73-1.15*THREE.MathUtils.smoothstep(z,.185,.54) : 5.73;
      const n=2+1.25*THREE.MathUtils.smoothstep(.44-z,0,.65);
      const track=(Math.abs(x/aisle)**n+Math.abs(z/(z>=0?radius:6.68+pivotZ))**n)**(-1/n);
      const distance=track*Math.exp(-Math.max(0,dolly)*.84);
      const level=eyeHeight-(tall?.06:.19)*side;
      camera.position.x=x*distance;
      camera.position.y=level+distance*Math.tan(pitch);
      camera.position.z=pivotZ+z*distance;
      camera.rotation.set(-pitch,yaw,0,'YXZ');
      camera.updateMatrixWorld(true);
      // Frame the nearest real foot pad with a little floor showing.
      // Work at the neutral zoom so a deliberate wheel move can still crop.
      const sy=Math.sin(pitch), cy=Math.cos(pitch);
      const m=camera.projectionMatrix.elements;
      let neutral=track/radius*(1+(params.sideLens-1)*side-.015*Math.max(0,-z));
      let footScale=0,topScale=0;
      for(const foot of installation.feet){
        const offset=x*foot.x+z*(foot.z-pivotZ);
        const depth=track/cy-offset*cy+level*sy;
        footScale=Math.max(footScale,(level*cy+offset*sy)/depth);
      }
      for(const item of parts)for(const tip of item.crown){
        const offset=x*tip.x+z*(tip.z-pivotZ), rise=tip.y-level;
        const depth=track/cy-offset*cy-rise*sy;
        topScale=Math.max(topScale,(rise*cy-offset*sy)/depth);
      }
      // Shift the optical centre before widening the lens. A foot at the
      // near edge should not stretch the entire room to fit in the frame.
      const margin=.846;
      const minShift=m[9]-(tall?.1:.31)*side;
      const softMin=(a,b)=>Math.min(a,b)-Math.max(0,.036-Math.abs(a-b))**2/.144;
      neutral=softMin(neutral,(margin-minShift)/(m[5]*footScale));
      neutral=softMin(neutral,(margin+.852)/(m[5]*(footScale+topScale)));
      const shift=-softMin(-m[9],.852-neutral*m[5]*topScale);
      m[9]=softMin(shift,margin-neutral*m[5]*footScale);
      const lens=distance/track*Math.exp(dolly)*neutral;
      camera.projectionMatrix.elements[0]*=lens;
      camera.projectionMatrix.elements[5]*=lens;
      // Keep the grid softbox inside the inspection shot even near 1:1.
      // Return continuously to the main orbit as the viewer drags away.
      if(inspectLamps){
        const offset=Math.abs(wrap(yaw+Math.PI*.5));
        const weight=1-THREE.MathUtils.smoothstep(offset,0,Math.PI*.48);
        if(weight===0)inspectLamps=false;
        const pan=tall?.465:Math.max(0,.694-Math.atan(.86/m[0]));
        camera.rotation.y-=pan*weight;
        camera.updateMatrixWorld(true);
        if(tall){
          m[9]*=1-.96*weight;
          const framing=1+weight*(3.65/m[0]-1);
          m[0]*=framing;
          m[5]*=framing;
        }
      }
      if(flight) approach(flight,m);
      if(diagnostics){
        diagnostics.querySelector('#orbit-azimuth').value=(wrap(yaw)/DEGREES).toFixed(2);
        diagnostics.querySelector('#orbit-elevation').value=(pitch/DEGREES).toFixed(2);
      }
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    if(lights && !flight)projectLights(s);
    for(const item of parts) item.last=-1;
  }
  function resize(s) {
    size=s;
    renderer.setPixelRatio(Math.min(Math.max(attach?1.35:1,window.devicePixelRatio||1),2,Math.sqrt(4608000/(s.w*s.h))));
    renderer.setSize(s.w,s.h,false);
    project(s);
    draw(performance.now());
  }
  function refresh(){
    if (!disposed && !request && size && !document.hidden) request=requestAnimationFrame(draw);
  }
  function draw(now) {
    if (request) cancelAnimationFrame(request);
    request=0;
    if (disposed||!size||document.hidden) return;
    const dt=previous ? Math.min(.044,(now-previous)/1000) : .0167;
    previous=now;
    const speed=motion.matches ? 1 : 1-Math.exp(-dt*9.6*params.speed);
    let moving=false;
    function ease(a,b,rate=speed){
      if(Math.abs(a-b)<.0007 || motion.matches) return b;
      moving=true;
      return a+(b-a)*rate;
    }
    let arrived;
    if(flight){
      const f=flight;
      if(f.direction){
        const duration=f.direction>0?params.approach:.78;
        f.time=motion.matches?(f.direction>0?1:0):
          THREE.MathUtils.clamp(f.time+f.direction*dt/duration,0,1);
        f.blend=THREE.MathUtils.smootherstep(f.time,0,1);
        if(f.direction<0 && !f.time){
          flight=null;
          arrived=f.done;
        }else if(f.time===1){
          // Render a stable close-up before the dialog and backdrop appear.
          f.hold+=dt;
          if(f.hold>=.12 || motion.matches){f.direction=0;arrived=f.done;}
        }
        if(!arrived)moving=true;
        project(size);
      }
    }else if(attach && (yaw!==goal || pitch!==tilt || dolly!==zoom)){
      const decay=1-Math.exp(-dt*(dragging?35:coasting?7.7:12));
      yaw=ease(yaw,goal,decay);
      pitch=ease(pitch,tilt,decay);
      dolly=ease(dolly,zoom,1-Math.exp(-dt*8.5));
      project(size);
    }
    lit=ease(lit,power);
    if(lights){
      for(let i=0;i<switches.length;i++){
        lights.values[i]=ease(lights.values[i],switches[i],1-Math.exp(-dt*(switches[i]?16:11)));
      }
    }
    eye.x=ease(eye.x,motion.matches?0:cursor.x*params.parallax);
    eye.y=ease(eye.y,motion.matches?0:cursor.y*params.parallax);
    for(const item of parts) {
      const {root,anchor,data,rod,width,height,U}=item;
      item.f=ease(item.f,data.id===target?1:0);
      const f=item.f*item.f*(3-2*item.f);
      const turn=motion.matches?0:f;
      // Start by extending the bearing. This keeps the turning rear edge
      // clear of the support, while the centre stays on its original ray.
      const pull=motion.matches?0:(1-(1-item.f)**2)*params.travel;
      const framing=flight?.item===item?flight.blend:0;
      const travel=(tall?.075:data.id==='urban'?(ring?.131:.158):(ring?.088:.101))*pull*(1-framing);
      root.position.copy(anchor).lerp(camera.position,travel);
      const swivel=turn*(1-framing);
      root.rotation.set(item.pitch*(1-swivel)-pitch*swivel,item.heading+wrap(yaw-item.heading)*swivel,0,'YXZ');
      if(attach && swivel){
        // Keep the trailing corner in front of the fixed cradle, including
        // during the second half of the dolly when the bearing retracts.
        p.copy(item.normal).applyQuaternion(facing.copy(root.quaternion).invert());
        const needed=.5*(width*Math.abs(p.x)+height*Math.abs(p.y))-.074;
        const extension=p.subVectors(root.position,anchor).dot(item.normal);
        if(needed>extension)root.position.addScaledVector(item.normal,needed-extension);
      }
      rod.visible=anchor.distanceToSquared(root.position)>.00001;
      if(rod.visible) {
        rod.position.lerpVectors(anchor,root.position,.5);
        p.subVectors(root.position,anchor);
        rod.scale.y=p.length();
        rod.quaternion.setFromUnitVectors(up,p.normalize());
      }
      U.uPower.value=lit;
      U.uSelected.value=data.id===target?1:0;
      U.uFocus.value=f;
      U.uShine.value=params.reflection;
      U.uBrightness.value=params.brightness;
      if(item.last!==turn) {
        root.updateMatrixWorld();
        item.cable?.(root.matrixWorld);
        // Other screens can pass behind the near plane during the move.
        // Keep the last valid tab stops until we restore the orbit camera.
        if(flight && flight.item!==item)continue;
        // At rest in the close-up, the reader fits the active LCD inside the bezel.
        const lcd=flight?.blend===1 && flight.item===item;
        const w=lcd?item.glass.scale.x:width,h=lcd?item.glass.scale.y:height;
        const corners = matrix=>clipPoints.map(([x,y])=>{
          p.set(x*w*.5,y*h*.5,.172).applyMatrix4(matrix).project(camera);
          return [(p.x+1)*size.w/2,(1-p.y)*size.h/2];
        });
        const moving=turn===0 && !lcd ? null : corners(root.matrixWorld);
        if(attach){
          const front=p.copy(camera.position).sub(anchor).normalize().dot(item.normal);
          place(data.id,moving,{base:flight && moving ? moving:corners(item.rest),front:!!flight||front>.11,
            bezel:lcd ? [width/w,height/h] : null,
            distance:camera.position.distanceTo(root.position)});
        }else place(data.id,moving);
        item.last=turn;
      }
    }
    renderer.render(scene,camera);
    if (moving) refresh();
    else previous=0;
    arrived?.();
  }
  return {
    resize,refresh,
    orbit:attach ? {
      approach(id,done){
        const item=parts.find(item=>item.data.id===id);
        if(!item || flight)return false;
        goal=yaw;tilt=pitch;zoom=dolly;coasting=dragging=false;
        cursor.set(0,0,0);
        flight={item,direction:1,time:0,blend:0,hold:0,done};
        refresh();
        return true;
      },
      retreat(done){
        if(!flight)return done();
        flight.direction=-1;
        flight.done=done;
        refresh();
      },
      brake(){goal=yaw;tilt=pitch;coasting=dragging=false;},
      pan(dx,dy){dragging=true;goal+=dx;tilt=limitPitch(tilt+dy);refresh();},
      release(vx,vy){
        dragging=false;
        coasting=!motion.matches && !!(vx||vy);
        if(coasting){
          // For exponential drag the remaining travel is velocity / decay.
          // A smooth cap keeps a quick flick from losing the installation.
          const throwBy=(velocity,cap)=>cap*Math.tanh(velocity/(7.7*cap));
          goal+=throwBy(vx,19*DEGREES);
          tilt=limitPitch(tilt+throwBy(vy,2.35*DEGREES));
        }
        refresh();
      },
      rotate(radians){coasting=false;goal+=radians;refresh();},
      wheel(delta){zoom=THREE.MathUtils.clamp(zoom-delta*.00086,-.19,.405);refresh();},
      home(){goal=yaw-wrap(yaw);zoom=tilt=0;dragging=coasting=false;refresh();},
      get moved(){return Math.abs(wrap(goal))>.0001||Math.abs(zoom)>.0001||Math.abs(tilt)>.0001;}
    } : null,
    select(id){target=id;refresh();},
    power(on){power=on?1:0;if(!size)lit=power;refresh();},
    look(x,y){if(!motion.matches){cursor.set(.152*x,.099*y,0);refresh();}},
    dispose(){
      disposed=true;
      cancelAnimationFrame(request);
      diagnostics?.remove();
      installation?.dispose();
      for(const item of parts){item.room.dispose();item.glass.material.dispose();}
      geo.dispose();tube.dispose();joint.dispose();
      scene.clear();
    }
  };
}
