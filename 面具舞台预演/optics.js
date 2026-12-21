import * as THREE from './vendor/three.module.min.js';

// A small glow confined to the lens and metal highlights. Quarter-resolution
// separable filtering keeps the dark space between neighbouring shafts legible.
export function createOptics(renderer, scene, camera) {
  const opts = {type:THREE.HalfFloatType, depthBuffer:false};
  const source = new THREE.WebGLRenderTarget(1,1,{...opts, depthBuffer:true});
  source.samples = Math.min(renderer.capabilities.maxSamples, 2);
  const horizontal = new THREE.WebGLRenderTarget(1,1,opts);
  const vertical = new THREE.WebGLRenderTarget(1,1,opts);
  const screen = new THREE.Scene(), lens = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const vertexShader = 'varying vec2 pos;void main(){pos=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const blur = new THREE.ShaderMaterial({
    vertexShader, depthTest:false,depthWrite:false,
    uniforms:{image:{value:null}, delta:{value:new THREE.Vector2()},extract:{value:1}},
    fragmentShader:`
      varying vec2 pos; uniform sampler2D image; uniform vec2 delta; uniform float extract;
      vec3 tap(float off){
        vec3 rgb=texture2D(image,pos+delta*off).rgb;
        float lum=dot(rgb,vec3(.2126,.7152,.0722));
        return rgb*mix(1.,smoothstep(.48,1.8,lum),extract);
      }
      void main(){gl_FragColor=vec4(.28*tap(0.)+.23*(tap(-1.5)+tap(1.5))+.13*(tap(-3.5)+tap(3.5)),1.);}
    `
  });
  const composite = new THREE.ShaderMaterial({
    vertexShader,depthTest:false,depthWrite:false,
    uniforms:{image:{value:source.texture},glow:{value:vertical.texture},strength:{value:.07}},
    fragmentShader:`
      varying vec2 pos; uniform sampler2D image,glow; uniform float strength;
      void main(){
        vec3 rgb=texture2D(image,pos).rgb+strength*min(texture2D(glow,pos).rgb,vec3(8.));
        rgb*=1.-.11*dot(pos-.5,pos-.5);
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
        gl_FragColor.rgb+=grain*.012;
      }
    `
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),blur); screen.add(quad);
  return function render(strength=.07) {
    composite.uniforms.strength.value=strength;
    const gl = renderer.getContext(), w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    if (source.width!==w || source.height!==h) {
      source.setSize(w,h);
      horizontal.setSize(Math.max(1,w>>2),Math.max(1,h>>2));
      vertical.setSize(horizontal.width,horizontal.height);
    }
    renderer.setRenderTarget(source); renderer.render(scene,camera);
    quad.material=blur;
    blur.uniforms.image.value=source.texture; blur.uniforms.extract.value=1;
    blur.uniforms.delta.value.set(1.5/horizontal.width,0);
    renderer.setRenderTarget(horizontal); renderer.render(screen,lens);
    blur.uniforms.image.value=horizontal.texture; blur.uniforms.extract.value=0;
    blur.uniforms.delta.value.set(0,1.5/vertical.height);
    renderer.setRenderTarget(vertical); renderer.render(screen,lens);
    quad.material=composite;
    renderer.setRenderTarget(null); renderer.render(screen,lens);
  };
}
