import * as THREE from 'three';
import { fbm2D } from './proceduralTextures';
import { computeTerrainHeight } from './portfolioLogic';

export interface WeatherShaderUniforms {
  uWetAmount: { value: number };
  uSnowAmount: { value: number };
}

export interface LavaShaderUniforms {
  uLavaTime: { value: number };
  uLavaHeat: { value: number };
}

export function applyWeatherSurfaceShader(
  material: THREE.MeshStandardMaterial,
  sharedUniforms: WeatherShaderUniforms,
  cacheKey: string,
): void {
  material.customProgramCacheKey = () => `weather_pbr_v2_${cacheKey}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWetAmount = sharedUniforms.uWetAmount;
    shader.uniforms.uSnowAmount = sharedUniforms.uSnowAmount;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vSlopeUp;
varying vec3 vLocalSamplePos;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vSlopeUp = clamp(objectNormal.y, 0.0, 1.0);
vLocalSamplePos = position;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWetAmount;
uniform float uSnowAmount;
varying float vSlopeUp;
varying vec3 vLocalSamplePos;

float hashSnow2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noiseSnow2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hashSnow2(i), hashSnow2(i + vec2(1.0, 0.0)), u.x),
    mix(hashSnow2(i + vec2(0.0, 1.0)), hashSnow2(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float snowPatch = noiseSnow2(vLocalSamplePos.xz * 2.4) * 0.65 + noiseSnow2(vLocalSamplePos.xz * 7.5) * 0.35;
float snowThreshold = smoothstep(0.32, 0.78, vSlopeUp + (snowPatch - 0.5) * 0.42);
float snowMask = snowThreshold * smoothstep(0.05, 0.95, uSnowAmount);
float puddleNoise = noiseSnow2(vLocalSamplePos.xz * 1.9 + 4.2);
float puddleMask = smoothstep(0.9, 0.99, vSlopeUp) * smoothstep(0.52, 0.74, puddleNoise) * uWetAmount * (1.0 - snowMask);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.46, uWetAmount * (1.0 - snowMask));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.11, 0.14), puddleMask * 0.55);
vec3 shadedSnow = mix(vec3(0.68, 0.75, 0.86), vec3(0.86, 0.90, 0.96), snowPatch);
diffuseColor.rgb = mix(diffuseColor.rgb, shadedSnow, snowMask * 0.82);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float sPatchR = noiseSnow2(vLocalSamplePos.xz * 2.4) * 0.65 + noiseSnow2(vLocalSamplePos.xz * 7.5) * 0.35;
float sMaskR = smoothstep(0.32, 0.78, vSlopeUp + (sPatchR - 0.5) * 0.42) * smoothstep(0.05, 0.95, uSnowAmount);
float pNoiseR = noiseSnow2(vLocalSamplePos.xz * 1.9 + 4.2);
float pMaskR = smoothstep(0.9, 0.99, vSlopeUp) * smoothstep(0.52, 0.74, pNoiseR) * uWetAmount * (1.0 - sMaskR);
float wetFactor = uWetAmount * (1.0 - sMaskR);
roughnessFactor = mix(roughnessFactor, max(0.12, roughnessFactor * 0.34), wetFactor);
roughnessFactor = mix(roughnessFactor, 0.05, pMaskR);
roughnessFactor = mix(roughnessFactor, 0.78, sMaskR);`,
      );
  };
  material.needsUpdate = true;
}

/** Natural craggy geological rock stratum with fractured side walls and sedimentary ledges */
export function createNaturalStratumGeometry(
  width: number,
  height: number,
  depth: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, 32, 6, 22);
  geo.translate(0, height / 2, 0);

  const pos = geo.attributes.position;
  const hw = width / 2;
  const hd = depth / 2;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const onSideX = Math.abs(Math.abs(x) - hw) < 0.015;
    const onSideZ = Math.abs(Math.abs(z) - hd) < 0.015;
    const isCorner = onSideX && onSideZ;

    // Subtle sedimentary bedding ledges + rock fracture roughness on side walls
    if (onSideX || onSideZ) {
      const bedding = Math.sin((y / Math.max(0.1, height)) * Math.PI * 5 + seed) * 0.024;
      const crag = (fbm2D(x * 1.4 + z * 0.9, y * 4.2, seed, 3) - 0.5) * 0.075;
      const chamfer = isCorner ? -0.045 : 0;

      if (onSideX) {
        x += Math.sign(x) * (bedding + crag + chamfer);
      }
      if (onSideZ) {
        // Keep front face subtle enough so cutaway overlays sit flush without gaps
        const frontScale = z > 0 ? 0.45 : 1.0;
        z += Math.sign(z) * (bedding + crag * frontScale + chamfer);
      }
    }

    // Gentle top/bottom micro undulation away from edges
    if (y > height - 0.01 && !onSideX && !onSideZ) {
      y += (fbm2D(x * 0.9, z * 0.9, seed + 19, 2) - 0.5) * 0.02;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function shortestAngleDiff(a: number, b: number): number {
  let d = ((a - b + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function volcanoSlopeRadiusAtY(y: number): number {
  if (y >= 1.24) return 0.65 - ((y - 1.24) / 0.24) * 0.17;
  if (y >= 0.82) return 0.98 - ((y - 0.82) / 0.42) * 0.33;
  if (y >= 0.38) return 1.42 - ((y - 0.38) / 0.44) * 0.44;
  return 1.92 - (Math.max(0, y) / 0.38) * 0.5;
}

/** Exact displaced radius of the stratovolcano surface at angle & height so lava hugs the rock seamlessly */
export function volcanoSurfaceRadiusAt(ang: number, vy: number): number {
  const r = volcanoSlopeRadiusAtY(vy);
  if (r <= 0.25) return r;
  const vx = Math.cos(ang) * r;
  const vz = Math.sin(ang) * r;
  const gully1 = Math.sin(ang * 9 + vy * 1.8) * 0.048;
  const gully2 = Math.cos(ang * 17 - vy * 2.7) * 0.025;
  const crag = (fbm2D(vx * 2.4 + 5, vz * 2.4 + vy * 1.6, 67, 4) - 0.5) * 0.105;
  const slopeWeight = Math.min(1, Math.max(0.28, 1.44 - vy) * 0.9);
  const chute1 = Math.exp(-Math.pow(shortestAngleDiff(ang, 0.42) / 0.22, 2)) * 0.052;
  const chute2 = Math.exp(-Math.pow(shortestAngleDiff(ang, 1.52) / 0.22, 2)) * 0.044;
  const radialOffset = (gully1 + gully2 + crag) * slopeWeight - (chute1 + chute2);
  return Math.max(0.48 * r, r + radialOffset);
}

/** High-resolution eroded stratovolcano geometry with concave flanks, breached lava notches, and radial couloirs */
export function createStratovolcanoGeometry(): THREE.BufferGeometry {
  const coneProfile = [
    new THREE.Vector2(1.92, 0.0),
    new THREE.Vector2(1.42, 0.38),
    new THREE.Vector2(0.98, 0.82),
    new THREE.Vector2(0.65, 1.24),
    new THREE.Vector2(0.48, 1.48),
    new THREE.Vector2(0.3, 1.22),
    new THREE.Vector2(0.0, 1.08),
  ];
  const geo = new THREE.LatheGeometry(coneProfile, 72);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    let vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz);

    if (r > 0.25) {
      const ang = Math.atan2(vz, vx);
      const displacedR = volcanoSurfaceRadiusAt(ang, vy);
      const scale = Math.max(0.48, displacedR / r);

      // Serrated caldera rim + breached lava spillway notches at 0.42 & 1.52 rad
      if (vy > 1.32) {
        const rimNotch = Math.sin(ang * 5 + 0.6) * 0.046 + Math.cos(ang * 11) * 0.026;
        const breach1 = Math.exp(-Math.pow(shortestAngleDiff(ang, 0.42) / 0.24, 2)) * 0.145;
        const breach2 = Math.exp(-Math.pow(shortestAngleDiff(ang, 1.52) / 0.22, 2)) * 0.105;
        vy += rimNotch - breach1 - breach2;
      }

      pos.setXYZ(i, vx * scale, vy, vz * scale);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

export interface RealisticForestAssembly {
  group: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

export function createRealisticForestAndSedge(
  weatherUniforms: WeatherShaderUniforms,
  springX: number,
  springZ: number,
): RealisticForestAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();

  const treePositions: Array<[number, number, number]> = [
    [-0.45, 0.55, 1.05],
    [-0.28, 1.85, 0.94],
    [0.24, 2.02, 0.96],
    [0.52, 0.46, 0.9],
    [-0.58, 1.32, 1.02],
    [-0.82, 0.92, 0.78],
    [-0.18, 0.25, 0.88],
    [-0.72, 1.88, 0.86],
    [0.64, 0.88, 0.84],
  ];

  // Flared organic tree trunk
  const trunkGeo = new THREE.CylinderGeometry(0.014, 0.042, 0.42, 8);
  trunkGeo.translate(0, 0.21, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.95,
    metalness: 0.02,
  });

  // Irregular needle/foliage cluster geometry (craggy organic silhouette, never smooth spheres)
  const boughGeo = new THREE.IcosahedronGeometry(0.17, 1);
  const bPos = boughGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const by = bPos.getY(i);
    const bz = bPos.getZ(i);
    const j = 0.78 + fbm2D(bx * 8 + 3, bz * 8 + by * 6, 31, 2) * 0.46;
    bPos.setXYZ(i, bx * j, by * (0.72 + (by > 0 ? 0.15 : 0.0)), bz * j);
  }
  boughGeo.computeVertexNormals();

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.01,
  });
  applyWeatherSurfaceShader(foliageMat, weatherUniforms, 'foliage_conifer');

  const treeCount = treePositions.length;
  const tiersPerTree = 6;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const boughInst = new THREE.InstancedMesh(boughGeo, foliageMat, treeCount * tiersPerTree);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  boughInst.castShadow = true;
  boughInst.receiveShadow = true;

  // Tiered mountain pine / riparian tree boughs
  const boughOffsets: Array<[number, number, number, number]> = [
    [0.0, 0.26, 0.0, 1.15],
    [-0.08, 0.31, 0.07, 0.95],
    [0.08, 0.33, -0.06, 0.92],
    [0.02, 0.43, 0.03, 0.85],
    [-0.03, 0.52, -0.02, 0.68],
    [0.0, 0.61, 0.0, 0.48],
  ];

  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();

  let bIdx = 0;
  treePositions.forEach(([tx, tz, sc], i) => {
    const ty = 0.34 + computeTerrainHeight(tx, tz);
    p.set(tx, ty, tz);
    q.setFromAxisAngle(up, i * 1.15);
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    trunkInst.setMatrixAt(i, m);

    boughOffsets.forEach(([ox, oy, oz, bScale], tIdx) => {
      const ang = i * 1.15 + tIdx * 0.7;
      const rx = ox * Math.cos(ang) - oz * Math.sin(ang);
      const rz = ox * Math.sin(ang) + oz * Math.cos(ang);
      p.set(tx + rx * sc, ty + oy * sc, tz + rz * sc);
      q.setFromAxisAngle(up, ang);
      s.set(bScale * sc * 1.18, bScale * sc * 0.78, bScale * sc * 1.12);
      m.compose(p, q, s);
      boughInst.setMatrixAt(bIdx, m);

      // Deep realistic alpine pine / olive botanical color palette
      tint.setHSL(0.28 + ((i + tIdx) % 4) * 0.022, 0.34, 0.075 + ((i * 2 + tIdx) % 4) * 0.018);
      boughInst.setColorAt(bIdx, tint);
      bIdx++;
    });
  });

  if (boughInst.instanceColor) boughInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  boughInst.computeBoundingSphere();
  group.add(trunkInst, boughInst);

  // Riparian sedge & wild grass tufts ringing the spring shoreline
  const bladeGeo = new THREE.ConeGeometry(0.014, 0.14, 4);
  bladeGeo.translate(0, 0.07, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
  });
  applyWeatherSurfaceShader(bladeMat, weatherUniforms, 'sedge_grass');

  const sedgeCount = 72;
  const sedgeInst = new THREE.InstancedMesh(bladeGeo, bladeMat, sedgeCount);
  for (let i = 0; i < sedgeCount; i++) {
    const ang = i * 2.3999632;
    const rad = 0.56 + ((i * 17) % 100) / 100 * 0.42;
    const gx = springX + Math.cos(ang) * rad;
    const gz = springZ + Math.sin(ang) * rad;
    const gy = 0.34 + computeTerrainHeight(gx, gz);
    p.set(gx, gy, gz);
    q.setFromEuler(new THREE.Euler(((i % 5) - 2) * 0.12, ang, ((i % 3) - 1) * 0.12));
    const gScale = 0.75 + ((i * 11) % 7) * 0.12;
    s.set(gScale, gScale * (0.85 + (i % 4) * 0.18), gScale);
    m.compose(p, q, s);
    sedgeInst.setMatrixAt(i, m);
    tint.setHSL(0.24 + (i % 3) * 0.03, 0.36, 0.12 + (i % 4) * 0.025);
    sedgeInst.setColorAt(i, tint);
  }
  if (sedgeInst.instanceColor) sedgeInst.instanceColor.needsUpdate = true;
  sedgeInst.computeBoundingSphere();
  group.add(sedgeInst);

  disposables.push(trunkGeo, trunkMat, boughGeo, foliageMat, bladeGeo, bladeMat);
  return { group, disposables };
}

export interface DrillingRigAssembly {
  group: THREE.Group;
  drillString: THREE.Group;
  travellingBlock: THREE.Mesh;
  seismicRing: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

export function createDrillingRigAssembly(
  steelMat: THREE.MeshStandardMaterial,
  darkIronMat: THREE.MeshStandardMaterial,
  industrialOchreMat: THREE.MeshStandardMaterial,
  concreteMat: THREE.MeshStandardMaterial,
): DrillingRigAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();

  const subPadGeo = new THREE.BoxGeometry(0.92, 0.12, 0.92);
  const subPad = new THREE.Mesh(subPadGeo, concreteMat);
  subPad.position.y = 0.08;
  subPad.castShadow = true;
  subPad.receiveShadow = true;
  group.add(subPad);

  const deckGeo = new THREE.BoxGeometry(0.76, 0.08, 0.76);
  const deck = new THREE.Mesh(deckGeo, darkIronMat);
  deck.position.y = 0.18;
  deck.castShadow = true;
  group.add(deck);

  // Pipe rack beside rig floor
  const pipeRackGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.56, 8);
  pipeRackGeo.rotateZ(Math.PI / 2);
  [-0.28, -0.22].forEach((pz) => {
    const sparePipe = new THREE.Mesh(pipeRackGeo, steelMat);
    sparePipe.position.set(0.32, 0.24, pz);
    group.add(sparePipe);
  });

  // 4-leg tapered lattice derrick mast
  const derrickLegGeo = new THREE.CylinderGeometry(0.018, 0.028, 1.52, 8);
  const legCorners: Array<[number, number, number, number]> = [
    [-0.22, -0.22, -0.1, 0.1],
    [0.22, -0.22, -0.1, -0.1],
    [-0.22, 0.22, 0.1, 0.1],
    [0.22, 0.22, 0.1, -0.1],
  ];
  legCorners.forEach(([lx, lz, rx, rz]) => {
    const leg = new THREE.Mesh(derrickLegGeo, steelMat);
    leg.position.set(lx * 0.78, 0.95, lz * 0.78);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    group.add(leg);
  });

  const braceGeo = new THREE.BoxGeometry(0.38, 0.02, 0.38);
  [0.5, 0.92, 1.32].forEach((by, idx) => {
    const brace = new THREE.Mesh(braceGeo, industrialOchreMat);
    const sc = 1 - idx * 0.22;
    brace.scale.set(sc, 1, sc);
    brace.position.y = by;
    group.add(brace);
  });

  const crownGeo = new THREE.BoxGeometry(0.26, 0.1, 0.26);
  const crown = new THREE.Mesh(crownGeo, industrialOchreMat);
  crown.position.y = 1.7;
  crown.castShadow = true;
  group.add(crown);

  const blockGeo = new THREE.BoxGeometry(0.14, 0.18, 0.14);
  const travellingBlock = new THREE.Mesh(blockGeo, industrialOchreMat);
  travellingBlock.position.y = 1.15;
  group.add(travellingBlock);

  const rotaryGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.08, 18);
  const rotary = new THREE.Mesh(rotaryGeo, darkIronMat);
  rotary.position.y = 0.26;
  group.add(rotary);

  const drillString = new THREE.Group();
  const kellyGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.35, 10);
  const kellyMesh = new THREE.Mesh(kellyGeo, steelMat);
  kellyMesh.position.y = -0.15;
  const collarGeo = new THREE.BoxGeometry(0.08, 0.18, 0.08);
  const collarMesh = new THREE.Mesh(collarGeo, industrialOchreMat);
  collarMesh.position.y = 0.55;
  drillString.add(kellyMesh, collarMesh);
  group.add(drillString);

  const ringGeo = new THREE.RingGeometry(0.16, 0.23, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const seismicRing = new THREE.Mesh(ringGeo, ringMat);
  seismicRing.position.y = -1.65;
  group.add(seismicRing);

  disposables.push(
    subPadGeo,
    deckGeo,
    pipeRackGeo,
    derrickLegGeo,
    braceGeo,
    crownGeo,
    blockGeo,
    rotaryGeo,
    kellyGeo,
    collarGeo,
    ringGeo,
    ringMat,
  );

  return { group, drillString, travellingBlock, seismicRing, disposables };
}

export interface EruptionAssembly {
  lavaStreams: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    maxCount: number;
    curve: THREE.CatmullRomCurve3;
  }>;
  lavaApronPool: THREE.Mesh;
  lavaApronPoolMat: THREE.MeshStandardMaterial;
  lavaSideDelta: THREE.Mesh;
  lavaSideDeltaMat: THREE.MeshStandardMaterial;
  fountainJetGroup: THREE.Group;
  fountainJetUniforms: { uTime: { value: number }; uIntensity: { value: number } };
  fountainSparks: THREE.InstancedMesh;
  fountainSparkSeeds: Array<{ vx: number; vy: number; vz: number; phase: number; scale: number }>;
  lavaBombs: THREE.InstancedMesh;
  lavaBombSeeds: Array<{ vx: number; vy: number; vz: number; phaseOffset: number; scale: number }>;
  shockRing: THREE.Mesh;
  shockRingMat: THREE.MeshBasicMaterial;
  flankVentMesh: THREE.Mesh;
  lavaUniforms: LavaShaderUniforms;
  disposables: Array<{ dispose: () => void }>;
}

/** Realistic convecting dark-crust plates over incandescent magma cracks for the crater lake */
export function applyCraterLavaShader(
  material: THREE.MeshStandardMaterial,
  lavaUniforms: LavaShaderUniforms,
): void {
  material.customProgramCacheKey = () => 'crater_lava_lake_v3';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLavaTime = lavaUniforms.uLavaTime;
    shader.uniforms.uLavaHeat = lavaUniforms.uLavaHeat;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLavaTime;
uniform float uLavaHeat;
varying vec2 vCraterUv;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vCraterUv = uv;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float cR = length(position.xz);
float waveAmp = (0.008 + uLavaHeat * 0.024) * (1.0 - smoothstep(0.18, 0.34, cR));
transformed.y += (sin(position.x * 11.0 + uLavaTime * 2.1) * cos(position.z * 9.5 - uLavaTime * 1.6)) * waveAmp;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLavaTime;
uniform float uLavaHeat;
varying vec2 vCraterUv;

float cHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float cNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x),
    mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
vec3 lavaBlackbody(float t) {
  vec3 cCrust = vec3(0.045, 0.032, 0.03);
  vec3 cCherry = vec3(0.36, 0.035, 0.008);
  vec3 cRed = vec3(0.88, 0.14, 0.012);
  vec3 cOrange = vec3(1.0, 0.44, 0.03);
  vec3 cGold = vec3(1.0, 0.86, 0.34);
  vec3 col = mix(cCrust, cCherry, smoothstep(0.18, 0.38, t));
  col = mix(col, cRed, smoothstep(0.38, 0.60, t));
  col = mix(col, cOrange, smoothstep(0.60, 0.82, t));
  col = mix(col, cGold, smoothstep(0.82, 0.98, t));
  return col;
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 p = (vCraterUv - 0.5) * 7.2;
float dist = length(p) / 3.6;
vec2 warp = vec2(
  cNoise(p * 1.1 + vec2(uLavaTime * 0.18, -uLavaTime * 0.12)),
  cNoise(p * 1.1 + vec2(-uLavaTime * 0.14, uLavaTime * 0.21) + 4.3)
);
vec2 wp = p + (warp - 0.5) * 1.25;
float plate1 = abs(cNoise(wp * 1.45 - vec2(0.0, uLavaTime * 0.15)) - 0.5);
float plate2 = abs(cNoise(wp * 3.1 + vec2(uLavaTime * 0.22, -uLavaTime * 0.18)) - 0.5);
float tear = max(
  1.0 - smoothstep(0.018, 0.095 + uLavaHeat * 0.16, plate1),
  (1.0 - smoothstep(0.015, 0.065 + uLavaHeat * 0.09, plate2)) * 0.72
);
float throat = (1.0 - smoothstep(0.08, 0.82, dist)) * (0.28 + uLavaHeat * 0.66);
float molten = clamp(max(tear * (0.55 + uLavaHeat * 0.55), throat), 0.0, 1.0);
diffuseColor.rgb = lavaBlackbody(molten);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
vec2 rp = (vCraterUv - 0.5) * 7.2;
float rplate = abs(cNoise(rp * 1.45 - vec2(0.0, uLavaTime * 0.15)) - 0.5);
float rmolten = 1.0 - smoothstep(0.02, 0.14 + uLavaHeat * 0.14, rplate);
roughnessFactor = mix(0.92, 0.22, rmolten * clamp(uLavaHeat * 1.2, 0.25, 1.0));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
vec2 ep = (vCraterUv - 0.5) * 7.2;
float edist = length(ep) / 3.6;
vec2 ewarp = vec2(
  cNoise(ep * 1.1 + vec2(uLavaTime * 0.18, -uLavaTime * 0.12)),
  cNoise(ep * 1.1 + vec2(-uLavaTime * 0.14, uLavaTime * 0.21) + 4.3)
);
vec2 ewp = ep + (ewarp - 0.5) * 1.25;
float eplate1 = abs(cNoise(ewp * 1.45 - vec2(0.0, uLavaTime * 0.15)) - 0.5);
float eplate2 = abs(cNoise(ewp * 3.1 + vec2(uLavaTime * 0.22, -uLavaTime * 0.18)) - 0.5);
float etear = max(
  1.0 - smoothstep(0.018, 0.095 + uLavaHeat * 0.16, eplate1),
  (1.0 - smoothstep(0.015, 0.065 + uLavaHeat * 0.09, eplate2)) * 0.72
);
float ethroat = (1.0 - smoothstep(0.08, 0.82, edist)) * (0.26 + uLavaHeat * 0.64);
float emolten = clamp(max(etear * (0.55 + uLavaHeat * 0.55), ethroat), 0.0, 1.0);
totalEmissiveRadiance *= lavaBlackbody(emolten) * smoothstep(0.18, 0.55, emolten) * (0.55 + uLavaHeat * 1.05);`,
      );
  };
  material.needsUpdate = true;
}

/** Realistic black-body magma shader with domain-warped ropey pahoehoe folds and matte dark basalt levees */
function applyLavaFlowShader(
  material: THREE.MeshStandardMaterial,
  lavaUniforms: LavaShaderUniforms,
  streamIndex: number,
): void {
  material.customProgramCacheKey = () => `lava_magma_v3_${streamIndex}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLavaTime = lavaUniforms.uLavaTime;
    shader.uniforms.uLavaHeat = lavaUniforms.uLavaHeat;
    shader.uniforms.uSeed = { value: streamIndex * 4.31 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aLevee;
varying vec2 vLavaUv;
varying float vLevee;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vLavaUv = uv;
vLevee = aLevee;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLavaTime;
uniform float uLavaHeat;
uniform float uSeed;
varying vec2 vLavaUv;
varying float vLevee;

float lHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float lNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(lHash(i), lHash(i + vec2(1.0, 0.0)), u.x),
    mix(lHash(i + vec2(0.0, 1.0)), lHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float lFbm(vec2 p) {
  return lNoise(p) * 0.56 + lNoise(p * 2.13 + 3.1) * 0.28 + lNoise(p * 4.27 - 1.7) * 0.16;
}
vec3 streamBlackbody(float t) {
  vec3 cCrust = vec3(0.042, 0.032, 0.032);
  vec3 cCherry = vec3(0.38, 0.035, 0.008);
  vec3 cRed = vec3(0.90, 0.15, 0.012);
  vec3 cOrange = vec3(1.0, 0.48, 0.04);
  vec3 cGold = vec3(1.0, 0.88, 0.36);
  vec3 col = mix(cCrust, cCherry, smoothstep(0.16, 0.38, t));
  col = mix(col, cRed, smoothstep(0.38, 0.62, t));
  col = mix(col, cOrange, smoothstep(0.62, 0.84, t));
  col = mix(col, cGold, smoothstep(0.84, 0.99, t));
  return col;
}
float evalLavaTemp(vec2 uv, float levee, float tVal, float heat, float seed) {
  float flowSpeed = mix(0.16, 1.45, heat);
  // Viscous parabolic shear: center flows faster than banks
  float centerBias = clamp(1.0 - abs(uv.y - 0.5) * 2.0, 0.0, 1.0);
  float shearOffset = pow(centerBias, 1.4) * 1.15;
  float along = uv.x * 11.5 - tVal * flowSpeed - shearOffset + seed;
  // Domain warp pulls crust plates into fluid filaments & ropey pahoehoe arcs
  float wx = lFbm(vec2(along * 0.7, uv.y * 4.2)) - 0.5;
  float wy = lFbm(vec2(along * 0.55 + 2.7, uv.y * 5.0)) - 0.5;
  float ropeFold = sin((along + wy * 2.6 - pow(centerBias, 1.8) * 2.2) * 3.2) * 0.5 + 0.5;
  float plateNoise = lFbm(vec2(along * 1.15 + wx * 1.4, uv.y * 4.8 + wy * 1.6));
  // Thin bright incandescent tear seams separating rafting dark basalt plates
  float crack = 1.0 - smoothstep(0.025, 0.14 + heat * 0.22, abs(plateNoise - 0.5));
  float centerChannel = (1.0 - smoothstep(0.12, 0.88, levee));
  float coolDownslope = mix(1.0, 0.76, uv.x);
  float coolingFactor = smoothstep(0.02, 0.95, heat) * coolDownslope;
  float bodyTemp = (plateNoise * 0.42 + ropeFold * 0.20 + crack * 0.58) * centerChannel * (0.28 + coolingFactor * 0.88);
  // Subtle cherry cracks piercing inner levee walls
  float leveeCrack = levee * (1.0 - smoothstep(0.76, 0.96, levee)) * smoothstep(0.62, 0.82, crack) * heat * 0.46;
  return clamp(max(bodyTemp, leveeCrack), 0.0, 1.0);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float lTemp = evalLavaTemp(vLavaUv, vLevee, uLavaTime, uLavaHeat, uSeed);
vec3 rockTint = vec3(0.08, 0.068, 0.065) * (0.7 + 0.55 * lNoise(vec2(vLavaUv.x * 26.0, vLavaUv.y * 14.0)));
diffuseColor.rgb = mix(rockTint, streamBlackbody(lTemp), smoothstep(0.14, 0.44, lTemp));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float rTemp = evalLavaTemp(vLavaUv, vLevee, uLavaTime, uLavaHeat, uSeed);
roughnessFactor = mix(0.94, 0.18, smoothstep(0.32, 0.78, rTemp));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float eTemp = evalLavaTemp(vLavaUv, vLevee, uLavaTime, uLavaHeat, uSeed);
vec3 eCol = streamBlackbody(eTemp) * smoothstep(0.20, 0.52, eTemp);
totalEmissiveRadiance *= eCol * (0.22 + uLavaHeat * 1.18);`,
      );
  };
  material.needsUpdate = true;
}

/** Custom shader for 3D lobate lava delta toe with cooled charcoal crust & glowing breakout magma fingers */
function applyLavaDeltaShader(
  material: THREE.MeshStandardMaterial,
  lavaUniforms: LavaShaderUniforms,
  seed: number,
): void {
  material.customProgramCacheKey = () => `lava_delta_v1_${seed}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLavaTime = lavaUniforms.uLavaTime;
    shader.uniforms.uLavaHeat = lavaUniforms.uLavaHeat;
    shader.uniforms.uSeed = { value: seed };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vDeltaUv;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vDeltaUv = uv;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLavaTime;
uniform float uLavaHeat;
uniform float uSeed;
varying vec2 vDeltaUv;

float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(dHash(i), dHash(i + vec2(1.0, 0.0)), u.x),
    mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
vec3 deltaBlackbody(float t) {
  vec3 cCrust = vec3(0.045, 0.036, 0.036);
  vec3 cCherry = vec3(0.36, 0.032, 0.008);
  vec3 cRed = vec3(0.88, 0.14, 0.012);
  vec3 cOrange = vec3(1.0, 0.44, 0.035);
  vec3 cGold = vec3(1.0, 0.85, 0.30);
  vec3 col = mix(cCrust, cCherry, smoothstep(0.18, 0.38, t));
  col = mix(col, cRed, smoothstep(0.38, 0.62, t));
  col = mix(col, cOrange, smoothstep(0.62, 0.84, t));
  col = mix(col, cGold, smoothstep(0.84, 0.98, t));
  return col;
}
float evalDeltaTemp(vec2 uv, float tVal, float heat, float seed) {
  vec2 q = (uv - 0.5) * 2.0;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float n1 = dNoise(q * 3.8 + vec2(seed - tVal * 0.14, seed * 0.7));
  float n2 = dNoise(vec2(ang * 2.5 + seed, r * 4.5 - tVal * 0.28));
  float radialCrack = pow(abs(sin(ang * 5.0 + n1 * 3.4)), 4.0);
  float edgeToe = 1.0 - smoothstep(0.45, 0.95, r);
  float rimBreakout = smoothstep(0.62, 0.86, r) * (1.0 - smoothstep(0.86, 0.98, r)) * smoothstep(0.55, 0.82, n2) * 0.55;
  float core = edgeToe * (0.35 + n1 * 0.38 + radialCrack * 0.42);
  return clamp(max(core, rimBreakout) * (0.18 + heat * 0.9), 0.0, 1.0);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float dTemp = evalDeltaTemp(vDeltaUv, uLavaTime, uLavaHeat, uSeed);
diffuseColor.rgb = deltaBlackbody(dTemp);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float drTemp = evalDeltaTemp(vDeltaUv, uLavaTime, uLavaHeat, uSeed);
roughnessFactor = mix(0.95, 0.24, smoothstep(0.32, 0.76, drTemp));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float deTemp = evalDeltaTemp(vDeltaUv, uLavaTime, uLavaHeat, uSeed);
totalEmissiveRadiance *= deltaBlackbody(deTemp) * smoothstep(0.22, 0.54, deTemp) * (0.20 + uLavaHeat * 1.12);`,
      );
  };
  material.needsUpdate = true;
}

/** Builds a terrain-hugging channeled lava ribbon with raised solidified dark basalt levees and recessed molten core */
function createChanneledLavaRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  baseHalfWidth: number,
  seed: number,
  uSteps = 56,
  vSteps = 8,
): { geo: THREE.BufferGeometry; maxCount: number } {
  const cols = vSteps + 1;
  const rows = uSteps + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const levees = new Float32Array(rows * cols);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();
  const surfNorm = new THREE.Vector3();

  for (let i = 0; i < rows; i++) {
    const u = i / uSteps;
    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tangent).normalize();
    side.crossVectors(up, tangent);
    if (side.lengthSq() < 0.0001) side.set(1, 0, 0);
    side.normalize();
    surfNorm.crossVectors(tangent, side).normalize();
    if (surfNorm.y < 0) surfNorm.negate();

    // Naturally widen from crater notch into flank couloir and flare slightly at apron toe
    const spread = 0.72 + Math.pow(u, 0.75) * 1.05 + Math.max(0, u - 0.72) * 1.5;
    const toeTaper = u > 0.9 ? Math.max(0.35, Math.cos(((u - 0.9) / 0.1) * Math.PI * 0.42)) : 1.0;
    const halfW = baseHalfWidth * spread * toeTaper;

    for (let j = 0; j < cols; j++) {
      const v = j / vSteps;
      const lateral = (v - 0.5) * 2.0; // -1..+1
      const absLat = Math.abs(lateral);

      // Raised chunky basalt levee ridges flanking a gently arched viscous molten channel
      const noiseEdge = (fbm2D(u * 14 + seed, v * 5, seed + 17, 2) - 0.5) * 0.022;
      let lift: number;
      let leveeVal: number;
      if (absLat < 0.48) {
        // Recessed molten lava stream slightly domed in center
        lift = 0.026 - Math.pow(absLat / 0.48, 2.0) * 0.012 + noiseEdge * 0.28;
        leveeVal = 0.0;
      } else if (absLat < 0.76) {
        // Raised solidified dark basalt levee shoulder
        const lt = (absLat - 0.48) / 0.28;
        lift = 0.014 + Math.sin(lt * Math.PI) * 0.036 + noiseEdge * 0.9;
        leveeVal = Math.min(1, lt * 1.15);
      } else {
        // Outer bank skirt tucked firmly beneath the volcano rock surface (zero floating gap)
        const st = (absLat - 0.76) / 0.24;
        lift = 0.016 - st * 0.056 + noiseEdge * 0.35;
        leveeVal = 1.0;
      }

      const idx = i * cols + j;
      positions[idx * 3] = pt.x + side.x * lateral * halfW + surfNorm.x * lift;
      positions[idx * 3 + 1] = pt.y + side.y * lateral * halfW + surfNorm.y * lift;
      positions[idx * 3 + 2] = pt.z + side.z * lateral * halfW + surfNorm.z * lift;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
      levees[idx] = leveeVal;
    }
  }

  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aLevee', new THREE.BufferAttribute(levees, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, maxCount: indices.length };
}

/** Multi-lobed 3D viscous lava delta mound with wrinkled cooling pressure ridges */
function createLavaDeltaGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(radius, 36);
  // CircleGeometry has no interior rings by default; build radial rings for real 3D mounded relief
  geo.dispose();
  const rings = 10;
  const segs = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let rIdx = 0; rIdx <= rings; rIdx++) {
    const rt = rIdx / rings;
    for (let sIdx = 0; sIdx <= segs; sIdx++) {
      const ang = (sIdx / segs) * Math.PI * 2;
      const lobe =
        0.74 +
        Math.sin(ang * 4 + seed) * 0.16 +
        Math.cos(ang * 7 - seed * 1.4) * 0.1 +
        (fbm2D(Math.cos(ang) * 2.2 + seed, Math.sin(ang) * 2.2, seed + 29, 2) - 0.5) * 0.14;
      const rad = rt * radius * lobe;
      const x = Math.cos(ang) * rad * 1.18;
      const z = Math.sin(ang) * rad;
      // Thick dome in center, concentric pahoehoe ropey ripples, steep toe tucked down at rt=1
      const dome = Math.pow(1 - Math.min(1, rt), 0.72) * 0.115;
      const wrinkle = Math.sin(rt * Math.PI * 7 + seed) * 0.014 * (1 - rt * 0.4);
      const y = rt > 0.92 ? -0.025 : Math.max(-0.015, dome + wrinkle);

      positions.push(x, y, z);
      uvs.push(0.5 + Math.cos(ang) * rt * 0.5, 0.5 + Math.sin(ang) * rt * 0.5);
    }
  }

  const stride = segs + 1;
  for (let rIdx = 0; rIdx < rings; rIdx++) {
    for (let sIdx = 0; sIdx < segs; sIdx++) {
      const a = rIdx * stride + sIdx;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const moundGeo = new THREE.BufferGeometry();
  moundGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  moundGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  moundGeo.setIndex(indices);
  moundGeo.computeVertexNormals();
  return moundGeo;
}

/** Shader-eroded turbulent lava fountain curtain (replaces rigid flat translucent cone) */
function createFountainCurtainMaterial(uniforms: {
  uTime: { value: number };
  uIntensity: { value: number };
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;

float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(fHash(i), fHash(i + vec2(1.0, 0.0)), u.x),
    mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
void main() {
  float xCentered = abs(vUv.x - 0.5) * 2.0;
  float y = vUv.y;
  // Shredded vertical magma plumes racing upward
  float n1 = fNoise(vec2(vUv.x * 7.5, y * 4.5 - uTime * 3.8));
  float n2 = fNoise(vec2(vUv.x * 15.0 + 1.9, y * 9.0 - uTime * 5.6));
  float streak = n1 * 0.65 + n2 * 0.35;
  // Narrow incandescent core at crater throat flaring raggedly near apex
  float widthEnv = mix(0.68, 1.05, pow(y, 0.7));
  float radial = 1.0 - smoothstep(0.05, widthEnv, xCentered + (0.5 - streak) * 0.52);
  float vertical = smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.28, 1.0, y + (0.45 - streak) * 0.35));
  float alpha = clamp(radial * vertical * (0.42 + streak * 0.9) * uIntensity, 0.0, 0.95);
  vec3 cHot = vec3(1.0, 0.90, 0.42);
  vec3 cMid = vec3(1.0, 0.36, 0.03);
  vec3 cTop = vec3(0.55, 0.05, 0.01);
  vec3 col = mix(cHot, cMid, smoothstep(0.05, 0.52, y + xCentered * 0.25));
  col = mix(col, cTop, smoothstep(0.52, 0.95, y));
  gl_FragColor = vec4(col * (0.65 + streak * 0.6), alpha);
}`,
  });
}

export function createEruptionAssembly(volcanoGroup: THREE.Group): EruptionAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const lavaStreams: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    maxCount: number;
    curve: THREE.CatmullRomCurve3;
  }> = [];
  const lavaUniforms: LavaShaderUniforms = {
    uLavaTime: { value: 0 },
    uLavaHeat: { value: 0.3 },
  };

  // 5 terrain-hugging channeled lava rivers pouring over breached caldera notches into cooling deltas
  const streamConfigs = [
    { ang: 0.42, width: 0.125, meanderAmp: 0.075, reachApron: 0.42 },
    { ang: 0.66, width: 0.088, meanderAmp: 0.065, reachApron: 0.28 },
    { ang: 1.52, width: 0.115, meanderAmp: 0.085, reachApron: 0.34 },
    { ang: -0.68, width: 0.095, meanderAmp: 0.095, reachApron: 0.22 },
    { ang: 2.55, width: 0.088, meanderAmp: 0.09, reachApron: 0.2 },
  ];

  streamConfigs.forEach((cfg, idx) => {
    const pts: THREE.Vector3[] = [];
    const steps = 22;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const meander = Math.sin(t * Math.PI * 3.6 + idx * 1.4) * cfg.meanderAmp * Math.min(1, t * 2.2);
      const localAng = cfg.ang + meander;
      let y: number;
      let r: number;
      if (t < 0.12) {
        // Pouring out of convecting crater lake over the notched spillway lip
        const lt = t / 0.12;
        y = 1.24 + Math.sin(lt * Math.PI * 0.72) * 0.09;
        r = 0.22 + lt * 0.28;
      } else {
        const dt = (t - 0.12) / 0.88;
        y = Math.max(0.025, 1.31 - dt * 1.36);
        r =
          dt > 0.84
            ? volcanoSurfaceRadiusAt(localAng, 0.06) + ((dt - 0.84) / 0.16) * cfg.reachApron
            : volcanoSurfaceRadiusAt(localAng, y);
      }
      pts.push(new THREE.Vector3(Math.cos(localAng) * r, y, Math.sin(localAng) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const { geo, maxCount } = createChanneledLavaRibbonGeometry(curve, cfg.width, idx * 7.3);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color('#ff5500'),
      emissiveIntensity: 0,
      roughness: 0.85,
      metalness: 0.04,
    });
    applyLavaFlowShader(mat, lavaUniforms, idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    volcanoGroup.add(mesh);
    lavaStreams.push({ mesh, mat, maxCount, curve });
    disposables.push(geo, mat);
  });

  // Primary & Secondary 3D Lobate Lava Delta Mounds at foot of front spillways
  const poolGeo = createLavaDeltaGeometry(0.46, 2.4);
  const lavaApronPoolMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color('#ff4d00'),
    emissiveIntensity: 0,
    roughness: 0.82,
    metalness: 0.04,
  });
  applyLavaDeltaShader(lavaApronPoolMat, lavaUniforms, 2.4);
  const lavaApronPool = new THREE.Mesh(poolGeo, lavaApronPoolMat);
  lavaApronPool.position.set(Math.cos(0.46) * 2.02, 0.012, Math.sin(0.46) * 2.02);
  lavaApronPool.visible = false;
  lavaApronPool.receiveShadow = true;
  volcanoGroup.add(lavaApronPool);
  disposables.push(poolGeo, lavaApronPoolMat);

  const sideDeltaGeo = createLavaDeltaGeometry(0.32, 6.1);
  const lavaSideDeltaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color('#ff4800'),
    emissiveIntensity: 0,
    roughness: 0.84,
    metalness: 0.04,
  });
  applyLavaDeltaShader(lavaSideDeltaMat, lavaUniforms, 6.1);
  const lavaSideDelta = new THREE.Mesh(sideDeltaGeo, lavaSideDeltaMat);
  lavaSideDelta.position.set(Math.cos(1.52) * 1.98, 0.012, Math.sin(1.52) * 1.98);
  lavaSideDelta.visible = false;
  lavaSideDelta.receiveShadow = true;
  volcanoGroup.add(lavaSideDelta);
  disposables.push(sideDeltaGeo, lavaSideDeltaMat);

  // Layered Shader-Eroded Turbulent Lava Fountain Curtains (zero rigid geometric cone edge)
  const fountainJetGroup = new THREE.Group();
  fountainJetGroup.position.set(0, 1.18, 0);
  const fountainJetUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
  const fountainJetMat = createFountainCurtainMaterial(fountainJetUniforms);
  const curtainGeo = new THREE.PlaneGeometry(0.76, 1.65, 1, 1);
  curtainGeo.translate(0, 0.82, 0);
  [0, Math.PI / 3, (Math.PI * 2) / 3].forEach((rotY) => {
    const sheet = new THREE.Mesh(curtainGeo, fountainJetMat);
    sheet.rotation.y = rotY;
    fountainJetGroup.add(sheet);
  });
  fountainJetGroup.visible = false;
  volcanoGroup.add(fountainJetGroup);
  disposables.push(curtainGeo, fountainJetMat);

  // Dense Glowing Fountain Sparks & Shredded Magma Clots (140 instanced black-body droplets)
  const sparkCount = 140;
  const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const fountainSparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
  const initColor = new THREE.Color(0xffb732);
  for (let i = 0; i < sparkCount; i++) {
    fountainSparks.setColorAt(i, initColor);
  }
  if (fountainSparks.instanceColor) fountainSparks.instanceColor.needsUpdate = true;
  fountainSparks.visible = false;
  fountainSparks.frustumCulled = false;
  volcanoGroup.add(fountainSparks);
  disposables.push(sparkGeo, sparkMat);

  const fountainSparkSeeds = Array.from({ length: sparkCount }, (_, i) => {
    const theta = i * 2.3999632;
    const radial = 0.06 + ((i * 19) % 12) * 0.034;
    return {
      vx: Math.cos(theta) * radial,
      vy: 2.55 + ((i * 11) % 15) * 0.2,
      vz: Math.sin(theta) * radial,
      phase: (i / sparkCount) * 1.0,
      scale: 0.55 + ((i * 7) % 7) * 0.16,
    };
  });

  // Ballistic incandescent lava bombs (76 irregular jagged magma clasts with cooling color)
  const bombCount = 76;
  const bombGeo = new THREE.DodecahedronGeometry(0.044, 0);
  const bombMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const lavaBombs = new THREE.InstancedMesh(bombGeo, bombMat, bombCount);
  const bombInitColor = new THREE.Color(0xff5500);
  for (let i = 0; i < bombCount; i++) {
    lavaBombs.setColorAt(i, bombInitColor);
  }
  if (lavaBombs.instanceColor) lavaBombs.instanceColor.needsUpdate = true;
  lavaBombs.visible = false;
  lavaBombs.frustumCulled = false;
  volcanoGroup.add(lavaBombs);
  disposables.push(bombGeo, bombMat);

  const lavaBombSeeds = Array.from({ length: bombCount }, (_, i) => {
    const theta = i * 2.3999632;
    const speedOut = 0.45 + ((i * 13) % 13) * 0.095;
    return {
      vx: Math.cos(theta) * speedOut,
      vy: 2.45 + ((i * 7) % 12) * 0.22,
      vz: Math.sin(theta) * speedOut,
      phaseOffset: (i / bombCount) * 1.45,
      scale: 0.5 + ((i * 17) % 9) * 0.11,
    };
  });

  // Crater Blast Shockwave Ring at moment of eruption (t = 3.0s)
  const shockGeo = new THREE.RingGeometry(0.42, 0.54, 32);
  shockGeo.rotateX(-Math.PI / 2);
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0xfed7aa,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shockRing = new THREE.Mesh(shockGeo, shockRingMat);
  shockRing.position.set(0, 1.48, 0);
  shockRing.visible = false;
  volcanoGroup.add(shockRing);
  disposables.push(shockGeo, shockRingMat);

  // Secondary Parasitic Flank Scoria Cone / Hydrothermal Fumarole Vent
  const flankGeo = new THREE.ConeGeometry(0.24, 0.26, 12, 1, false);
  const flankMat = new THREE.MeshStandardMaterial({
    color: 0x302925,
    emissive: new THREE.Color('#9a3412'),
    emissiveIntensity: 0.22,
    roughness: 0.94,
    metalness: 0.04,
  });
  const flankVentMesh = new THREE.Mesh(flankGeo, flankMat);
  flankVentMesh.position.set(0.84, 0.42, 0.56);
  flankVentMesh.rotation.z = -0.22;
  flankVentMesh.castShadow = true;
  volcanoGroup.add(flankVentMesh);
  disposables.push(flankGeo, flankMat);

  return {
    lavaStreams,
    lavaApronPool,
    lavaApronPoolMat,
    lavaSideDelta,
    lavaSideDeltaMat,
    fountainJetGroup,
    fountainJetUniforms,
    fountainSparks,
    fountainSparkSeeds,
    lavaBombs,
    lavaBombSeeds,
    shockRing,
    shockRingMat,
    flankVentMesh,
    lavaUniforms,
    disposables,
  };
}

export interface SkyDomeAssembly {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
  };
  disposables: Array<{ dispose: () => void }>;
}

/** Atmospheric sky dome with vertical Rayleigh horizon gradient */
export function createAtmosphericSkyDome(): SkyDomeAssembly {
  const geo = new THREE.SphereGeometry(42, 24, 16);
  const uniforms = {
    uTopColor: { value: new THREE.Color('#0b1426') },
    uHorizonColor: { value: new THREE.Color('#192c49') },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
varying vec3 vWorldPosition;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPosition = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
    fragmentShader: `
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
varying vec3 vWorldPosition;
void main() {
  float h = normalize(vWorldPosition).y;
  float t = smoothstep(-0.48, 0.38, h);
  gl_FragColor = vec4(mix(uHorizonColor, uTopColor, t), 1.0);
}`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms, disposables: [geo, mat] };
}

export interface HydroExtractionAssembly {
  root: THREE.Group;
  drillRigGroup: THREE.Group;
  drillString: THREE.Group;
  rotaryHead: THREE.Mesh;
  aquiferPulseRing: THREE.Mesh;
  pumpWellheadGroup: THREE.Group;
  drawdownRing: THREE.Mesh;
  waterTowerGroup: THREE.Group;
  riserPipeMesh: THREE.Mesh;
  towerWaterLevelMesh: THREE.Mesh;
  filterExportGroup: THREE.Group;
  waterFlowMesh: THREE.InstancedMesh;
  waterFlowCurves: THREE.CatmullRomCurve3[];
  waterFlowCount: number;
  disposables: Array<{ dispose: () => void }>;
}

/** Realistic 4-stage Groundwater Drilling, Borehole Pumping, Water Tower & Filtration Complex */
export function createHydroExtractionAssembly(
  steelMat: THREE.MeshStandardMaterial,
  darkIronMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  concreteMat: THREE.MeshStandardMaterial,
  tankSteelMap: THREE.Texture,
  tankNormalMap: THREE.Texture,
  tankRoughnessMap: THREE.Texture,
): HydroExtractionAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();

  // Positioned in the open front-right clearing directly visible to the Isometric camera & cutaway
  const boreX = 1.08;
  const boreZ = 2.04;
  const boreGroundY = 0.325 + computeTerrainHeight(boreX, boreZ);

  const towerX = 1.12;
  const towerZ = 0.54;
  const towerGroundY = 0.325 + computeTerrainHeight(towerX, towerZ);

  const filterX = 1.72;
  const filterZ = 1.82;
  const filterGroundY = 0.325 + computeTerrainHeight(filterX, filterZ);

  const hydroBluePaintMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    normalMap: tankNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.36,
    metalness: 0.44,
  });
  const towerEnamelMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    map: tankSteelMap,
    normalMap: tankNormalMap,
    roughnessMap: tankRoughnessMap,
    roughness: 0.32,
    metalness: 0.62,
  });
  const waterGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 1.25,
    roughness: 0.14,
    metalness: 0.18,
  });
  disposables.push(hydroBluePaintMat, towerEnamelMat, waterGlowMat);

  // --- STAGE 2: Mobile Crawler Hydrogeological Water-Well Drilling Rig ---
  const drillRigGroup = new THREE.Group();
  drillRigGroup.position.set(boreX, boreGroundY, boreZ);

  const rigPadGeo = new THREE.BoxGeometry(1.06, 0.08, 0.86);
  const rigPad = new THREE.Mesh(rigPadGeo, concreteMat);
  rigPad.position.set(-0.2, 0.04, -0.02);
  rigPad.castShadow = true;
  rigPad.receiveShadow = true;
  drillRigGroup.add(rigPad);

  // Crawler tracks & truck deck sitting beside borehole
  const trackGeo = new THREE.BoxGeometry(0.72, 0.13, 0.15);
  [-0.22, 0.22].forEach((tz) => {
    const track = new THREE.Mesh(trackGeo, darkIronMat);
    track.position.set(-0.34, 0.145, tz);
    track.castShadow = true;
    drillRigGroup.add(track);
  });

  const deckGeo = new THREE.BoxGeometry(0.68, 0.19, 0.44);
  const rigDeck = new THREE.Mesh(deckGeo, hydroBluePaintMat);
  rigDeck.position.set(-0.34, 0.29, 0);
  rigDeck.castShadow = true;
  drillRigGroup.add(rigDeck);

  // Operator cab & diesel powerpack on rig chassis
  const cabGeo = new THREE.BoxGeometry(0.24, 0.28, 0.36);
  const rigCab = new THREE.Mesh(cabGeo, steelMat);
  rigCab.position.set(-0.52, 0.51, 0);
  rigCab.castShadow = true;
  drillRigGroup.add(rigCab);

  // Mud circulation pit / cuttings basin beside borehole
  const mudPitGeo = new THREE.BoxGeometry(0.32, 0.07, 0.28);
  const mudPit = new THREE.Mesh(mudPitGeo, darkIronMat);
  mudPit.position.set(0.22, 0.095, 0.2);
  drillRigGroup.add(mudPit);

  // Hydraulic stabilizer jacks (grounded onto concrete pad)
  const jackGeo = new THREE.CylinderGeometry(0.026, 0.034, 0.22, 8);
  [
    [-0.64, -0.28],
    [-0.64, 0.28],
    [-0.04, -0.28],
    [-0.04, 0.28],
  ].forEach(([jx, jz]) => {
    const jack = new THREE.Mesh(jackGeo, steelMat);
    jack.position.set(jx, 0.17, jz);
    drillRigGroup.add(jack);
  });

  // Vertical hydraulic drill mast positioned directly over borehole (local x = 0, z = 0)
  const mastRailGeo = new THREE.BoxGeometry(0.05, 1.48, 0.05);
  [-0.1, 0.1].forEach((mz) => {
    const rail = new THREE.Mesh(mastRailGeo, steelMat);
    rail.position.set(0.04, 0.82, mz);
    rail.castShadow = true;
    drillRigGroup.add(rail);
  });

  const mastCrownGeo = new THREE.BoxGeometry(0.16, 0.075, 0.26);
  const mastCrown = new THREE.Mesh(mastCrownGeo, hydroBluePaintMat);
  mastCrown.position.set(0.04, 1.56, 0);
  drillRigGroup.add(mastCrown);

  // Sliding top-drive rotary head
  const rotaryHeadGeo = new THREE.BoxGeometry(0.2, 0.15, 0.22);
  const rotaryHead = new THREE.Mesh(rotaryHeadGeo, hydroBluePaintMat);
  rotaryHead.position.set(0, 0.98, 0);
  rotaryHead.castShadow = true;
  drillRigGroup.add(rotaryHead);

  // Rotating steel drill pipe + helical auger flutes descending visibly through gap into limestone aquifer
  const drillString = new THREE.Group();
  const pipeGeo = new THREE.CylinderGeometry(0.036, 0.036, 2.28, 12);
  const pipeMesh = new THREE.Mesh(pipeGeo, steelMat);
  pipeMesh.position.y = 0.14;
  const bitGeo = new THREE.ConeGeometry(0.082, 0.2, 12);
  bitGeo.rotateX(Math.PI);
  const bitMesh = new THREE.Mesh(bitGeo, brassMat);
  bitMesh.position.y = -1.02;
  const augerRingGeo = new THREE.TorusGeometry(0.064, 0.017, 6, 14);
  augerRingGeo.rotateX(Math.PI / 2);
  [-0.86, -0.66, -0.46, -0.26, -0.06].forEach((ay) => {
    const flight = new THREE.Mesh(augerRingGeo, darkIronMat);
    flight.position.y = ay;
    drillString.add(flight);
  });
  drillString.add(pipeMesh, bitMesh);
  drillRigGroup.add(drillString);

  // Hydraulic / aquifer breach ripple visible in the strata gap and around drill bit
  const pulseGeo = new THREE.RingGeometry(0.16, 0.25, 24);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const aquiferPulseRing = new THREE.Mesh(pulseGeo, pulseMat);
  aquiferPulseRing.position.y = -0.68;
  drillRigGroup.add(aquiferPulseRing);
  root.add(drillRigGroup);

  // --- STAGE 3 & 4: Submersible Borehole Wellhead & Perforated Aquifer Intake Screen ---
  const pumpWellheadGroup = new THREE.Group();
  pumpWellheadGroup.position.set(boreX, boreGroundY, boreZ);

  const wellApronGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.08, 20);
  const wellApron = new THREE.Mesh(wellApronGeo, concreteMat);
  wellApron.position.y = 0.04;
  wellApron.castShadow = true;
  wellApron.receiveShadow = true;
  pumpWellheadGroup.add(wellApron);

  const boreCasingGeo = new THREE.CylinderGeometry(0.056, 0.056, 1.28, 14);
  const boreCasing = new THREE.Mesh(boreCasingGeo, steelMat);
  boreCasing.position.y = -0.26;
  pumpWellheadGroup.add(boreCasing);

  // Perforated stainless intake screen inside limestone aquifer + strata gap
  const screenGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.38, 14);
  const screenMesh = new THREE.Mesh(screenGeo, waterGlowMat);
  screenMesh.position.y = -0.82;
  pumpWellheadGroup.add(screenMesh);

  const headFlangeGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.09, 16);
  const headFlange = new THREE.Mesh(headFlangeGeo, hydroBluePaintMat);
  headFlange.position.y = 0.36;
  const motorBodyGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.26, 14);
  const motorBody = new THREE.Mesh(motorBodyGeo, darkIronMat);
  motorBody.position.y = 0.54;
  const valveWheelGeo = new THREE.TorusGeometry(0.075, 0.016, 8, 16);
  const valveWheel = new THREE.Mesh(valveWheelGeo, brassMat);
  valveWheel.position.set(0.12, 0.42, 0);
  valveWheel.rotation.y = Math.PI / 2;
  pumpWellheadGroup.add(headFlange, motorBody, valveWheel);

  const drawdownMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const drawdownRing = new THREE.Mesh(pulseGeo, drawdownMat);
  drawdownRing.position.y = -0.68;
  pumpWellheadGroup.add(drawdownRing);
  root.add(pumpWellheadGroup);

  // --- STAGE 3 & 4: Elevated Cylindrical Water Tower with Sight-Glass Gauge facing Camera ---
  const waterTowerGroup = new THREE.Group();
  waterTowerGroup.position.set(towerX, towerGroundY, towerZ);
  waterTowerGroup.rotation.y = 0.45; // Rotate sight-glass toward isometric camera

  const towerPadGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.08, 24);
  const towerPad = new THREE.Mesh(towerPadGeo, concreteMat);
  towerPad.position.y = 0.04;
  towerPad.castShadow = true;
  towerPad.receiveShadow = true;
  waterTowerGroup.add(towerPad);

  const legGeo = new THREE.CylinderGeometry(0.028, 0.036, 0.68, 8);
  [
    [-0.27, -0.27],
    [0.27, -0.27],
    [-0.27, 0.27],
    [0.27, 0.27],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, darkIronMat);
    leg.position.set(lx, 0.38, lz);
    leg.castShadow = true;
    waterTowerGroup.add(leg);
  });

  // Central riser column under water tower
  const towerStemGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.68, 12);
  const towerStem = new THREE.Mesh(towerStemGeo, hydroBluePaintMat);
  towerStem.position.y = 0.38;
  waterTowerGroup.add(towerStem);

  const tankDrumGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.78, 28);
  const tankDrum = new THREE.Mesh(tankDrumGeo, towerEnamelMat);
  tankDrum.position.y = 1.08;
  tankDrum.castShadow = true;
  tankDrum.receiveShadow = true;
  waterTowerGroup.add(tankDrum);

  const bandGeo = new THREE.TorusGeometry(0.456, 0.018, 8, 28);
  bandGeo.rotateX(Math.PI / 2);
  const topBand = new THREE.Mesh(bandGeo, hydroBluePaintMat);
  topBand.position.y = 1.36;
  const botBand = new THREE.Mesh(bandGeo, hydroBluePaintMat);
  botBand.position.y = 0.78;
  waterTowerGroup.add(topBand, botBand);

  const roofGeo = new THREE.ConeGeometry(0.47, 0.2, 28);
  const roof = new THREE.Mesh(roofGeo, hydroBluePaintMat);
  roof.position.y = 1.56;
  waterTowerGroup.add(roof);

  // Prominent Sight-glass water level gauge facing Isometric camera
  const gaugeBackGeo = new THREE.BoxGeometry(0.15, 0.62, 0.06);
  const gaugeBack = new THREE.Mesh(gaugeBackGeo, darkIronMat);
  gaugeBack.position.set(0, 1.08, 0.44);
  waterTowerGroup.add(gaugeBack);

  const gaugeFillGeo = new THREE.BoxGeometry(0.09, 0.54, 0.035);
  gaugeFillGeo.translate(0, 0.27, 0);
  const towerWaterLevelMesh = new THREE.Mesh(gaugeFillGeo, waterGlowMat);
  towerWaterLevelMesh.position.set(0, 0.81, 0.465);
  waterTowerGroup.add(towerWaterLevelMesh);

  root.add(waterTowerGroup);

  // --- Water Flow Curves & Surface Riser / Filtration Export Pipes ---
  const waterFlowCurves = [
    // 0: Upward borehole lift from limestone aquifer into wellhead
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(boreX, boreGroundY - 0.88, boreZ),
      new THREE.Vector3(boreX, boreGroundY - 0.22, boreZ),
      new THREE.Vector3(boreX, boreGroundY + 0.36, boreZ),
    ]),
    // 1: Wellhead -> Elevated Water Tower riser pipe
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(boreX, boreGroundY + 0.36, boreZ),
      new THREE.Vector3(1.1, Math.max(boreGroundY, towerGroundY) + 0.28, 1.32),
      new THREE.Vector3(towerX, towerGroundY + 0.72, towerZ + 0.3),
    ]),
    // 2: Water Tower -> Twin-Vessel Filtration Skid -> Municipal Distribution Pipe
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(towerX + 0.32, towerGroundY + 0.74, towerZ + 0.22),
      new THREE.Vector3(1.52, Math.max(towerGroundY, filterGroundY) + 0.36, 1.2),
      new THREE.Vector3(filterX, filterGroundY + 0.38, filterZ),
      new THREE.Vector3(2.14, filterGroundY + 0.18, 2.18),
      new THREE.Vector3(2.42, filterGroundY + 0.16, 2.38),
    ]),
  ];

  const riserPipeGeo = new THREE.TubeGeometry(waterFlowCurves[1], 22, 0.042, 10, false);
  const riserPipeMesh = new THREE.Mesh(riserPipeGeo, steelMat);
  riserPipeMesh.castShadow = true;
  root.add(riserPipeMesh);

  // --- STAGE 4: Twin-Vessel Dual-Media Filtration Skid & Distribution Flow Meter ---
  const filterExportGroup = new THREE.Group();

  const filterSkidGeo = new THREE.BoxGeometry(0.68, 0.08, 0.44);
  const filterSkid = new THREE.Mesh(filterSkidGeo, concreteMat);
  filterSkid.position.set(filterX, filterGroundY + 0.04, filterZ);
  filterSkid.castShadow = true;
  filterSkid.receiveShadow = true;

  const filterVesselGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.56, 18);
  const filterVessel1 = new THREE.Mesh(filterVesselGeo, hydroBluePaintMat);
  filterVessel1.position.set(filterX - 0.14, filterGroundY + 0.36, filterZ - 0.04);
  filterVessel1.castShadow = true;
  const filterVessel2 = new THREE.Mesh(filterVesselGeo, towerEnamelMat);
  filterVessel2.position.set(filterX + 0.16, filterGroundY + 0.36, filterZ + 0.04);
  filterVessel2.castShadow = true;

  const vesselCapGeo = new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const cap1 = new THREE.Mesh(vesselCapGeo, brassMat);
  cap1.position.set(filterX - 0.14, filterGroundY + 0.64, filterZ - 0.04);
  const cap2 = new THREE.Mesh(vesselCapGeo, hydroBluePaintMat);
  cap2.position.set(filterX + 0.16, filterGroundY + 0.64, filterZ + 0.04);

  const exportPipeGeo = new THREE.TubeGeometry(waterFlowCurves[2], 24, 0.04, 10, false);
  const exportPipeMesh = new THREE.Mesh(exportPipeGeo, steelMat);
  exportPipeMesh.castShadow = true;

  const meterGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.13, 14);
  const meterMesh = new THREE.Mesh(meterGeo, brassMat);
  meterMesh.position.set(2.14, filterGroundY + 0.2, 2.18);

  filterExportGroup.add(filterSkid, filterVessel1, filterVessel2, cap1, cap2, exportPipeMesh, meterMesh);
  root.add(filterExportGroup);

  // Flowing groundwater droplets inside borehole / riser / distribution pipes
  const waterFlowCount = 26;
  const dropGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const waterFlowMesh = new THREE.InstancedMesh(dropGeo, waterGlowMat, waterFlowCount);
  waterFlowMesh.frustumCulled = false;
  root.add(waterFlowMesh);

  disposables.push(
    rigPadGeo,
    trackGeo,
    deckGeo,
    cabGeo,
    mudPitGeo,
    jackGeo,
    mastRailGeo,
    mastCrownGeo,
    rotaryHeadGeo,
    pipeGeo,
    bitGeo,
    augerRingGeo,
    pulseGeo,
    pulseMat,
    wellApronGeo,
    boreCasingGeo,
    screenGeo,
    headFlangeGeo,
    motorBodyGeo,
    valveWheelGeo,
    drawdownMat,
    towerPadGeo,
    legGeo,
    towerStemGeo,
    tankDrumGeo,
    bandGeo,
    roofGeo,
    gaugeBackGeo,
    gaugeFillGeo,
    riserPipeGeo,
    filterSkidGeo,
    filterVesselGeo,
    vesselCapGeo,
    exportPipeGeo,
    meterGeo,
    dropGeo,
  );

  return {
    root,
    drillRigGroup,
    drillString,
    rotaryHead,
    aquiferPulseRing,
    pumpWellheadGroup,
    drawdownRing,
    waterTowerGroup,
    riserPipeMesh,
    towerWaterLevelMesh,
    filterExportGroup,
    waterFlowMesh,
    waterFlowCurves,
    waterFlowCount,
    disposables,
  };
}

