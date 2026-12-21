import {createDiscoInterior} from './disco.js';
import {createTruss} from './truss.js';
import {createFixtures} from './fixtures.js';

// Distances in stage units. The floating mask is centred at y=2.3.
export function createStage(THREE, scene) {
  const TAU = Math.PI * 2;
  const count = 20;
  const N = count * 2;
  const group = new THREE.Group();
  group.name = 'Concert stage';
  scene.add(group);
  const vec = (x=0, y=0, z=0) => new THREE.Vector3(x,y,z);
  const dummy = new THREE.Object3D();
  const steel = new THREE.MeshStandardMaterial({color:0x424751,metalness:.74,roughness:.39});
  const addMesh = (geometry,material) => {
    const m = new THREE.Mesh(geometry,material);
    group.add(m);
    return m;
  };
  const batch = (geometry,material,n,parent=group) => {
    const m = new THREE.InstancedMesh(geometry,material,n);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  const setPart = (mesh,index,position,quaternion,x=1,y=1,z=1) => {
    dummy.position.copy(position);
    dummy.quaternion.copy(quaternion);
    dummy.scale.set(x,y,z);
    dummy.updateMatrix();
    mesh.setMatrixAt(index,dummy.matrix);
  };
  const torus = (parent,r,y,t) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r,t,6,120),steel);
    m.rotation.x=Math.PI/2; m.position.y=y; parent.add(m);
  };
  // A black-painted deck under haze. Keep its practical reflections local:
  // the high-exposure softboxes used for jewellery would bleach the floor.
  const floorRadius=2.8;
  const floorUniforms={orbit:{value:0},cue:{value:0},strength:{value:1},lampCount:{value:count},ringRadius:{value:floorRadius}};
  const stageFinish=new THREE.ShaderMaterial({
    uniforms:floorUniforms,
    vertexShader:`varying vec3 wp;
      void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`
      uniform float orbit,cue,strength,lampCount,ringRadius;
      varying vec3 wp;
      float hash(vec2 p){return fract(sin(dot(p,vec2(19.19,63.71)))*42783.03);}
      void main(){
        float r=length(wp.xz);
        float a=atan(wp.z,wp.x);
        float k=floor((a-orbit)/6.2831853*lampCount+.5);
        float lamp=orbit+k*6.2831853/lampCount;
        vec2 delta=wp.xz-ringRadius*vec2(cos(lamp),sin(lamp));
        float fine=hash(floor(wp.xz*260.));
        float brushing=.77+.23*sin(wp.z*172.+sin(wp.x*5.)*1.6);
        float falloff=exp(-max(delta.y,0.)*1.65)*exp(min(delta.y,0.)*8.);
        float streak=exp(-abs(delta.x)*15.)*falloff*brushing;
        float wash=exp(-pow(abs(r-3.3)/2.4,2.))*.0032;
        float near=1.-smoothstep(4.,11.,r);
        float circle=1.-smoothstep(3.57,3.65,r);
        vec3 c=mix(vec3(.004,.005,.0067),vec3(.010,.0115,.013),near)
              +vec3(wash)+vec3(.024,.027,.033)*streak*(.24+.76*cue)*strength;
        c*=.82+.18*fine;
        c*=mix(.74,1.,circle);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const plane = addMesh(new THREE.PlaneGeometry(50,50),stageFinish);
  plane.rotation.x=-Math.PI/2; plane.position.y=-.12;
  const deck = addMesh(new THREE.CylinderGeometry(3.63,3.65,.105,112),stageFinish);
  deck.position.y=-.055;
  torus(group,3.6,-.026,.012);
  const ringRadius=3.08, ceiling=5.9;
  const gantry=createTruss(THREE,ringRadius,ceiling);
  group.add(gantry.root);

  const updateDisco = createDiscoInterior(THREE,group);

  const fixtures=createFixtures(THREE,group,N);
  const beamGeo=new THREE.InstancedBufferGeometry();
  const strip=new THREE.PlaneGeometry(1,1);
  beamGeo.index=strip.index;
  beamGeo.attributes.position=strip.attributes.position;
  beamGeo.attributes.uv=strip.attributes.uv;
  const beamAttribute = (name,dim)=>{
    const attr=new THREE.InstancedBufferAttribute(new Float32Array(N*dim),dim);
    attr.setUsage(THREE.DynamicDrawUsage);
    beamGeo.setAttribute(name,attr); return attr;
  };
  const starts=beamAttribute('origin',3), ends=beamAttribute('tip',3), powers=beamAttribute('power',1);
  beamGeo.instanceCount=N;
  const shafts=addMesh(beamGeo,new THREE.ShaderMaterial({
    uniforms:{diameter:{value:1}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 origin,tip; attribute float power; uniform float diameter;
      varying vec2 w; varying float intensity;
      void main() {
        vec3 axis=tip-origin;
        vec3 side=normalize(cross(axis,cameraPosition-origin));
        float t=uv.y;
        float width=(.064+length(axis)*.0035*t)*diameter;
        vec3 p=mix(origin,tip,t)+side*(uv.x*2.-1.)*width;
        w=uv; intensity=power; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 w; varying float intensity;
      void main(){
        float x=abs(w.x*2.-1.), t=w.y;
        float haze=.70*(1.-smoothstep(.48,.88,x))+.30*exp(-x*x*3.);
        float fibres=.90+.10*cos(w.x*26.+.42*sin(t*8.));
        haze*=fibres*(.95+.05*sin(t*11.+w.x*5.));
        float fade=(.75+.25*cos(t*6.283))*(1.-smoothstep(.968,1.,t))*smoothstep(0.,.011,t);
        float a=haze*fade*intensity;
        gl_FragColor=vec4(1.,.983,.949,a);
      }`
  }));
  shafts.frustumCulled=false; shafts.renderOrder=3;

  // Light scattered between the adjacent shafts forms one tapering envelope.
  // Fade it out before the heads leave their shared focus on a cue change.
  const apexY = ceiling - .30, lensHeight = .48;
  const mist = new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.FrontSide,blending:THREE.AdditiveBlending,
    uniforms:{density:{value:0},phase:{value:0},irisDelta:{value:0}},
    vertexShader:`
      varying vec3 p; varying float h; uniform float irisDelta;
      void main(){vec3 v=position;v.xz+=normalize(position.xz)*uv.y*irisDelta;
        p=(modelMatrix*vec4(v,1.)).xyz;h=uv.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
    `,
    fragmentShader:`
      varying vec3 p; varying float h; uniform float density,phase;
      void main(){
        vec2 radial=normalize(p.xz);
        float facing=abs(dot(radial,normalize(cameraPosition-p).xz));
        float rim=1.-smoothstep(.05,.84,facing);
        float angle=atan(radial.y,radial.x)-phase;
        float streak=.72+.28*cos(20.*angle+sin(4.*angle+h*4.));
        float rimLight=.043+.15*rim+.19*pow(h,4.);
        float edge=smoothstep(0.,.05,h)*(1.-smoothstep(.97,1.,h));
        gl_FragColor=vec4(1.,.974,.93,density*rimLight*streak*edge);
      }`
  });
  const mantle=addMesh(new THREE.CylinderGeometry(.085,floorRadius,apexY-lensHeight,100,1,true),mist);
  mantle.position.y=(lensHeight+apexY)/2;
  mantle.renderOrder=2;

  // A soft projected footprint at each top beam's real floor intersection.
  const poolMat=new THREE.ShaderMaterial({
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`varying vec2 w; varying float power;
      void main(){w=uv;power=instanceColor.r;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 w;varying float power;
      void main(){float r=dot(w*2.-1.,w*2.-1.);float pool=(exp(-r*5.)+.26*exp(-r*20.))*(1.-smoothstep(.83,1.,r));gl_FragColor=vec4(.76,.83,1.,pool*power);}`
  });
  const pools=batch(new THREE.PlaneGeometry(1,1),poolMat,count);
  pools.renderOrder=2;
  const poolQuat=new THREE.Quaternion().setFromAxisAngle(vec(1,0,0),-Math.PI/2);
  const active=new Map();
  // The four principal practicals illuminate the PBR subject. Remaining
  // practicals use optical shafts and footprints to keep the pass count flat.
  [2,9,count+2,count+9].forEach(i=>{
    const light=new THREE.SpotLight(i%2 ? 0xffefe4:0xd8e8ff,0,11,.18,.68,1.55);
    group.add(light,light.target); active.set(i,light);
  });
  const white=new THREE.Color();
  const pivot=vec(), aim=vec(), dir=vec(), origin=vec(), tip=vec(), pos=vec();
  const update=(time,focus,settings={},view='stage')=>{
    const beamPower=settings.beamPower??1;
    const opticalGain=view==='mask'?.10:view==='fixture'?.24:1;
    const orbit=time*.085*(settings.ringSpeed??1);
    const floorOrbit=-.051*time*(settings.floorSpeed??1)+.16;
    mist.uniforms.density.value=THREE.MathUtils.smoothstep(focus,.72,1)*beamPower*(settings.haze??1)*opticalGain;
    mist.uniforms.phase.value=floorOrbit;
    mist.uniforms.irisDelta.value=(settings.aperture??.085)-.085;
    shafts.material.uniforms.diameter.value=settings.beamWidth??1;
    floorUniforms.orbit.value=floorOrbit;
    floorUniforms.cue.value=focus;
    floorUniforms.strength.value=beamPower;
    updateDisco(time,focus,settings,view);
    gantry.turntable.rotation.y=-orbit;
    for(let i=0;i<N;i++){
      const floor=i>=count, k=i%count;
      const a=k*TAU/count+(floor ? floorOrbit:orbit);
      const ca=Math.cos(a),sa=Math.sin(a),r=floor?floorRadius:ringRadius;
      const mount=floor?.002:ceiling-.057, sign=floor?1:-1;
      pivot.set(r*ca,mount+sign*fixtures.pivotHeight,r*sa);
      // In the opening, alternating beams split and cross from the crown.
      // On the last cue all floor heads sight the same iris just below the
      // flown ring. They orbit continuously while the cone stays on axis.
      const opening=a+(k%2?1:-1)*(.7+.24*Math.sin(time*.32+k*.67));
      const openingR=floor?3.9:2.01;
      const fRadius=floor?(settings.aperture??.085):.35;
      aim.set((1-focus)*openingR*Math.cos(opening)+focus*fRadius*ca,
        floor?4.7+(ceiling-.30-4.7)*focus:.06+(2.25-.06)*focus,
        (1-focus)*openingR*Math.sin(opening)+focus*fRadius*sa);
      dir.subVectors(aim,pivot).normalize();
      origin.copy(pivot).addScaledVector(dir,fixtures.lensExit);
      // Beam vectors extend below and behind the subject and stay aligned
      // through pan, tilt and the independent orbital motion of each ring.
      const toFloor=(.008-origin.y)/dir.y;
      const openLength=floor?6.2:Math.max(.1,toFloor);
      const length=openLength*(1-focus)+(origin.distanceTo(aim)+.12)*focus;
      tip.copy(origin).addScaledVector(dir,length);
      starts.setXYZ(i,origin.x,origin.y,origin.z); ends.setXYZ(i,tip.x,tip.y,tip.z);
      const wave=.83+.17*Math.cos(2*a+time*.27);
      const brightness=beamPower*wave*(floor?.012+focus*1.02:.36*(1-focus)+.012);
      // Retain the photographed cone's rim while keeping the front-centre
      // shafts transmissive enough for the face inside to read.
      const front=floor?1-.88*focus*Math.max(sa,0)**2:1;
      powers.setX(i,brightness*front*opticalGain);
      fixtures.place(i,floor,a,mount,pivot,dir,brightness);
      if(!floor){
        pos.copy(origin).addScaledVector(dir,toFloor);
        setPart(pools,k,pos,poolQuat,.72,.82/Math.max(.36,Math.abs(dir.y)),1);
        white.setRGB(brightness*(.48-.23*focus),1,1); pools.setColorAt(k,white);
      }
      const light=active.get(i);
      if(light){
        light.position.copy(origin); light.target.position.copy(aim);
        light.angle=floor?.065:.105;
        light.intensity=floor?brightness*40:beamPower*(6+focus*8);
      }
    }
    starts.needsUpdate=ends.needsUpdate=powers.needsUpdate=true;
    fixtures.flush();
    pools.instanceMatrix.needsUpdate=pools.instanceColor.needsUpdate=true;
  };
  update(0,0);
  update.fixtureAnchor=fixtures.anchor;
  return update;
}
