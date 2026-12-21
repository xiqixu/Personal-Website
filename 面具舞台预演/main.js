import * as THREE from './vendor/three.module.min.js';
import {createMask} from './mask.js';
import {createStage} from './stage.js';
import {createOptics} from './optics.js';
import {createTuning} from './tuning.js';

// Rectangular emitters give each square-cut stone an edge, a broad silver
// face and a dark reflection. Bake the environment once, before playback.
function studioEnvironment(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(.018,.020,.024);
  const n = 96, pixels = new Uint8Array(n*n*4);
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const u = (x+.5)/n, v = (y+.5)/n;
    const edge = Math.min(u,1-u,v,1-v);
    const feather = THREE.MathUtils.smoothstep(edge,0,.15);
    const louvre = .85+.15*Math.cos(8*Math.PI*v);
    const lum = 255*feather*louvre*(.22+.78*Math.sin(Math.PI*v)**.8)*(.6+.4*u);
    const k = (y*n+x)*4;
    pixels[k] = pixels[k+1] = pixels[k+2] = lum; pixels[k+3] = 255;
  }
  const softbox = new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
  softbox.magFilter = softbox.minFilter = THREE.LinearFilter;
  softbox.needsUpdate = true;
  function emitter(x, y, z, width, height, r, g, b) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({color: new THREE.Color(r, g, b), map:softbox, side: THREE.DoubleSide}));
    panel.position.set(x, y, z); panel.lookAt(0,0,0); room.add(panel);
  }
  emitter(-5,3,3, 2.8,7, 7.6,7.2,6.6);
  emitter(4,1,3, 1.2,6, 5.1,5.4,6.1);
  emitter(2,5,-3, 6,2, 6.4,6.5,6.6);
  emitter(-1,0,5, 2.9,1.1, 1.2,1.25,1.3);
  emitter(2,-2,-3, .55,4, 3.2,2.3,1.7);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room);
  pmrem.dispose();
  softbox.dispose();
  room.traverse(node => { node.geometry?.dispose(); node.material?.dispose(); });
  return target;
}

function start() {
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .96;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111416);
  scene.environment = studioEnvironment(renderer).texture;
  const camera = new THREE.PerspectiveCamera(37,1,.08,60);
  const updateStage = createStage(THREE, scene);
  const updateMask = createMask(THREE, scene);
  const settings = createTuning(() => window.stagePreview.refresh());
  const fill = new THREE.HemisphereLight(0xe0e6ed,0x26221f,.34);
  scene.add(fill);
  const key = new THREE.DirectionalLight(0xfff5e9,1.45);
  key.position.set(-3,5,4); scene.add(key);
  // Catch the edges of the blackened overhead steel from the fly gallery.
  // The short throw leaves the fabric and raised silver below in their own light.
  for (const x of [-3.6,3.6]) {
    const flyLight = new THREE.PointLight(0xe3e5e4,21,6,2);
    flyLight.position.set(x,7.6,-1.3);
    scene.add(flyLight);
  }
  const film = renderer.extensions.has('EXT_color_buffer_float') ? createOptics(renderer,scene,camera) : () => renderer.render(scene,camera);
  const maskEntry=document.getElementById('mask-entry');
  const maskCentre=new THREE.Vector3(),maskCrown=new THREE.Vector3();
  let lastWidth, lastHeight, dpr;
  function render(time, view) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!(width && height)) return;
    const pixelRatio = Math.min(devicePixelRatio, width < 820 ? 1.25 : 1.6);
    if (width !== lastWidth || height !== lastHeight || dpr !== pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width,height,false);
      lastWidth = width; lastHeight = height; dpr = pixelRatio;
    }
    const focus = THREE.MathUtils.smoothstep(time,1.65,7.65);
    camera.aspect = width/height;
    const narrow = THREE.MathUtils.clamp((1.05-camera.aspect)/.6,0,1);
    scene.environmentIntensity = .32 + .68*focus;
    key.intensity = .42+.62*focus;
    scene.environmentRotation.y = .22 + .13 * Math.sin(time*.17);
    updateStage(time,focus,settings,view);
    updateMask(time,focus,settings);
    camera.layers.set(0);
    camera.fov = 36 + narrow*7;
    camera.position.set(0,1.45,15.9-.12*focus);
    camera.lookAt(0,4.22,0);
    if (view==='mask') {
      camera.fov=30;
      camera.position.set(1.1,2.55,5.25+narrow*.55);
      camera.lookAt(0,2.32,0);
    } else if (view==='fixture') {
      const p=updateStage.fixtureAnchor.position;
      camera.fov=32+narrow*12;
      camera.position.set(p.x-.33,p.y+.64,p.z-1.07);
      camera.lookAt(p.x,p.y-.10,p.z);
    } else if (view==='rig') {
      camera.fov=45+narrow*12;
      camera.position.set(0,3.63,8.7+narrow*2.6);
      camera.lookAt(0,6.76,0);
    } else if (view==='interior') {
      camera.layers.set(1);
      camera.position.set(0,1.55,12.6);
      camera.lookAt(0,3.35,0);
    }
    camera.updateProjectionMatrix();
    if (view==='stage' || view==='mask') {
      camera.updateMatrixWorld();
      maskCentre.set(0,2.30,0).project(camera);
      maskCrown.set(0,3.43,0).project(camera);
      const maskHeight=(maskCrown.y-maskCentre.y)*height;
      maskEntry.style.left=(50+50*maskCentre.x)+'%';
      maskEntry.style.top=(50-50*maskCentre.y)+'%';
      maskEntry.style.height=maskHeight+'px';
      maskEntry.style.width=maskHeight*.62+'px';
    }
    film(settings.bloom);
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    window.stagePreview.fallback('The graphics context was interrupted. Reload to replay the stage.');
  });
  window.stagePreview.start(render);
}
try { start(); } catch (error) {
  console.error('Stage preview could not start',error);
  window.stagePreview.fallback('Stage still · Live lighting requires WebGL 2.');
}
