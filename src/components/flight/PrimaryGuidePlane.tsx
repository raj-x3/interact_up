import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildFoldedPaperPlane,
  createPaperPlaneMaterialSet,
  createPaperTextures,
  type ArticulatedPaperPlane,
} from '../paperPlanes/planeGeometry';
import { projectScreenToWorld } from './journeyMath';
import type { PathSample } from './FlightPathOverlay';

export interface PrimaryGuidePlaneHandle {
  /** Updates the single persistent 3D hero guide plane to match the exact master SVG curve */
  update: (
    sample: PathSample | null,
    visibleMix: number,
    progress01: number,
    deltaSec: number,
    pitchBiasRad?: number
  ) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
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
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _upVec = new THREE.Vector3(0, 0, 1);
const _targetQuat = new THREE.Quaternion();
const _rollQuat = new THREE.Quaternion();
const _pitchQuat = new THREE.Quaternion();
const _fwdAxis = new THREE.Vector3(0, 0, 1);
const _rightAxis = new THREE.Vector3(1, 0, 0);

/**
 * The ONE persistent Primary Guide Plane continuing the journey after the
 * Hero & 5-Poster sequence. Reuses the exact `buildFoldedPaperPlane` geometry,
 * cotton-rag grain textures, cobalt-blue spine accent, and studio lighting from
 * the Hero so it feels unmistakably like the exact same physical airplane.
 */
export const PrimaryGuidePlane = forwardRef<PrimaryGuidePlaneHandle, { reducedMotion?: boolean }>(
  function PrimaryGuidePlane({ reducedMotion = false }, ref) {
    const mountRef = useRef<HTMLDivElement>(null);
    const [fallbackActive, setFallbackActive] = useState(false);

    const stateRef = useRef<{
      renderer: THREE.WebGLRenderer | null;
      scene: THREE.Scene | null;
      camera: THREE.PerspectiveCamera | null;
      rig: ArticulatedPaperPlane | null;
      pointerOffset: THREE.Vector2;
      smoothedBank: number;
      smoothedPos: THREE.Vector3;
      smoothedQuat: THREE.Quaternion;
      hasInitPose: boolean;
      elapsed: number;
      baseCamZ: number;
      viewportW: number;
      viewportH: number;
      lastOpacity: number;
      isSoftwareGl: boolean;
      lastDrawMs: number;
      lastDrawnPos: THREE.Vector3;
      lastDrawnQuat: THREE.Quaternion;
      lastDrawnScale: number;
      forceNextDraw: boolean;
    }>({
      renderer: null,
      scene: null,
      camera: null,
      rig: null,
      pointerOffset: new THREE.Vector2(0, 0),
      smoothedBank: 0,
      smoothedPos: new THREE.Vector3(),
      smoothedQuat: new THREE.Quaternion(),
      hasInitPose: false,
      elapsed: 0,
      baseCamZ: 12.2,
      viewportW: 1440,
      viewportH: 836,
      lastOpacity: 0,
      isSoftwareGl: false,
      lastDrawMs: 0,
      lastDrawnPos: new THREE.Vector3(999, 999, 999),
      lastDrawnQuat: new THREE.Quaternion(),
      lastDrawnScale: 0,
      forceNextDraw: true,
    });

    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;
      if (!supportsWebGL()) {
        setFallbackActive(true);
        return;
      }

      const isSoftwareGl = detectSoftwareGl();
      const width = mount.clientWidth || window.innerWidth;
      const height = mount.clientHeight || window.innerHeight - 64;
      const isMobile = window.innerWidth < 768;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);
      mount.appendChild(renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      const scene = new THREE.Scene();
      scene.environment = envTex;

      const hemi = new THREE.HemisphereLight(0xf8faff, 0xcac3b6, 1.32);
      hemi.position.set(0, 14, 0);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfffaf2, 2.15);
      key.position.set(8, 12, 12);
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xc9d8f4, 0.95);
      fill.position.set(-10, -4, 6);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xffffff, 0.72);
      rim.position.set(-3, 8, -8);
      scene.add(rim);

      const baseCamZ = isMobile ? 14.2 : 12.2;
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0, baseCamZ);
      camera.lookAt(0, 0, 0);

      const textures = createPaperTextures();
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const matSet = createPaperPlaneMaterialSet('#FCFBF8', '#E4E7EE', textures, maxAniso);
      const rig = buildFoldedPaperPlane(matSet, '#1D4ED8', textures.albedo);
      const baseScale = isMobile ? 0.42 : 0.54;
      rig.group.scale.setScalar(baseScale);
      rig.applyUnfold(0, 0);
      scene.add(rig.group);

      const st = stateRef.current;
      st.renderer = renderer;
      st.scene = scene;
      st.camera = camera;
      st.rig = rig;
      st.baseCamZ = baseCamZ;
      st.viewportW = width;
      st.viewportH = height;
      st.isSoftwareGl = isSoftwareGl;
      st.forceNextDraw = true;

      const onResize = () => {
        const w = mount.clientWidth || window.innerWidth;
        const h = mount.clientHeight || window.innerHeight - 64;
        st.viewportW = w;
        st.viewportH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        st.forceNextDraw = true;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (window.innerWidth < 1024) return;
        st.pointerOffset.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.22;
        st.pointerOffset.y = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.16;
      };

      window.addEventListener('resize', onResize);
      window.addEventListener('pointermove', onPointerMove, { passive: true });

      return () => {
        window.removeEventListener('resize', onResize);
        window.removeEventListener('pointermove', onPointerMove);
        rig.disposables.forEach((d) => d.dispose());
        matSet.topSurface.dispose();
        matSet.underFold.dispose();
        matSet.keelInner.dispose();
        matSet.creaseEdge.dispose();
        textures.albedo.dispose();
        textures.roughness.dispose();
        envTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
        st.renderer = null;
        st.scene = null;
        st.camera = null;
        st.rig = null;
      };
    }, []);

    useImperativeHandle(ref, () => ({
      update(sample, visibleMix, progress01, deltaSec, pitchBiasRad = 0) {
        const st = stateRef.current;
        const { renderer, scene, camera, rig } = st;
        const mount = mountRef.current;
        if (!mount) return;

        const clampedVis = Math.max(0, Math.min(1, visibleMix));
        if (!sample || clampedVis <= 0.01) {
          if (st.lastOpacity !== 0) {
            mount.style.visibility = 'hidden';
            mount.style.opacity = '0';
            st.lastOpacity = 0;
          }
          return;
        }

        const wasHidden = st.lastOpacity <= 0.01;
        if (wasHidden) {
          mount.style.visibility = 'visible';
          st.forceNextDraw = true;
        }
        if (Math.abs(clampedVis - st.lastOpacity) > 0.004 || wasHidden) {
          mount.style.opacity = clampedVis.toFixed(3);
          st.lastOpacity = clampedVis;
        }

        if (!renderer || !scene || !camera || !rig) return;

        const dt = Math.min(0.08, Math.max(0.001, deltaSec));
        if (!reducedMotion) {
          st.elapsed += dt;
        }

        // Exact projection from SVG path viewport pixels -> Three.js world space
        const worldPt = projectScreenToWorld(
          sample.screenX,
          sample.screenY,
          st.viewportW,
          st.viewportH,
          st.baseCamZ,
          sample.depthZ,
          42
        );

        // Restrained cotton-paper glide shimmer (settles calm when landing in Section 10)
        const landingCalm = progress01 > 0.92 ? Math.max(0, 1 - (progress01 - 0.92) / 0.08) : 1;
        const flutterY = reducedMotion ? 0 : Math.sin(st.elapsed * 2.1) * 0.055 * landingCalm;
        const flutterRoll = reducedMotion ? 0 : Math.sin(st.elapsed * 1.45) * 0.045 * landingCalm;

        _pos.set(
          worldPt.x + st.pointerOffset.x * landingCalm,
          worldPt.y + flutterY + st.pointerOffset.y * landingCalm,
          worldPt.z
        );

        // Forward direction vector in Three.js world space (flip Y from screen coords)
        const dirX = sample.tx;
        const dirY = -sample.ty;
        const dirZ = Math.max(-0.28, Math.min(0.28, sample.depthZ * 0.14));

        // Gently level out horizontally when landing at the finale destination
        const levelMix = progress01 > 0.93 ? (progress01 - 0.93) / 0.07 : 0;
        const finalDirX = THREE.MathUtils.lerp(dirX, 0.85, levelMix * 0.72);
        const finalDirY = THREE.MathUtils.lerp(dirY, 0.25, levelMix * 0.72);

        _target.set(_pos.x + finalDirX, _pos.y + finalDirY, _pos.z + dirZ);
        _lookMat.lookAt(_target, _pos, _upVec);
        _targetQuat.setFromRotationMatrix(_lookMat);

        // Curvature-driven banking + subtle pitch nuance on climbs/dives
        const targetBank = sample.bankRad * (1 - levelMix * 0.75) + flutterRoll;
        st.smoothedBank = THREE.MathUtils.damp(st.smoothedBank, targetBank, 7.5, dt);
        _rollQuat.setFromAxisAngle(_fwdAxis, st.smoothedBank);
        _targetQuat.multiply(_rollQuat);

        const climbPitch = Math.max(-0.26, Math.min(0.26, finalDirY * 0.16 + pitchBiasRad * (1 - levelMix * 0.6)));
        _pitchQuat.setFromAxisAngle(_rightAxis, climbPitch);
        _targetQuat.multiply(_pitchQuat);

        if (!st.hasInitPose) {
          st.smoothedPos.copy(_pos);
          st.smoothedQuat.copy(_targetQuat);
          st.hasInitPose = true;
        } else {
          st.smoothedPos.lerp(_pos, Math.min(1, dt * 16));
          st.smoothedQuat.slerp(_targetQuat, Math.min(1, dt * 12));
        }

        const isMobile = st.viewportW < 768;
        const scaleBase = isMobile ? 0.4 : 0.48;
        const depthScale = 1 + sample.depthZ * 0.1;
        const finalScale = scaleBase * depthScale;
        rig.group.position.copy(st.smoothedPos);
        rig.group.quaternion.copy(st.smoothedQuat);
        rig.group.scale.setScalar(finalScale);

        const nowMs = performance.now();
        if (st.isSoftwareGl && !st.forceNextDraw) {
          const sinceLast = nowMs - st.lastDrawMs;
          const posMoved = st.smoothedPos.distanceTo(st.lastDrawnPos);
          const quatDiff = 1 - Math.abs(st.smoothedQuat.dot(st.lastDrawnQuat));
          const scaleDiff = Math.abs(finalScale - st.lastDrawnScale);
          if (sinceLast < 140 || (posMoved < 0.025 && quatDiff < 0.0012 && scaleDiff < 0.008)) {
            return;
          }
        }

        // Keep plane slightly brighter and crisper against dark navy bands
        rig.applyUnfold(0, 1);
        renderer.render(scene, camera);
        st.lastDrawMs = nowMs;
        st.lastDrawnPos.copy(st.smoothedPos);
        st.lastDrawnQuat.copy(st.smoothedQuat);
        st.lastDrawnScale = finalScale;
        st.forceNextDraw = false;
      },
    }));

    return (
      <div
        ref={mountRef}
        data-testid="primary-guide-plane-layer"
        aria-hidden="true"
        className="pointer-events-none fixed top-16 inset-x-0 h-[calc(100svh-4rem)] z-[26]"
        style={{ visibility: 'hidden', opacity: 0 }}
      >
        {fallbackActive && (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            className="hidden"
          >
            <path d="M22 2L11 13M22 2L15 22L11 13L2 9L22 2Z" stroke="#1D4ED8" strokeWidth="1.5" />
          </svg>
        )}
      </div>
    );
  }
);
