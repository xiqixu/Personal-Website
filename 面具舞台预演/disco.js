import {inwardFaces} from './assets/reflective-plates.js';
import {interiorLight} from './assets/interior-light.js';

function plateGeometry(THREE) {
  const bytes = Uint8Array.from(atob(inwardFaces), char => char.charCodeAt(0));
  const coordinates = new Int16Array(bytes.buffer);
  const faceCount = coordinates.length / 12;
  const index = new Uint16Array(faceCount * 6);
  const uvs = new Uint8Array(faceCount * 8);
  const tilt = new Int8Array(faceCount * 8);
  for (let i = 0; i < faceCount; i++) {
    const a = i * 4;
    index.set([a,a+1,a+2,a,a+2,a+3],i*6);
    uvs.set([0,0,255,0,255,255,0,255],i*8);
    // The silver backing can sit at a slightly different angle within each
    // glass plate. Anchor that optical offset to its original FBX position.
    let seed = Math.imul(coordinates[i*12],73856093)
      ^ Math.imul(coordinates[i*12+1],19349663) ^ Math.imul(coordinates[i*12+2],83492791);
    seed ^= seed >>> 16;
    const dx = (seed & 255)-128, dy = ((seed >>> 8)&255)-128;
    tilt.set([dx,dy,dx,dy,dx,dy,dx,dy],i*8);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(coordinates,3,true));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs,2,true));
  geometry.setAttribute('silverTilt',new THREE.BufferAttribute(tilt,2,true));
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createDiscoInterior(THREE, parent) {
  const rgb = Uint8Array.from(atob(interiorLight),c => c.charCodeAt(0));
  const pixels = new Uint8Array(256*128*4);
  for (let i=0; i<256*128; i++) {
    pixels[i*4] = rgb[i*3];
    pixels[i*4+1] = rgb[i*3+1];
    pixels[i*4+2] = rgb[i*3+2];
    pixels[i*4+3] = 255;
  }
  const probe = new THREE.DataTexture(pixels,256,128);
  probe.magFilter = probe.minFilter = THREE.LinearFilter;
  probe.wrapS = THREE.RepeatWrapping;
  probe.needsUpdate = true;
  const uniforms = {cue:{value:0}, saturation:{value:.17}, exposure:{value:1},
    stageView:{value:0}, probe:{value:probe}};
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite:false, side:THREE.FrontSide,
    vertexShader:`
      attribute vec2 silverTilt;
      varying vec3 vWorld, vNormal;
      varying vec2 faceUv, opticalOffset;
      varying float floorFade;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix)*normal);
        faceUv = uv;
        opticalOffset = silverTilt;
        vec4 eye=viewMatrix*world;
        gl_Position = projectionMatrix*eye;
        // The mirror-room plate has its own wide field of view. The portrait
        // camera can dolly close to jewellery without flattening the dome.
        float lens=1.37/projectionMatrix[1][1];
        gl_Position.xy *= lens;
        // Recover the ray in the foreground camera; fade the room into the
        // same black finish where it meets the back edge of the 50-unit deck.
        vec3 ray=vec3(eye.xy*lens,eye.z)*mat3(viewMatrix);
        float atBack=cameraPosition.y+ray.y*(-25.-cameraPosition.z)/min(-.0001,ray.z);
        floorFade=smoothstep(-.06,3.4,atBack);
        gl_Position.z = gl_Position.w*.99999;
      }`,
    fragmentShader:`
      varying vec3 vWorld, vNormal;
      varying vec2 faceUv, opticalOffset;
      varying float floorFade;
      uniform float saturation, exposure, cue, stageView;
      uniform sampler2D probe;
      float softPanel(vec2 q, vec2 size, float feather) {
        vec2 edge = abs(q) - size;
        return 1.-smoothstep(-feather,feather,max(edge.x,edge.y));
      }
      void main() {
        vec3 n = normalize(vNormal);
        vec3 r = reflect(normalize(vWorld-cameraPosition),n);
        float azimuth = atan(r.x,r.z)+.054*opticalOffset.x;
        float elevation = asin(clamp(r.y,-1.,1.))+.042*opticalOffset.y;
        float side = abs(azimuth);
        // A photographic HDR window bank is mirrored on either side of the
        // stage. Reflect the fixed lighting in each individual FBX plate.
        vec2 uv=vec2(.308+side*.36+.018*elevation,.49+.41*elevation);
        vec3 hdr=4.*pow(texture2D(probe,uv).rgb,vec3(1./.38));
        float sky=1.-smoothstep(-.60,.34,elevation);
        vec3 light=mix(vec3(.019,.021,.029),vec3(.069,.113,.19),sky);
        light+=hdr*mix(vec3(.103,.133,.20),vec3(.167,.127,.107),smoothstep(-.45,.65,azimuth));
        float louvres=.15+.85*smoothstep(.20,.80,abs(sin(21.*elevation+2.*side)));
        float bank=softPanel(vec2(side-.57-.16*elevation,elevation-.12),vec2(.17,.25),.10);
        float edgeLight=softPanel(vec2(side-.52+.32*elevation,elevation-.03),vec2(.029,.57),.028);
        light+=bank*(.37+.63*louvres)*vec3(.18,.20,.23)+edgeLight*vec3(.17,.18,.19);
        // Use the quad boundary for the bevel. All gaps and tile contours
        // beyond it are empty space between separate quads in the source FBX.
        vec2 edge=min(faceUv,1.-faceUv);
        float shoulder=smoothstep(.004,.030,min(edge.x,edge.y));
        float horizonFade=mix(.14,1.,smoothstep(-7.,.35,vWorld.y));
        light *= mix(.72,1.,shoulder)*exposure*mix(.78,1.,cue)*horizonFade;
        light=mix(light,mix(vec3(.003,.0035,.004),light*.53,floorFade),stageView);
        float luminance=dot(light,vec3(.2126,.7152,.0722));
        gl_FragColor=vec4(mix(vec3(luminance),light,saturation),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const room = new THREE.Mesh(plateGeometry(THREE),material);
  room.name = 'DiscoBall.fbx · Reflective_Plates / inner faces';
  room.layers.enable(1);
  room.renderOrder = -10;
  room.frustumCulled = false;
  room.scale.setScalar(30);
  room.position.set(0,3,7);
  // Tip the actual latitude rings overhead; rotate around their local pole.
  room.rotation.order = 'XYZ';
  room.rotation.x = -.46;
  parent.add(room);
  return (time,focus,settings={},view='interior') => {
    room.rotation.y = .27 + time*.157*(settings.wallSpeed ?? 1);
    uniforms.cue.value = focus;
    uniforms.stageView.value = view==='interior' ? 0 : 1;
    uniforms.saturation.value = settings.wallSaturation ?? .17;
    uniforms.exposure.value = settings.wallExposure ?? 1;
  };
}
