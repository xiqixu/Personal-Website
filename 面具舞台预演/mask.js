// A fitted fabric hood under individual stones. +Z is the front of the mask.
// The latitude curves tighten below the cheek and run back under the jaw.
const TAU = Math.PI * 2;

function surface(THREE, latitude, angle) {
  const y = Math.cos(latitude);
  const section = Math.sin(latitude);
  const front = Math.cos(angle);
  const profile = (center, radius) => Math.exp(-(((y - center) / radius) ** 2));
  const temple = 0.065 * profile(0.16, 0.13);
  const cheekbone = 0.039 * profile(-0.04, 0.12);
  const jaw = 0.18 * Math.max(0, -y) + 0.057 * profile(-0.65, 0.19);
  const skull = 0.745 + 0.044 * profile(0.58, 0.33);
  const x = (skull - temple + cheekbone - jaw) * section ** 0.8 * Math.sin(angle);
  // A flatter frontal plane distinguishes the hood from an elongated sphere.
  const curvature = front >= 0 ? front / (0.12 + 0.88 * front) ** 0.30 : front;
  let z = 0.63 * section * curvature - 0.055 + 0.15 * Math.max(0, -y);
  let rowArch = 0;
  if (front > 0) {
    const bump = (cx, cy, wx, wy) => Math.exp(-(((Math.abs(x) - cx) / wx) ** 2 + ((y - cy) / wy) ** 2));
    const brow = 0.120 * bump(0.29, 0.225, 0.235, 0.095);
    const eye = -0.180 * bump(0.295, 0.078, 0.175, 0.105);
    const bridge = 0.240 * bump(0, 0.012, 0.116, 0.24);
    const tip = 0.246 * bump(0, -0.137, 0.159, 0.095);
    const cheek = 0.129 * bump(0.39, -0.105, 0.17, 0.16) - 0.046 * bump(0.37, -0.37, 0.14, 0.15);
    const muzzle = 0.107 * bump(0, -0.38, 0.28, 0.13) - 0.078 * bump(0, -0.49, 0.23, 0.063);
    const chin = 0.185 * bump(0, -0.70, 0.32, 0.18);
    z += (brow + eye + bridge + tip + cheek + muzzle + chin) * front ** 1.35;
    // Stitch rows follow the eye socket, nose and jaw rather than a latitude grid.
    rowArch = (0.066 * bump(0.29, 0.18, 0.19, 0.26) - 0.058 * bump(0, -0.13, 0.16, 0.27)
      - 0.046 * bump(0, -0.67, 0.32, 0.18)) * front;
  }
  return new THREE.Vector3(x, 1.105 * y + rowArch, z);
}

function fabricGeometry(THREE) {
  const vertices = [], faces = [], uvs = [];
  const latitudes = 56, longitudes = 96;
  for (let j = 0; j <= latitudes; j++) {
    for (let i = 0; i <= longitudes; i++) {
      const point = surface(THREE, Math.PI * j / latitudes, TAU * i / longitudes);
      vertices.push(point.x, point.y, point.z);
      uvs.push(i / longitudes, 1 - j / latitudes);
      if (j < latitudes && i < longitudes) {
        const a = j * (longitudes + 1) + i;
        const b = a + longitudes + 1;
        faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function repeatTexture(THREE, data, size) {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function backingTexture(THREE) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const warp = Math.max(0, Math.cos(Math.PI * ((x + 1.2 * Math.sin(y * TAU / 32)) % 16 - 8) / 14));
      const weft = Math.max(0, Math.cos(Math.PI * ((y + 0.8 * Math.sin(x * TAU / 32)) % 16 - 8) / 14));
      const over = (Math.floor(x / 16) + Math.floor(y / 16)) % 2;
      const fiber = 0.85 + 0.15 * Math.cos((over ? x : y) * TAU / 3.2);
      const height = over ? 0.20 * weft + 0.8 * warp : 0.20 * warp + 0.8 * weft;
      const tone = 22 + 211 * fiber * height;
      data.set([tone, tone, tone, 255], 4 * (y * size + x));
    }
  }
  const texture = repeatTexture(THREE, data, size);
  texture.repeat.set(35, 21);
  return texture;
}

// A tileable scan-like finish. Broad polishing strokes survive the stage view,
// while close inspection reveals individual striations and sparse crossed scuffs.
function silverTextures(THREE) {
  const size = 256;
  const heights = new Float32Array(size * size);
  const image = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(image.length);
  let seed = 48173;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const lines = Float32Array.from({length: size}, () => random() - 0.5);
  function strokeBand(row, count) {
    const band = row * count;
    const i = Math.floor(band);
    const t = band - i;
    const blend = t * t * (3 - 2 * t);
    const a = lines[((i % count) + count) % count];
    const b = lines[(((i + 1) % count) + count) % count];
    return 2 * (a + (b - a) * blend);
  }
  const scuffs = Array.from({length: 13}, () => ({
    x: random(), y: random(), length: 0.09 + 0.25 * random(), slope: (random() - 0.5) * 0.81,
  }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, index = y * size + x;
    const drift = Math.sin(TAU * u + 0.65 * Math.sin(TAU * v)) * 1.5;
    const line = lines[(size + Math.floor(y + drift)) % size];
    const cutY = v + drift / size;
    const stroke = 0.7 * strokeBand(cutY, 31) + 0.3 * strokeBand(cutY, 13);
    const mottling = 0.5 * Math.sin(TAU * (v * 2 + u)) + 0.5 * Math.sin(TAU * (u * 3 - v * 3));
    let scratch = 0;
    for (const mark of scuffs) {
      const dx = ((u - mark.x + 1.5) % 1) - 0.5;
      const dy = ((v - mark.y + 1.5) % 1) - 0.5 - dx * mark.slope;
      const taper = 1 - (dx / mark.length) ** 2;
      if (taper > 0) scratch = Math.max(scratch, taper * Math.max(0, 1 - Math.abs(dy) * size / 1.24));
    }
    heights[index] = 0.22 * line + 0.12 * stroke + 0.10 * mottling - 0.37 * scratch;
    // Shared map uses red for finish value and green for microsurface roughness.
    const value = 211 + 19 * stroke + 13 * mottling + 22 * line - 51 * scratch;
    const roughness = 187 + 23 * stroke + 19 * mottling + 30 * line + 19 * scratch;
    image.set([value, roughness, value, 255].map(n => Math.max(0, Math.min(255, n))), index * 4);
  }
  const sample = (x, y) => heights[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = 2.6 * (sample(x - 1, y) - sample(x + 1, y));
    const dy = 2.6 * (sample(x, y - 1) - sample(x, y + 1));
    const length = Math.hypot(dx, dy, 1);
    normal.set([128 + 127 * dx / length, 128 + 127 * dy / length, 128 + 127 / length, 255], 4 * (y * size + x));
  }
  return { finish: repeatTexture(THREE, image, size), normal: repeatTexture(THREE, normal, size) };
}

// Move each stud to a different patch of the finish scan. Offsets and satin
// roughness variation are instance attributes, so a finish still costs one draw.
function machinedSilver(THREE, maps, color) {
  const material = new THREE.MeshPhysicalMaterial({
    color, metalness: 0.92, roughness: 0.46, roughnessMap: maps.finish,
    normalMap: maps.normal, normalScale: new THREE.Vector2(0.46, 0.46),
    anisotropy: 0.34, vertexColors: true, envMapIntensity: 0.92,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec3 finishVariation;\nvarying vec3 vFinish;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvFinish = finishVariation;\nvNormalMapUv += vFinish.xy;\nvRoughnessMapUv += vFinish.xy;');
    shader.fragmentShader = 'varying vec3 vFinish;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + vFinish.z, 0.14, 0.86);\n' +
      'diffuseColor.rgb *= mix(0.48, 1.06, texture2D(roughnessMap, vRoughnessMapUv).r);');
  };
  return material;
}

// Clipped corners and oppositely sloped crown facets keep each stud readable
// under a moving spotlight. Width and height are independent of the relief.
function cutSquare(THREE, crystal) {
  const positions = [];
  const colors = [], uvs = [];
  function triangle(a, b, c, shade) {
    for (const point of [a, b, c]) {
      positions.push(...point);
      colors.push(shade, shade, shade);
      uvs.push(point[0] + 0.5 + point[2] * 0.06, point[1] + 0.5 + point[2] * 0.035);
    }
  }
  function ring(half, corner, z) {
    const inset = half * (1 - corner);
    return [[half, inset], [inset, half], [-inset, half], [-half, inset],
      [-half, -inset], [-inset, -half], [inset, -half], [half, -inset]]
      .map(([x, y]) => [x, y, z]);
  }
  const levels = [
    ring(0.435, 0.14, -0.10), ring(0.5, 0.16, 0.25),
    ring(0.48, 0.19, 0.72), ring(crystal ? 0.25 : 0.405, crystal ? 0.32 : 0.15, 1),
  ];
  for (let level = 0; level < levels.length - 1; level++) {
    const lower = levels[level], upper = levels[level + 1];
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      const shade = crystal ? 0.54 + 0.46 * Math.abs(Math.sin(i * 2.73 + level)) : [0.40,0.72,0.95][level];
      triangle(lower[i], lower[next], upper[next], shade);
      triangle(lower[i], upper[next], upper[i], crystal && level === 2 ? shade * 0.65 : shade);
    }
  }
  const top = levels[3];
  for (let i = 0; i < 8; i++) {
    triangle(top[i], top[(i + 1) % 8], [0, 0, crystal ? 1.13 : 1.006], crystal ? 0.74 + 0.26 * Math.cos(i * 2.1) : 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function createMask(THREE, scene) {
  const hood = new THREE.Group();
  hood.name = 'Studded silver hood';
  hood.position.set(0, 2.3, 0);
  scene.add(hood);

  const weave = backingTexture(THREE);
  const fabric = new THREE.MeshStandardMaterial({
    color: 0x36363a, map: weave, roughness: 0.98, metalness: 0,
    bumpMap: weave, bumpScale: 0.004,
  });
  const shell = new THREE.Mesh(fabricGeometry(THREE), fabric);
  shell.name = 'Woven hood';
  hood.add(shell);

  const maps = silverTextures(THREE);
  const satin = machinedSilver(THREE, maps, 0xdce0e5);
  const aged = machinedSilver(THREE, maps, 0xaaa9ab);
  const mirror = new THREE.MeshStandardMaterial({
    color: 0xe1e4e6, metalness: 0.98, roughness: 0.135, vertexColors: true,
  });
  const crystal = new THREE.MeshPhysicalMaterial({
    color: 0x696e73, metalness: 0.025, roughness: 0.145,
    ior: 2.38, specularIntensity: 1, vertexColors: true,
  });
  const materials = [satin, aged, mirror, crystal];
  const mounts = materials.map(() => []);
  const rowCount = 21;
  const step = Math.PI / rowCount;
  const basis = new THREE.Matrix4();
  const rollAxis = new THREE.Vector3(0, 0, 1);
  const roll = new THREE.Quaternion();
  for (let row = 0; row < rowCount; row++) {
    const latitude = step * (row + 0.5);
    const radius = surface(THREE, latitude, Math.PI / 2).x;
    const count = Math.max(4, 2 * Math.round(Math.PI * radius / 0.137));
    for (let col = 0; col < count; col++) {
      const angle = col * TAU / count;
      const p = surface(THREE, latitude, angle);
      const right = surface(THREE, latitude, angle + 0.001)
        .sub(surface(THREE, latitude, angle - 0.001)).divideScalar(0.002);
      const up = surface(THREE, latitude - 0.001, angle)
        .sub(surface(THREE, latitude + 0.001, angle)).divideScalar(0.002);
      const eyeFold = Math.max(0, Math.cos(angle)) * Math.exp(
        -(((Math.abs(p.x) - 0.29) / 0.185) ** 2 + ((Math.cos(latitude) - 0.077) / 0.09) ** 2));
      // Uniformly sized fittings leave a little more cloth visible over steep folds.
      const width = Math.min(0.145, right.length() * TAU / count * (0.83 - 0.08 * eyeFold));
      const height = Math.min(0.154, up.length() * step * (0.82 - 0.22 * eyeFold));
      right.normalize();
      const normal = new THREE.Vector3().crossVectors(right, up).normalize();
      up.crossVectors(normal, right);
      const orientation = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(right, up, normal));
      const variation = Math.sin(51.91 * col + 23.11 * row);
      orientation.multiply(roll.setFromAxisAngle(rollAxis, variation * 0.027));
      const mix = (row * 73 + col * 41 + row * col * 3) % 101;
      const kind = mix < 7 ? 3 : mix < 15 ? 2 : mix < 31 ? 1 : 0;
      const depth = Math.min(width, height) * (0.25 + (kind === 3 ? 0.12 : 0) + 0.04 * variation);
      mounts[kind].push({
        p, orientation, width, height, depth, tint: (0.88 + 0.10 * variation) * (1 - 0.48 * eyeFold),
        finish: [(col * 0.618 + row * 0.379) % 1, (row * 0.735 + col * 0.127) % 1, variation * 0.046],
      });
    }
  }
  const meshes = mounts.map((stones, kind) => {
    const geometry = cutSquare(THREE, kind === 3);
    if (kind < 2) geometry.setAttribute('finishVariation',
      new THREE.InstancedBufferAttribute(new Float32Array(stones.flatMap(stone => stone.finish)), 3));
    const mesh = new THREE.InstancedMesh(geometry, materials[kind], stones.length);
    mesh.name = ['Brushed silver', 'Oxidised silver', 'Polished silver', 'Smoked crystals'][kind];
    const tint = new THREE.Color();
    stones.forEach((stone, i) => mesh.setColorAt(i, tint.setRGB(stone.tint, stone.tint, stone.tint)));
    hood.add(mesh);
    return mesh;
  });
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  let lastRelief = -1;
  function update(time, focus, settings = {}) {
    const relief = settings.relief ?? 1;
    if (relief !== lastRelief) {
      mounts.forEach((stones, kind) => {
        const mesh = meshes[kind];
        stones.forEach((stone, i) => {
          scale.set(stone.width, stone.height, stone.depth * Math.max(0.02, relief));
          mesh.setMatrixAt(i, matrix.compose(stone.p, stone.orientation, scale));
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      });
      lastRelief = relief;
    }
    const roughness = settings.metalRoughness ?? 0.34;
    const brush = settings.brushStrength ?? 1;
    satin.roughness = roughness / 0.74;
    aged.roughness = Math.min(1, (roughness + 0.14) / 0.74);
    satin.normalScale.setScalar(0.48 * brush);
    aged.normalScale.setScalar(0.68 * brush);
    hood.rotation.set(-0.025 - 0.025 * (1 - focus),
      -0.18 + 0.12 * (1 - focus) + 0.06 * Math.sin(time * 0.22), -0.018 * (1 - focus));
    hood.position.y = 2.3 + 0.018 * Math.sin(time * 0.45);
  }
  update(0, 0);
  return update;
}
