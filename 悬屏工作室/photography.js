import * as THREE from 'three';

// Blender bakes two RGB passes per surface. Each colour channel is one
// scalar irradiance field, including cast shadows and interreflection.
export const transport=`
  uniform sampler2D bankA,bankB;
  uniform float levels[6];
  vec3 expose(vec3 base,vec2 at,float response){
    vec3 a=texture2D(bankA,at).rgb;
    vec3 b=texture2D(bankB,at).rgb;
    float intensity=dot(a,vec3(levels[0],levels[1],levels[2]))
                   +dot(b,vec3(levels[3],levels[4],levels[5]));
    // Shoulder the six overlapping contributions into the daylight plate.
    vec3 reflectivity=clamp(base*2.7,0.,1.);
    vec3 warmth=vec3(1.035,1.,.948);
    return base+max(vec3(0.),1.-base)*reflectivity*(1.-exp(-response*intensity*warmth));
  }
`;

// The six photometric origins, axes and apertures also drive moving
// highlights. No light is fixed to the camera or to a 2D mouse position.
export const lampUniforms=`
  uniform float levels[6];
  uniform vec3 lampPos[6];
  uniform vec4 lampAxis[6],lampRight[6];
  uniform float lampHeight[6];
`;
export const glassGlints=`
  ${lampUniforms}
  vec3 lightReflection(vec3 start,vec3 ray){
    vec3 sum=vec3(0.);
    for(int i=0;i<6;i++){
      if(levels[i]<=0.)continue;
      vec3 axis=lampAxis[i].xyz, right=lampRight[i].xyz;
      float incidence=-dot(ray,axis);
      if(incidence<=.05)continue;
      vec3 d=lampPos[i]-start;
      float depth=-dot(d,axis)/incidence;
      if(depth<=0.)continue;
      vec3 q=ray*depth-d;
      vec2 uv=vec2(dot(q,right),dot(q,cross(right,axis)));
      vec2 halfSize=vec2(lampRight[i].w,lampHeight[i])*.5;
      float blur=.014+depth*.006;
      vec2 box=abs(uv)-halfSize;
      float border=lampHeight[i]<.2?length(uv)-halfSize.y:max(box.x,box.y);
      float light=1.-smoothstep(-blur,blur,border);
      sum+=levels[i]*incidence*(light*3.45+.19*exp(-max(0.,border)/(.065+blur)))
             *vec3(1.,.976,.942);
    }
    return sum;
  }
`;
export const rigLights=`
  ${lampUniforms}
  vec3 fixtureLight(vec3 world,vec3 N,vec3 R,vec3 matte,vec3 f0,float rough,bool stock){
    vec3 light=vec3(0.);
    for(int i=0;i<6;i++){
      if(levels[i]<=0.)continue;
      vec3 L=lampPos[i]-world;
      float d2=max(.001,dot(L,L));
      L*=inversesqrt(d2);
      float falloff=dot(-L,lampAxis[i].xyz);
      float cone=lampAxis[i].w;
      bool spot=lampHeight[i]<.2;
      float spread=smoothstep(cone,mix(cone,1.,spot?.44:.85),falloff);
      float attenuation=levels[i]*spread*(spot?35.:19.)/(6.+d2);
      float cosine=max(0.,dot(N,L));
      float spec=pow(max(0.,dot(R,L)),mix(stock?48.:100.,6.,rough));
      light+=attenuation*cosine*(matte*.57+f0*(.064+spec*(stock?1.5:2.9)));
    }
    return light*vec3(1.03,1.,.96);
  }
`;

export function lighting(fixtures){
  const list=[...fixtures].sort((a,b)=>a.id-b.id);
  if(list.length!==6)throw new Error('Expected six Studio A lights');
  const values=new Float32Array(6);
  const from=a=>new THREE.Vector3().fromArray(a);
  const uniforms={
    levels:{value:values},
    lampPos:{value:list.map(f=>from(f.pos))},
    lampAxis:{value:list.map(f=>new THREE.Vector4(...f.axis,Math.cos(f.spread*Math.PI/360)))},
    lampRight:{value:list.map(f=>new THREE.Vector4(...f.right,f.width))},
    lampHeight:{value:new Float32Array(list.map(f=>f.height))}
  };
  // Use both the small rear heat sink and the diffusion rim. In a side
  // view the tapered softbox remains clickable without extending to the wall.
  const heads=list.map(f=>{
    const center=from(f.pos),axis=from(f.axis),right=from(f.right);
    const up=right.clone().cross(axis).normalize();
    const spot=f.kind==='spot',panel=f.kind==='key'||f.kind==='grid';
    const corners=[];
    function section(depth,w,h){
      for(const u of [-1,1])for(const v of [-1,1]){
        corners.push(center.clone().addScaledVector(right,u*w/2).addScaledVector(up,v*h/2)
          .addScaledVector(axis,depth));
      }
    }
    section(spot?.11:0,spot?.397:f.width+.058,spot?.392:f.height+.058);
    section(-f.depth-.105,panel?.68:.28,panel?.34:.24);
    return {id:f.id,kind:f.kind,center,axis,right,up,corners,width:f.width,height:f.height};
  });
  return {uniforms,heads,values};
}

// A small depth-tested optical spill just beyond the rim. Floor and wall
// illumination are entirely from Cycles, independent of this lens effect.
export function diffuserBloom(lights,group){
  for(const head of lights.heads){
    const {center,right,up,axis,width,height,id}=head;
    const w=width+.62,h=height+.62;
    const mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      toneMapped:false,side:THREE.FrontSide,
      uniforms:{
        levels:lights.uniforms.levels,normalToRoom:{value:axis},source:{value:center},
        aperture:{value:new THREE.Vector2(width*.5,height*.5)},fixture:{value:id}
      },
      vertexShader:`
        varying vec2 p;
        void main(){
          p=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:`
        varying vec2 p;
        uniform float levels[6];
        uniform vec3 normalToRoom,source;
        uniform vec2 aperture;
        uniform int fixture;
        void main(){
          vec2 q=abs(p)-aperture;
          float d=aperture.y<.1?length(p)-aperture.y:length(max(q,vec2(0.)));
          float halo=.21*exp(-max(0.,d)*23.)+.065*exp(-max(0.,d)*9.);
          float facing=max(0.,dot(normalToRoom,normalize(cameraPosition-source)));
          gl_FragColor=vec4(1.,.98,.94,halo*levels[fixture]*facing);
        }
      `
    });
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
    // Local face normal is -axis for the generated horizontal basis.
    plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right.clone().negate(),up,axis));
    plane.position.copy(center).addScaledVector(axis,head.kind==='spot'?.117:.006);
    plane.name='Lens diffusion '+(id+1);
    group.add(plane);
  }
}
