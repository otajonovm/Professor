import * as THREE from 'three';

function hash2D(ix: number, iy: number, seed: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * smoothNoise2D(x * freq, y * freq, seed + i * 17);
    norm += amplitude;
    amplitude *= 0.5;
    freq *= 2.02;
  }
  return value / norm;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.max(0, Math.min(255, Math.round(a + (b - a) * t)));
}

/** Computes a crisp tangent-space normal map from a scalar height buffer via Sobel gradient */
function buildNormalMapFromHeight(
  heights: Float32Array,
  w: number,
  h: number,
  strength: number,
  wrapX = true,
  wrapY = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const sample = (x: number, y: number) => {
    const sx = wrapX ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const sy = wrapY ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return heights[sy * w + sx];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      img.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrapX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrapY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  return tex;
}

export interface RockTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createGeologicalTextureSet(
  baseHex: string,
  bandHex: string,
  grainHex: string,
  seed: number,
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 1,
): RockTextureSet {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const cBase = hexToRgb(baseHex);
  const cBand = hexToRgb(bandHex);
  const cGrain = hexToRgb(grainHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const warp = fbm2D(u * 5.2, v * 5.2, seed + 5, 4) * 0.32;
      const strata = Math.sin((v + warp) * Math.PI * 18) * 0.5 + 0.5;
      const fineStrata = Math.sin((v * 2.7 + warp * 1.4) * Math.PI * 26) * 0.5 + 0.5;
      const micro = fbm2D(u * 26, v * 26, seed + 29, 5);
      const speck = hash2D(x, y, seed + 99);
      const crack1 = Math.abs(fbm2D(u * 10, v * 10, seed + 71, 4) - 0.5);
      const crack2 = Math.abs(fbm2D(u * 22, v * 14, seed + 113, 3) - 0.5);
      const isFissure = Math.max(
        crack1 < 0.036 ? (0.036 - crack1) / 0.036 : 0,
        crack2 < 0.025 ? ((0.025 - crack2) / 0.025) * 0.65 : 0,
      );

      const hVal = Math.max(0, Math.min(1, micro * 0.52 + strata * 0.28 + fineStrata * 0.14 - isFissure * 0.72));
      heights[y * size + x] = hVal;

      const idx = (y * size + x) * 4;
      const mix1 = strata * 0.52 + fineStrata * 0.22 + micro * 0.26;
      let r = lerpChannel(cBase[0], cBand[0], mix1);
      let g = lerpChannel(cBase[1], cBand[1], mix1);
      let b = lerpChannel(cBase[2], cBand[2], mix1);

      const grainAmount = micro * 0.42 + (speck - 0.5) * 0.14;
      r = lerpChannel(r, cGrain[0], Math.max(0, grainAmount));
      g = lerpChannel(g, cGrain[1], Math.max(0, grainAmount));
      b = lerpChannel(b, cGrain[2], Math.max(0, grainAmount));

      // Dark crevice AO inside fissures
      const ao = 1 - isFissure * 0.68;
      aImg.data[idx] = Math.max(0, Math.min(255, Math.round(r * ao)));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * ao)));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * ao)));
      aImg.data[idx + 3] = 255;

      const roughVal = Math.max(105, Math.min(248, Math.round((0.54 + (1 - strata) * 0.2 + isFissure * 0.22 + (speck - 0.5) * 0.08) * 255)));
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = buildNormalMapFromHeight(heights, size, size, 2.8, true, true);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  [map, normalMap, roughnessMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
  });

  return { map, normalMap, roughnessMap };
}

export function createTopTerrainBiomeMaps(
  slabW: number,
  slabD: number,
  maxAnisotropy: number,
): RockTextureSet {
  const w = 1024;
  const h = 768;
  const canvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  canvas.width = roughCanvas.width = w;
  canvas.height = roughCanvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  const darkSlate: [number, number, number] = [52, 56, 62];
  const weatheredShale: [number, number, number] = [84, 78, 69];
  const volcanicTephra: [number, number, number] = [34, 33, 37];
  const cooledBasalt: [number, number, number] = [24, 24, 28];
  const deepForestSoil: [number, number, number] = [32, 49, 29];
  const alpineMoss: [number, number, number] = [54, 82, 42];
  const wetRiverSilt: [number, number, number] = [26, 29, 25];
  const gravelPad: [number, number, number] = [86, 82, 76];

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const v = py / h;
      const wx = (u - 0.5) * slabW;
      const wz = (v - 0.5) * slabD;

      const n1 = fbm2D(u * 11, v * 11, 41, 5);
      const n2 = fbm2D(u * 36, v * 36, 93, 4);
      const pebbles = Math.pow(fbm2D(u * 68, v * 52, 147, 3), 2.1);

      // Distance to volcano cone (-1.75, -0.45)
      const dVolcano = Math.hypot(wx + 1.75, wz + 0.45);
      // Distance to spring center (0.25, 1.25)
      const dSpring = Math.hypot(wx - 0.25, wz - 1.25);
      // Distance to eco-oasis zone
      const dOasis = Math.hypot((wx - 0.25) * 0.88, (wz - 1.08) * 0.78);
      // Industrial compacted pad zone (wx > 1.35)
      const industrialBlend = Math.max(0, Math.min(1, (wx - 1.25 + (n1 - 0.5) * 0.35) / 0.75));

      let r = lerpChannel(darkSlate[0], weatheredShale[0], n1 * 0.65);
      let g = lerpChannel(darkSlate[1], weatheredShale[1], n1 * 0.65);
      let b = lerpChannel(darkSlate[2], weatheredShale[2], n1 * 0.65);
      let rough = 0.88;
      let microH = n1 * 0.55 + n2 * 0.3 + pebbles * 0.15;

      // Volcanic tephra & basalt apron
      if (dVolcano < 2.35) {
        const vt = Math.pow(Math.max(0, 1 - dVolcano / 2.35), 0.72);
        const vr = lerpChannel(cooledBasalt[0], volcanicTephra[0], n2);
        const vg = lerpChannel(cooledBasalt[1], volcanicTephra[1], n2);
        const vb = lerpChannel(cooledBasalt[2], volcanicTephra[2], n2);
        r = lerpChannel(r, vr, vt * 0.92);
        g = lerpChannel(g, vg, vt * 0.92);
        b = lerpChannel(b, vb, vt * 0.92);
        microH += vt * pebbles * 0.35;
      }

      // Riparian forest moss & humus
      if (dOasis < 1.95) {
        const ot = Math.pow(Math.max(0, 1 - dOasis / 1.95), 0.78);
        const grassR = lerpChannel(deepForestSoil[0], alpineMoss[0], n1 * 0.7 + n2 * 0.3);
        const grassG = lerpChannel(deepForestSoil[1], alpineMoss[1], n1 * 0.7 + n2 * 0.3);
        const grassB = lerpChannel(deepForestSoil[2], alpineMoss[2], n1 * 0.7 + n2 * 0.3);
        r = lerpChannel(r, grassR, ot * 0.9);
        g = lerpChannel(g, grassG, ot * 0.9);
        b = lerpChannel(b, grassB, ot * 0.9);
        rough = 0.94;
      }

      // Wet dark muddy shore around spring basin (radius ~0.68)
      if (dSpring < 0.78) {
        const st = Math.max(0, 1 - dSpring / 0.78);
        r = lerpChannel(r, wetRiverSilt[0], st * 0.85);
        g = lerpChannel(g, wetRiverSilt[1], st * 0.85);
        b = lerpChannel(b, wetRiverSilt[2], st * 0.85);
        rough = 0.94 - st * 0.62;
      }

      // Compacted industrial gravel & subtle oil grime around oil pad
      if (industrialBlend > 0) {
        const padR = lerpChannel(weatheredShale[0], gravelPad[0], n2);
        const padG = lerpChannel(weatheredShale[1], gravelPad[1], n2);
        const padB = lerpChannel(weatheredShale[2], gravelPad[2], n2);
        r = lerpChannel(r, padR, industrialBlend * 0.82);
        g = lerpChannel(g, padG, industrialBlend * 0.82);
        b = lerpChannel(b, padB, industrialBlend * 0.82);
        microH = microH * (1 - industrialBlend * 0.5) + pebbles * industrialBlend * 0.4;
      }

      const grain = (n2 - 0.5) * 26 + (pebbles - 0.3) * 18;
      const idx = (py * w + px) * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(r + grain)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g + grain)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b + grain)));
      img.data[idx + 3] = 255;

      const rv = Math.max(40, Math.min(250, Math.round((rough + (n2 - 0.5) * 0.12) * 255)));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[py * w + px] = microH;
    }
  }

  ctx.putImageData(img, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeight(heights, w, h, 3.4, false, false);
  normalMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

export interface VolcanoTextureSet extends RockTextureSet {
  emissiveMap: THREE.CanvasTexture;
}

export function createVolcanoMaps(maxAnisotropy: number): VolcanoTextureSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  canvas.width = roughCanvas.width = emissiveCanvas.width = size;
  canvas.height = roughCanvas.height = emissiveCanvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const eImg = eCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size; // v=0 outer apron, v~0.76 caldera rim, v=1 inner crater floor
      const warp = fbm2D(u * 12, v * 10, 12, 4) * 0.19;
      const gully = Math.sin(u * Math.PI * 26 + warp * 8.5) * 0.5 + 0.5;
      const aaRib = Math.pow(Math.sin(u * Math.PI * 44 - warp * 5) * 0.5 + 0.5, 2.0);
      const strata = Math.sin(v * Math.PI * 24 + fbm2D(u * 14, v * 14, 33, 3) * 2.4) * 0.5 + 0.5;
      const grit = fbm2D(u * 38, v * 30, 57, 5);
      const crackNoise = Math.abs(fbm2D(u * 18, v * 18, 103, 4) - 0.5);

      // Oxidized iron-rich red-brown scoria on upper flanks
      const scoriaBand = v > 0.38 && v < 0.78 ? Math.sin(((v - 0.38) / 0.4) * Math.PI) : 0;
      const scoriaMix = scoriaBand * Math.max(0, grit - 0.35) * 1.45;

      // Hydrothermal sulfur/ochre rim crust near upper caldera lip
      const isUpperRim = v > 0.62 && v < 0.85;
      const sulfurHint = isUpperRim ? Math.max(0, grit - 0.46) * 2.5 : 0;

      // Scorched obsidian crater bowl & crisp tight thermal fissure veins near rim only
      const innerCrater = v > 0.8 ? Math.min(1, (v - 0.8) / 0.2) : 0;
      const rimFissure =
        v > 0.72
          ? (crackNoise < 0.03 ? (0.03 - crackNoise) / 0.03 : 0) * Math.min(1, (v - 0.72) / 0.18)
          : 0;
      const heatGlow = Math.min(1, innerCrater * 0.65 + rimFissure * 0.92);

      const base = 20 + grit * 28 + gully * 14 + strata * 9 - aaRib * 8;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(
        255,
        Math.round(base + scoriaMix * 56 + sulfurHint * 82 + heatGlow * 95 - innerCrater * 10),
      );
      img.data[idx + 1] = Math.min(
        255,
        Math.round(base + scoriaMix * 16 + sulfurHint * 52 + heatGlow * 20 - innerCrater * 12),
      );
      img.data[idx + 2] = Math.min(
        255,
        Math.round(base * 0.92 + scoriaMix * 6 - innerCrater * 14),
      );
      img.data[idx + 3] = 255;

      eImg.data[idx] = Math.min(255, Math.round(heatGlow * 255));
      eImg.data[idx + 1] = Math.min(255, Math.round(Math.pow(heatGlow, 1.55) * 105));
      eImg.data[idx + 2] = Math.min(255, Math.round(Math.pow(heatGlow, 2.5) * 18));
      eImg.data[idx + 3] = 255;

      const rv = Math.max(
        115,
        Math.min(250, Math.round((0.88 - gully * 0.14 + aaRib * 0.08 + (grit - 0.5) * 0.14) * 255)),
      );
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      heights[y * size + x] = grit * 0.46 + gully * 0.34 + aaRib * 0.12 + strata * 0.08 - rimFissure * 0.3;
    }
  }

  ctx.putImageData(img, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeight(heights, size, size, 4.1, true, false);
  normalMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap, emissiveMap };
}

export function createMagmaFissureMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 128;
  const albedoCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  albedoCanvas.width = emissiveCanvas.width = w;
  albedoCanvas.height = emissiveCanvas.height = h;

  const aCtx = albedoCanvas.getContext('2d')!;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);
  const eImg = eCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const n = fbm2D(u * 14, v * 6, 88, 4);
      const veinField = Math.abs(fbm2D(u * 12, v * 6.0, 131, 4) - 0.5);
      // Primary magma chamber reservoir directly under stratovolcano (u ≈ 0.26)
      const pocketDist = Math.hypot((u - 0.26) * 2.15, (v - 0.48) * 1.45);
      const pocketCore = Math.max(0, 1 - pocketDist * 1.38);
      // Upward feeder dike neck climbing toward top of magma layer at u ≈ 0.26
      const dikeDist = Math.abs(u - 0.26 + Math.sin(v * 7) * 0.014);
      const dikeCore = v > 0.35 ? Math.max(0, 1 - dikeDist * 18) * ((v - 0.35) / 0.65) : 0;
      const crackGlow = veinField < 0.062 ? (0.062 - veinField) / 0.062 : 0;
      const edgeFadeX = Math.min(1, Math.min(u, 1 - u) / 0.07);
      const edgeFadeY = Math.min(1, Math.min(v, 1 - v) / 0.12);
      const edgeFade = edgeFadeX * edgeFadeY;
      const heat = Math.min(
        1,
        Math.max(pocketCore * 0.96, dikeCore * 0.9, crackGlow * (0.52 + pocketCore * 0.66)) * edgeFade,
      );

      const idx = (y * w + x) * 4;
      const rock = 18 + n * 24;
      aImg.data[idx] = Math.min(255, Math.round(rock + heat * 205));
      aImg.data[idx + 1] = Math.min(255, Math.round(rock + heat * 84));
      aImg.data[idx + 2] = Math.min(255, Math.round(rock + heat * 16));
      aImg.data[idx + 3] = 255;

      eImg.data[idx] = Math.min(255, Math.round(heat * 255));
      eImg.data[idx + 1] = Math.min(255, Math.round(Math.pow(heat, 1.35) * 185));
      eImg.data[idx + 2] = Math.min(255, Math.round(Math.pow(heat, 2.2) * 68));
      eImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap };
}

export function createSmokePuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 2 - 1;
      const v = (y / size) * 2 - 1;
      const dist = Math.hypot(u, v);
      const wispy = fbm2D(u * 2.8 + 3, v * 2.8 + 3, 21, 4);
      const radial = Math.max(0, 1 - dist * (0.95 + (1 - wispy) * 0.45));
      const alpha = Math.pow(radial, 2.0) * 190;

      const shade = Math.round(138 + wispy * 74);
      const idx = (y * size + x) * 4;
      img.data[idx] = shade;
      img.data[idx + 1] = shade;
      img.data[idx + 2] = shade;
      img.data[idx + 3] = Math.max(0, Math.min(255, Math.round(alpha)));
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAquiferSeepageMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 128;
  const albedoCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  albedoCanvas.width = emissiveCanvas.width = w;
  albedoCanvas.height = emissiveCanvas.height = h;

  const aCtx = albedoCanvas.getContext('2d')!;
  const eCtx = emissiveCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(w, h);
  const eImg = eCtx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const warp = fbm2D(u * 7, v * 4.5, 37, 4) * 0.22;
      const bedding = Math.sin((v + warp) * Math.PI * 14) * 0.5 + 0.5;
      const pores = fbm2D(u * 32, v * 16, 61, 4);
      const fissure1 = Math.abs(fbm2D(u * 16, v * 8, 107, 4) - 0.5);
      const fissure2 = Math.abs(fbm2D(u * 28, v * 12, 163, 3) - 0.5);
      const crack = Math.max(
        fissure1 < 0.048 ? (0.048 - fissure1) / 0.048 : 0,
        fissure2 < 0.035 ? ((0.035 - fissure2) / 0.035) * 0.72 : 0,
      );

      const zoneMask = Math.max(0, Math.min(1, (0.72 - u) / 0.14));
      const edgeFadeX = Math.min(1, Math.min(u, 1 - u) / 0.05);
      const edgeFadeY = Math.min(1, Math.min(v, 1 - v) / 0.14);
      const moisture = Math.min(
        1,
        (bedding * 0.34 + pores * 0.28 + crack * 0.85) * zoneMask * edgeFadeX * edgeFadeY,
      );

      const stone = 82 + pores * 34 + bedding * 20 - crack * 28;
      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.round(stone * (1 - moisture * 0.58) + 14 * moisture);
      aImg.data[idx + 1] = Math.round(stone * (1 - moisture * 0.3) + 88 * moisture);
      aImg.data[idx + 2] = Math.round(stone * (1 - moisture * 0.1) + 142 * moisture);
      aImg.data[idx + 3] = 255;

      const glow = Math.pow(moisture, 1.4);
      eImg.data[idx] = Math.round(glow * 12);
      eImg.data[idx + 1] = Math.round(glow * 128);
      eImg.data[idx + 2] = Math.round(glow * 198);
      eImg.data[idx + 3] = 255;

      heights[y * w + x] = pores * 0.5 + bedding * 0.35 - crack * 0.65;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeight(heights, w, h, 3.0, false, false);
  normalMap.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, normalMap, emissiveMap };
}

export function createWaterNormalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const w1 = Math.sin(u * Math.PI * 10 + v * Math.PI * 6) * 0.35;
      const w2 = Math.cos(u * Math.PI * 14 - v * Math.PI * 12) * 0.25;
      const ripple = fbm2D(u * 12, v * 12, 211, 3) * 0.4;
      heights[y * size + x] = (w1 + w2 + ripple) * 0.5 + 0.5;
    }
  }
  const tex = buildNormalMapFromHeight(heights, size, size, 2.2, true, true);
  tex.repeat.set(2.5, 2.5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createIndustrialSteelMaps(
  baseHex: string,
  maxAnisotropy: number,
  seed = 77,
): RockTextureSet {
  const size = 256;
  const canvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  canvas.width = roughCanvas.width = size;
  canvas.height = roughCanvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const baseRgb = hexToRgb(baseHex);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const brush = smoothNoise2D(u * 6, v * 64, seed) * 0.45 + smoothNoise2D(u * 28, v * 28, seed + 19) * 0.35;
      const seamY = Math.abs((v * 4) % 1 - 0.5) < 0.03 ? 0.4 : 0;
      const grime = Math.max(0, fbm2D(u * 9, v * 9, seed + 51, 3) - 0.55) * 1.4;
      const idx = (y * size + x) * 4;

      const shade = (0.85 + brush * 0.28 - grime * 0.32 - seamY * 0.25);
      img.data[idx] = Math.max(0, Math.min(255, Math.round(baseRgb[0] * shade)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(baseRgb[1] * shade)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(baseRgb[2] * shade)));
      img.data[idx + 3] = 255;

      const rough = Math.max(48, Math.min(235, Math.round((0.28 + grime * 0.48 + seamY * 0.25) * 255)));
      rImg.data[idx] = rough;
      rImg.data[idx + 1] = rough;
      rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;

      heights[y * size + x] = brush * 0.65 - seamY * 0.55 + grime * 0.2;
    }
  }

  ctx.putImageData(img, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeight(heights, size, size, 1.8, true, true);
  normalMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, normalMap, roughnessMap };
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 2 - 1;
      const v = (y / size) * 2 - 1;
      const d = Math.hypot(u, v);
      const radial = Math.max(0, 1 - d);
      const alpha = Math.pow(radial, 1.8) * 240;
      const idx = (y * size + x) * 4;
      img.data[idx] = 240;
      img.data[idx + 1] = 247;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.max(0, Math.min(255, Math.round(alpha)));
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
