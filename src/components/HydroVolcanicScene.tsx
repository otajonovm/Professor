import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CloudRain, Eye, EyeOff, Flame, Layers, RotateCcw, Snowflake, Sun } from 'lucide-react';
import {
  hydroStageSpecs,
  oilStageSpecs,
  type HydroStageId,
  type OilStageId,
  type SceneModeId,
  type WeatherModeId,
} from '../data/portfolioData';
import {
  computeEruptionState,
  computeHydroTowerLevel,
  computeOilStageTankLevel,
  computeTerrainHeight,
  getWeatherPhysicsSpec,
} from '../utils/portfolioLogic';
import {
  createAquiferSeepageMaps,
  createGeologicalTextureSet,
  createIndustrialSteelMaps,
  createMagmaFissureMaps,
  createSmokePuffTexture,
  createSnowflakeTexture,
  createTopTerrainBiomeMaps,
  createVolcanoMaps,
  createWaterNormalTexture,
} from '../utils/proceduralTextures';
import {
  applyCraterLavaShader,
  applyWeatherSurfaceShader,
  createAtmosphericSkyDome,
  createDrillingRigAssembly,
  createEruptionAssembly,
  createHydroExtractionAssembly,
  createNaturalStratumGeometry,
  createRealisticForestAndSedge,
  createStratovolcanoGeometry,
  type WeatherShaderUniforms,
} from '../utils/sceneBuilders';

export interface HydroVolcanicSceneProps {
  mode: SceneModeId;
  onModeChange: (mode: SceneModeId) => void;
  heightClassName?: string;
}

type CameraPreset = 'iso' | 'cross' | 'top';

// Scratch objects allocated once outside any render loop (zero GC in rAF)
const _scratchMatrix = new THREE.Matrix4();
const _scratchPos = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchScale = new THREE.Vector3();
const _scratchTargetPos = new THREE.Vector3();
const _scratchTargetLook = new THREE.Vector3();
const _scratchColor = new THREE.Color();
const _upAxis = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.78)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.34)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

// Helper to keep file clean — slab geometry now comes from createNaturalStratumGeometry in sceneBuilders.ts

export function HydroVolcanicScene({
  mode,
  onModeChange,
  heightClassName = 'h-[480px] sm:h-[520px] lg:h-[560px]',
}: HydroVolcanicSceneProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [explodeAmount, setExplodeAmount] = useState<number>(0.25);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [isolateMode, setIsolateMode] = useState<boolean>(true);
  const [weatherMode, setWeatherMode] = useState<WeatherModeId>('clear');
  const [hydroStage, setHydroStage] = useState<HydroStageId>(2);
  const [oilStage, setOilStage] = useState<OilStageId>(2);
  const [eruptionStatus, setEruptionStatus] = useState<string>('');
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);

  const stateRef = useRef<{
    mode: SceneModeId;
    explode: number;
    cameraPreset: CameraPreset;
    cameraTransitionActive: boolean;
    isolateMode: boolean;
    weather: WeatherModeId;
    hydroStage: HydroStageId;
    oilStage: OilStageId;
    eruptionStartMs: number | null;
  }>({
    mode,
    explode: 0.25,
    cameraPreset: 'iso',
    cameraTransitionActive: false,
    isolateMode: true,
    weather: 'clear',
    hydroStage: 2,
    oilStage: 2,
    eruptionStartMs: null,
  });

  useEffect(() => {
    stateRef.current.mode = mode;
  }, [mode]);

  useEffect(() => {
    stateRef.current.explode = explodeAmount;
  }, [explodeAmount]);

  useEffect(() => {
    stateRef.current.isolateMode = isolateMode;
  }, [isolateMode]);

  useEffect(() => {
    stateRef.current.weather = weatherMode;
  }, [weatherMode]);

  useEffect(() => {
    stateRef.current.hydroStage = hydroStage;
  }, [hydroStage]);

  useEffect(() => {
    stateRef.current.oilStage = oilStage;
  }, [oilStage]);

  const triggerCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    stateRef.current.cameraPreset = preset;
    stateRef.current.cameraTransitionActive = true;
  };

  const triggerVolcanoEruption = () => {
    if (stateRef.current.isolateMode && stateRef.current.mode !== 'geothermal' && stateRef.current.mode !== 'ai-model') {
      onModeChange('geothermal');
    }
    stateRef.current.eruptionStartMs = performance.now();
    setEruptionStatus('3s');
  };

  // Lightweight 200ms timer solely for the UI countdown label during eruption
  useEffect(() => {
    if (!eruptionStatus) return;
    const interval = window.setInterval(() => {
      const startMs = stateRef.current.eruptionStartMs;
      if (startMs === null) {
        setEruptionStatus('');
        return;
      }
      const elapsedSec = (performance.now() - startMs) / 1000;
      const st = computeEruptionState(elapsedSec);
      if (st.phase === 'idle') {
        stateRef.current.eruptionStartMs = null;
        setEruptionStatus('');
      } else if (st.phase === 'countdown') {
        setEruptionStatus(`${st.countdownSeconds}s`);
      } else if (st.phase === 'erupting') {
        setEruptionStatus('Otilmoqda');
      } else {
        setEruptionStatus('Sovimoqda');
      }
    }, 180);
    return () => window.clearInterval(interval);
  }, [eruptionStatus]);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = mountEl.clientWidth || 800;
    const height = mountEl.clientHeight || 540;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color('#090D16');
    scene.background = bgColor;
    const fog = new THREE.FogExp2('#0f1928', 0.018);
    scene.fog = fog;

    const skyDome = createAtmosphericSkyDome();
    scene.add(skyDome.mesh);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.72;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(8.6, 5.2, 9.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 5.6;
    controls.maxDistance = 17.5;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = 0.15;
    controls.target.set(0.15, -0.52, 0.12);
    controls.addEventListener('start', () => {
      stateRef.current.cameraTransitionActive = false;
    });

    // Natural Warm Sunlight + Atmospheric Sky/Earth Hemisphere + Subtle Rim Light
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1c1917, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.5);
    keyLight.position.set(8.0, 11.5, 6.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
    rimLight.position.set(-8, 4.5, -7);
    scene.add(rimLight);

    const magmaLight = new THREE.PointLight(0xf97316, 2.2, 9.5, 2);
    magmaLight.position.set(-1.75, 0.3, 1.1);
    scene.add(magmaLight);

    const hydroLight = new THREE.PointLight(0x0ea5e9, 1.3, 7, 2);
    hydroLight.position.set(0.5, 0.7, 1.6);
    scene.add(hydroLight);

    // High-Resolution Procedural Geological PBR Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const slabW = 7.4;
    const slabD = 5.2;

    const basaltSet = createGeologicalTextureSet('#1c2128', '#2a303a', '#111419', 3, maxAniso, 2, 1);
    const shaleSet = createGeologicalTextureSet('#332f2c', '#47403b', '#221f1c', 13, maxAniso, 2, 1);
    const limestoneSet = createGeologicalTextureSet('#596573', '#707f8f', '#384653', 7, maxAniso, 2, 1);
    const oilRockSet = createGeologicalTextureSet('#110c09', '#271a10', '#582b0b', 43, maxAniso, 2, 1);
    const soilSet = createGeologicalTextureSet('#2f3439', '#42494f', '#22252a', 19, maxAniso, 2, 1);
    const biomeTopMaps = createTopTerrainBiomeMaps(slabW, slabD, maxAniso);
    const volcanoMaps = createVolcanoMaps(maxAniso);
    const magmaFissures = createMagmaFissureMaps(maxAniso);
    const aquiferSeepageMaps = createAquiferSeepageMaps(maxAniso);
    const waterNormalTex = createWaterNormalTexture(maxAniso);
    const industrialSteelMaps = createIndustrialSteelMaps('#9aa6b5', maxAniso, 77);
    const darkIronMaps = createIndustrialSteelMaps('#242b33', maxAniso, 91);
    const smokeTex = createSmokePuffTexture();
    const snowTex = createSnowflakeTexture();
    const shadowTex = createContactShadowTexture();

    const weatherUniforms: WeatherShaderUniforms = {
      uWetAmount: { value: 0 },
      uSnowAmount: { value: 0 },
    };

    const disposables: Array<{ dispose: () => void }> = [
      ...skyDome.disposables,
      basaltSet.map,
      basaltSet.normalMap,
      basaltSet.roughnessMap,
      shaleSet.map,
      shaleSet.normalMap,
      shaleSet.roughnessMap,
      limestoneSet.map,
      limestoneSet.normalMap,
      limestoneSet.roughnessMap,
      oilRockSet.map,
      oilRockSet.normalMap,
      oilRockSet.roughnessMap,
      soilSet.map,
      soilSet.normalMap,
      soilSet.roughnessMap,
      biomeTopMaps.map,
      biomeTopMaps.normalMap,
      biomeTopMaps.roughnessMap,
      volcanoMaps.map,
      volcanoMaps.normalMap,
      volcanoMaps.roughnessMap,
      volcanoMaps.emissiveMap,
      magmaFissures.map,
      magmaFissures.emissiveMap,
      aquiferSeepageMaps.map,
      aquiferSeepageMaps.normalMap,
      aquiferSeepageMaps.emissiveMap,
      waterNormalTex,
      industrialSteelMaps.map,
      industrialSteelMaps.normalMap,
      industrialSteelMaps.roughnessMap,
      darkIronMaps.map,
      darkIronMaps.normalMap,
      darkIronMaps.roughnessMap,
      smokeTex,
      snowTex,
      shadowTex,
      envTexture,
    ];

    // Soft Radial Contact Shadow Plane
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 10.5),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -2.08;
    scene.add(contactShadow);

    const rootGroup = new THREE.Group();
    rootGroup.position.y = 0.44;
    scene.add(rootGroup);

    // 1. Fractured Stratified Geological Crust Blocks (Real Sobel Normal Maps + Craggy Rock Relief)
    const magmaBaseGeo = createNaturalStratumGeometry(slabW, 0.56, slabD, 11);
    const magmaBaseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: basaltSet.map,
      normalMap: basaltSet.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: basaltSet.roughnessMap,
      emissive: new THREE.Color('#2b1008'),
      emissiveIntensity: 0.16,
      roughness: 0.9,
      metalness: 0.06,
    });
    const magmaLayer = new THREE.Mesh(magmaBaseGeo, magmaBaseMat);
    magmaLayer.receiveShadow = true;

    const magmaCutGeo = new THREE.PlaneGeometry(slabW - 0.18, 0.52);
    const magmaCutMat = new THREE.MeshStandardMaterial({
      map: magmaFissures.map,
      emissiveMap: magmaFissures.emissiveMap,
      emissive: new THREE.Color('#ffedd5'),
      emissiveIntensity: 1.45,
      normalMap: basaltSet.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.78,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const magmaFrontCut = new THREE.Mesh(magmaCutGeo, magmaCutMat);
    magmaFrontCut.position.set(0, 0.28, slabD / 2 + 0.045);
    magmaLayer.add(magmaFrontCut);

    // Basalt / Deep Hydrocarbon Reservoir Layer
    const basaltGeo = createNaturalStratumGeometry(slabW, 0.62, slabD, 23);
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: basaltSet.map,
      normalMap: basaltSet.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: basaltSet.roughnessMap,
      roughness: 0.9,
      metalness: 0.06,
    });
    const basaltLayer = new THREE.Mesh(basaltGeo, basaltMat);
    basaltLayer.castShadow = true;
    basaltLayer.receiveShadow = true;

    // Sculpted Natural Hydrocarbon Oil-Bearing Anticline Lens (Neft qatlami)
    const oilLensShape = new THREE.Shape();
    oilLensShape.moveTo(-1.15, -0.02);
    oilLensShape.bezierCurveTo(-0.65, 0.24, 0.55, 0.26, 1.15, -0.02);
    oilLensShape.bezierCurveTo(0.65, -0.18, -0.65, -0.18, -1.15, -0.02);
    const oilLensGeo = new THREE.ExtrudeGeometry(oilLensShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.015,
      bevelThickness: 0.015,
    });
    const oilLensMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: oilRockSet.map,
      normalMap: oilRockSet.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      emissive: new THREE.Color('#451a03'),
      emissiveIntensity: 0.22,
      roughness: 0.26,
      metalness: 0.42,
    });
    const oilFrontLens = new THREE.Mesh(oilLensGeo, oilLensMat);
    oilFrontLens.position.set(2.15, 0.31, slabD / 2 + 0.036);
    basaltLayer.add(oilFrontLens);

    const oilSideLens = new THREE.Mesh(oilLensGeo, oilLensMat);
    oilSideLens.rotation.y = Math.PI / 2;
    oilSideLens.position.set(slabW / 2 + 0.036, 0.31, 0.1);
    basaltLayer.add(oilSideLens);

    // Impermeable Shale / Clay Confining Layer
    const clayGeo = createNaturalStratumGeometry(slabW, 0.34, slabD, 37);
    const clayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: shaleSet.map,
      normalMap: shaleSet.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: shaleSet.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
    });
    const clayLayer = new THREE.Mesh(clayGeo, clayMat);
    clayLayer.castShadow = true;
    clayLayer.receiveShadow = true;

    // Fractured Limestone Aquifer Stratum
    const aquiferGeo = createNaturalStratumGeometry(slabW, 0.66, slabD, 53);
    const aquiferMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: limestoneSet.map,
      normalMap: limestoneSet.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: limestoneSet.roughnessMap,
      emissive: new THREE.Color('#0c4a6e'),
      emissiveIntensity: 0.14,
      roughness: 0.72,
      metalness: 0.06,
    });
    const aquiferLayer = new THREE.Mesh(aquiferGeo, aquiferMat);
    aquiferLayer.castShadow = true;
    aquiferLayer.receiveShadow = true;

    // Natural Fractured Limestone Porous Seepage Panel (NO PIPE — underground groundwater saturation)
    const aquiferSeepageGeo = new THREE.PlaneGeometry(slabW - 0.18, 0.58);
    const aquiferSeepageMat = new THREE.MeshStandardMaterial({
      map: aquiferSeepageMaps.map,
      normalMap: aquiferSeepageMaps.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      emissiveMap: aquiferSeepageMaps.emissiveMap,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.95,
      roughness: 0.42,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const aquiferFrontSeepage = new THREE.Mesh(aquiferSeepageGeo, aquiferSeepageMat);
    aquiferFrontSeepage.position.set(0, 0.33, slabD / 2 + 0.045);
    aquiferLayer.add(aquiferFrontSeepage);

    // Top Soil & High-Resolution Sculpted Biome Surface Terrain
    const topGroup = new THREE.Group();
    const topSlabGeo = createNaturalStratumGeometry(slabW, 0.32, slabD, 71);
    const topSlabMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: soilSet.map,
      normalMap: soilSet.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: soilSet.roughnessMap,
      roughness: 0.9,
      metalness: 0.03,
    });
    applyWeatherSurfaceShader(topSlabMat, weatherUniforms, 'topslab');
    const topSlabMesh = new THREE.Mesh(topSlabGeo, topSlabMat);
    topSlabMesh.castShadow = true;
    topSlabMesh.receiveShadow = true;
    topGroup.add(topSlabMesh);

    const ridgeGeo = new THREE.PlaneGeometry(slabW - 0.1, slabD - 0.1, 96, 68);
    ridgeGeo.rotateX(-Math.PI / 2);
    const posAttr = ridgeGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const pz = posAttr.getZ(i);
      posAttr.setY(i, computeTerrainHeight(px, pz));
    }
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: biomeTopMaps.map,
      normalMap: biomeTopMaps.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: biomeTopMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
    });
    applyWeatherSurfaceShader(ridgeMat, weatherUniforms, 'terrain');
    const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridgeMesh.position.y = 0.325;
    ridgeMesh.castShadow = true;
    ridgeMesh.receiveShadow = true;
    topGroup.add(ridgeMesh);

    rootGroup.add(magmaLayer, basaltLayer, clayLayer, aquiferLayer, topGroup);

    // 2. High-Resolution Eroded Stratovolcano, Crusted Lava Lake, Deep Conduit & 3s Eruption System
    const volcanoGroup = new THREE.Group();
    volcanoGroup.position.set(-1.75, 0.325, -0.45);

    // Eruption Assembly created first so crater lake & flank vent share lavaUniforms
    const eruptionAssembly = createEruptionAssembly(volcanoGroup);
    disposables.push(...eruptionAssembly.disposables);

    const volcanoConeGeo = createStratovolcanoGeometry();
    const volcanoConeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: volcanoMaps.map,
      normalMap: volcanoMaps.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: volcanoMaps.roughnessMap,
      emissiveMap: volcanoMaps.emissiveMap,
      emissive: new THREE.Color('#ff8c38'),
      emissiveIntensity: 0.6,
      roughness: 0.92,
      metalness: 0.04,
    });
    applyWeatherSurfaceShader(volcanoConeMat, weatherUniforms, 'volcano');
    const volcanoConeMesh = new THREE.Mesh(volcanoConeGeo, volcanoConeMat);
    volcanoConeMesh.castShadow = true;
    volcanoConeMesh.receiveShadow = true;
    volcanoGroup.add(volcanoConeMesh);

    const craterLavaGeo = new THREE.CircleGeometry(0.32, 32);
    craterLavaGeo.rotateX(-Math.PI / 2);
    const craterLavaMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color('#ff6a00'),
      emissiveIntensity: 1.6,
      roughness: 0.35,
      metalness: 0.05,
    });
    applyCraterLavaShader(craterLavaMat, eruptionAssembly.lavaUniforms);
    const craterLava = new THREE.Mesh(craterLavaGeo, craterLavaMat);
    craterLava.position.y = 1.2;
    volcanoGroup.add(craterLava);

    // Crater firelight illuminating surrounding cone flanks, ash plume & trees during eruption
    const craterEruptionLight = new THREE.PointLight(0xff6b1a, 0.5, 13.0, 1.8);
    craterEruptionLight.position.set(0, 1.9, 0);
    volcanoGroup.add(craterEruptionLight);

    // Warm flank light hovering near front channeled lava rivers to catch dark basalt levees & boulders
    const lavaGlowLight = new THREE.PointLight(0xff4a08, 0.0, 6.2, 2.0);
    lavaGlowLight.position.set(1.25, 0.68, 0.62);
    volcanoGroup.add(lavaGlowLight);

    // Magma conduit connecting deep magma chamber (-2.68) through fractured strata up to crater throat
    const conduitCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -2.68, 0),
      new THREE.Vector3(0.14, -1.75, 0.05),
      new THREE.Vector3(-0.08, -0.75, -0.04),
      new THREE.Vector3(0.05, 0.25, 0.02),
      new THREE.Vector3(0, 1.18, 0),
    ]);
    const conduitGeo = new THREE.TubeGeometry(conduitCurve, 34, 0.125, 12, false);
    const conduitMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: new THREE.Color('#dc4309'),
      emissiveIntensity: 1.5,
      roughness: 0.38,
      metalness: 0.08,
    });
    const conduitMesh = new THREE.Mesh(conduitGeo, conduitMat);
    volcanoGroup.add(conduitMesh);

    // Rising incandescent magma pulses moving upward from deep chamber into the throat
    const conduitPulseCount = 12;
    const conduitPulseGeo = new THREE.SphereGeometry(0.095, 8, 8);
    const conduitPulseMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const conduitPulseMesh = new THREE.InstancedMesh(conduitPulseGeo, conduitPulseMat, conduitPulseCount);
    conduitPulseMesh.frustumCulled = false;
    volcanoGroup.add(conduitPulseMesh);
    disposables.push(conduitPulseGeo, conduitPulseMat);

    // Weathered Basalt Talus Rocks grounded along the concave volcanic apron
    const boulderGeo = new THREE.DodecahedronGeometry(0.14, 1);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0x3b3f46,
      roughness: 0.94,
      metalness: 0.04,
    });
    applyWeatherSurfaceShader(boulderMat, weatherUniforms, 'boulder');
    const boulderCount = 32;
    const boulderInstances = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
    const boulderColor = new THREE.Color();
    for (let i = 0; i < boulderCount; i++) {
      const ang = (i / boulderCount) * Math.PI * 2 + (i % 3) * 0.1;
      const rad = 1.62 + (i % 4) * 0.15;
      const bx = Math.cos(ang) * rad;
      const bz = Math.sin(ang) * rad;
      const by = computeTerrainHeight(-1.75 + bx, -0.45 + bz) + 0.02;
      _scratchPos.set(bx, by, bz);
      _scratchQuat.setFromAxisAngle(_upAxis, i * 1.1);
      const sc = 0.62 + ((i * 19) % 45) / 100;
      _scratchScale.set(sc * 1.32, sc * 0.62, sc);
      _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
      boulderInstances.setMatrixAt(i, _scratchMatrix);
      boulderColor.setHSL(0.6, 0.08, 0.17 + (i % 4) * 0.04);
      boulderInstances.setColorAt(i, boulderColor);
    }
    if (boulderInstances.instanceColor) boulderInstances.instanceColor.needsUpdate = true;
    boulderInstances.computeBoundingSphere();
    volcanoGroup.add(boulderInstances);

    // Billowing Volcanic Plinian Ash Column, Umbrella Cap & Flank Fumarole Wisps
    const plumeCount = 86;
    const plumePositions = new Float32Array(plumeCount * 3);
    const plumeColors = new Float32Array(plumeCount * 3);
    const plumeGeo = new THREE.BufferGeometry();
    plumeGeo.setAttribute('position', new THREE.BufferAttribute(plumePositions, 3));
    plumeGeo.setAttribute('color', new THREE.BufferAttribute(plumeColors, 3));
    const plumeMat = new THREE.PointsMaterial({
      size: 1.55,
      map: smokeTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      vertexColors: true,
      sizeAttenuation: true,
    });
    const plumePoints = new THREE.Points(plumeGeo, plumeMat);
    plumePoints.frustumCulled = false;
    volcanoGroup.add(plumePoints);

    // Delicate white-grey volcanic steam & sulfurous heat-haze rising off flowing/cooling lava channels
    const lavaSteamCount = 48;
    const lavaSteamPositions = new Float32Array(lavaSteamCount * 3);
    const lavaSteamColors = new Float32Array(lavaSteamCount * 3);
    const lavaSteamGeo = new THREE.BufferGeometry();
    lavaSteamGeo.setAttribute('position', new THREE.BufferAttribute(lavaSteamPositions, 3));
    lavaSteamGeo.setAttribute('color', new THREE.BufferAttribute(lavaSteamColors, 3));
    const lavaSteamMat = new THREE.PointsMaterial({
      size: 0.52,
      map: smokeTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      vertexColors: true,
      sizeAttenuation: true,
    });
    const lavaSteamPoints = new THREE.Points(lavaSteamGeo, lavaSteamMat);
    lavaSteamPoints.visible = false;
    lavaSteamPoints.frustumCulled = false;
    volcanoGroup.add(lavaSteamPoints);
    disposables.push(lavaSteamGeo, lavaSteamMat);

    topGroup.add(volcanoGroup);

    // 3. Natural Subterranean Groundwater Percolation (Internal Rock Pores & Spring Upwelling — NO PIPE)
    const hydroGroup = new THREE.Group();
    const internalSeepageCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.35, 0.42, 0.9),
        new THREE.Vector3(-1.85, 0.31, 0.65),
        new THREE.Vector3(-0.55, 0.27, 0.85),
        new THREE.Vector3(0.25, 0.42, 1.2),
        new THREE.Vector3(0.25, 0.78, 1.25),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.2, 0.24, -0.8),
        new THREE.Vector3(-1.45, 0.22, -0.35),
        new THREE.Vector3(-0.25, 0.28, 0.35),
        new THREE.Vector3(0.25, 0.68, 1.25),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.15, 0.34, slabD / 2 + 0.042),
        new THREE.Vector3(-1.95, 0.24, slabD / 2 + 0.042),
        new THREE.Vector3(-0.85, 0.29, slabD / 2 + 0.042),
        new THREE.Vector3(0.18, 0.38, 1.75),
        new THREE.Vector3(0.25, 0.78, 1.25),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.2, 0.48, -1.6),
        new THREE.Vector3(-0.4, 0.36, -0.7),
        new THREE.Vector3(0.05, 0.34, 0.35),
        new THREE.Vector3(0.25, 0.72, 1.25),
      ]),
    ];

    const tracerGeo = new THREE.SphereGeometry(0.052, 8, 8);
    const tracerMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.1,
    });
    const tracerCount = 48;
    const tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, tracerCount);
    tracerMesh.frustumCulled = false;
    hydroGroup.add(tracerMesh);

    // Rainwater Infiltration Percolation Droplets (surface -> aquifer recharge when raining)
    const infiltCount = 20;
    const infiltMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, infiltCount);
    infiltMesh.visible = false;
    infiltMesh.frustumCulled = false;
    hydroGroup.add(infiltMesh);

    aquiferLayer.add(hydroGroup);

    // Natural Artesian Spring Basin with Animated Water Ripples & River Cobbles
    const springX = 0.25;
    const springZ = 1.25;
    const springY = 0.325 + computeTerrainHeight(springX, springZ) + 0.012;
    const springPoolGeo = new THREE.CylinderGeometry(0.58, 0.46, 0.045, 36);
    const springPoolMat = new THREE.MeshPhysicalMaterial({
      color: 0x093c4c,
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(0.65, 0.65),
      emissive: new THREE.Color('#04222c'),
      emissiveIntensity: 0.35,
      roughness: 0.04,
      metalness: 0.06,
      ior: 1.333,
      reflectivity: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    const springPool = new THREE.Mesh(springPoolGeo, springPoolMat);
    springPool.position.set(springX, springY, springZ);
    topGroup.add(springPool);

    const splashRingGeo = new THREE.RingGeometry(0.12, 0.16, 24);
    splashRingGeo.rotateX(-Math.PI / 2);
    const splashRingMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const splashRing = new THREE.Mesh(splashRingGeo, splashRingMat);
    splashRing.position.set(springX, springY + 0.03, springZ);
    splashRing.visible = false;
    topGroup.add(splashRing);

    // River cobbles ringing the natural spring shoreline
    const cobbleGeo = new THREE.DodecahedronGeometry(0.078, 1);
    const cobbleMat = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      normalMap: soilSet.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.36,
      metalness: 0.04,
    });
    const cobbleCount = 22;
    const cobbleInst = new THREE.InstancedMesh(cobbleGeo, cobbleMat, cobbleCount);
    const cobbleColor = new THREE.Color();
    for (let i = 0; i < cobbleCount; i++) {
      const ang = (i / cobbleCount) * Math.PI * 2;
      const rx = springX + Math.cos(ang) * (0.56 + (i % 3) * 0.045);
      const rz = springZ + Math.sin(ang) * (0.54 + (i % 2) * 0.05);
      const ry = 0.325 + computeTerrainHeight(rx, rz) + 0.018;
      _scratchPos.set(rx, ry, rz);
      _scratchQuat.setFromAxisAngle(_upAxis, i * 0.8);
      const sc = 0.72 + (i % 3) * 0.24;
      _scratchScale.set(sc * 1.25, sc * 0.52, sc);
      _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
      cobbleInst.setMatrixAt(i, _scratchMatrix);
      cobbleColor.setHSL(0.08, 0.08, 0.22 + (i % 4) * 0.045);
      cobbleInst.setColorAt(i, cobbleColor);
    }
    if (cobbleInst.instanceColor) cobbleInst.instanceColor.needsUpdate = true;
    cobbleInst.computeBoundingSphere();
    topGroup.add(cobbleInst);

    // 4. Piezometric Water Monitoring Well
    const wellX = -0.05;
    const wellZ = -1.48;
    const wellGroup = new THREE.Group();
    wellGroup.position.set(wellX, 0.325 + computeTerrainHeight(wellX, wellZ), wellZ);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x78716c,
      normalMap: soilSet.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.92,
      metalness: 0.02,
    });
    applyWeatherSurfaceShader(concreteMat, weatherUniforms, 'concrete');
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: industrialSteelMaps.map,
      normalMap: industrialSteelMaps.normalMap,
      roughnessMap: industrialSteelMaps.roughnessMap,
      roughness: 0.34,
      metalness: 0.86,
    });
    const darkIronMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkIronMaps.map,
      normalMap: darkIronMaps.normalMap,
      roughnessMap: darkIronMaps.roughnessMap,
      roughness: 0.42,
      metalness: 0.82,
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.84 });
    const industrialOchreMat = new THREE.MeshStandardMaterial({
      color: 0xc27803,
      normalMap: industrialSteelMaps.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.44,
      metalness: 0.38,
    });

    const padGeo = new THREE.CylinderGeometry(0.32, 0.36, 0.07, 16);
    const padMesh = new THREE.Mesh(padGeo, concreteMat);
    padMesh.position.y = 0.035;
    padMesh.castShadow = true;
    padMesh.receiveShadow = true;
    wellGroup.add(padMesh);

    const casingGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.85, 16);
    const casingMesh = new THREE.Mesh(casingGeo, steelMat);
    casingMesh.position.y = -0.5;
    wellGroup.add(casingMesh);

    const flangeGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.07, 16);
    const flangeMesh = new THREE.Mesh(flangeGeo, brassMat);
    flangeMesh.position.y = 0.4;
    wellGroup.add(flangeMesh);

    const mastGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.65, 12);
    const mastMesh = new THREE.Mesh(mastGeo, steelMat);
    mastMesh.position.y = 0.74;
    wellGroup.add(mastMesh);

    const sensorBoxGeo = new THREE.BoxGeometry(0.2, 0.14, 0.16);
    const sensorBox = new THREE.Mesh(sensorBoxGeo, darkIronMat);
    sensorBox.position.set(0, 0.92, 0);
    wellGroup.add(sensorBox);

    const probeTipGeo = new THREE.ConeGeometry(0.08, 0.2, 12);
    const probeTipMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 1.0,
      roughness: 0.2,
      metalness: 0.4,
    });
    const probeTip = new THREE.Mesh(probeTipGeo, probeTipMat);
    probeTip.rotation.x = Math.PI;
    probeTip.position.y = -1.45;
    wellGroup.add(probeTip);
    topGroup.add(wellGroup);

    // 4A-2. 4-Stage Groundwater Drilling, Submersible Wellhead, Water Tower & Filtration Complex
    const hydroExtraction = createHydroExtractionAssembly(
      steelMat,
      darkIronMat,
      brassMat,
      concreteMat,
      industrialSteelMaps.map,
      industrialSteelMaps.normalMap,
      industrialSteelMaps.roughnessMap,
    );
    topGroup.add(hydroExtraction.root);
    disposables.push(...hydroExtraction.disposables);

    // 4B. 4-Stage Oil Extraction Complex (Stage 1 Drilling Rig + Stage 2-4 Pumpjack, Pipeline & Tank)
    const pumpX = 2.42;
    const pumpZ = -0.92;
    const pumpGroundY = 0.34 + computeTerrainHeight(pumpX, pumpZ);
    const oilComplexGroup = new THREE.Group();
    topGroup.add(oilComplexGroup);

    // Stage 1: Rotary Drilling Rig positioned over wellbore (pumpX - 0.52, pumpGroundY, pumpZ)
    const drillingRig = createDrillingRigAssembly(steelMat, darkIronMat, industrialOchreMat, concreteMat);
    drillingRig.group.position.set(pumpX - 0.52, pumpGroundY, pumpZ);
    oilComplexGroup.add(drillingRig.group);
    disposables.push(...drillingRig.disposables);

    // Stage 2-4: Pumpjack
    const pumpjackGroup = new THREE.Group();
    pumpjackGroup.position.set(pumpX, pumpGroundY, pumpZ);

    const oilPadGeo = new THREE.BoxGeometry(1.26, 0.08, 0.78);
    const oilPadMesh = new THREE.Mesh(oilPadGeo, concreteMat);
    oilPadMesh.position.y = 0.04;
    oilPadMesh.castShadow = true;
    oilPadMesh.receiveShadow = true;
    pumpjackGroup.add(oilPadMesh);

    const skidGeo = new THREE.BoxGeometry(1.12, 0.05, 0.36);
    const skidMesh = new THREE.Mesh(skidGeo, darkIronMat);
    skidMesh.position.y = 0.1;
    pumpjackGroup.add(skidMesh);

    const legGeo = new THREE.BoxGeometry(0.055, 0.84, 0.055);
    const legOffsets: Array<[number, number, number, number]> = [
      [-0.08, -0.14, 0.22, 0.16],
      [-0.08, 0.14, -0.22, 0.16],
      [0.2, -0.14, 0.22, -0.16],
      [0.2, 0.14, -0.22, -0.16],
    ];
    legOffsets.forEach(([lx, lz, rx, rz]) => {
      const leg = new THREE.Mesh(legGeo, darkIronMat);
      leg.position.set(lx, 0.48, lz);
      leg.rotation.set(rx, 0, rz);
      leg.castShadow = true;
      pumpjackGroup.add(leg);
    });

    const saddleGeo = new THREE.BoxGeometry(0.16, 0.09, 0.22);
    const saddleMesh = new THREE.Mesh(saddleGeo, industrialOchreMat);
    saddleMesh.position.set(0.06, 0.86, 0);
    pumpjackGroup.add(saddleMesh);

    const walkingBeamPivot = new THREE.Group();
    walkingBeamPivot.position.set(0.06, 0.9, 0);

    const beamGeo = new THREE.BoxGeometry(1.14, 0.085, 0.11);
    const beamMesh = new THREE.Mesh(beamGeo, industrialOchreMat);
    beamMesh.castShadow = true;
    walkingBeamPivot.add(beamMesh);

    const horseheadGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.13, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9);
    horseheadGeo.rotateX(Math.PI / 2);
    const horseheadMesh = new THREE.Mesh(horseheadGeo, industrialOchreMat);
    horseheadMesh.position.set(-0.54, -0.05, 0);
    horseheadMesh.castShadow = true;
    walkingBeamPivot.add(horseheadMesh);

    const equalizerGeo = new THREE.BoxGeometry(0.08, 0.06, 0.3);
    const equalizerMesh = new THREE.Mesh(equalizerGeo, darkIronMat);
    equalizerMesh.position.set(0.5, -0.03, 0);
    walkingBeamPivot.add(equalizerMesh);

    pumpjackGroup.add(walkingBeamPivot);

    const gearboxGeo = new THREE.BoxGeometry(0.28, 0.26, 0.26);
    const gearboxMesh = new THREE.Mesh(gearboxGeo, darkIronMat);
    gearboxMesh.position.set(0.48, 0.24, 0);
    gearboxMesh.castShadow = true;
    pumpjackGroup.add(gearboxMesh);

    const crankPivot = new THREE.Group();
    crankPivot.position.set(0.48, 0.32, 0);
    const crankArmGeo = new THREE.BoxGeometry(0.36, 0.08, 0.34);
    const crankArm = new THREE.Mesh(crankArmGeo, darkIronMat);
    crankArm.position.set(0.11, 0, 0);
    const weightGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.38, 14, 1, false, 0, Math.PI);
    weightGeo.rotateX(Math.PI / 2);
    const weightMesh = new THREE.Mesh(weightGeo, industrialOchreMat);
    weightMesh.position.set(0.22, 0, 0);
    crankPivot.add(crankArm, weightMesh);
    pumpjackGroup.add(crankPivot);

    const pitmanGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8);
    const pitmanLeft = new THREE.Mesh(pitmanGeo, steelMat);
    pitmanLeft.position.set(0.52, 0.58, -0.15);
    const pitmanRight = new THREE.Mesh(pitmanGeo, steelMat);
    pitmanRight.position.set(0.52, 0.58, 0.15);
    pumpjackGroup.add(pitmanLeft, pitmanRight);

    const suckerRodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 10);
    const suckerRodMesh = new THREE.Mesh(suckerRodGeo, steelMat);
    suckerRodMesh.position.set(-0.52, 0.54, 0);
    pumpjackGroup.add(suckerRodMesh);

    const wellheadGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.18, 14);
    const wellheadMesh = new THREE.Mesh(wellheadGeo, brassMat);
    wellheadMesh.position.set(-0.52, 0.17, 0);
    const valveCrossGeo = new THREE.BoxGeometry(0.24, 0.055, 0.06);
    const valveCross = new THREE.Mesh(valveCrossGeo, darkIronMat);
    valveCross.position.set(-0.52, 0.24, 0);
    pumpjackGroup.add(wellheadMesh, valveCross);

    const oilCasingGeo = new THREE.CylinderGeometry(0.052, 0.052, 2.05, 12);
    const oilCasingMesh = new THREE.Mesh(oilCasingGeo, darkIronMat);
    oilCasingMesh.position.set(-0.52, -0.95, 0);
    pumpjackGroup.add(oilCasingMesh);

    oilComplexGroup.add(pumpjackGroup);

    // Bolted Steel Oil Storage & Consumption Tank
    const tankX = 2.55;
    const tankZ = 1.25;
    const tankGroundY = 0.34 + computeTerrainHeight(tankX, tankZ);
    const tankGroup = new THREE.Group();
    tankGroup.position.set(tankX, tankGroundY, tankZ);

    const tankPlinthGeo = new THREE.CylinderGeometry(0.62, 0.66, 0.08, 24);
    const tankPlinth = new THREE.Mesh(tankPlinthGeo, concreteMat);
    tankPlinth.position.y = 0.04;
    tankPlinth.castShadow = true;
    tankPlinth.receiveShadow = true;
    tankGroup.add(tankPlinth);

    const tankBodyGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.88, 28);
    const tankBodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: industrialSteelMaps.map,
      normalMap: industrialSteelMaps.normalMap,
      roughnessMap: industrialSteelMaps.roughnessMap,
      roughness: 0.35,
      metalness: 0.8,
    });
    const tankBody = new THREE.Mesh(tankBodyGeo, tankBodyMat);
    tankBody.position.y = 0.52;
    tankBody.castShadow = true;
    tankBody.receiveShadow = true;
    tankGroup.add(tankBody);

    const tankRingGeo = new THREE.TorusGeometry(0.524, 0.018, 8, 28);
    tankRingGeo.rotateX(Math.PI / 2);
    const tankRingTop = new THREE.Mesh(tankRingGeo, industrialOchreMat);
    tankRingTop.position.y = 0.84;
    const tankRingMid = new THREE.Mesh(tankRingGeo, darkIronMat);
    tankRingMid.position.y = 0.48;
    const tankHandrail = new THREE.Mesh(tankRingGeo, steelMat);
    tankHandrail.position.y = 1.05;
    tankGroup.add(tankRingTop, tankRingMid, tankHandrail);

    const tankRoofGeo = new THREE.ConeGeometry(0.54, 0.2, 28);
    const tankRoof = new THREE.Mesh(tankRoofGeo, steelMat);
    tankRoof.position.y = 1.04;
    const roofVentGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.14, 12);
    const roofVent = new THREE.Mesh(roofVentGeo, darkIronMat);
    roofVent.position.set(0, 1.16, 0);
    tankGroup.add(tankRoof, roofVent);

    const ladderRailGeo = new THREE.BoxGeometry(0.025, 0.92, 0.025);
    const ladderLeft = new THREE.Mesh(ladderRailGeo, darkIronMat);
    ladderLeft.position.set(0.54, 0.54, -0.09);
    const ladderRight = new THREE.Mesh(ladderRailGeo, darkIronMat);
    ladderRight.position.set(0.54, 0.54, 0.09);
    tankGroup.add(ladderLeft, ladderRight);

    const gaugeFrameGeo = new THREE.BoxGeometry(0.16, 0.66, 0.06);
    const gaugeFrame = new THREE.Mesh(gaugeFrameGeo, darkIronMat);
    gaugeFrame.position.set(0, 0.52, 0.5);
    tankGroup.add(gaugeFrame);

    const gaugeFillGeo = new THREE.BoxGeometry(0.09, 0.58, 0.03);
    gaugeFillGeo.translate(0, 0.29, 0);
    const gaugeFillMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: new THREE.Color('#b45309'),
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.35,
    });
    const oilLevelMesh = new THREE.Mesh(gaugeFillGeo, gaugeFillMat);
    oilLevelMesh.position.set(0, 0.23, 0.525);
    tankGroup.add(oilLevelMesh);

    oilComplexGroup.add(tankGroup);

    // Surface Crude Oil Separator Pipe & Outbound Consumption Meter Pipe
    const oilPipeCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(pumpX - 0.52, pumpGroundY - 1.75, pumpZ),
        new THREE.Vector3(pumpX - 0.52, pumpGroundY - 0.75, pumpZ),
        new THREE.Vector3(pumpX - 0.52, pumpGroundY + 0.18, pumpZ),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(pumpX - 0.52, pumpGroundY + 0.18, pumpZ),
        new THREE.Vector3(2.15, Math.max(pumpGroundY, tankGroundY) + 0.18, 0.02),
        new THREE.Vector3(2.45, tankGroundY + 0.24, 0.62),
        new THREE.Vector3(tankX, tankGroundY + 0.28, tankZ - 0.42),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(tankX + 0.38, tankGroundY + 0.22, tankZ + 0.35),
        new THREE.Vector3(3.12, tankGroundY + 0.16, 1.82),
        new THREE.Vector3(3.48, tankGroundY + 0.14, 2.2),
      ]),
    ];

    const oilPipeMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.28,
      metalness: 0.86,
    });
    const feedPipeGeo = new THREE.TubeGeometry(oilPipeCurves[1], 24, 0.044, 10, false);
    const feedPipeMesh = new THREE.Mesh(feedPipeGeo, oilPipeMat);
    feedPipeMesh.castShadow = true;
    const exportPipeGeo = new THREE.TubeGeometry(oilPipeCurves[2], 18, 0.044, 10, false);
    const exportPipeMesh = new THREE.Mesh(exportPipeGeo, oilPipeMat);
    exportPipeMesh.castShadow = true;
    const meterValveGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.12, 12);
    const meterValve = new THREE.Mesh(meterValveGeo, brassMat);
    meterValve.position.set(3.12, tankGroundY + 0.19, 1.82);
    oilComplexGroup.add(feedPipeMesh, exportPipeMesh, meterValve);

    const oilDropletGeo = new THREE.SphereGeometry(0.056, 8, 8);
    const oilDropletMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: new THREE.Color('#92400e'),
      emissiveIntensity: 1.0,
      roughness: 0.2,
      metalness: 0.45,
    });
    const oilDropletCount = 26;
    const oilDropletMesh = new THREE.InstancedMesh(oilDropletGeo, oilDropletMat, oilDropletCount);
    oilDropletMesh.frustumCulled = false;
    oilComplexGroup.add(oilDropletMesh);

    // 4C. Realistic Mountain Pine / Conifer Trees & Riparian Sedge Tufts
    const forestAssembly = createRealisticForestAndSedge(weatherUniforms, springX, springZ);
    const treeGroup = forestAssembly.group;
    topGroup.add(treeGroup);
    disposables.push(...forestAssembly.disposables);

    // Eco-Monitoring Weather & Bio-Telemetry Station
    const ecoStationX = -0.18;
    const ecoStationZ = 0.98;
    const ecoStationGroup = new THREE.Group();
    ecoStationGroup.position.set(ecoStationX, 0.34 + computeTerrainHeight(ecoStationX, ecoStationZ), ecoStationZ);

    const ecoPad = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 12), concreteMat);
    ecoPad.position.y = 0.03;
    const ecoMast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.56, 10), steelMat);
    ecoMast.position.y = 0.31;
    const solarPanelGeo = new THREE.BoxGeometry(0.3, 0.022, 0.2);
    const solarPanelMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.16,
      metalness: 0.85,
    });
    const solarPanel = new THREE.Mesh(solarPanelGeo, solarPanelMat);
    solarPanel.position.set(0, 0.55, 0);
    solarPanel.rotation.x = 0.48;
    const ecoBeaconGeo = new THREE.SphereGeometry(0.045, 10, 10);
    const ecoBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: new THREE.Color('#059669'),
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.25,
    });
    const ecoBeacon = new THREE.Mesh(ecoBeaconGeo, ecoBeaconMat);
    ecoBeacon.position.set(0, 0.65, 0);
    ecoStationGroup.add(ecoPad, ecoMast, solarPanel, ecoBeacon);
    topGroup.add(ecoStationGroup);

    // Engineered Permeable Reactive Bio-Barrier (PRB Caisson Row)
    const prbGroup = new THREE.Group();
    const prbCaissonGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.72, 12);
    const prbCaissonMat = new THREE.MeshStandardMaterial({
      color: 0x065f46,
      emissive: new THREE.Color('#047857'),
      emissiveIntensity: 0.45,
      roughness: 0.45,
      metalness: 0.55,
    });
    const prbCount = 7;
    const prbInst = new THREE.InstancedMesh(prbCaissonGeo, prbCaissonMat, prbCount);
    for (let i = 0; i < prbCount; i++) {
      const pz = -2.1 + i * 0.7;
      _scratchPos.set(1.48, 0.34, pz);
      _scratchQuat.identity();
      _scratchScale.set(1, 1, 1);
      _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
      prbInst.setMatrixAt(i, _scratchMatrix);
    }
    prbInst.computeBoundingSphere();
    prbGroup.add(prbInst);

    const ecoFrontPostGeo = new THREE.BoxGeometry(0.12, 0.72, 0.08);
    const ecoFrontPost = new THREE.Mesh(ecoFrontPostGeo, prbCaissonMat);
    ecoFrontPost.position.set(1.48, 0.34, slabD / 2 + 0.015);
    prbGroup.add(ecoFrontPost);

    const ecoParticleGeo = new THREE.SphereGeometry(0.044, 8, 8);
    const ecoParticleMesh = new THREE.InstancedMesh(ecoParticleGeo, ecoBeaconMat, 18);
    ecoParticleMesh.frustumCulled = false;
    prbGroup.add(ecoParticleMesh);
    aquiferLayer.add(prbGroup);

    // 5. AI Voxel Tomography Lattice & Sensor Node Array
    const aiGridGroup = new THREE.Group();
    const wireBoxGeo = new THREE.BoxGeometry(slabW + 0.16, 2.7, slabD + 0.16);
    const edgesGeo = new THREE.EdgesGeometry(wireBoxGeo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.25,
    });
    const gridWireframe = new THREE.LineSegments(edgesGeo, edgesMat);
    gridWireframe.position.y = -0.35;
    aiGridGroup.add(gridWireframe);

    const nodeGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#0284c7'),
      emissiveIntensity: 1.25,
      roughness: 0.2,
      metalness: 0.3,
    });
    const nx = 4;
    const ny = 3;
    const nz = 3;
    const nodeTotal = nx * ny * nz;
    const aiNodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeTotal);
    let idx = 0;
    for (let ix = 0; ix < nx; ix++) {
      for (let iy = 0; iy < ny; iy++) {
        for (let iz = 0; iz < nz; iz++) {
          _scratchPos.set(-2.7 + ix * 1.8, -1.4 + iy * 0.95, -1.7 + iz * 1.7);
          _scratchQuat.identity();
          _scratchScale.set(1, 1, 1);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          aiNodesMesh.setMatrixAt(idx++, _scratchMatrix);
        }
      }
    }
    aiNodesMesh.computeBoundingSphere();
    aiGridGroup.add(aiNodesMesh);
    rootGroup.add(aiGridGroup);

    // 6. Natural Weather Precipitation Systems (Rain Streaks & Snowflakes)
    const rainCount = 260;
    const rainPositions = new Float32Array(rainCount * 6);
    const rainSeeds = Array.from({ length: rainCount }, (_, i) => ({
      x: ((i * 73) % 100) / 100 * 8.4 - 4.2,
      z: ((i * 41) % 100) / 100 * 6.0 - 3.0,
      phase: (i / rainCount) * 1.0,
      speed: 1.45 + ((i * 19) % 10) * 0.08,
    }));
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.52,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    rainLines.frustumCulled = false;
    scene.add(rainLines);

    const snowCount = 280;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowSeeds = Array.from({ length: snowCount }, (_, i) => ({
      x: ((i * 67) % 100) / 100 * 8.6 - 4.3,
      z: ((i * 53) % 100) / 100 * 6.2 - 3.1,
      phase: (i / snowCount) * 1.0,
      speed: 0.22 + ((i * 23) % 11) * 0.025,
      swayAmp: 0.14 + (i % 5) * 0.04,
    }));
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      size: 0.17,
      map: snowTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.visible = false;
    snowPoints.frustumCulled = false;
    scene.add(snowPoints);

    const baseOffsets = {
      magma: -2.02,
      basalt: -1.36,
      clay: -0.66,
      aquifer: -0.26,
      top: 0.44,
    };

    magmaLayer.position.y = baseOffsets.magma;
    basaltLayer.position.y = baseOffsets.basalt;
    clayLayer.position.y = baseOffsets.clay;
    aquiferLayer.position.y = baseOffsets.aquifer;
    topGroup.position.y = baseOffsets.top;

    disposables.push(
      magmaBaseGeo,
      magmaBaseMat,
      magmaCutGeo,
      magmaCutMat,
      basaltGeo,
      basaltMat,
      oilLensGeo,
      oilLensMat,
      clayGeo,
      clayMat,
      aquiferGeo,
      aquiferMat,
      aquiferSeepageGeo,
      aquiferSeepageMat,
      topSlabGeo,
      topSlabMat,
      ridgeGeo,
      ridgeMat,
      volcanoConeGeo,
      volcanoConeMat,
      craterLavaGeo,
      craterLavaMat,
      conduitGeo,
      conduitMat,
      boulderGeo,
      boulderMat,
      plumeGeo,
      plumeMat,
      tracerGeo,
      tracerMat,
      springPoolGeo,
      springPoolMat,
      splashRingGeo,
      splashRingMat,
      cobbleGeo,
      cobbleMat,
      padGeo,
      concreteMat,
      casingGeo,
      steelMat,
      flangeGeo,
      brassMat,
      mastGeo,
      sensorBoxGeo,
      darkIronMat,
      probeTipGeo,
      probeTipMat,
      oilPadGeo,
      skidGeo,
      legGeo,
      saddleGeo,
      industrialOchreMat,
      beamGeo,
      horseheadGeo,
      equalizerGeo,
      gearboxGeo,
      crankArmGeo,
      weightGeo,
      pitmanGeo,
      suckerRodGeo,
      wellheadGeo,
      valveCrossGeo,
      oilCasingGeo,
      tankPlinthGeo,
      tankBodyGeo,
      tankBodyMat,
      tankRingGeo,
      tankRoofGeo,
      roofVentGeo,
      ladderRailGeo,
      gaugeFrameGeo,
      gaugeFillGeo,
      gaugeFillMat,
      oilPipeMat,
      feedPipeGeo,
      exportPipeGeo,
      meterValveGeo,
      oilDropletGeo,
      oilDropletMat,
      solarPanelGeo,
      solarPanelMat,
      ecoBeaconGeo,
      ecoBeaconMat,
      prbCaissonGeo,
      prbCaissonMat,
      ecoFrontPostGeo,
      ecoParticleGeo,
      wireBoxGeo,
      edgesGeo,
      edgesMat,
      nodeGeo,
      nodeMat,
      rainGeo,
      rainMat,
      snowGeo,
      snowMat,
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;
    let frameId = 0;
    let isDisposed = false;
    let currentExplode = stateRef.current.explode;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (isDisposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (isDisposed) return;

      const nowMs = performance.now();
      const dt = Math.min((nowMs - prevTimeMs) / 1000, 0.08);
      prevTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;
      const {
        mode: activeMode,
        explode,
        cameraPreset: preset,
        cameraTransitionActive,
        isolateMode: isolated,
        weather,
        hydroStage: hStage,
        oilStage: stage,
        eruptionStartMs,
      } = stateRef.current;

      // 1. Domain Isolation ("har biri alohida alohida bo'lsin")
      const showAll = !isolated || activeMode === 'ai-model';
      const showHydro = showAll || activeMode === 'hydro' || activeMode === 'ecology';
      const showWell = showAll || activeMode === 'hydro';
      const showVolcano = showAll || activeMode === 'geothermal';
      const showOil = showAll || activeMode === 'oil';
      const showEcology = showAll || activeMode === 'ecology';
      const showTrees = showAll || activeMode === 'hydro' || activeMode === 'ecology';
      const showAi = activeMode === 'ai-model';

      volcanoGroup.visible = showVolcano;
      magmaFrontCut.visible = showVolcano;
      aquiferFrontSeepage.visible = showHydro;
      tracerMesh.visible = showHydro;
      springPool.visible = showTrees;
      cobbleInst.visible = showTrees;
      wellGroup.visible = showWell;
      treeGroup.visible = showTrees;
      prbGroup.visible = showEcology;
      ecoStationGroup.visible = showEcology;
      oilFrontLens.visible = showOil;
      oilSideLens.visible = showOil;
      oilComplexGroup.visible = showOil;
      aiGridGroup.visible = showAi;

      // 2. Strata Separation (leaves clear visibility window between topsoil and limestone aquifer)
      currentExplode = THREE.MathUtils.damp(currentExplode, explode, 6.5, dt);
      const sep = currentExplode * 0.95;

      magmaLayer.position.y = baseOffsets.magma - sep * 0.62;
      basaltLayer.position.y = baseOffsets.basalt - sep * 0.32;
      clayLayer.position.y = baseOffsets.clay;
      aquiferLayer.position.y = baseOffsets.aquifer + sep * 0.34;
      topGroup.position.y = baseOffsets.top + sep * 0.78;

      // 3. Weather Physics & Shader Uniforms (Rain wetness & Snow cover)
      const weatherSpec = getWeatherPhysicsSpec(weather);
      weatherUniforms.uWetAmount.value = THREE.MathUtils.damp(
        weatherUniforms.uWetAmount.value,
        weatherSpec.wetTarget,
        4.5,
        dt,
      );
      weatherUniforms.uSnowAmount.value = THREE.MathUtils.damp(
        weatherUniforms.uSnowAmount.value,
        weatherSpec.snowTarget,
        4.5,
        dt,
      );
      _scratchColor.set(weatherSpec.fogHex);
      bgColor.lerp(_scratchColor, 1 - Math.exp(-3 * dt));
      fog.color.copy(bgColor);

      // Dynamic Sky Dome & Water Ripple Scrolling
      _scratchColor.set(weather === 'snow' ? '#233754' : weather === 'rain' ? '#142236' : '#192c49');
      skyDome.uniforms.uHorizonColor.value.lerp(_scratchColor, 1 - Math.exp(-3 * dt));
      _scratchColor.set(weather === 'snow' ? '#131f33' : weather === 'rain' ? '#08101c' : '#0b1426');
      skyDome.uniforms.uTopColor.value.lerp(_scratchColor, 1 - Math.exp(-3 * dt));
      waterNormalTex.offset.x = (elapsed * 0.06) % 1;
      waterNormalTex.offset.y = (elapsed * 0.04) % 1;

      keyLight.intensity = THREE.MathUtils.damp(
        keyLight.intensity,
        weather === 'rain' ? 1.55 : weather === 'snow' ? 2.1 : 2.5,
        3,
        dt,
      );

      // Update Rain Streaks & Splash Ripples
      rainLines.visible = weather === 'rain';
      splashRing.visible = weather === 'rain' && showTrees;
      infiltMesh.visible = weather === 'rain' && showHydro;

      if (weather === 'rain') {
        const rAttr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          const s = rainSeeds[i];
          const p = (elapsed * s.speed + s.phase) % 1;
          const ry = 4.2 - p * 4.6;
          const rx = s.x + p * 0.32;
          rAttr.setXYZ(i * 2, rx, ry, s.z);
          rAttr.setXYZ(i * 2 + 1, rx - 0.04, ry + 0.28, s.z);
        }
        rAttr.needsUpdate = true;

        if (splashRing.visible) {
          const rip = (elapsed * 1.9) % 1;
          const rs = 0.6 + rip * 2.2;
          splashRing.scale.set(rs, rs, 1);
          splashRingMat.opacity = (1 - rip) * 0.7;
        }
      }

      // Update Falling Snowflakes
      snowPoints.visible = weather === 'snow';
      if (weather === 'snow') {
        const sAttr = snowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < snowCount; i++) {
          const s = snowSeeds[i];
          const p = (elapsed * s.speed + s.phase) % 1;
          const sy = 4.2 - p * 4.5;
          const sx = s.x + Math.sin(elapsed * 1.3 + i) * s.swayAmp;
          const sz = s.z + Math.cos(elapsed * 1.1 + i * 0.7) * s.swayAmp * 0.7;
          sAttr.setXYZ(i, sx, sy, sz);
        }
        sAttr.needsUpdate = true;
      }

      // 4. Volcano Eruption State Machine (3s Countdown -> Eruption -> Cooling)
      const eruptSec = eruptionStartMs !== null ? (nowMs - eruptionStartMs) / 1000 : null;
      const eruptState = computeEruptionState(eruptSec);
      if (eruptionStartMs !== null && eruptState.phase === 'idle') {
        stateRef.current.eruptionStartMs = null;
      }

      // Seismic micro-tremor during countdown & intense blast
      const shakeMag =
        eruptState.phase === 'countdown'
          ? eruptState.pressure * 0.028
          : eruptState.phase === 'erupting'
            ? eruptState.eruptionIntensity * 0.036
            : 0;
      rootGroup.position.x = shakeMag > 0 ? Math.sin(elapsed * 44) * shakeMag : 0;
      rootGroup.position.z = shakeMag > 0 ? Math.cos(elapsed * 38) * shakeMag * 0.72 : 0;

      // Update crater lake & lava river uniforms (separate flow extent from cooling crust heat)
      eruptionAssembly.lavaUniforms.uLavaTime.value = elapsed;
      const activeLavaHeat = eruptState.phase === 'idle' ? 0.34 : eruptState.lavaHeat;
      eruptionAssembly.lavaUniforms.uLavaHeat.value = activeLavaHeat;

      const eruptActive = eruptState.phase === 'erupting' || eruptState.phase === 'cooling';
      eruptionAssembly.lavaStreams.forEach(({ mesh, mat, maxCount }, sIdx) => {
        mesh.visible = showVolcano && eruptActive && eruptState.lavaFlowExtent > 0.02;
        if (mesh.visible) {
          mat.emissiveIntensity =
            0.22 + eruptState.lavaHeat * (1.28 + Math.sin(elapsed * 5.2 + sIdx) * 0.16);
          const sliceIndices = 48; // vSteps (8) * 2 tris * 3 indices
          const drawCount = Math.min(
            maxCount,
            Math.max(sliceIndices * 2, Math.ceil((eruptState.lavaFlowExtent * maxCount) / sliceIndices) * sliceIndices),
          );
          mesh.geometry.setDrawRange(0, drawCount);
        }
      });

      // Spreading 3D lobate lava deltas at foot of front spillways
      const poolVisible = showVolcano && eruptActive && eruptState.lavaFlowExtent > 0.62;
      eruptionAssembly.lavaApronPool.visible = poolVisible;
      eruptionAssembly.lavaSideDelta.visible = poolVisible;
      if (poolVisible) {
        const poolGrow = Math.min(1, (eruptState.lavaFlowExtent - 0.62) / 0.38);
        eruptionAssembly.lavaApronPool.scale.set(0.32 + poolGrow * 0.85, 0.45 + poolGrow * 0.55, 0.32 + poolGrow * 0.85);
        eruptionAssembly.lavaApronPoolMat.emissiveIntensity = 0.22 + eruptState.lavaHeat * 1.15;

        eruptionAssembly.lavaSideDelta.scale.set(0.28 + poolGrow * 0.82, 0.4 + poolGrow * 0.6, 0.28 + poolGrow * 0.82);
        eruptionAssembly.lavaSideDeltaMat.emissiveIntensity = 0.2 + eruptState.lavaHeat * 1.05;
      }

      // Steaming heat-haze wisps rising directly from active & cooling lava rivers
      const steamActive = showVolcano && eruptActive && eruptState.lavaFlowExtent > 0.18;
      lavaSteamPoints.visible = steamActive;
      if (steamActive) {
        const targetSteamOp = eruptState.phase === 'cooling' ? 0.38 : 0.24;
        lavaSteamMat.opacity = THREE.MathUtils.damp(lavaSteamMat.opacity, targetSteamOp, 4, dt);
        const lsPos = lavaSteamGeo.attributes.position as THREE.BufferAttribute;
        const lsCol = lavaSteamGeo.attributes.color as THREE.BufferAttribute;
        const streamList = eruptionAssembly.lavaStreams;
        for (let i = 0; i < lavaSteamCount; i++) {
          const stObj = streamList[i % 3]; // focus steam along primary camera-facing front channels
          const life = (elapsed * 0.48 + (i * 0.173) % 1.0) % 1.0;
          const uSample = Math.min(eruptState.lavaFlowExtent * 0.92, 0.16 + ((i * 0.37) % 0.78));
          stObj.curve.getPointAt(uSample, _scratchPos);
          const wx = _scratchPos.x + Math.sin(elapsed * 1.6 + i) * (0.04 + life * 0.12) + life * 0.14;
          const wy = _scratchPos.y + 0.04 + life * 0.58;
          const wz = _scratchPos.z + Math.cos(elapsed * 1.4 + i * 0.7) * (0.04 + life * 0.1);
          lsPos.setXYZ(i, wx, wy, wz);
          const glowHint = (1 - life) * eruptState.lavaHeat * 0.55;
          const baseShade = (0.72 - life * 0.25) * (1 - life * 0.35);
          lsCol.setXYZ(
            i,
            Math.min(1, baseShade + glowHint * 0.6),
            Math.min(1, baseShade + glowHint * 0.15),
            Math.min(1, baseShade * 1.02 - glowHint * 0.18),
          );
        }
        lsPos.needsUpdate = true;
        lsCol.needsUpdate = true;
      }

      // Layered Shader-Eroded Turbulent Lava Fountain + 140 Black-Body Sparks
      const fountainActive = showVolcano && eruptState.fountainIntensity > 0.03;
      eruptionAssembly.fountainJetGroup.visible = fountainActive;
      eruptionAssembly.fountainSparks.visible = fountainActive;
      eruptionAssembly.fountainJetUniforms.uTime.value = elapsed;
      eruptionAssembly.fountainJetUniforms.uIntensity.value = eruptState.fountainIntensity;
      if (fountainActive) {
        const pulseF = 0.9 + Math.sin(elapsed * 17) * 0.12 + Math.cos(elapsed * 29) * 0.07;
        eruptionAssembly.fountainJetGroup.scale.set(
          0.72 + eruptState.fountainIntensity * 0.45,
          eruptState.fountainIntensity * pulseF,
          0.72 + eruptState.fountainIntensity * 0.45,
        );

        const fg = 4.9;
        for (let i = 0; i < eruptionAssembly.fountainSparkSeeds.length; i++) {
          const sp = eruptionAssembly.fountainSparkSeeds[i];
          const st = (elapsed * 1.5 + sp.phase) % 1.0;
          const sx = sp.vx * st * 2.25;
          const sy = 1.24 + sp.vy * st - 0.5 * fg * st * st;
          const sz = sp.vz * st * 2.25;
          const sc = sy > 0.62 ? sp.scale * eruptState.fountainIntensity * (1 - st * 0.42) : 0.001;
          _scratchPos.set(sx, Math.max(0.2, sy), sz);
          _scratchQuat.setFromAxisAngle(_upAxis, elapsed * 5.2 + i);
          _scratchScale.set(sc * 0.85, sc * 1.9, sc * 0.85);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          eruptionAssembly.fountainSparks.setMatrixAt(i, _scratchMatrix);

          // Black-body cooling along trajectory: white-gold -> fiery orange -> dark cherry ember
          const heatAge = Math.max(0, 1 - st * 1.15);
          _scratchColor.setRGB(
            0.55 + heatAge * 0.45,
            0.06 + Math.pow(heatAge, 1.4) * 0.84,
            Math.pow(heatAge, 3.0) * 0.42,
          );
          eruptionAssembly.fountainSparks.setColorAt(i, _scratchColor);
        }
        eruptionAssembly.fountainSparks.instanceMatrix.needsUpdate = true;
        if (eruptionAssembly.fountainSparks.instanceColor) {
          eruptionAssembly.fountainSparks.instanceColor.needsUpdate = true;
        }
      }

      // Crater Blast Shock-Ring right after t = 3.0s eruption onset
      const dtSinceBlast = eruptSec !== null ? eruptSec - 3.0 : -1;
      const shockActive = showVolcano && dtSinceBlast >= 0 && dtSinceBlast < 1.1;
      eruptionAssembly.shockRing.visible = shockActive;
      if (shockActive) {
        const sp = dtSinceBlast / 1.1;
        const sr = 1 + sp * 3.6;
        eruptionAssembly.shockRing.scale.set(sr, sr, 1);
        eruptionAssembly.shockRingMat.opacity = (1 - sp) * 0.6;
      }

      // 76 Ballistic Jagged Lava Bombs cooling mid-air from incandescent orange to dark cherry crust
      eruptionAssembly.lavaBombs.visible = showVolcano && eruptActive && eruptState.lavaHeat > 0.16;
      if (eruptionAssembly.lavaBombs.visible) {
        const g = 4.6;
        for (let i = 0; i < eruptionAssembly.lavaBombSeeds.length; i++) {
          const seed = eruptionAssembly.lavaBombSeeds[i];
          const lt = (elapsed * 1.12 + seed.phaseOffset) % 1.45;
          const lifeFrac = lt / 1.45;
          const bx = seed.vx * lt;
          const by = 1.3 + seed.vy * lt - 0.5 * g * lt * lt;
          const bz = seed.vz * lt;
          const activeScale =
            by > 0.14 ? seed.scale * (0.35 + eruptState.eruptionIntensity * 0.9) : 0.001;
          _scratchPos.set(bx, Math.max(0.06, by), bz);
          _scratchQuat.setFromAxisAngle(_upAxis, elapsed * 3.4 + i);
          _scratchScale.set(activeScale, activeScale * 1.32, activeScale);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          eruptionAssembly.lavaBombs.setMatrixAt(i, _scratchMatrix);

          const bHeat = Math.max(0, 1 - lifeFrac * 1.05) * eruptState.lavaHeat;
          _scratchColor.setRGB(
            0.28 + bHeat * 0.72,
            0.03 + Math.pow(bHeat, 1.55) * 0.56,
            Math.pow(bHeat, 3.0) * 0.12,
          );
          eruptionAssembly.lavaBombs.setColorAt(i, _scratchColor);
        }
        eruptionAssembly.lavaBombs.instanceMatrix.needsUpdate = true;
        if (eruptionAssembly.lavaBombs.instanceColor) {
          eruptionAssembly.lavaBombs.instanceColor.needsUpdate = true;
        }
      }

      // Rising magma pulses inside subterranean conduit
      if (volcanoGroup.visible) {
        const conduitSpeed = 0.24 + eruptState.pressure * 0.25 + eruptState.eruptionIntensity * 0.45;
        for (let i = 0; i < conduitPulseCount; i++) {
          const ct = (elapsed * conduitSpeed + i / conduitPulseCount) % 1.0;
          conduitCurve.getPointAt(ct, _scratchPos);
          const cs = 0.65 + eruptState.pressure * 0.45 + Math.sin(elapsed * 5 + i) * 0.15;
          _scratchQuat.identity();
          _scratchScale.set(cs, cs * 1.35, cs);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          conduitPulseMesh.setMatrixAt(i, _scratchMatrix);
        }
        conduitPulseMesh.instanceMatrix.needsUpdate = true;
      }

      // Mode & Eruption Emissive Emphasis + Crater/Flank Lava Firelight
      const magmaSurge = eruptState.pressure * 1.45 + eruptState.eruptionIntensity * 2.1;
      const lightningSpike =
        eruptState.phase === 'erupting' && Math.sin(elapsed * 23) * Math.sin(elapsed * 41) > 0.86
          ? 2.8
          : 0;
      volcanoConeMat.emissiveIntensity = THREE.MathUtils.damp(
        volcanoConeMat.emissiveIntensity,
        (activeMode === 'geothermal' ? 0.36 : 0.24) + eruptState.pressure * 0.42 + eruptState.lavaHeat * 0.5,
        5,
        dt,
      );
      magmaBaseMat.emissiveIntensity = THREE.MathUtils.damp(
        magmaBaseMat.emissiveIntensity,
        (activeMode === 'geothermal' ? 0.42 : 0.18) + magmaSurge * 0.28,
        5,
        dt,
      );
      magmaCutMat.emissiveIntensity = THREE.MathUtils.damp(
        magmaCutMat.emissiveIntensity,
        (activeMode === 'geothermal' ? 2.25 : 1.35) + magmaSurge * 0.95,
        5,
        dt,
      );
      conduitMat.emissiveIntensity = THREE.MathUtils.damp(
        conduitMat.emissiveIntensity,
        (activeMode === 'geothermal' ? 2.15 : 1.15) + magmaSurge * 1.35,
        5,
        dt,
      );
      craterLavaMat.emissiveIntensity = 1.05 + activeLavaHeat * 1.2;
      craterLava.position.y = 1.2 + eruptState.pressure * 0.14;
      craterEruptionLight.intensity = THREE.MathUtils.damp(
        craterEruptionLight.intensity,
        (showVolcano ? 0.65 + eruptState.lavaHeat * 4.8 + eruptState.fountainIntensity * 3.2 : 0) +
          lightningSpike,
        8,
        dt,
      );
      lavaGlowLight.intensity = THREE.MathUtils.damp(
        lavaGlowLight.intensity,
        showVolcano && eruptActive ? eruptState.lavaHeat * 3.4 : 0,
        6,
        dt,
      );

      aquiferSeepageMat.emissiveIntensity = THREE.MathUtils.damp(
        aquiferSeepageMat.emissiveIntensity,
        (activeMode === 'hydro' ? 1.6 : 0.85) * (weather === 'rain' ? 1.3 : 1.0),
        5,
        dt,
      );
      plumeMat.opacity = THREE.MathUtils.damp(
        plumeMat.opacity,
        Math.min(0.92, (activeMode === 'geothermal' ? 0.56 : 0.4) + eruptState.eruptionIntensity * 0.38),
        5,
        dt,
      );
      plumeMat.size = THREE.MathUtils.damp(
        plumeMat.size,
        1.45 + eruptState.eruptionIntensity * 0.72,
        4,
        dt,
      );
      edgesMat.opacity = THREE.MathUtils.damp(edgesMat.opacity, activeMode === 'ai-model' ? 0.65 : 0.12, 5, dt);
      aiNodesMesh.visible = activeMode === 'ai-model';

      oilLensMat.emissiveIntensity = THREE.MathUtils.damp(
        oilLensMat.emissiveIntensity,
        activeMode === 'oil' ? 0.55 : 0.2,
        5,
        dt,
      );
      gaugeFillMat.emissiveIntensity = THREE.MathUtils.damp(
        gaugeFillMat.emissiveIntensity,
        activeMode === 'oil' && (stage === 3 || stage === 4) ? 1.5 : 0.8,
        5,
        dt,
      );
      prbCaissonMat.emissiveIntensity = THREE.MathUtils.damp(
        prbCaissonMat.emissiveIntensity,
        activeMode === 'ecology' ? 1.15 : 0.42,
        5,
        dt,
      );

      magmaLight.intensity = THREE.MathUtils.damp(
        magmaLight.intensity,
        (activeMode === 'geothermal' ? 3.5 : 1.8) + magmaSurge * 2.8 + Math.sin(elapsed * 2.2) * 0.25,
        6,
        dt,
      );
      hydroLight.intensity = THREE.MathUtils.damp(
        hydroLight.intensity,
        activeMode === 'hydro' ? 2.2 : activeMode === 'ecology' ? 1.9 : 1.2,
        6,
        dt,
      );

      // 5. 4-Stage Oil Extraction Animations
      const effectiveOilStage: OilStageId = activeMode === 'oil' ? stage : 2;
      const isDrillingStage = effectiveOilStage === 1;
      drillingRig.group.visible = showOil && isDrillingStage;
      pumpjackGroup.visible = showOil && !isDrillingStage;
      tankGroup.visible = showOil && effectiveOilStage >= 3;
      feedPipeMesh.visible = showOil && effectiveOilStage >= 3;
      exportPipeMesh.visible = showOil && effectiveOilStage === 4;
      meterValve.visible = showOil && effectiveOilStage === 4;
      oilDropletMesh.visible = showOil && effectiveOilStage >= 2;

      if (drillingRig.group.visible) {
        drillingRig.drillString.rotation.y = elapsed * 5.2;
        drillingRig.travellingBlock.position.y = 1.05 + Math.sin(elapsed * 1.4) * 0.22;
        const pulse = (elapsed * 0.85) % 1;
        const rScale = 0.7 + pulse * 2.4;
        drillingRig.seismicRing.scale.set(rScale, rScale, 1);
      }

      if (pumpjackGroup.visible) {
        const pumpSpeed = effectiveOilStage === 2 ? 2.6 : effectiveOilStage === 3 ? 2.0 : 1.3;
        const pumpAngle = Math.sin(elapsed * pumpSpeed) * 0.21;
        walkingBeamPivot.rotation.z = pumpAngle;
        crankPivot.rotation.z = -elapsed * pumpSpeed;
        const tailOffsetY = Math.sin(pumpAngle) * 0.42;
        pitmanLeft.position.y = 0.56 + tailOffsetY * 0.5;
        pitmanRight.position.y = 0.56 + tailOffsetY * 0.5;
        suckerRodMesh.position.y = 0.48 - tailOffsetY;
      }

      oilLevelMesh.scale.y = computeOilStageTankLevel(effectiveOilStage, elapsed);

      if (oilDropletMesh.visible) {
        for (let i = 0; i < oilDropletCount; i++) {
          let curveIdx = 0;
          if (effectiveOilStage === 3) {
            curveIdx = i % 2;
          } else if (effectiveOilStage === 4) {
            curveIdx = 2;
          }
          const curve = oilPipeCurves[curveIdx];
          const speed = activeMode === 'oil' ? 0.28 : 0.16;
          const t = (elapsed * speed + i / oilDropletCount) % 1;
          curve.getPointAt(t, _scratchPos);
          const s = 0.8 + Math.sin(elapsed * 4 + i) * 0.16;
          _scratchQuat.identity();
          _scratchScale.set(s, s, s);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          oilDropletMesh.setMatrixAt(i, _scratchMatrix);
        }
        oilDropletMesh.instanceMatrix.needsUpdate = true;
      }

      // 6. PRB Eco-Barrier Remediation Particles
      if (prbGroup.visible) {
        for (let i = 0; i < 18; i++) {
          const phase = (elapsed * (activeMode === 'ecology' ? 0.28 : 0.16) + i / 18) % 1;
          const pz = -2.0 + ((i * 0.51) % 4.0);
          _scratchPos.set(1.48 + Math.sin(elapsed * 2 + i) * 0.03, 0.02 + phase * 0.64, pz);
          const s = 0.72 + Math.sin(phase * Math.PI) * 0.42;
          _scratchQuat.identity();
          _scratchScale.set(s, s, s);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          ecoParticleMesh.setMatrixAt(i, _scratchMatrix);
        }
        ecoParticleMesh.instanceMatrix.needsUpdate = true;
      }

      // 7. Subterranean Porous Aquifer Groundwater Seepage & 4-Stage Groundwater Drilling / Extraction
      const effectiveHydroStage: HydroStageId = activeMode === 'hydro' ? hStage : 1;
      hydroExtraction.root.visible = showWell;
      hydroExtraction.drillRigGroup.visible = showWell && effectiveHydroStage === 2;
      hydroExtraction.pumpWellheadGroup.visible = showWell && effectiveHydroStage >= 3;
      hydroExtraction.waterTowerGroup.visible = showWell && effectiveHydroStage >= 3;
      hydroExtraction.riserPipeMesh.visible = showWell && effectiveHydroStage >= 3;
      hydroExtraction.filterExportGroup.visible = showWell && effectiveHydroStage === 4;
      hydroExtraction.waterFlowMesh.visible = showWell && effectiveHydroStage >= 3;

      if (hydroExtraction.drillRigGroup.visible) {
        hydroExtraction.drillString.rotation.y = elapsed * 4.8;
        hydroExtraction.rotaryHead.position.y = 0.88 + Math.sin(elapsed * 1.5) * 0.18;
        const hPulse = (elapsed * 0.9) % 1;
        const hr = 0.7 + hPulse * 2.1;
        hydroExtraction.aquiferPulseRing.scale.set(hr, hr, 1);
      }

      if (hydroExtraction.pumpWellheadGroup.visible) {
        const dPulse = (elapsed * 0.75) % 1;
        const dr = 0.8 + dPulse * 1.9;
        hydroExtraction.drawdownRing.scale.set(dr, dr, 1);
      }

      hydroExtraction.towerWaterLevelMesh.scale.y = computeHydroTowerLevel(effectiveHydroStage, elapsed);

      if (hydroExtraction.waterFlowMesh.visible) {
        for (let i = 0; i < hydroExtraction.waterFlowCount; i++) {
          let wIdx = 0;
          if (effectiveHydroStage === 3) {
            wIdx = i % 2;
          } else if (effectiveHydroStage === 4) {
            wIdx = i % 3;
          }
          const wCurve = hydroExtraction.waterFlowCurves[wIdx];
          const wSpeed = activeMode === 'hydro' ? 0.34 : 0.18;
          const wt = (elapsed * wSpeed + i / hydroExtraction.waterFlowCount) % 1;
          wCurve.getPointAt(wt, _scratchPos);
          const ws = 0.75 + Math.sin(elapsed * 4.5 + i) * 0.16;
          _scratchQuat.identity();
          _scratchScale.set(ws, ws, ws);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          hydroExtraction.waterFlowMesh.setMatrixAt(i, _scratchMatrix);
        }
        hydroExtraction.waterFlowMesh.instanceMatrix.needsUpdate = true;
      }

      if (tracerMesh.visible) {
        const seepSpeed = (activeMode === 'hydro' ? 0.16 : 0.1) * weatherSpec.infiltrationMultiplier;
        for (let i = 0; i < tracerCount; i++) {
          const curve = internalSeepageCurves[i % internalSeepageCurves.length];
          const t = (elapsed * seepSpeed + i / tracerCount) % 1;
          curve.getPointAt(t, _scratchPos);
          const pulse = 0.72 + Math.sin(elapsed * 4 + i) * 0.18;
          _scratchQuat.identity();
          _scratchScale.set(pulse, pulse, pulse);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          tracerMesh.setMatrixAt(i, _scratchMatrix);
        }
        tracerMesh.instanceMatrix.needsUpdate = true;
      }

      if (infiltMesh.visible) {
        for (let i = 0; i < infiltCount; i++) {
          const p = (elapsed * 0.42 + i / infiltCount) % 1;
          const ix = -2.8 + ((i * 37) % 100) / 100 * 3.8;
          const iz = -2.0 + ((i * 59) % 100) / 100 * 4.0;
          const iy = 1.05 - p * 0.75;
          _scratchPos.set(ix, iy, iz);
          _scratchQuat.identity();
          _scratchScale.set(0.65, 0.9, 0.65);
          _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
          infiltMesh.setMatrixAt(i, _scratchMatrix);
        }
        infiltMesh.instanceMatrix.needsUpdate = true;
      }

      // 8. Plinian Ash & Steam Column + Anvil Cloud + Flank Fumarole Wisps
      if (volcanoGroup.visible) {
        const pAttr = plumeGeo.attributes.position as THREE.BufferAttribute;
        const cAttr = plumeGeo.attributes.color as THREE.BufferAttribute;
        const plumeRate =
          (activeMode === 'geothermal' ? 0.24 : 0.14) +
          eruptState.pressure * 0.2 +
          eruptState.eruptionIntensity * 0.42;
        const heightGain = 1.15 + eruptState.eruptionIntensity * 1.25;
        const spreadGain = 0.56 + eruptState.eruptionIntensity * 0.38;

        for (let i = 0; i < plumeCount; i++) {
          const isFlankFumarole = i % 9 === 0;
          const phase = (elapsed * plumeRate + i / plumeCount) % 1;
          const angle = i * 2.3999632 + elapsed * 0.24 + Math.sin(phase * 4.5 + i) * 0.34;

          if (isFlankFumarole) {
            const fSpread = 0.05 + phase * 0.28;
            pAttr.setXYZ(
              i,
              0.84 + Math.cos(angle) * fSpread + phase * 0.22,
              0.55 + phase * 0.72,
              0.56 + Math.sin(angle) * fSpread,
            );
            const fFade = 0.52 * (1 - phase * 0.55);
            cAttr.setXYZ(i, fFade * 0.92, fFade * 0.94, fFade);
          } else {
            // Umbrella / anvil cap flares outward sharply above phase > 0.65 inside frame
            const umbrellaBoost =
              phase > 0.65 ? Math.pow((phase - 0.65) / 0.35, 1.35) * eruptState.eruptionIntensity * 1.05 : 0;
            const spread = 0.1 + Math.pow(phase, 0.85) * spreadGain + umbrellaBoost;
            const windDriftX = Math.pow(phase, 1.35) * (0.62 + eruptState.eruptionIntensity * 0.38);
            const windDriftZ = Math.pow(phase, 1.35) * 0.14;
            const driftX = windDriftX + Math.cos(angle) * spread;
            const driftY = 1.24 + phase * heightGain;
            const driftZ = windDriftZ + Math.sin(angle) * spread * 0.86;
            pAttr.setXYZ(i, driftX, driftY, driftZ);

            // Base incandescent underglow -> dense dark charcoal ash -> pale steam fringes
            const ember = Math.max(0, 1 - phase * (2.6 - eruptState.eruptionIntensity * 1.05));
            const fadeOut = Math.max(0.24, 1 - Math.pow(phase, 2.2) * 0.72);
            const ashDarken = 1 - eruptState.eruptionIntensity * 0.52;
            const r = (0.64 * ashDarken + ember * 0.45 + lightningSpike * 0.16) * fadeOut;
            const g = (0.66 * ashDarken - ember * 0.12 + lightningSpike * 0.15) * fadeOut;
            const b = (0.71 * ashDarken - ember * 0.46 + lightningSpike * 0.2) * fadeOut;
            cAttr.setXYZ(i, r, g, b);
          }
        }
        pAttr.needsUpdate = true;
        cAttr.needsUpdate = true;
      }

      // 9. Smooth Damped Camera Preset Transitions
      if (cameraTransitionActive) {
        if (preset === 'iso') {
          _scratchTargetPos.set(8.6, 5.2, 9.4);
          _scratchTargetLook.set(0.15, -0.52, 0.12);
        } else if (preset === 'cross') {
          _scratchTargetPos.set(0.2, 1.0, 11.2);
          _scratchTargetLook.set(0, -0.56, 0);
        } else {
          _scratchTargetPos.set(0.1, 11.6, 3.2);
          _scratchTargetLook.set(0, 0.1, 0);
        }

        const alpha = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_scratchTargetPos, alpha);
        controls.target.lerp(_scratchTargetLook, alpha);
        if (camera.position.distanceTo(_scratchTargetPos) < 0.05) {
          stateRef.current.cameraTransitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const handleResize = () => {
      if (!mountEl || isDisposed) return;
      const w = mountEl.clientWidth || 800;
      const h = mountEl.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    };

    window.addEventListener('resize', handleResize);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  const activeHydroSpec = hydroStageSpecs.find((s) => s.id === hydroStage) || hydroStageSpecs[1];
  const activeOilSpec = oilStageSpecs.find((s) => s.id === oilStage) || oilStageSpecs[1];

  return (
    <div
      data-testid="hydro-volcanic-canvas"
      data-mode={mode}
      data-isolated={String(isolateMode)}
      data-weather={weatherMode}
      data-hydro-stage={String(hydroStage)}
      data-oil-stage={String(oilStage)}
      data-eruption={eruptionStatus || 'idle'}
      data-explode={explodeAmount.toFixed(2)}
      className={`relative w-full ${heightClassName} overflow-hidden rounded-2xl bg-[#090D16] border border-slate-800`}
    >
      {/* Isolated WebGL mount container */}
      <div ref={canvasMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglUnavailable && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090D16] text-slate-200 p-6 text-center">
          <p className="text-lg font-serif font-semibold">3D Gidro-Vulqon Modeli</p>
          <p className="text-sm text-slate-400 mt-1 max-w-md">
            Brauzeringizda WebGL qo‘llab-quvvatlanmadi. Barcha ilmiy qatlam ma’lumotlari quyidagi tahlil panelida mavjud.
          </p>
        </div>
      )}

      {/* Subtle top-left active mode & contextual stage label + top-right 3s eruption trigger */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg bg-[#0B1120]/90 border border-slate-700/80 px-3 py-1.5 text-xs text-slate-200">
            <span className="font-mono text-cyan-400 mr-2">3D KESIM</span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="ml-2 font-medium">
              {mode === 'hydro'
                ? activeHydroSpec.title
                : mode === 'geothermal'
                  ? 'Vulqon va Geotermiya'
                  : mode === 'oil'
                    ? activeOilSpec.title
                    : mode === 'ecology'
                      ? 'Ekologik muhofaza'
                      : 'AI Modellashtirish'}
            </span>
          </div>

          {eruptionStatus && (
            <div className="rounded-lg bg-amber-950/95 border border-amber-500/70 px-3 py-1.5 text-xs font-mono font-semibold text-amber-200">
              Vulqon otilishi: {eruptionStatus}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={triggerVolcanoEruption}
          aria-label="Vulqonni 3 soniyada otish"
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
            eruptionStatus
              ? 'bg-orange-600 text-white border border-amber-400/70'
              : 'bg-[#0B1120]/90 text-amber-200 border border-amber-700/70 hover:bg-orange-700 hover:text-white'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-orange-400" />
          <span>{eruptionStatus ? `Vulqon: ${eruptionStatus}` : 'Vulqonni otish (3s)'}</span>
        </button>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 w-[96%] max-w-[820px]">
        <div className="flex justify-center mb-1">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            aria-expanded={!dockCollapsed}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0F172A]/95 border border-slate-700/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {dockCollapsed ? <Eye className="w-3 h-3 text-cyan-400" /> : <EyeOff className="w-3 h-3 text-slate-400" />}
            <span>{dockCollapsed ? 'Boshqaruv panelini ochish' : 'Panelni yig‘ish'}</span>
          </button>
        </div>

        {!dockCollapsed && (
          <div className="rounded-xl bg-[#0B1120]/95 border border-slate-700/80 px-2.5 py-2 text-slate-100 shadow-lg space-y-1.5">
            {/* Row 1: Domain Mode + Isolation Toggle + Explode Slider + Camera Presets */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => onModeChange('hydro')}
                  aria-label="Gidrogeologiya rejimi"
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'hydro' ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Suv
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('geothermal')}
                  aria-label="Geotermiya rejimi"
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'geothermal' ? 'bg-amber-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Vulqon
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('oil')}
                  aria-label="Neft qazib olish va sarfi rejimi"
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'oil' ? 'bg-amber-700 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Neft
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('ecology')}
                  aria-label="Ekologiya rejimi"
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'ecology' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Ekologiya
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('ai-model')}
                  aria-label="AI Model rejimi"
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'ai-model' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  AI
                </button>
              </div>

              {/* Isolated vs Combined view toggle */}
              <div className="flex items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsolateMode(true)}
                  aria-label="Har bir jarayonni alohida ko‘rsatish"
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isolateMode ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Alohida
                </button>
                <button
                  type="button"
                  onClick={() => setIsolateMode(false)}
                  aria-label="Barcha jarayonlarni birga ko‘rsatish"
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    !isolateMode ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Hammasi
                </button>
              </div>

              {/* Exploded strata slider */}
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300 shrink-0">
                <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={explodeAmount}
                  onChange={(e) => setExplodeAmount(Number(e.target.value))}
                  aria-label="Yer osti qatlamlarini ajratish darajasi"
                  className="w-14 sm:w-16 accent-cyan-500 cursor-pointer"
                />
                <span className="font-mono tabular-nums text-slate-400 w-7 text-right">
                  {Math.round(explodeAmount * 100)}%
                </span>
              </label>

              {/* Camera presets */}
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => triggerCameraPreset('iso')}
                  className={`px-2 py-1 rounded text-[11px] transition-colors whitespace-nowrap ${
                    cameraPreset === 'iso' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Izometrik
                </button>
                <button
                  type="button"
                  onClick={() => triggerCameraPreset('cross')}
                  className={`px-2 py-1 rounded text-[11px] transition-colors whitespace-nowrap ${
                    cameraPreset === 'cross' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Kesim
                </button>
                <button
                  type="button"
                  onClick={() => triggerCameraPreset('top')}
                  className={`px-2 py-1 rounded text-[11px] transition-colors whitespace-nowrap ${
                    cameraPreset === 'top' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Yuqori
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExplodeAmount(0.25);
                    triggerCameraPreset('iso');
                  }}
                  aria-label="Kamerani tiklash"
                  className="p-1 rounded text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: Weather Phenomena + Volcano 3s Eruption Button + Oil Extraction 4 Stages */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/90">
              {/* Weather Selector */}
              <div className="flex items-center gap-1 bg-slate-900/90 p-0.5 rounded-lg border border-slate-800 shrink-0">
                <span className="text-[10px] font-mono text-slate-400 px-1.5">Tabiat:</span>
                <button
                  type="button"
                  onClick={() => setWeatherMode('clear')}
                  aria-label="Ochiq havo"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    weatherMode === 'clear' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Sun className="w-3 h-3 text-amber-300" />
                  <span>Ochiq</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWeatherMode('rain')}
                  aria-label="Yomg‘ir yog‘ishi"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    weatherMode === 'rain' ? 'bg-sky-700 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <CloudRain className="w-3 h-3 text-sky-300" />
                  <span>Yomg‘ir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWeatherMode('snow')}
                  aria-label="Qor yog‘ishi"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    weatherMode === 'snow' ? 'bg-slate-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Snowflake className="w-3 h-3 text-slate-200" />
                  <span>Qor</span>
                </button>
              </div>

              {/* Contextual Controls: Hydro 4-Stage Drilling/Extraction OR Oil 4-Stage Pipeline + Volcano 3s Button */}
              <div className="flex flex-wrap items-center gap-1.5">
                {mode === 'hydro' && (
                  <div className="flex flex-wrap items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-cyan-800/60">
                    {hydroStageSpecs.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setHydroStage(st.id)}
                        aria-label={st.title}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                          hydroStage === st.id
                            ? 'bg-cyan-700 text-white'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {st.shortLabel}
                      </button>
                    ))}
                  </div>
                )}

                {mode === 'oil' && (
                  <div className="flex flex-wrap items-center gap-0.5 bg-slate-900/90 p-0.5 rounded-lg border border-amber-800/60">
                    {oilStageSpecs.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setOilStage(st.id)}
                        aria-label={st.title}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                          oilStage === st.id
                            ? 'bg-amber-700 text-white'
                            : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {st.shortLabel}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
