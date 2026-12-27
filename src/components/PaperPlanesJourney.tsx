import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildFoldedPaperPlane,
  createPaperPlaneMaterialSet,
  createPaperTextures,
  createSoftDotTexture,
  type ArticulatedPaperPlane,
} from './paperPlanes/planeGeometry';
import {
  PLANE_SEQUENCE_DURATION,
  SEQUENTIAL_POSTER_PLANES,
  TOTAL_SEQUENCE_DURATION,
  buildFlightCurves,
  computeMobilePosterScrollProgress,
  computePlaneConnections,
  computeScrollSequenceProgress,
  computeSequentialPlaneStage,
  samplePlanePose,
  type FlightCurve,
} from './paperPlanes/flightPaths';
import { SEQUENTIAL_POSTER_DEFS } from '../data/sequentialPosters';
import { PAPER_GRAIN_DATA_URI } from './posters/tornPaths';
import {
  SequentialPosterCard,
  type SequentialPosterCardHandle,
} from './posters/SequentialPosterCard';
import { VolumetricClouds } from './atmosphere/VolumetricClouds';

const TRAIL_SEGMENTS = 28;
const PARTICLE_COUNT = 26;

interface PlaneActor {
  flight: FlightCurve;
  rig: ArticulatedPaperPlane;
  /** Index 0..4 if this original hero plane transforms sequentially into one poster */
  seqIndex: number | null;
  trailLine: THREE.Line;
  trailMaterial: THREE.LineBasicMaterial;
  trailPositions: Float32Array;
  trailHistory: THREE.Vector3[];
  proxyCenter: THREE.Vector3;
  progress: number;
  bank: number;
  baseScale: number;
  homeScene: THREE.Scene;
  activeScene: THREE.Scene;
}

interface HoveredLabel {
  id: string;
  label: string;
  x: number;
  y: number;
}

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function configureStudioLighting(scene: THREE.Scene) {
  const hemi = new THREE.HemisphereLight(0xf6f8fc, 0xcbc5b8, 1.25);
  hemi.position.set(0, 14, 0);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfffaf0, 2.1);
  key.position.set(8, 12, 10);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xc9d8f2, 0.95);
  fill.position.set(-10, -5, 6);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffffff, 0.65);
  rim.position.set(-2, 8, -10);
  scene.add(rim);
}

// Reusable scratch math objects (zero per-frame GC churn)
const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _target = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _upVec = new THREE.Vector3(0, 1, 0);
const _targetQuat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();
const _forwardAxis = new THREE.Vector3(0, 0, 1);
const _entryPos = new THREE.Vector3();
const _entryTan = new THREE.Vector3();
const _posterWorld = new THREE.Vector3();
const _tempColor = new THREE.Color();

// Right-handed basis orienting nose (+Z) UP (+Y) and dorsal wing (+Y) straight AT viewer (+Z)
const _faceViewerQuat = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 1, 0)
  )
);

function rectCenterToWorld(
  rect: DOMRect,
  stageRect: DOMRect,
  camera: THREE.PerspectiveCamera,
  targetZ: number,
  outPos: THREE.Vector3
): { worldWidth: number; worldHeight: number } {
  const cx = rect.left + rect.width * 0.5 - stageRect.left;
  const cy = rect.top + rect.height * 0.5 - stageRect.top;
  const ndcX = (cx / stageRect.width) * 2 - 1;
  const ndcY = -(cy / stageRect.height) * 2 + 1;

  const dist = camera.position.z - targetZ;
  const vHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * dist;
  const vWidth = vHeight * camera.aspect;

  outPos.set(ndcX * (vWidth * 0.5), ndcY * (vHeight * 0.5), targetZ);
  return {
    worldWidth: (rect.width / stageRect.width) * vWidth,
    worldHeight: (rect.height / stageRect.height) * vHeight,
  };
}

export function PaperPlanesJourney() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const postersSectionRef = useRef<HTMLElement>(null);
  const backOverlayRef = useRef<HTMLDivElement>(null);
  const frontOverlayRef = useRef<HTMLDivElement>(null);

  const posterRefs = useRef<(SequentialPosterCardHandle | null)[]>([]);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const pointerNdcRef = useRef(new THREE.Vector2(99, 99));
  const smoothedSeqPRef = useRef(0);

  const [hovered, setHovered] = useState<HoveredLabel | null>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [activeStepLabel, setActiveStepLabel] = useState('Scroll down to bring each plane');
  const [sequenceComplete, setSequenceComplete] = useState(false);
  const [hasScrolledIn, setHasScrolledIn] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleBackToStart = useCallback(() => {
    const section = postersSectionRef.current;
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY - 64;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const hero = heroRef.current;
    const postersSection = postersSectionRef.current;
    const backMount = backOverlayRef.current;
    const frontMount = frontOverlayRef.current;
    if (!wrapper || !hero || !postersSection || !backMount || !frontMount) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!supportsWebGL()) {
      setWebglReady(false);
      posterRefs.current.forEach((h) => h?.applyReveal(1, true));
      setSequenceComplete(true);
      setActiveStepLabel('All 5 posters arrived');
      return;
    }

    const isSoftwareGl = detectSoftwareGl();
    const isMobile = window.innerWidth < 1024;
    const width = backMount.clientWidth || window.innerWidth;
    const height = backMount.clientHeight || window.innerHeight - 64;

    // ------------------------------------------------------------------
    // ONE shared pair of WebGL renderers spanning Section 1 & Section 2
    // ------------------------------------------------------------------
    const rendererBack = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    rendererBack.outputColorSpace = THREE.SRGBColorSpace;
    rendererBack.toneMapping = THREE.ACESFilmicToneMapping;
    rendererBack.toneMappingExposure = 1.06;
    rendererBack.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    rendererBack.setSize(width, height);
    rendererBack.setClearColor(0x000000, 0);
    backMount.appendChild(rendererBack.domElement);

    const rendererFront = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    rendererFront.outputColorSpace = THREE.SRGBColorSpace;
    rendererFront.toneMapping = THREE.ACESFilmicToneMapping;
    rendererFront.toneMappingExposure = 1.06;
    rendererFront.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    rendererFront.setSize(width, height);
    rendererFront.setClearColor(0x000000, 0);
    frontMount.appendChild(rendererFront.domElement);

    const pmremBack = new THREE.PMREMGenerator(rendererBack);
    const envTexBack = pmremBack.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremBack.dispose();

    const pmremFront = new THREE.PMREMGenerator(rendererFront);
    const envTexFront = pmremFront.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremFront.dispose();

    const sceneBack = new THREE.Scene();
    sceneBack.environment = envTexBack;
    sceneBack.fog = new THREE.Fog(0xfdfcfa, 15, 34);
    configureStudioLighting(sceneBack);

    const sceneFront = new THREE.Scene();
    sceneFront.environment = envTexFront;
    configureStudioLighting(sceneFront);

    const baseCamZ = isMobile ? 14.5 : 12.2;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.1, baseCamZ);

    const textures = createPaperTextures();
    const dotTexture = createSoftDotTexture();
    const maxAniso = rendererBack.capabilities.getMaxAnisotropy();

    // Map planeId -> sequence index & matching poster colors
    const seqMap = new Map(
      SEQUENTIAL_POSTER_PLANES.map((entry, idx) => [entry.planeId, { idx, entry }])
    );

    // Build all 8 original hero airplanes (5 assigned sequentially to posters, 3 ambient!)
    const flights = buildFlightCurves(isMobile);
    const actors: PlaneActor[] = [];
    const extraDisposables: (THREE.BufferGeometry | THREE.Material)[] = [];

    for (const flight of flights) {
      const seqMeta = seqMap.get(flight.def.id) ?? null;
      const posterDef = seqMeta ? SEQUENTIAL_POSTER_DEFS[seqMeta.idx] : null;
      const unfoldColors = posterDef
        ? {
            primary: posterDef.palette.primaryPaper,
            secondary: posterDef.palette.secondaryPaper,
          }
        : undefined;

      const matSet = createPaperPlaneMaterialSet(
        flight.def.tintHex,
        flight.def.innerHex,
        textures,
        maxAniso
      );
      const rig = buildFoldedPaperPlane(
        matSet,
        flight.def.accentTrimHex,
        textures.albedo,
        unfoldColors
      );
      const baseScale = flight.def.scale * (isMobile ? 0.78 : 1.0);
      rig.group.scale.setScalar(baseScale);

      const targetScene = flight.def.layer === 'front' ? sceneFront : sceneBack;
      targetScene.add(rig.group);

      const trailMaterial = new THREE.LineBasicMaterial({
        color: new THREE.Color(
          posterDef
            ? posterDef.palette.primaryPaper
            : flight.def.layer === 'front'
            ? '#1D4ED8'
            : '#64748B'
        ),
        transparent: true,
        opacity: flight.def.layer === 'front' ? 0.16 : 0.24,
      });
      const trailPositions = new Float32Array(TRAIL_SEGMENTS * 3);
      const trailHistory = Array.from({ length: TRAIL_SEGMENTS }, () => new THREE.Vector3());
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      const trailLine = new THREE.Line(trailGeo, trailMaterial);
      targetScene.add(trailLine);

      extraDisposables.push(
        matSet.topSurface,
        matSet.underFold,
        matSet.keelInner,
        matSet.creaseEdge,
        trailMaterial,
        trailGeo
      );

      actors.push({
        flight,
        rig,
        seqIndex: seqMeta ? seqMeta.idx : null,
        trailLine,
        trailMaterial,
        trailPositions,
        trailHistory,
        proxyCenter: new THREE.Vector3(),
        progress: flight.def.initialProgress,
        bank: 0,
        baseScale,
        homeScene: targetScene,
        activeScene: targetScene,
      });
    }

    // Dynamic proximity filaments connecting hero planes
    const maxLinks = 28;
    const linkPositions = new Float32Array(maxLinks * 2 * 3);
    const linkColors = new Float32Array(maxLinks * 2 * 3);
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPositions, 3));
    linkGeo.setAttribute('color', new THREE.BufferAttribute(linkColors, 3));
    linkGeo.setDrawRange(0, 0);

    const linkMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.48,
    });
    const connectionLines = new THREE.LineSegments(linkGeo, linkMat);
    sceneBack.add(connectionLines);

    // Restrained soft circular specks
    const particleGeo = new THREE.BufferGeometry();
    const pPositions = new Float32Array(PARTICLE_COUNT * 3);
    const pColors = new Float32Array(PARTICLE_COUNT * 3);
    const palette = [
      new THREE.Color('#1D4ED8'),
      new THREE.Color('#0B162C'),
      new THREE.Color('#D9531E'),
      new THREE.Color('#94A3B8'),
    ];
    let pSeed = 42;
    const pRand = () => {
      pSeed = (pSeed * 16807) % 2147483647;
      return (pSeed - 1) / 2147483646;
    };
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      pPositions[i * 3] = (pRand() - 0.5) * 18;
      pPositions[i * 3 + 1] = (pRand() - 0.5) * 9;
      pPositions[i * 3 + 2] = -7 + pRand() * 8;
      const c = palette[Math.floor(pRand() * palette.length)];
      pColors[i * 3] = c.r;
      pColors[i * 3 + 1] = c.g;
      pColors[i * 3 + 2] = c.b;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.13,
      map: dotTexture,
      alphaTest: 0.02,
      vertexColors: true,
      transparent: true,
      opacity: 0.44,
      sizeAttenuation: true,
      depthWrite: false,
    });
    const dustPoints = new THREE.Points(particleGeo, particleMat);
    sceneBack.add(dustPoints);

    // Pointer listeners for subtle parallax & hero hover labels
    const _proj = new THREE.Vector3();
    let lastHoverCheck = 0;
    let lastHoveredId: string | null = null;
    let lastHoveredX = -999;
    let lastHoveredY = -999;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = backMount.getBoundingClientRect();
      pointerNdcRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdcRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    const handlePointerLeave = () => {
      pointerNdcRef.current.set(99, 99);
      if (lastHoveredId !== null) {
        lastHoveredId = null;
        setHovered(null);
      }
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    hero.addEventListener('pointerleave', handlePointerLeave);

    const handleResize = () => {
      const w = backMount.clientWidth || window.innerWidth;
      const h = backMount.clientHeight || window.innerHeight - 64;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      rendererBack.setSize(w, h);
      rendererFront.setSize(w, h);
    };
    const syncStageVisibility = () => {
      const wRect = wrapper.getBoundingClientRect();
      const inside = wRect.bottom > 70 && wRect.top < window.innerHeight;
      const fade = clamp01((wRect.bottom - 70) / 140);
      backMount.style.visibility = inside ? 'visible' : 'hidden';
      frontMount.style.visibility = inside ? 'visible' : 'hidden';
      backMount.style.opacity = fade.toFixed(3);
      frontMount.style.opacity = fade.toFixed(3);
    };
    window.addEventListener('scroll', syncStageVisibility, { passive: true });
    window.addEventListener('resize', handleResize);

    // Main render loop (wall-clock sequential timing + software-WebGL safe pacing)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastLabelIdx = -2;
    let lastDoneFlag = false;
    let lastStartedFlag = false;
    const navyColor = new THREE.Color('#0B162C');
    const cobaltColor = new THREE.Color('#1D4ED8');

    const ensureActorScene = (actor: PlaneActor, nextScene: THREE.Scene) => {
      if (actor.activeScene === nextScene) return;
      actor.activeScene.remove(actor.rig.group);
      actor.activeScene.remove(actor.trailLine);
      nextScene.add(actor.rig.group);
      nextScene.add(actor.trailLine);
      actor.activeScene = nextScene;
    };

    const afterDraw = (renderer: THREE.WebGLRenderer, cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 65);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawWallDelta = Math.max(0.001, (now - lastTime) / 1000);
      const animDelta = Math.min(0.05, rawWallDelta);
      const scrollDampDelta = Math.min(0.15, rawWallDelta);
      lastTime = now;

      if (!prefersReduced) {
        elapsed += animDelta;
      }

      // Check viewport positions for Section 1 (Hero) and Section 2 (Scroll Runway)
      const wrapperRect = wrapper.getBoundingClientRect();
      const heroRect = hero.getBoundingClientRect();
      const sec2Rect = postersSection.getBoundingClientRect();
      const stageRect = backMount.getBoundingClientRect();
      const vh = stageRect.height || window.innerHeight - 64;
      const isCurrentlyMobile = window.innerWidth < 1024;

      // Hide fixed canvases completely once scrolled past Section 2 into Sections 03-10
      const insideJourneyZone = wrapperRect.bottom > 70 && wrapperRect.top < window.innerHeight;
      const pastExitFade = clamp01((wrapperRect.bottom - 70) / 140);
      backMount.style.visibility = insideJourneyZone ? 'visible' : 'hidden';
      frontMount.style.visibility = insideJourneyZone ? 'visible' : 'hidden';
      backMount.style.opacity = pastExitFade.toFixed(3);
      frontMount.style.opacity = pastExitFade.toFixed(3);

      // Pause both WebGL scene updates & draws when Hero/Section 2 are completely offscreen
      if (!insideJourneyZone) {
        if (lastHoveredId !== null) {
          lastHoveredId = null;
          setHovered(null);
        }
        if (!prefersReduced) {
          frameId = window.setTimeout(tick, 120);
        }
        return;
      }

      // Compute exact scroll-scrubbed sequence progress [0..1]
      let targetSeqP = 0;
      if (prefersReduced) {
        targetSeqP = 1;
      } else if (!isCurrentlyMobile) {
        // Desktop sticky runway: Plane 1 peels off right as Section 2 enters,
        // each of the 5 planes finishes before the next starts, reversing cleanly on scroll-up!
        targetSeqP = computeScrollSequenceProgress(sec2Rect.top, sec2Rect.height, vh, 64, 0.22);
      } else {
        // Mobile vertical flow: average progress of all 5 poster cards drives the indicator
        let sum = 0;
        for (let idx = 0; idx < 5; idx++) {
          const el = posterRefs.current[idx]?.getElement();
          if (el) {
            const r = el.getBoundingClientRect();
            sum += computeMobilePosterScrollProgress(r.top + r.height * 0.5, window.innerHeight);
          }
        }
        targetSeqP = sum / 5;
      }

      if (prefersReduced || Math.abs(targetSeqP - smoothedSeqPRef.current) < 0.002) {
        smoothedSeqPRef.current = targetSeqP;
      } else {
        smoothedSeqPRef.current = THREE.MathUtils.damp(
          smoothedSeqPRef.current,
          targetSeqP,
          10.5,
          scrollDampDelta
        );
      }

      const seqP = clamp01(smoothedSeqPRef.current);
      const seqT = seqP * TOTAL_SEQUENCE_DURATION;

      // Update status label, progress bar & button state inside Section 2
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${seqP.toFixed(3)})`;
      }
      const hasStartedAny = seqP > 0.004;
      const isAllDone = seqP >= 0.975;
      if (hasStartedAny !== lastStartedFlag) {
        lastStartedFlag = hasStartedAny;
        setHasScrolledIn(hasStartedAny);
      }
      if (isAllDone !== lastDoneFlag) {
        lastDoneFlag = isAllDone;
        setSequenceComplete(isAllDone);
      }

      const curIdx = !hasStartedAny
        ? -1
        : isAllDone
        ? 5
        : Math.min(4, Math.floor(seqT / PLANE_SEQUENCE_DURATION));
      if (curIdx !== lastLabelIdx) {
        lastLabelIdx = curIdx;
        if (curIdx < 0) {
          setActiveStepLabel('Scroll down to bring each plane');
        } else if (curIdx >= 5) {
          setActiveStepLabel('All 5 posters arrived');
        } else {
          const p = SEQUENTIAL_POSTER_DEFS[curIdx];
          setActiveStepLabel(`${p.numeral} / 05 — ${p.themeLabel}`);
        }
      }

      // 0 when fully in Hero -> 1 when scrolled down into Section 2
      const inSec2Mix = clamp01((vh * 0.72 - heroRect.bottom) / (vh * 0.55));
      const inHeroSky = inSec2Mix < 0.35;

      // Smooth subtle camera parallax in Hero; calm level framing in Section 2
      const px = pointerNdcRef.current.x > 2 ? 0 : pointerNdcRef.current.x;
      const py = pointerNdcRef.current.y > 2 ? 0 : pointerNdcRef.current.y;
      const pDamp = 1 - inSec2Mix;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.45 * pDamp, 3.5, animDelta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, 0.1 + py * 0.25 * pDamp, 3.5, animDelta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, baseCamZ, 3.5, animDelta);
      camera.lookAt(0, 0, -1.0);
      camera.updateMatrixWorld();

      // Update all 8 real hero airplanes
      for (let i = 0; i < actors.length; i++) {
        const actor = actors[i];
        const seqIdx = actor.seqIndex;

        let stage = null;
        if (seqIdx !== null) {
          if (!isCurrentlyMobile) {
            stage = computeSequentialPlaneStage(seqT, seqIdx);
          } else {
            const el = posterRefs.current[seqIdx]?.getElement();
            let mp = 0;
            if (el) {
              const r = el.getBoundingClientRect();
              mp = computeMobilePosterScrollProgress(r.top + r.height * 0.5, window.innerHeight);
            }
            const pseudoSec = (seqIdx + mp) * PLANE_SEQUENCE_DURATION;
            stage = computeSequentialPlaneStage(pseudoSec, seqIdx);
          }
        }

        // Ambient planes & waiting hero planes continue flying smoothly along their natural loops
        const speedMult =
          stage === null || !stage.hasStarted
            ? 1.0
            : Math.max(0.0, 1 - stage.travelMix * 0.94);
        if (!prefersReduced) {
          actor.progress = (actor.progress + animDelta * actor.flight.def.speed * speedMult) % 1;
        }

        const rawBank = samplePlanePose(
          actor.flight,
          actor.progress,
          elapsed,
          0,
          _pos,
          _tan
        );
        actor.bank = THREE.MathUtils.damp(actor.bank, rawBank, 5.5, animDelta);

        _target.copy(_pos).add(_tan);
        _lookMat.lookAt(_target, _pos, _upVec);
        _targetQuat.setFromRotationMatrix(_lookMat);
        _rollQuat.setFromAxisAngle(_forwardAxis, actor.bank);
        _targetQuat.multiply(_rollQuat);

        if (seqIdx === null) {
          // 3 non-poster ambient planes keep gliding in Hero sky; soften away once inside Section 2
          ensureActorScene(actor, actor.homeScene);
          const ambOp = 1 - inSec2Mix;
          actor.rig.group.position.copy(_pos);
          actor.rig.group.quaternion.copy(_targetQuat);
          actor.rig.group.scale.setScalar(actor.baseScale);
          actor.rig.applyUnfold(0, ambOp);
          actor.trailMaterial.opacity =
            (actor.flight.def.layer === 'front' ? 0.16 : 0.22) * ambOp;
          actor.proxyCenter.copy(_pos);
        } else if (prefersReduced) {
          ensureActorScene(actor, actor.homeScene);
          actor.rig.group.position.copy(_pos);
          actor.rig.group.quaternion.copy(_targetQuat);
          actor.rig.applyUnfold(0, inSec2Mix > 0.5 ? 0 : 1);
          actor.proxyCenter.copy(_pos);
          posterRefs.current[seqIdx]?.applyReveal(1, true);
        } else if (!stage || !stage.hasStarted) {
          // Original hero plane still waiting its scroll turn:
          // flies naturally in its Hero orbit (back behind Hero text, front in front)
          ensureActorScene(actor, actor.homeScene);
          const skyShiftY = inSec2Mix * 4.4;
          _pos.y += skyShiftY;
          actor.rig.group.position.copy(_pos);
          actor.rig.group.quaternion.copy(_targetQuat);
          actor.rig.group.scale.setScalar(actor.baseScale);
          actor.rig.applyUnfold(0, 1 - inSec2Mix * 0.65);
          actor.trailMaterial.opacity = 0.24 * (1 - inSec2Mix * 0.72);
          actor.proxyCenter.copy(_pos);
          posterRefs.current[seqIdx]?.applyReveal(0, false);
        } else if (stage.isCompleted) {
          // Already unfolded into its poster — keep plane hidden & poster settled & clickable!
          ensureActorScene(actor, actor.homeScene);
          actor.rig.applyUnfold(1, 0);
          actor.trailMaterial.opacity = 0;
          posterRefs.current[seqIdx]?.applyReveal(1, true);
        } else {
          // === ACTIVE SCROLL TURN: elevate onto frontCanvas (z-30) so it visibly descends OVER Section 2 ===
          ensureActorScene(actor, sceneFront);
          const seqDef = SEQUENTIAL_POSTER_PLANES[seqIdx];
          const posterHandle = posterRefs.current[seqIdx];
          const el = posterHandle?.getElement() ?? null;

          // Unique entry trajectory emerging visibly from the top edge (straight from Section 1!)
          const topSkyY = (Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * baseCamZ) + 1.35;
          _entryPos.set(seqDef.entryStartX, topSkyY, 0.8);

          let targetW = 3.2;
          let targetH = 3.2;
          const arriveScale = actor.baseScale * 1.08;

          if (el) {
            const pRect = el.getBoundingClientRect();
            const dims = rectCenterToWorld(pRect, stageRect, camera, 0.0, _posterWorld);
            targetW = Math.max(1.8, (dims.worldWidth / arriveScale) * 0.94);
            targetH = Math.max(1.8, (dims.worldHeight / arriveScale) * 0.94);
          } else {
            _posterWorld.set((seqIdx - 2) * 3.0, 0, 0);
          }

          // Smooth curved diagonal path descending from top edge -> live poster center
          const arcX = Math.sin(stage.travelMix * Math.PI) * seqDef.arcOffsetX;
          const arcY = Math.sin(stage.travelMix * Math.PI) * seqDef.arcLiftY;
          _pos.copy(_entryPos).lerp(_posterWorld, stage.travelMix);
          _pos.x += arcX * (1 - stage.faceViewerMix * 0.85);
          _pos.y += arcY * (1 - stage.faceViewerMix * 0.85) - 0.12 * stage.unfoldMix;

          // Tangent along descent curve for believable aerodynamic banking & nose-down dive!
          _entryTan.subVectors(_posterWorld, _entryPos).normalize();
          _target.copy(_pos).add(_entryTan);
          _lookMat.lookAt(_target, _pos, _upVec);
          _targetQuat.setFromRotationMatrix(_lookMat);
          const diveBank = Math.sin(stage.travelMix * Math.PI) * (seqDef.arcOffsetX > 0 ? -0.45 : 0.45);
          _rollQuat.setFromAxisAngle(_forwardAxis, diveBank);
          _targetQuat.multiply(_rollQuat);

          // Rotate smoothly to face the viewer straight on before unfolding!
          _targetQuat.slerp(_faceViewerQuat, stage.faceViewerMix);

          actor.rig.group.position.copy(_pos);
          actor.rig.group.quaternion.copy(_targetQuat);
          actor.rig.group.scale.setScalar(arriveScale);

          // Physically open wings & hinged cotton paper halves colored for THIS poster
          actor.rig.applyUnfold(stage.unfoldMix, stage.planeOpacity, {
            width: targetW,
            height: targetH,
          });

          // Delicate trailing curve following the plane as it dives down from Section 1
          actor.trailMaterial.opacity = 0.28 * (1 - stage.faceViewerMix);
          actor.proxyCenter.copy(_pos);

          // Update this individual torn-paper poster right beneath the unfolding plane
          posterHandle?.applyReveal(stage.posterRevealMix, false);
        }

        // Update trail history
        if (stage && stage.hasStarted && !stage.isCompleted) {
          // Shift trail points behind diving plane for authentic entry streak!
          for (let t = TRAIL_SEGMENTS - 1; t > 0; t--) {
            actor.trailHistory[t].copy(actor.trailHistory[t - 1]);
          }
          actor.trailHistory[0].copy(_pos);
          for (let t = 0; t < TRAIL_SEGMENTS; t++) {
            const pIdx3 = t * 3;
            actor.trailPositions[pIdx3] = actor.trailHistory[t].x;
            actor.trailPositions[pIdx3 + 1] = actor.trailHistory[t].y;
            actor.trailPositions[pIdx3 + 2] = actor.trailHistory[t].z;
          }
        } else {
          const stepSpan = 0.0065;
          const skyShiftY = seqIdx !== null && (!stage || !stage.hasStarted) ? inSec2Mix * 4.4 : 0;
          for (let t = 0; t < TRAIL_SEGMENTS; t++) {
            const pastT = (actor.progress - t * stepSpan + 1) % 1;
            samplePlanePose(actor.flight, pastT, elapsed - t * 0.06, 0, actor.trailHistory[t], _tan);
            const pIdx3 = t * 3;
            actor.trailPositions[pIdx3] = actor.trailHistory[t].x;
            actor.trailPositions[pIdx3 + 1] = actor.trailHistory[t].y + skyShiftY;
            actor.trailPositions[pIdx3 + 2] = actor.trailHistory[t].z;
          }
        }
        actor.trailLine.geometry.attributes.position.needsUpdate = true;
      }

      // Dynamic human connection filament lines in Hero sky
      const heroLinksFade = 1 - inSec2Mix;
      const positionsForLinks = actors.map((a) => a.proxyCenter);
      const links = computePlaneConnections(positionsForLinks, 5.2);
      const activeCount = Math.min(maxLinks, links.length);

      for (let i = 0; i < activeCount; i++) {
        const link = links[i];
        const a = positionsForLinks[link.a];
        const b = positionsForLinks[link.b];
        const pIdx6 = i * 6;
        linkPositions[pIdx6] = a.x;
        linkPositions[pIdx6 + 1] = a.y;
        linkPositions[pIdx6 + 2] = a.z;
        linkPositions[pIdx6 + 3] = b.x;
        linkPositions[pIdx6 + 4] = b.y;
        linkPositions[pIdx6 + 5] = b.z;

        _tempColor.copy(navyColor).lerp(cobaltColor, link.strength);
        const fade = (0.15 + link.strength * 0.85) * heroLinksFade;
        linkColors[pIdx6] = THREE.MathUtils.lerp(0.96, _tempColor.r, fade);
        linkColors[pIdx6 + 1] = THREE.MathUtils.lerp(0.96, _tempColor.g, fade);
        linkColors[pIdx6 + 2] = THREE.MathUtils.lerp(0.96, _tempColor.b, fade);
        linkColors[pIdx6 + 3] = linkColors[pIdx6];
        linkColors[pIdx6 + 4] = linkColors[pIdx6 + 1];
        linkColors[pIdx6 + 5] = linkColors[pIdx6 + 2];
      }
      linkGeo.setDrawRange(0, activeCount * 2);
      linkGeo.attributes.position.needsUpdate = true;
      linkGeo.attributes.color.needsUpdate = true;
      linkMat.opacity = 0.48 * heroLinksFade;

      if (!prefersReduced) {
        dustPoints.rotation.y = Math.sin(elapsed * 0.08) * 0.08;
      }

      rendererBack.render(sceneBack, camera);
      rendererFront.render(sceneFront, camera);

      // Pointer-proximity label while in Hero sky
      if (inHeroSky && now - lastHoverCheck > 90 && pointerNdcRef.current.x <= 2) {
        lastHoverCheck = now;
        let closest: HoveredLabel | null = null;
        let bestDist = 0.18;

        for (const actor of actors) {
          _proj.copy(actor.proxyCenter).project(camera);
          const d = Math.hypot(_proj.x - pointerNdcRef.current.x, _proj.y - pointerNdcRef.current.y);
          if (d < bestDist && _proj.z < 1) {
            bestDist = d;
            closest = {
              id: actor.flight.def.id,
              label: actor.flight.def.label,
              x: ((_proj.x + 1) / 2) * stageRect.width,
              y: ((-_proj.y + 1) / 2) * stageRect.height,
            };
          }
        }
        const nextId = closest?.id ?? null;
        const movedEnough =
          closest !== null &&
          (Math.abs(closest.x - lastHoveredX) > 3 || Math.abs(closest.y - lastHoveredY) > 3);
        if (nextId !== lastHoveredId || movedEnough) {
          lastHoveredId = nextId;
          lastHoveredX = closest ? closest.x : -999;
          lastHoveredY = closest ? closest.y : -999;
          setHovered(closest);
        }
      } else if (!inHeroSky && lastHoveredId !== null) {
        lastHoveredId = null;
        setHovered(null);
      }

      if (prefersReduced) return;
      if (isSoftwareGl) {
        afterDraw(rendererFront, tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      hero.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('scroll', syncStageVisibility);
      window.removeEventListener('resize', handleResize);

      actors.forEach((a) => a.rig.disposables.forEach((d) => d.dispose()));
      extraDisposables.forEach((d) => d.dispose());
      textures.albedo.dispose();
      textures.roughness.dispose();
      dotTexture.dispose();
      linkGeo.dispose();
      linkMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      envTexBack.dispose();
      envTexFront.dispose();
      rendererBack.dispose();
      rendererFront.dispose();
      if (rendererBack.domElement.parentNode === backMount) {
        backMount.removeChild(rendererBack.domElement);
      }
      if (rendererFront.domElement.parentNode === frontMount) {
        frontMount.removeChild(rendererFront.domElement);
      }
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative w-full">
      {/* === SHARED FIXED DUAL-LAYER WEBGL STAGE (EXACT SAME 8 HERO AIRPLANES ACROSS SECTION 1 & 2!) === */}
      <div
        ref={backOverlayRef}
        data-testid="paper-planes-back-layer"
        aria-hidden="true"
        className="pointer-events-none fixed top-16 inset-x-0 h-[calc(100svh-4rem)] z-[8]"
      />
      <div
        ref={frontOverlayRef}
        data-testid="paper-planes-front-layer"
        aria-hidden="true"
        className="pointer-events-none fixed top-16 inset-x-0 h-[calc(100svh-4rem)] z-[30]"
      />

      {/* Contextual pointer-proximity label while inside Hero sky */}
      {hovered && (
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${Math.round(hovered.x + 14)}px, ${Math.round(hovered.y + 50)}px, 0)`,
          }}
          className="pointer-events-none fixed top-0 left-0 z-40 font-[family-name:var(--font-serif-editorial)] italic text-base text-[#0B162C] bg-[#FDFCFA]/92 px-2.5 py-0.5 border border-[#0B162C]/15 rounded-sm transition-opacity duration-150"
        >
          {hovered.label}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 1 — HERO (Exact original design, normal document flow!)       */}
      {/* ===================================================================== */}
      <section data-no-motion
        ref={heroRef}
        id="hero"
        aria-label="InteractUp Hero — Every connection takes you somewhere"
        className="relative w-full min-h-[calc(100svh-4rem)] flex flex-col justify-between overflow-x-clip"
        style={{
          background:
            'radial-gradient(ellipse at 50% 46%, rgba(255,255,255,0.96) 0%, #FAF8F4 62%, #F4EFE6 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ backgroundImage: PAPER_GRAIN_DATA_URI }}
        />
        <VolumetricClouds variant="hero" className="z-[2]" />

        {!webglReady && (
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 800"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
            fill="none"
          >
            <path d="M-40 520 C 320 260, 820 620, 1480 220" stroke="#94A3B8" strokeWidth="1" strokeDasharray="4 6" />
            <path d="M120 120 C 480 420, 980 180, 1420 560" stroke="#1D4ED8" strokeWidth="1" strokeDasharray="4 6" />
          </svg>
        )}

        {/* Spacer keeping headline centered */}
        <div className="h-4 shrink-0" />

        {/* Headline & CTAs sit cleanly BETWEEN backCanvas (z-8) and frontCanvas (z-30)! */}
        <div className="relative z-[20] flex flex-col items-center justify-center text-center px-5 sm:px-8 py-12 pointer-events-auto">
          <p className="font-[family-name:var(--font-serif-editorial)] italic text-lg sm:text-xl text-[#334155] tracking-[0.01em] mb-5 sm:mb-6">
            Different people. Different paths. One community.
          </p>

          <h1 className="font-display font-bold uppercase text-[#0B162C] text-[clamp(2.35rem,7.2vw,6.25rem)] leading-[0.99] sm:leading-[0.93] tracking-[-0.04em] max-w-[14ch] select-none">
            Every connection takes you somewhere.
          </h1>

          <p className="mt-6 sm:mt-8 text-sm sm:text-base text-[#334155] leading-relaxed max-w-xl">
            Discover opportunities, meet people, develop your potential and turn ideas into action
            with InteractUp.
          </p>

          <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 px-6 py-3.5 text-xs font-semibold tracking-[0.08em] uppercase text-white bg-[#0B162C] hover:bg-[#1D4ED8] rounded-sm transition-colors whitespace-nowrap"
            >
              Explore InteractUp
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/community"
              className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.08em] uppercase text-[#0B162C] hover:text-[#1D4ED8] underline underline-offset-8 decoration-[#0B162C]/35 hover:decoration-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              Discover Our Community
            </Link>
          </div>
        </div>

        {/* Hero bottom story strip */}
        <div className="relative z-[20] editorial-container pb-6 pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] sm:text-[11px] tracking-[0.09em] sm:tracking-[0.12em] uppercase text-[#5C6677]">
          <p className="flex flex-wrap items-center justify-center sm:justify-start gap-x-1.5 gap-y-1">
            <span>Individuals</span>
            <span aria-hidden="true">→</span>
            <span>Connections</span>
            <span aria-hidden="true">→</span>
            <span>Community</span>
            <span aria-hidden="true">→</span>
            <span>Opportunities</span>
          </p>
          <p className="hidden sm:block font-[family-name:var(--font-serif-editorial)] normal-case italic text-sm tracking-normal text-[#5C6677]">
            Move pointer near a plane to trace its journey
          </p>
        </div>

        <div aria-hidden="true" className="w-full h-px bg-[#0B162C]/10" />
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2 — SCROLL-DRIVEN RUNWAY (5 Planes Come Down as You Scroll)   */}
      {/* ===================================================================== */}
      <section data-no-motion
        ref={postersSectionRef}
        id="community-posters"
        aria-label="Community Posters — Scroll to bring down five paper planes sequentially"
        className="relative w-full scroll-mt-16 lg:h-[460vh] overflow-x-clip"
        style={{
          background:
            'linear-gradient(180deg, #F4EFE6 0%, #FAF7F1 48%, #F1EBE0 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-65"
          style={{ backgroundImage: PAPER_GRAIN_DATA_URI }}
        />

        {/* Sticky exhibition wall on desktop (transparent background so Hero/ambient planes sit behind at z-8, active descending plane flies OVER at z-30!) */}
        <div className="relative z-[15] lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)] lg:flex lg:flex-col lg:justify-between py-12 sm:py-16 lg:py-5">
          <div className="editorial-container flex flex-col justify-between lg:h-full gap-6 lg:gap-3">
            {/* Section 2 Compact Editorial Header + Scroll Progress */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-[#0B162C]/12 pb-3 lg:pb-2.5 shrink-0">
              <div className="space-y-0.5 max-w-2xl">
                <p className="font-[family-name:var(--font-serif-editorial)] italic text-base lg:text-[17px] text-[#334155]">
                  Scroll down — each plane arrives one by one.
                </p>
                <h2 className="font-display font-bold uppercase text-[#0B162C] text-[clamp(1.4rem,2.4vw,2.1rem)] leading-[0.98] tracking-[-0.035em]">
                  Individuals become connections. Connections become community.
                </h2>
              </div>

              <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] tracking-[0.1em] uppercase text-[#475569]">
                    {activeStepLabel}
                  </span>
                  {!reducedMotion && hasScrolledIn && (
                    <button
                      type="button"
                      onClick={handleBackToStart}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0B162C] border border-[#0B162C]/22 bg-[#FDFCFA] hover:bg-[#0B162C] hover:text-white transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>{sequenceComplete ? 'Replay' : 'Top'}</span>
                    </button>
                  )}
                </div>

                <div className="w-48 sm:w-56 h-[2px] bg-[#0B162C]/12 overflow-hidden">
                  <div
                    ref={progressBarRef}
                    className="h-full w-full bg-[#1D4ED8] origin-left"
                    style={{ transform: 'scaleX(0)' }}
                  />
                </div>
              </div>
            </div>

            {/* Asymmetrical Editorial Torn-Paper Collage of All 5 Individual Posters */}
            <div className="space-y-7 lg:space-y-4 flex-1 flex flex-col justify-center">
              {/* Row 1: 3 staggered posters */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-5 items-stretch">
                {SEQUENTIAL_POSTER_DEFS.slice(0, 3).map((def, idx) => (
                  <SequentialPosterCard
                    key={def.id}
                    ref={(el) => {
                      posterRefs.current[idx] = el;
                    }}
                    poster={def}
                    index={idx}
                    reducedMotion={reducedMotion}
                  />
                ))}
              </div>

              {/* Row 2: 2 staggered posters centered asymmetrically below */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-7 max-w-4xl mx-auto w-full items-stretch">
                {SEQUENTIAL_POSTER_DEFS.slice(3).map((def, localIdx) => {
                  const idx = localIdx + 3;
                  return (
                    <SequentialPosterCard
                      key={def.id}
                      ref={(el) => {
                        posterRefs.current[idx] = el;
                      }}
                      poster={def}
                      index={idx}
                      reducedMotion={reducedMotion}
                    />
                  );
                })}
              </div>
            </div>

            <div className="pt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#5C6677] border-t border-[#0B162C]/10 shrink-0">
              <span>
                Editorial visual groupings of verified InteractUp initiatives — not official department titles.
              </span>
              <Link
                to="/explore"
                className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.08em] text-[#0B162C] hover:text-[#1D4ED8]"
              >
                <span>Browse all 13 initiatives</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-px bg-[#0B162C]/10" />
      </section>
    </div>
  );
}
