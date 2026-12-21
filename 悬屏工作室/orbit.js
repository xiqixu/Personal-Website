import * as THREE from 'three';
import {lighting,transport,rigLights,diffuserBloom} from './photography.js?v=projection1';

// Studio A. Six Cycles light maps on the actual room envelope, plus the
// ceiling structure, gantry, lamps, cables and stands as instanced geometry.
const half=Math.PI/2, height=6.02;
const surfaceVertex=`
  varying vec2 t;
  varying vec3 world;
  void main(){
    t=uv;
    vec4 v=modelMatrix*vec4(position,1.);
    world=v.xyz;
    gl_Position=projectionMatrix*viewMatrix*v;
  }
`;
const wallFragment=`
  varying vec2 t;
  uniform sampler2D plate;
  ${transport}
  void main(){
    gl_FragColor=vec4(expose(texture2D(plate,t).rgb,t,.96),1.);
    #include <colorspace_fragment>
  }
`;
const floorFragment=`
  ${transport}
  varying vec2 t;
  varying vec3 world;
  uniform sampler2D stone;
  uniform sampler2D silk;
  void main(){
    vec3 V=normalize(cameraPosition-world);
    vec3 R=reflect(-V,vec3(0.,1.,0.));
    vec3 P=world+R*((-6.-world.x)/min(R.x,-.001));
    vec2 windowUV=vec2(.5-P.z/14., P.y/6.02);
    float span=(1.-smoothstep(.24,.46,abs(windowUV.x-.5)))*
               (1.-smoothstep(.18,.59,abs(windowUV.y-.53)));
    vec3 base=texture2D(stone,t).rgb;
    vec3 sky=textureLod(silk,windowUV,6.6).rgb;
    float grazing=pow(1.-abs(V.y),3.);
    vec3 sheen=sky*span*(.04+.24*grazing)*smoothstep(.02,.36,-R.x);
    vec3 c=base*(1.07+.52*grazing)+sheen*smoothstep(.025,.19,base.g);
    gl_FragColor=vec4(expose(c,t,.77),1.);
    #include <colorspace_fragment>
  }
`;

// Tileable, linear noise. Use independent channels for the cast surface,
// the fine aggregate and sparse air pockets. Mips filter it in distant bays.
function aggregate(){
  let seed=93633;
  const data=new Uint8Array(512*512*4);
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const tex=new THREE.DataTexture(data,512,512);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

// The material index is constant across a triangle. Preserve split normals
// at the hard edges of machined parts and use a shared local reflection probe.
function rigShader(header,probe,gain,mill,lights){
  const colors=[],optics=[],sources=[];
  for(const m of header.materials){
    colors.push(...m.color);
    const id=parseInt(m.name,10);
    // Powder coat, pressed fittings, truss chords and the silver rack stock.
    const stock={1:.4,4:.56,5:.56,6:.38,7:.32,8:.27,9:.32,35:.29,41:.24}[id]||0;
    const lamp=id===64 ? Number(m.name.slice(-2)) : 0;
    optics.push(m.roughness,m.metallic,stock,lamp);
    sources.push(...m.emissive);
  }
  return new THREE.ShaderMaterial({
    uniforms:{
      base:{value:new Float32Array(colors)}, optics:{value:new Float32Array(optics)},
      emission:{value:new Float32Array(sources)}, probe:{value:probe}, gain:{value:gain},
      grit:{value:aggregate()},mill:{value:mill},...lights.uniforms,
      sockets:{value:Array.from({length:5},()=>new THREE.Matrix4())}
    },
    defines:{COUNT:header.materials.length, UNPACK:(32767/header.scale).toFixed(8),
      ENAMEL:header.materials.findIndex(m=>m.name.startsWith('65 ')),
      CONCRETE:header.materials.findIndex(m=>m.name.startsWith('61 '))},
    vertexShader:`
      attribute float finish;
      attribute vec2 diffusion;
      attribute vec2 flex;
      uniform mat4 sockets[5];
      varying vec2 cloth;
      varying vec3 world, axis;
      flat varying int paint;
      void main(){
        vec4 v=instanceMatrix*vec4(position*UNPACK,1.);
        world=v.xyz;
        mat3 m=mat3(instanceMatrix);
        axis=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        if(flex.y>0.){
          mat4 motion=sockets[int(flex.x)];
          v=mix(v,motion*v,flex.y);
          world=v.xyz;
          axis=normalize(mix(axis,mat3(motion)*axis,flex.y));
        }
        paint=int(finish+.5);
        cloth=diffusion;
        gl_Position=projectionMatrix*viewMatrix*v;
      }
    `,
    fragmentShader:`
      uniform vec3 base[COUNT],emission[COUNT];
      uniform vec4 optics[COUNT];
      uniform sampler2D mill;
      ${rigLights}
      uniform sampler2D probe, grit;
      uniform float gain;
      varying vec2 cloth;
      varying vec3 world,axis;
      flat varying int paint;
      vec3 environment(vec3 R, float lod) {
        vec2 uv=vec2(.5+atan(R.z,R.x)/6.2831853,.5+asin(clamp(R.y,-1.,1.))/3.1415926);
        return textureLod(probe,uv,lod).rgb*gain;
      }
      float nearRail(float axis){
        return min(abs(axis),min(abs(abs(axis)-3.6),abs(abs(axis)-5.83)));
      }
      float nearCross(float axis){
        return min(min(abs(axis-5.62),abs(axis-1.68)),min(abs(axis+2.47),abs(axis+6.24)));
      }
      vec3 castFinish(vec3 n,vec3 v){
        // Local metre coordinates keep the pores fixed as the eye moves.
        bool mainBeam=nearRail(world.x)<.163;
        vec3 along=mainBeam?vec3(0,0,1):vec3(1,0,0);
        if(abs(dot(n,along))>.96)along=vec3(0,1,0);
        vec3 across=normalize(cross(n,along));
        vec2 p=vec2(dot(along,world),dot(across,world));
        float cloud=texture2D(grit,p*vec2(.0047,.008)).r-.5;
        float stain=texture2D(grit,p*vec2(.023,.051)).g-.5;
        float form=texture2D(grit,p*vec2(.022,.37)).a-.5;
        vec4 grain=texture2D(grit,p*.25);
        vec4 fine=texture2D(grit,p*.64);
        float pores=smoothstep(.76,.96,grain.b);
        float variation=.21*cloud+.19*stain+.09*form+.25*(grain.g-.5)+.24*(fine.a-.5)-.37*pores;
        float mark=abs(fract((p.x+.19)/2.4)-.5)*2.4;
        variation-=.15*(1.-smoothstep(.001,.005+fwidth(p.x),mark));
        // Broken normal and broad low-energy reflection of unfinished concrete.
        vec2 bump=(grain.rg-.5)*.20+(fine.gb-.5)*.16;
        vec3 N=normalize(n+along*bump.x+across*bump.y);
        float key=max(0.,dot(N,normalize(vec3(-6.,3.45,0.)-world)));
        vec3 diffuse=vec3(.367+.117*N.y)+vec3(.382,.402,.428)*key;
        float wall=min(6.-abs(world.x),7.-abs(world.z));
        float ceiling=6.02-world.y;
        float joint=mainBeam?nearCross(world.z)-.111:nearRail(world.x)-.146;
        float shade=(.57+.43*smoothstep(0.,.19,wall))*(.58+.42*smoothstep(.017,.23,ceiling));
        shade*=1.-.26*(1.-smoothstep(.0,.15,max(joint,0.)))*smoothstep(5.64,5.77,world.y);
        vec3 reflection=environment(reflect(-v,N),7.1)*(.012+.009*stain);
        return (base[paint]*diffuse*(1.+variation)+reflection)*shade;
      }
      // Tangent slopes are stored in RG. Project each pair into the
      // tangent plane so the finish wraps continuously around tube bends.
      void rolledMetal(inout vec3 N,inout float rough,inout vec3 albedo,float wear){
        vec3 at=world/.59;
        vec3 w=N*N; w*=w; w/=dot(w,vec3(1.));
        vec3 x=texture2D(mill,at.yz).rgb-.5;
        vec3 y=texture2D(mill,at.zx).rgb-.5;
        vec3 z=texture2D(mill,at.xy).rgb-.5;
        vec3 relief=vec3(0.,x.rg)*w.x+vec3(y.g,0.,y.r)*w.y+vec3(z.rg,0.)*w.z;
        float oxide=dot(vec3(x.b,y.b,z.b),w);
        float bloom=dot(vec3(texture2D(mill,at.yz*.38).b,
                            texture2D(mill,at.zx*.38).b,
                            texture2D(mill,at.xy*.38).b),w)-.48;
        float grain=wear*(.41*oxide+.25*bloom);
        N=normalize(N+wear*.285*(relief-N*dot(relief,N)));
        rough=clamp(rough+.105+.102*wear+grain,.36,.83);
        albedo*=1.-grain*.75;
      }
      void main(){
        vec3 N=normalize(axis);
        vec3 V=normalize(cameraPosition-world);
        float rough=optics[paint].x;
        float metal=optics[paint].y;
        vec3 albedo=base[paint];
        bool stock=optics[paint].z>0.;
        if(stock)rolledMetal(N,rough,albedo,optics[paint].z);
        vec3 R=reflect(-V,N);
        float windowLight=max(0.,dot(N,normalize(vec3(-6.,3.45,0.)-world)));
        float skylight=.5+.5*N.y;
        float ao=mix(.52,1.,smoothstep(.0,.2,world.y))*(1.-.21*smoothstep(5.3,6.,world.y));
        vec3 diffuse=vec3(.136+.225*skylight)+vec3(.53,.55,.58)*windowLight;
        float edge=pow(1.-clamp(dot(N,V),0.,1.),5.);
        vec3 f0=mix(vec3(.033),albedo,metal);
        // Satin stock has a broad reflection lobe even where the finish is worn.
        vec3 fresnel=f0+(1.-f0)*edge*(1.-rough)*(stock?.34:.49);
        vec3 spec=environment(R,(stock?.88:.45)+rough*10.)*fresnel*(1.-.53*rough);
        if(stock)spec/=1.+.52*spec;
        vec3 color=ao*(diffuse*albedo*(1.-metal)+spec)+emission[paint];
        if(paint==CONCRETE) color=castFinish(N,V);
        if(paint==ENAMEL){
          // Contact under the pressed return and along the two water headers.
          float relief=smoothstep(-5.875,-5.808,world.x);
          color*=.58+.42*relief;
        }
        color+=fixtureLight(world,N,R,albedo*(1.-metal),f0,rough,stock);
        int source=int(optics[paint].w);
        if(source>0){
          float border=max(abs(cloth.x),abs(cloth.y));
          float seam=smoothstep(.83,1.,border);
          float fibres=texture2D(grit,cloth*.34).b-.5;
          float light=.87-.18*dot(cloth,cloth)-.23*seam+.09*fibres;
          float drive=levels[source-1];
          float incidence=abs(dot(N,V));
          vec3 clothLight=(color*.64+vec3(.155))*light;
          if(lampHeight[source-1]<.2)clothLight*=.18;
          color=clothLight+drive*vec3(5.2,5.,4.7)*light*(.65+.35*incidence);
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

async function loadRig(src){
  const response=await fetch(src);
  if(!response.ok) throw new Error('Studio geometry failed to load');
  const bytes=await response.arrayBuffer();
  // Some servers already decompress .gz via Content-Encoding.
  const raw=new Uint8Array(bytes,0,2);
  const buffer=(raw[0]===31 && raw[1]===139)
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : bytes;
  const len=new DataView(buffer).getUint32(0,true);
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,len)));
  return {header,offset:4+len,buffer};
}

export async function studioSet(view,texture,url){
  const resource=id=>'orbit/'+id+(location.protocol==='file:'?'':'?v=orbit5');
  const faces=['back','window','east','front','ceiling','floor-'+view.name];
  const [rig,mill,maps,bakes]=await Promise.all([
    loadRig(url(resource(view.name+'.bin.gz'))),
    texture(resource('mill.png')),
    Promise.all(faces.map(id=>texture(resource(id+'.webp')))),
    Promise.all(faces.map(id=>{
      const name=view.name==='narrow' && !id.startsWith('floor') ? id+'-narrow' : id;
      return Promise.all([0,1].map(bank=>texture(resource('light-'+bank+'-'+name+'.png'))));
    }))
  ]);
  mill.colorSpace=THREE.NoColorSpace;
  mill.wrapS=mill.wrapT=THREE.RepeatWrapping;
  const [back,west,east,front,ceiling,floor]=maps;
  return function attach(scene,probe){
    const group=new THREE.Group();
    scene.add(group);
    const lights=lighting(rig.header.fixtures);
    function illumination(map){
      const [a,b]=bakes[maps.indexOf(map)];
      return {levels:lights.uniforms.levels,bankA:{value:a},bankB:{value:b}};
    }
    function surface(map,w,h,x,y,z,rx,ry,material){
      const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material ||
          new THREE.ShaderMaterial({toneMapped:false,vertexShader:surfaceVertex,fragmentShader:wallFragment,
            uniforms:{plate:{value:map},...illumination(map)}}));
      plane.position.set(x,y,z);
      plane.rotation.set(rx,ry,0);
      group.add(plane);
      return plane;
    }
    surface(back,12,height,0,height/2,-7,0,0);
    surface(west,14,height,-6,height/2,0,0,half);
    surface(east,14,height,6,height/2,0,0,-half);
    surface(front,12,height,0,height/2,7,0,Math.PI);
    // Corner piers project 430 mm beyond the back wall. Wrap their
    // baked faces around the returns so the feet cover the contact masks.
    for(const sign of [-1,1]){
      const face=surface(back,.515,height,5.7425*sign,height/2,-6.57,0,0);
      const side=surface(back,.43,height,5.485*sign,height/2,-6.785,0,-sign*half);
      for(const [plane,center,w] of [[face,5.7,.412],[side,5.407,.107]]){
        const uv=plane.geometry.attributes.uv;
        for(let i=0;i<uv.count;i++)uv.setX(i,.5+(sign*center+(uv.getX(i)-.5)*w)/12);
      }
    }
    surface(ceiling,12,14,0,height,0,half,0);
    surface(floor,12,14,0,0,0,-half,0,new THREE.ShaderMaterial({
      uniforms:{stone:{value:floor},silk:{value:west},...illumination(floor)},
      vertexShader:surfaceVertex,fragmentShader:floorFragment,toneMapped:false
    }));

    const {header,buffer,offset}=rig;
    const shader=rigShader(header,probe,view.probeGain,mill,lights);
    diffuserBloom(lights,group);
    shader.defaultAttributeValues.diffusion=[0,0];
    shader.defaultAttributeValues.flex=[0,0];
    const feet=[];
    const looms=new Map();
    for(const data of header.meshes){
      const geo=new THREE.BufferGeometry(),n=data.vertexCount;
      const xyz=new Int16Array(buffer,offset+data.position,3*n);
      geo.setAttribute('position',new THREE.BufferAttribute(xyz,3,true));
      geo.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(buffer,offset+data.normal,3*n),3,true));
      const finishes=new Uint8Array(buffer,offset+data.material,n);
      geo.setAttribute('finish',new THREE.BufferAttribute(finishes,1));
      if(data.name.startsWith('Patched loom • ')){
        looms.set(data.name.split(' • ')[1],{geo,xyz,matrix:new THREE.Matrix4().set(...data.instances[0])});
      }
      if(data.name.startsWith('Photo ')){
        // Fit the diffusion cloth in local coordinates before the stand's pan.
        const fabric=header.materials.findIndex(m=>m.name==='64  Diffusion • '+data.name.slice(6,8));
        const bounds=new THREE.Box3(),point=new THREE.Vector3(),uvs=new Float32Array(2*n);
        for(let i=0;i<n;i++)if(finishes[i]===fabric) bounds.expandByPoint(point.fromArray(xyz,3*i));
        for(let i=0;i<n;i++)if(finishes[i]===fabric){
          bounds.getParameter(point.fromArray(xyz,3*i),point);
          uvs[2*i]=2*point.x-1;
          uvs[2*i+1]=2*point.y-1;
        }
        geo.setAttribute('diffusion',new THREE.BufferAttribute(uvs,2));
      }
      const Index=data.indexBytes===2?Uint16Array:Uint32Array;
      geo.setIndex(new THREE.BufferAttribute(new Index(buffer,offset+data.index,data.indexCount),1));
      const obj=new THREE.InstancedMesh(geo,shader,data.instances.length);
      obj.name=data.name;
      data.instances.forEach((m,i)=>obj.setMatrixAt(i,new THREE.Matrix4().set(...m)));
      if(data.name.startsWith('Table ')){
        // Footprint corners from the support pads, excluding leads on the slab.
        const bounds=new THREE.Box3(),point=new THREE.Vector3();
        for(let v=0;v<xyz.length;v+=3){
          if(xyz[v+1]<=.001*header.scale)bounds.expandByPoint(point.fromArray(xyz,v).divideScalar(header.scale));
        }
        const matrix=new THREE.Matrix4().set(...data.instances[0]);
        if(!bounds.isEmpty()){
          for(const x of [bounds.min.x,bounds.max.x])for(const z of [bounds.min.z,bounds.max.z]){
            feet.push(new THREE.Vector3(x,0,z).applyMatrix4(matrix));
          }
        }
      }
      // Position is unpacked in the shader, so Three's default bounds in
      // normalized integer space would reject the ceiling at oblique angles.
      obj.frustumCulled=false;
      group.add(obj);
    }
    // Skin just the short service loops. The three strain-relief sleeves
    // move with the display while the section in the cable clips stays put.
    function bindCable(id,rest){
      const loom=looms.get(id);
      if(!loom)return;
      const {geo,xyz,matrix}=loom;
      const index=view.monitors.findIndex(m=>m.id===id);
      const inverse=rest.clone().invert();
      const local=inverse.clone().multiply(matrix);
      const point=new THREE.Vector3(),weights=new Float32Array(xyz.length/3*2);
      for(let i=0;i<xyz.length/3;i++){
        point.fromArray(xyz,3*i).divideScalar(header.scale).applyMatrix4(local);
        const reach=Math.hypot(Math.max(0,Math.abs(point.x)-.055),point.y+.17,point.z);
        weights[i*2]=index;
        weights[i*2+1]=1-THREE.MathUtils.smoothstep(reach,.039,.245);
      }
      geo.setAttribute('flex',new THREE.BufferAttribute(weights,2));
      return pose=>shader.uniforms.sockets.value[index].multiplyMatrices(pose,inverse);
    }
    function dispose(){
      for(const obj of group.children){
        obj.geometry.dispose();
        if(obj.isInstancedMesh) obj.dispose();
        else obj.material.dispose();
      }
      shader.uniforms.grit.value.dispose();
      shader.dispose();
      for(const tex of [mill,...maps,...bakes.flat()]) tex.dispose();
      group.removeFromParent();
    }
    return {headings:header.headings,feet,bindCable,lights,dispose};
  };
}
