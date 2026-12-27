import * as THREE from 'three';

/**
 * Generates a subtle procedural cotton-rag paper albedo + roughness CanvasTexture.
 * Zero external image dependencies; keeps natural paper fibers and tiny specks.
 */
export function createPaperTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  if (ctx && rctx) {
    ctx.fillStyle = '#ECE8DF';
    ctx.fillRect(0, 0, size, size);

    rctx.fillStyle = '#D2D2D2';
    rctx.fillRect(0, 0, size, size);

    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 6 + rand() * 18;
      const angle = rand() * Math.PI;
      const tone = 228 + Math.floor(rand() * 22);
      ctx.strokeStyle = `rgba(${tone}, ${tone - 3}, ${tone - 8}, 0.22)`;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();

      const rTone = 195 + Math.floor(rand() * 45);
      rctx.strokeStyle = `rgba(${rTone}, ${rTone}, ${rTone}, 0.28)`;
      rctx.beginPath();
      rctx.moveTo(x, y);
      rctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      rctx.stroke();
    }

    for (let i = 0; i < 240; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const radius = 0.4 + rand() * 0.9;
      ctx.fillStyle = `rgba(148, 152, 160, ${0.04 + rand() * 0.08})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(0.5, 'rgba(205, 202, 194, 0.10)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const albedo = new THREE.CanvasTexture(colorCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.needsUpdate = true;

  return { albedo, roughness };
}

export interface PaperPlaneMaterials {
  topSurface: THREE.MeshPhysicalMaterial;
  underFold: THREE.MeshStandardMaterial;
  keelInner: THREE.MeshStandardMaterial;
  creaseEdge: THREE.LineBasicMaterial;
}

export function createPaperPlaneMaterialSet(
  tintHex: string,
  innerHex: string,
  textures: { albedo: THREE.CanvasTexture; roughness: THREE.CanvasTexture },
  maxAnisotropy: number
): PaperPlaneMaterials {
  textures.albedo.anisotropy = maxAnisotropy;
  textures.roughness.anisotropy = maxAnisotropy;

  const topSurface = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tintHex),
    map: textures.albedo,
    roughnessMap: textures.roughness,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.22,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#FFFFFF'),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  const underFold = new THREE.MeshStandardMaterial({
    color: new THREE.Color(innerHex),
    map: textures.albedo,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  const keelInner = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#B8C1D1'),
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1,
  });

  const creaseEdge = new THREE.LineBasicMaterial({
    color: new THREE.Color('#0B162C'),
    transparent: true,
    opacity: 0.24,
  });

  return { topSurface, underFold, keelInner, creaseEdge };
}

export function createSoftDotTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function buildTriGeometry(tris: number[][]): THREE.BufferGeometry {
  const positions = new Float32Array(tris.length * 9);
  const uvs = new Float32Array(tris.length * 6);

  tris.forEach((tri, i) => {
    for (let v = 0; v < 3; v++) {
      const idx = i * 9 + v * 3;
      const x = tri[v * 3];
      const y = tri[v * 3 + 1];
      const z = tri[v * 3 + 2];
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;

      const uvIdx = i * 6 + v * 2;
      uvs[uvIdx] = (x + 1.1) * 0.45;
      uvs[uvIdx + 1] = (z + 1.1) * 0.45;
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export interface UnfoldSheetTarget {
  /** Desired full unfolded sheet width in plane-local units (before group scale) */
  width: number;
  /** Desired full unfolded sheet height (length along Z) in plane-local units */
  height: number;
}

export interface ArticulatedPaperPlane {
  group: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  keelGroup: THREE.Group;
  unfoldSheet: THREE.Group;
  /** Updates hinge angles, keel flattening, and bifold paper expansion continuously (0 = dart, 1 = flat sheet) */
  applyUnfold: (amount: number, opacity: number, target?: UnfoldSheetTarget) => void;
  disposables: (THREE.BufferGeometry | THREE.Material)[];
}

/**
 * Builds an articulated multi-part folded dart paper airplane oriented:
 *   nose   -> +Z
 *   dorsal -> +Y
 *   right  -> +X
 *
 * Each wing AND each half of the unfolding paper sheet sits on its own hinge
 * pivot along the central longitudinal spine (x = 0) so the EXACT SAME 3D hero
 * airplane can physically open its folds, flatten out, and expand horizontally
 * and vertically into one oversized handmade poster.
 */
export function buildFoldedPaperPlane(
  materials: PaperPlaneMaterials,
  accentTrimHex?: string,
  paperAlbedo?: THREE.CanvasTexture,
  unfoldColors?: { primary: string; secondary: string }
): ArticulatedPaperPlane {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  const nose = [0, 0.02, 1.38];
  const noseUnder = [0, -0.025, 1.32];
  const keelTail = [0, -0.34, -0.88];
  const keelMid = [0, -0.22, -0.05];
  const spineRearR = [0.07, 0.035, -0.92];
  const spineRearL = [-0.07, 0.035, -0.92];
  const spineMidR = [0.055, 0.03, 0.15];
  const spineMidL = [-0.055, 0.03, 0.15];

  const wingTipR = [0.84, 0.16, -0.82];
  const wingTipL = [-0.84, 0.16, -0.82];
  const wingMidR = [0.46, 0.10, -0.89];
  const wingMidL = [-0.46, 0.10, -0.89];
  const wingletR = [0.91, 0.25, -0.78];
  const wingletFrontR = [0.60, 0.145, -0.18];
  const wingletL = [-0.91, 0.25, -0.78];
  const wingletFrontL = [-0.60, 0.145, -0.18];
  const leadR = [0.34, 0.068, 0.34];
  const leadL = [-0.34, 0.068, 0.34];

  // === Right articulated wing pivot (flush at spine x=0 so nose stays locked together) ===
  const rightWingPivot = new THREE.Group();
  const rightWingGeo = buildTriGeometry([
    [...nose, ...spineMidR, ...leadR],
    [...spineMidR, ...spineRearR, ...wingMidR],
    [...spineMidR, ...wingMidR, ...leadR],
    [...leadR, ...wingMidR, ...wingTipR],
    [...leadR, ...wingTipR, ...wingletFrontR],
  ]);
  rightWingPivot.add(new THREE.Mesh(rightWingGeo, materials.topSurface));

  const rightWingletGeo = buildTriGeometry([
    [...wingletFrontR, ...wingTipR, ...wingletR],
  ]);
  rightWingPivot.add(new THREE.Mesh(rightWingletGeo, materials.underFold));

  const rightFlapGeo = buildTriGeometry([
    [0.015, 0.032, 1.18, 0.068, 0.052, -0.78, 0.22, 0.058, -0.82],
  ]);
  rightWingPivot.add(new THREE.Mesh(rightFlapGeo, materials.underFold));

  const rightWingEdges = new THREE.EdgesGeometry(rightWingGeo, 14);
  const rightWingletEdges = new THREE.EdgesGeometry(rightWingletGeo, 10);
  rightWingPivot.add(new THREE.LineSegments(rightWingEdges, materials.creaseEdge));
  rightWingPivot.add(new THREE.LineSegments(rightWingletEdges, materials.creaseEdge));
  disposables.push(rightWingGeo, rightWingletGeo, rightFlapGeo, rightWingEdges, rightWingletEdges);

  let trimMat: THREE.LineBasicMaterial | null = null;
  if (accentTrimHex) {
    const trimPts = [
      new THREE.Vector3(0.018, 0.036, 1.24),
      new THREE.Vector3(0.055, 0.044, 0.14),
      new THREE.Vector3(0.072, 0.046, -0.86),
    ];
    const trimGeo = new THREE.BufferGeometry().setFromPoints(trimPts);
    trimMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(accentTrimHex),
      transparent: true,
      opacity: 0.85,
    });
    rightWingPivot.add(new THREE.Line(trimGeo, trimMat));
    disposables.push(trimGeo, trimMat);
  }
  group.add(rightWingPivot);

  // === Left articulated wing pivot (flush at spine x=0) ===
  const leftWingPivot = new THREE.Group();
  const leftWingGeo = buildTriGeometry([
    [...nose, ...leadL, ...spineMidL],
    [...spineMidL, ...wingMidL, ...spineRearL],
    [...spineMidL, ...leadL, ...wingMidL],
    [...leadL, ...wingTipL, ...wingMidL],
    [...leadL, ...wingletFrontL, ...wingTipL],
  ]);
  leftWingPivot.add(new THREE.Mesh(leftWingGeo, materials.topSurface));

  const leftWingletGeo = buildTriGeometry([
    [...wingletFrontL, ...wingletL, ...wingTipL],
  ]);
  leftWingPivot.add(new THREE.Mesh(leftWingletGeo, materials.underFold));

  const leftFlapGeo = buildTriGeometry([
    [-0.015, 0.032, 1.18, -0.22, 0.058, -0.82, -0.068, 0.052, -0.78],
  ]);
  leftWingPivot.add(new THREE.Mesh(leftFlapGeo, materials.underFold));

  const leftWingEdges = new THREE.EdgesGeometry(leftWingGeo, 14);
  const leftWingletEdges = new THREE.EdgesGeometry(leftWingletGeo, 10);
  leftWingPivot.add(new THREE.LineSegments(leftWingEdges, materials.creaseEdge));
  leftWingPivot.add(new THREE.LineSegments(leftWingletEdges, materials.creaseEdge));
  disposables.push(leftWingGeo, leftWingletGeo, leftFlapGeo, leftWingEdges, leftWingletEdges);
  group.add(leftWingPivot);

  // === Central V-keel body (flattens cleanly as the plane unfolds) ===
  const keelGroup = new THREE.Group();
  const keelGeo = buildTriGeometry([
    [...noseUnder, ...keelMid, ...spineMidR],
    [...spineMidR, ...keelMid, ...keelTail],
    [...spineMidR, ...keelTail, ...spineRearR],
    [...noseUnder, ...spineMidL, ...keelMid],
    [...spineMidL, ...keelTail, ...keelMid],
    [...spineMidL, ...spineRearL, ...keelTail],
  ]);
  keelGroup.add(new THREE.Mesh(keelGeo, materials.keelInner));
  const keelEdges = new THREE.EdgesGeometry(keelGeo, 12);
  keelGroup.add(new THREE.LineSegments(keelEdges, materials.creaseEdge));
  group.add(keelGroup);
  disposables.push(keelGeo, keelEdges);

  // === Bifold cotton-rag unfolding sheet (two real halves hinged along central crease x = 0) ===
  const unfoldSheet = new THREE.Group();
  unfoldSheet.position.set(0, 0.0, 0.14);
  unfoldSheet.visible = false;

  // Unit half-panel spanning x: [0, 1], z: [-0.5, 0.5]
  const rightHalfGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  rightHalfGeo.rotateX(-Math.PI / 2);
  rightHalfGeo.translate(0.5, 0, 0);

  // Unit half-panel spanning x: [-1, 0], z: [-0.5, 0.5]
  const leftHalfGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  leftHalfGeo.rotateX(-Math.PI / 2);
  leftHalfGeo.translate(-0.5, 0, 0);

  const sheetRightMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FAF7F0'),
    map: paperAlbedo ?? materials.topSurface.map,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const sheetLeftMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F3EFE6'),
    map: paperAlbedo ?? materials.topSurface.map,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });

  const rightSheetPivot = new THREE.Group();
  rightSheetPivot.add(new THREE.Mesh(rightHalfGeo, sheetRightMat));
  const leftSheetPivot = new THREE.Group();
  leftSheetPivot.add(new THREE.Mesh(leftHalfGeo, sheetLeftMat));

  // Subtle folded-paper crease borders + cobalt accent strip echoing the plane spine
  const borderMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#0B162C'),
    transparent: true,
    opacity: 0,
  });
  const rightBorderGeo = new THREE.EdgesGeometry(rightHalfGeo);
  const leftBorderGeo = new THREE.EdgesGeometry(leftHalfGeo);
  rightSheetPivot.add(new THREE.LineSegments(rightBorderGeo, borderMat));
  leftSheetPivot.add(new THREE.LineSegments(leftBorderGeo, borderMat));

  // Subtle colored paper swatches matching the actual poster layout:
  // Cobalt top ribbon (+Z -> UP under _faceViewerQuat) across both hinged halves,
  // Orange ripped accent tucked at bottom-right (-X -> screen right under _faceViewerQuat)
  const swatchCobaltGeo = new THREE.PlaneGeometry(0.96, 0.22, 1, 1);
  swatchCobaltGeo.rotateX(-Math.PI / 2);
  swatchCobaltGeo.translate(0.49, 0.008, 0.37);
  const swatchCobaltMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(unfoldColors?.primary || '#1D4ED8'),
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  rightSheetPivot.add(new THREE.Mesh(swatchCobaltGeo, swatchCobaltMat));
  leftSheetPivot.add(
    (() => {
      const m = new THREE.Mesh(swatchCobaltGeo, swatchCobaltMat);
      m.position.x = -0.98;
      return m;
    })()
  );

  const swatchOrangeGeo = new THREE.PlaneGeometry(0.76, 0.22, 1, 1);
  swatchOrangeGeo.rotateX(-Math.PI / 2);
  swatchOrangeGeo.translate(0.56, 0.008, -0.35);
  const swatchOrangeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(unfoldColors?.secondary || '#D9531E'),
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  leftSheetPivot.add(
    (() => {
      const m = new THREE.Mesh(swatchOrangeGeo, swatchOrangeMat);
      m.position.x = -1.0;
      return m;
    })()
  );

  const spineLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.012, -0.5),
    new THREE.Vector3(0, 0.012, 0.5),
  ]);
  const spineLineMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(accentTrimHex || '#1D4ED8'),
    transparent: true,
    opacity: 0,
  });
  unfoldSheet.add(new THREE.Line(spineLineGeo, spineLineMat));

  unfoldSheet.add(rightSheetPivot);
  unfoldSheet.add(leftSheetPivot);
  group.add(unfoldSheet);

  disposables.push(
    rightHalfGeo,
    leftHalfGeo,
    sheetRightMat,
    sheetLeftMat,
    borderMat,
    rightBorderGeo,
    leftBorderGeo,
    swatchCobaltGeo,
    swatchCobaltMat,
    swatchOrangeGeo,
    swatchOrangeMat,
    spineLineGeo,
    spineLineMat
  );

  const applyUnfold = (
    rawAmount: number,
    rawOpacity: number,
    target?: UnfoldSheetTarget
  ) => {
    const u = Math.max(0, Math.min(1, rawAmount));
    const op = Math.max(0, Math.min(1, rawOpacity));

    // Phase A: Folded dart wings open cleanly along the spine crease (zero nose gap!)
    const wingOpen = Math.max(0, Math.min(1, u / 0.58));
    const openAngle = wingOpen * 0.26;
    rightWingPivot.rotation.z = -openAngle;
    leftWingPivot.rotation.z = openAngle;
    const wingSpread = 1 + wingOpen * 0.42;
    const wingLength = 1 + wingOpen * 0.16;
    rightWingPivot.scale.set(wingSpread, 1, wingLength);
    leftWingPivot.scale.set(wingSpread, 1, wingLength);

    // Keel flattens underneath as the crease relaxes
    keelGroup.scale.set(1 + wingOpen * 1.4, Math.max(0.06, 1 - wingOpen * 0.92), 1);

    // Phase B: Hinged paper halves literally unfold flat from ~48° dihedral -> 0°
    //          while expanding horizontally & vertically to match the poster rect.
    const sheetStart = Math.max(0, Math.min(1, (u - 0.16) / 0.84));
    const hingeProgress = Math.max(0, Math.min(1, (u - 0.18) / 0.56));
    const hingeEased = 1 - Math.pow(1 - hingeProgress, 3);
    const foldAngle = (1 - hingeEased) * 0.82; // ~47° folded dihedral -> flat 0°!

    rightSheetPivot.rotation.z = -foldAngle;
    leftSheetPivot.rotation.z = foldAngle;

    const targetHalfW = target ? target.width * 0.5 : 0.82;
    const targetH = target ? target.height : 2.1;
    const curHalfW = 0.36 + (targetHalfW - 0.36) * Math.pow(sheetStart, 0.88);
    const curH = 1.65 + (targetH - 1.65) * Math.pow(sheetStart, 0.92);

    rightSheetPivot.scale.set(curHalfW, 1, curH);
    leftSheetPivot.scale.set(curHalfW, 1, curH);
    unfoldSheet.visible = sheetStart > 0.01 && op > 0.01;

    const sheetAlpha = Math.max(0, Math.min(1, (u - 0.14) / 0.28)) * op;
    sheetRightMat.opacity = sheetAlpha * 0.96;
    sheetLeftMat.opacity = sheetAlpha * 0.94;
    borderMat.opacity = sheetAlpha * 0.22;

    // Color swatches gently tint into view midway through unfolding to bridge seamlessly into poster
    const swatchAlpha = Math.max(0, Math.min(1, (u - 0.52) / 0.42)) * op;
    swatchCobaltMat.opacity = swatchAlpha * 0.62;
    swatchOrangeMat.opacity = swatchAlpha * 0.58;
    spineLineMat.opacity = sheetAlpha * 0.72 * (1 - swatchAlpha * 0.4);

    // Fade original dart triangles smoothly as the opened bifold sheet carries the surface
    const dartFade = 1 - Math.max(0, Math.min(1, (u - 0.48) / 0.48));
    materials.topSurface.opacity = op * dartFade;
    materials.underFold.opacity = op * dartFade * 0.92;
    materials.keelInner.opacity = op * Math.max(0, 1 - wingOpen * 1.15);
    materials.creaseEdge.opacity = 0.24 * op * dartFade;
    if (trimMat) {
      trimMat.opacity = 0.85 * op * dartFade;
    }
    group.visible = op > 0.01;
  };

  return {
    group,
    leftWingPivot,
    rightWingPivot,
    keelGroup,
    unfoldSheet,
    applyUnfold,
    disposables,
  };
}
