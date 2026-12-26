import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getBrushedMetalTextures, getSandCalfskinTextures } from '../pbrTextures';

/** Build a rounded rectangle Shape centered at (0, 0) */
function makeRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
}

/** Build a beveled rounded-rect box centered on Z */
function buildRoundedBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevel: number,
  bevelSegments = 5
): THREE.ExtrudeGeometry {
  const shape = makeRoundedRectShape(width - bevel * 2, height - bevel * 2, Math.max(0.01, radius - bevel));
  const innerDepth = Math.max(0.005, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments: 16,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sweep a flat rectangular strap cross-section along a CatmullRomCurve3 using
 * parallel transport frames so the leather never twists or pinches around bends.
 * Returns both the main leather ribbon and its paired olive-lacquered side edges.
 */
function buildRibbonPair(
  points: THREE.Vector3[],
  width: number,
  thickness: number,
  segments: number,
  initialWidthHint: THREE.Vector3,
  taperTail = false
): { strapGeo: THREE.BufferGeometry; edgeGeo: THREE.BufferGeometry } {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const hw = width / 2;
  const ht = thickness / 2;
  const edgeT = ht + 0.0012;
  const edgeW = 0.0045;

  const frames: { p: THREE.Vector3; w: THREE.Vector3; n: THREE.Vector3 }[] = [];
  let prevW = initialWidthHint.clone();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();

    // Project previous width vector perpendicular to tangent (parallel transport)
    const dot = prevW.dot(tangent);
    const wVec = prevW.clone().addScaledVector(tangent, -dot);
    if (wVec.lengthSq() < 1e-5) {
      const alt = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      wVec.copy(alt).cross(tangent);
    }
    wVec.normalize();
    const nVec = new THREE.Vector3().crossVectors(tangent, wVec).normalize();
    prevW = wVec;
    frames.push({ p, w: wVec, n: nVec });
  }

  const buildStrip = (
    offsetA: number,
    offsetB: number,
    halfThick: number,
    applyTaper: boolean
  ): THREE.BufferGeometry => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // 4-point rectangular ring: 0(+w,+n), 1(-w,+n), 2(-w,-n), 3(+w,-n)
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const { p, w, n } = frames[i];
      let scale = 1;
      if (applyTaper && t > 0.9) {
        // Pointed leather strap tip over final 10%
        scale = Math.max(0.12, 1 - Math.pow((t - 0.9) / 0.1, 1.35) * 0.88);
      }
      const a = offsetA * scale;
      const b = offsetB * scale;

      const c0 = p.clone().addScaledVector(w, a).addScaledVector(n, halfThick);
      const c1 = p.clone().addScaledVector(w, b).addScaledVector(n, halfThick);
      const c2 = p.clone().addScaledVector(w, b).addScaledVector(n, -halfThick);
      const c3 = p.clone().addScaledVector(w, a).addScaledVector(n, -halfThick);

      const verts = [c0, c1, c2, c3];
      for (let j = 0; j < 4; j++) {
        positions.push(verts[j].x, verts[j].y, verts[j].z);
        uvs.push(j % 2 === 0 ? 1 : 0, t * 4);
      }
    }

    for (let i = 0; i < segments; i++) {
      const r0 = i * 4;
      const r1 = (i + 1) * 4;
      for (let j = 0; j < 4; j++) {
        const jNext = (j + 1) % 4;
        const v00 = r0 + j;
        const v01 = r0 + jNext;
        const v10 = r1 + j;
        const v11 = r1 + jNext;
        indices.push(v00, v10, v01);
        indices.push(v01, v10, v11);
      }
    }

    // Start & end caps
    indices.push(0, 1, 2, 0, 2, 3);
    const end = segments * 4;
    indices.push(end + 0, end + 2, end + 1, end + 0, end + 3, end + 2);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  const strapGeo = buildStrip(hw, -hw, ht, taperTail);
  // Combine left and right narrow olive-edge glaze trims into one geometry
  const leftEdge = buildStrip(hw + edgeW * 0.6, hw - edgeW * 0.4, edgeT, taperTail);
  const rightEdge = buildStrip(-hw + edgeW * 0.4, -hw - edgeW * 0.6, edgeT, taperTail);
  const mergedEdge = mergeSimpleGeometries([leftEdge, rightEdge]);
  leftEdge.dispose();
  rightEdge.dispose();

  return { strapGeo, edgeGeo: mergedEdge };
}

/** Lightweight merge for BufferGeometries with matching position/normal/uv attributes */
function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIdx += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pArr = g.attributes.position.array as Float32Array;
    const nArr = g.attributes.normal.array as Float32Array;
    const uArr = g.attributes.uv.array as Float32Array;
    pos.set(pArr, vOffset * 3);
    norm.set(nArr, vOffset * 3);
    uv.set(uArr, vOffset * 2);

    if (g.index) {
      const idxArr = g.index.array;
      for (let i = 0; i < idxArr.length; i++) {
        idx[iOffset + i] = idxArr[i] + vOffset;
      }
      iOffset += idxArr.length;
    } else {
      for (let i = 0; i < g.attributes.position.count; i++) {
        idx[iOffset + i] = vOffset + i;
      }
      iOffset += g.attributes.position.count;
    }
    vOffset += g.attributes.position.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/**
 * 1:1 procedural PBR digital twin of `09-everyday-crossbody-bag.jpg`:
 * - Warm-sand smooth box calfskin body with soft rounded silhouette & dual accordion gussets
 * - Signature deep-olive lacquered edge paint framing the flap, gussets, and strap edges
 * - Curved fold-over front flap with delicate cream saddle-stitching dashes
 * - Two-piece brushed champagne-gold bar clasp centered on the flap bottom lip
 * - Side brass D-rings & gracefully draped leather crossbody strap with gold tang buckle & holes
 */
export function CrossbodyBagModel() {
  const leather = useMemo(() => getSandCalfskinTextures(), []);
  const brushedGold = useMemo(() => getBrushedMetalTextures('horizontal'), []);
  const stitchMeshRef = useRef<THREE.InstancedMesh | null>(null);

  const geos = useMemo(() => {
    // 1. Structured main body shell (slightly taller-than-deep luxury saddle proportions)
    const bodyGeo = buildRoundedBox(1.36, 0.94, 0.42, 0.14, 0.045, 5);

    // 2. Twin accordion side gusset outer/inner plates on left & right
    const gussetGeo = buildRoundedBox(0.06, 0.84, 0.36, 0.09, 0.02, 3);
    const gussetOliveRimGeo = buildRoundedBox(0.026, 0.86, 0.375, 0.095, 0.008, 2);

    // 3. Curved fold-over flap (sweeps cleanly over the top crown down the front)
    const flapCurvePts = [
      new THREE.Vector3(0, 0.16, -0.228),
      new THREE.Vector3(0, 0.41, -0.228),
      new THREE.Vector3(0, 0.505, -0.14),
      new THREE.Vector3(0, 0.525, 0.0),
      new THREE.Vector3(0, 0.502, 0.155),
      new THREE.Vector3(0, 0.38, 0.242),
      new THREE.Vector3(0, 0.12, 0.246),
      new THREE.Vector3(0, -0.055, 0.244),
    ];
    const flapMain = buildRibbonPair(
      flapCurvePts,
      1.37,
      0.036,
      36,
      new THREE.Vector3(1, 0, 0),
      false
    );

    // Rounded lower flap front lip plate for crisp photo-accurate bottom corners
    const flapFrontGeo = buildRoundedBox(1.37, 0.46, 0.038, 0.11, 0.012, 4);
    const flapOliveRimGeo = buildRoundedBox(1.388, 0.476, 0.026, 0.116, 0.008, 3);

    // 4. Two-piece brushed champagne-gold bar clasp
    const claspTopGeo = buildRoundedBox(0.39, 0.066, 0.044, 0.014, 0.008, 3);
    const claspBotGeo = buildRoundedBox(0.39, 0.058, 0.038, 0.012, 0.007, 3);
    const claspPlateGeo = buildRoundedBox(0.28, 0.148, 0.022, 0.01, 0.005, 2);

    // 5. Left & right leather anchor tabs + brushed-gold D-ring hardware
    const anchorTabGeo = buildRoundedBox(0.06, 0.19, 0.085, 0.026, 0.01, 3);
    const dRingGeo = new THREE.TorusGeometry(0.052, 0.012, 12, 28);

    // 6. Draped leather crossbody strap (matching 09-everyday-crossbody-bag.jpg)
    // Left side loop curving from left D-ring down and behind the bag's rear-left edge
    const leftStrap = buildRibbonPair(
      [
        new THREE.Vector3(-0.735, 0.22, -0.02),
        new THREE.Vector3(-0.80, 0.06, -0.04),
        new THREE.Vector3(-0.87, -0.22, -0.08),
        new THREE.Vector3(-0.80, -0.44, -0.18),
        new THREE.Vector3(-0.56, -0.50, -0.28),
        new THREE.Vector3(-0.14, -0.49, -0.34),
      ],
      0.088,
      0.018,
      36,
      new THREE.Vector3(0, 0, 1),
      false
    );

    // Right strap cascading down from right D-ring and curling gracefully forward in front
    const rightStrap = buildRibbonPair(
      [
        new THREE.Vector3(0.735, 0.22, -0.02),
        new THREE.Vector3(0.84, 0.02, -0.04),
        new THREE.Vector3(0.95, -0.24, -0.02),
        new THREE.Vector3(0.96, -0.44, 0.16),
        new THREE.Vector3(0.78, -0.51, 0.34),
        new THREE.Vector3(0.46, -0.50, 0.40),
        new THREE.Vector3(0.24, -0.46, 0.31),
        new THREE.Vector3(0.36, -0.41, 0.18),
      ],
      0.088,
      0.018,
      48,
      new THREE.Vector3(0, 0, 1),
      true
    );

    // Inner return loop under right strap curling gently to buckle area
    const buckleFrameGeo = buildRoundedBox(0.112, 0.125, 0.026, 0.02, 0.006, 2);
    const buckleHoleGeo = buildRoundedBox(0.068, 0.084, 0.032, 0.01, 0.004, 2);
    const keeperGeo = buildRoundedBox(0.036, 0.116, 0.048, 0.01, 0.004, 2);

    // 7. Tiny saddle-stitch geometry for single-draw-call InstancedMesh
    const stitchGeo = new THREE.BoxGeometry(0.022, 0.0055, 0.0055);

    // 8. Tiny dark hole cylinders for belt adjustment holes
    const holeGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.024, 10);

    return {
      bodyGeo,
      gussetGeo,
      gussetOliveRimGeo,
      flapMain,
      flapFrontGeo,
      flapOliveRimGeo,
      claspTopGeo,
      claspBotGeo,
      claspPlateGeo,
      anchorTabGeo,
      dRingGeo,
      leftStrap,
      rightStrap,
      buckleFrameGeo,
      buckleHoleGeo,
      keeperGeo,
      stitchGeo,
      holeGeo,
    };
  }, []);

  // Populate saddle-stitching dashes along flap perimeter + lower front body edge
  const stitchMatrices = useMemo(() => {
    const dummy = new THREE.Object3D();
    const list: THREE.Matrix4[] = [];

    const pushDash = (x: number, y: number, z: number, rz: number) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, rz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      list.push(dummy.matrix.clone());
    };

    // Bottom horizontal flap seam (skip center clasp zone)
    for (let x = -0.55; x <= 0.55; x += 0.052) {
      if (Math.abs(x) < 0.22) continue;
      pushDash(x, -0.052, 0.264, 0);
    }
    // Left & right vertical flap seams
    for (let y = 0.02; y <= 0.34; y += 0.052) {
      pushDash(-0.638, y, 0.262, Math.PI / 2);
      pushDash(0.638, y, 0.262, Math.PI / 2);
    }
    // Lower front body perimeter stitches
    for (let x = -0.52; x <= 0.52; x += 0.056) {
      pushDash(x, -0.43, 0.224, 0);
    }
    for (let y = -0.34; y <= -0.10; y += 0.056) {
      pushDash(-0.635, y, 0.222, Math.PI / 2);
      pushDash(0.635, y, 0.222, Math.PI / 2);
    }
    // Delicate cream saddle-stitches along draped front strap tail (zero extra draw calls)
    for (const [sx, sy, sz, rot] of [
      [0.74, -0.506, 0.36, -0.14],
      [0.66, -0.512, 0.386, -0.05],
      [0.54, -0.512, 0.408, 0.04],
      [0.46, -0.506, 0.402, 0.1],
      [0.39, -0.494, 0.386, 0.16],
      [0.32, -0.478, 0.36, 0.22],
    ]) {
      pushDash(sx, sy + 0.022, sz + 0.012, rot);
      pushDash(sx, sy - 0.022, sz + 0.012, rot);
    }

    return list;
  }, []);

  useEffect(() => {
    const mesh = stitchMeshRef.current;
    if (!mesh) return;
    stitchMatrices.forEach((mat, i) => mesh.setMatrixAt(i, mat));
    mesh.instanceMatrix.needsUpdate = true;
  }, [stitchMatrices]);

  useEffect(() => {
    return () => {
      geos.bodyGeo.dispose();
      geos.gussetGeo.dispose();
      geos.gussetOliveRimGeo.dispose();
      geos.flapMain.strapGeo.dispose();
      geos.flapMain.edgeGeo.dispose();
      geos.flapFrontGeo.dispose();
      geos.flapOliveRimGeo.dispose();
      geos.claspTopGeo.dispose();
      geos.claspBotGeo.dispose();
      geos.claspPlateGeo.dispose();
      geos.anchorTabGeo.dispose();
      geos.dRingGeo.dispose();
      geos.leftStrap.strapGeo.dispose();
      geos.leftStrap.edgeGeo.dispose();
      geos.rightStrap.strapGeo.dispose();
      geos.rightStrap.edgeGeo.dispose();
      geos.buckleFrameGeo.dispose();
      geos.buckleHoleGeo.dispose();
      geos.keeperGeo.dispose();
      geos.stitchGeo.dispose();
      geos.holeGeo.dispose();
    };
  }, [geos]);

  const leatherMaterialProps = {
    map: leather.map,
    bumpMap: leather.bumpMap,
    bumpScale: 0.0085,
    roughnessMap: leather.roughnessMap,
    roughness: 0.5,
    metalness: 0.02,
    clearcoat: 0.16,
    clearcoatRoughness: 0.45,
    envMapIntensity: 1.08,
  };

  const goldMaterialProps = {
    color: '#DCBA62',
    metalness: 0.96,
    roughness: 0.2,
    roughnessMap: brushedGold.roughnessMap,
    bumpMap: brushedGold.bumpMap,
    bumpScale: 0.004,
    envMapIntensity: 1.65,
  };

  return (
    <group position={[0, 0.02, 0]} rotation={[0.04, -0.2, 0]} scale={1.38}>
      {/* 1. Structured warm-sand calfskin body */}
      <mesh geometry={geos.bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial {...leatherMaterialProps} />
      </mesh>

      {/* 2. Side accordion gussets with signature deep-olive edge glaze */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.678, -0.02, 0]}>
          <mesh geometry={geos.gussetOliveRimGeo} position={[-side * 0.022, 0, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#3E4A2A" roughness={0.36} metalness={0.04} />
          </mesh>
          <mesh geometry={geos.gussetGeo} position={[side * 0.004, 0, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial {...leatherMaterialProps} />
          </mesh>
        </group>
      ))}

      {/* 3. Curved fold-over front flap + deep-olive edge paint */}
      <mesh geometry={geos.flapMain.strapGeo} castShadow receiveShadow>
        <meshPhysicalMaterial {...leatherMaterialProps} />
      </mesh>
      <mesh geometry={geos.flapMain.edgeGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#3E4A2A" roughness={0.34} metalness={0.04} />
      </mesh>

      {/* Lower front flap face with rounded corners & olive rim */}
      <mesh geometry={geos.flapOliveRimGeo} position={[0, 0.142, 0.236]} castShadow receiveShadow>
        <meshStandardMaterial color="#3E4A2A" roughness={0.34} metalness={0.04} />
      </mesh>
      <mesh geometry={geos.flapFrontGeo} position={[0, 0.145, 0.244]} castShadow receiveShadow>
        <meshPhysicalMaterial {...leatherMaterialProps} />
      </mesh>

      {/* Subtle cream-sand saddle stitching along flap, body & draped strap */}
      <instancedMesh
        ref={stitchMeshRef}
        args={[geos.stitchGeo, undefined, stitchMatrices.length]}
      >
        <meshStandardMaterial color="#E7D7BE" roughness={0.78} metalness={0.02} />
      </instancedMesh>

      {/* 4. Signature two-piece brushed champagne-gold bar clasp */}
      <group position={[0, -0.072, 0.258]}>
        {/* Recessed backing plate for crisp shadow depth */}
        <mesh geometry={geos.claspPlateGeo} position={[0, -0.004, -0.012]}>
          <meshStandardMaterial color="#7C5E1C" metalness={0.88} roughness={0.38} />
        </mesh>
        {/* Upper brushed-gold bar attached to flap lip */}
        <mesh geometry={geos.claspTopGeo} position={[0, 0.036, 0.014]} castShadow>
          <meshStandardMaterial {...goldMaterialProps} />
        </mesh>
        {/* Subtle crisp center catch tongue seam inside gap */}
        <mesh position={[0, 0, 0.012]}>
          <boxGeometry args={[0.14, 0.014, 0.028]} />
          <meshStandardMaterial color="#6D5015" metalness={0.92} roughness={0.34} />
        </mesh>
        {/* Lower matching catch bar separated by crisp shadow groove */}
        <mesh geometry={geos.claspBotGeo} position={[0, -0.038, 0.006]} castShadow>
          <meshStandardMaterial {...goldMaterialProps} />
        </mesh>
        {/* Subtle bevelled lower release lip */}
        <mesh position={[0, -0.068, 0.014]}>
          <boxGeometry args={[0.16, 0.01, 0.022]} />
          <meshStandardMaterial {...goldMaterialProps} />
        </mesh>
      </group>

      {/* 5. Side leather anchor tabs, brass rivet studs & brushed-gold D-ring hardware */}
      {[-1, 1].map((side) => (
        <group key={`hw-${side}`} position={[side * 0.708, 0.22, -0.018]}>
          <mesh geometry={geos.anchorTabGeo} position={[0, -0.03, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial {...leatherMaterialProps} />
          </mesh>
          {/* Brass securing rivet stud on anchor tab */}
          <mesh
            position={[side * 0.031, -0.06, 0]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.015, 0.015, 0.012, 16]} />
            <meshStandardMaterial {...goldMaterialProps} />
          </mesh>
          <mesh
            geometry={geos.dRingGeo}
            position={[side * 0.024, 0.042, 0]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
          >
            <meshStandardMaterial {...goldMaterialProps} />
          </mesh>
        </group>
      ))}

      {/* 6. Draped crossbody leather strap with olive edge glaze (matching photo 09) */}
      <group>
        <mesh geometry={geos.leftStrap.strapGeo} castShadow receiveShadow>
          <meshPhysicalMaterial {...leatherMaterialProps} />
        </mesh>
        <mesh geometry={geos.leftStrap.edgeGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#3E4A2A" roughness={0.34} metalness={0.04} />
        </mesh>

        <mesh geometry={geos.rightStrap.strapGeo} castShadow receiveShadow>
          <meshPhysicalMaterial {...leatherMaterialProps} />
        </mesh>
        <mesh geometry={geos.rightStrap.edgeGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#3E4A2A" roughness={0.34} metalness={0.04} />
        </mesh>

        {/* Brushed-gold tang buckle, pin & leather keeper on front draped strap */}
        <group position={[0.63, -0.502, 0.382]} rotation={[0.06, -0.26, 0.04]}>
          {/* Buckle outer frame */}
          <mesh geometry={geos.buckleFrameGeo} castShadow>
            <meshStandardMaterial {...goldMaterialProps} />
          </mesh>
          {/* Dark leather recess inside buckle frame */}
          <mesh geometry={geos.buckleHoleGeo} position={[0, 0, -0.002]}>
            <meshStandardMaterial color="#6D5742" roughness={0.65} />
          </mesh>
          {/* Center tang pin */}
          <mesh position={[0.012, 0, 0.015]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0055, 0.0055, 0.068, 8]} />
            <meshStandardMaterial {...goldMaterialProps} />
          </mesh>
          {/* Leather keeper loop next to buckle */}
          <mesh geometry={geos.keeperGeo} position={[-0.105, 0, 0.004]} castShadow>
            <meshPhysicalMaterial {...leatherMaterialProps} />
          </mesh>
        </group>

        {/* 3 tiny punched adjustment holes along front strap tail */}
        {[
          [0.44, -0.496, 0.398],
          [0.37, -0.486, 0.382],
          [0.30, -0.472, 0.354],
        ].map(([x, y, z], idx) => (
          <mesh
            key={idx}
            geometry={geos.holeGeo}
            position={[x, y, z]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <meshStandardMaterial color="#34261B" roughness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
