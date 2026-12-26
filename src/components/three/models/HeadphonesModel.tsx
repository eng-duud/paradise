import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  getAcousticMeshTexture,
  getBrushedMetalTextures,
  getEarCushionTextures,
  getMatteSoftTouchTextures,
} from '../pbrTextures';

/**
 * Sweep a rounded-rectangle cross-section along a CatmullRomCurve3 using
 * parallel transport frames for the sleek flattened ANC headband arch.
 */
function buildFlattenedArch(
  points: THREE.Vector3[],
  width: number,
  thickness: number,
  segments = 56,
  profileSegs = 20
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const hw = width / 2;
  const ht = thickness / 2;
  const corner = Math.min(hw, ht) * 0.72;

  // Build rounded-rectangle ring in local (n=thickness, w=width) plane
  const profile: Array<[number, number]> = [];
  for (let i = 0; i < profileSegs; i++) {
    const a = (i / profileSegs) * Math.PI * 2;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    // Superellipse exponent shapes crisp rounded-flat headphone arch cross-section
    const sx = Math.sign(cx) * Math.pow(Math.abs(cx), 0.72) * (hw - corner * 0.15);
    const sy = Math.sign(cy) * Math.pow(Math.abs(cy), 0.6) * ht;
    profile.push([sx, sy]);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let prevW = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();

    const wVec = prevW.clone().addScaledVector(tangent, -prevW.dot(tangent)).normalize();
    const nVec = new THREE.Vector3().crossVectors(tangent, wVec).normalize();
    prevW = wVec;

    for (let j = 0; j < profileSegs; j++) {
      const [pw, pn] = profile[j];
      const v = p.clone().addScaledVector(wVec, pw).addScaledVector(nVec, pn);
      positions.push(v.x, v.y, v.z);
      uvs.push(j / profileSegs, t * 4);
    }
  }

  for (let i = 0; i < segments; i++) {
    const r0 = i * profileSegs;
    const r1 = (i + 1) * profileSegs;
    for (let j = 0; j < profileSegs; j++) {
      const jNext = (j + 1) % profileSegs;
      indices.push(r0 + j, r1 + j, r0 + jNext);
      indices.push(r0 + jNext, r1 + j, r1 + jNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1:1 photorealistic digital twin of `11-sand-anc-headphones.jpg`:
 * - Sleek flattened rounded-rectangular matte warm-sand headband with soft-touch micro-grain
 * - Inlaid brushed champagne-gold headband sleeves with dark recessed fastener pins
 * - Slider seam notches, swivel gold stems & ergonomic swept C-arm yokes into flush pivot caps
 * - Stepped matte-sand earcups with tactile pill ANC button, status LED pinhole & USB-C slot
 * - Plush oval lambskin ear cushions with deeper compression creases, piping seam & woven acoustic mesh
 */
export function HeadphonesModel() {
  const cushionTex = useMemo(() => getEarCushionTextures(), []);
  const brushedMetal = useMemo(() => getBrushedMetalTextures('radial'), []);
  const softTouch = useMemo(() => getMatteSoftTouchTextures(), []);
  const acousticMesh = useMemo(() => getAcousticMeshTexture(), []);

  const geos = useMemo(() => {
    // Sleek flattened rounded-rectangular headband arch matching photo 11
    const archGeo = buildFlattenedArch(
      [
        new THREE.Vector3(-0.92, -0.02, 0),
        new THREE.Vector3(-0.88, 0.62, 0),
        new THREE.Vector3(-0.56, 1.07, 0),
        new THREE.Vector3(0, 1.22, 0),
        new THREE.Vector3(0.56, 1.07, 0),
        new THREE.Vector3(0.88, 0.62, 0),
        new THREE.Vector3(0.92, -0.02, 0),
      ],
      0.34,
      0.135,
      60,
      20
    );

    // Inner padded headband cushion tucked beneath the crown
    const innerPadGeo = buildFlattenedArch(
      [
        new THREE.Vector3(-0.74, 0.62, 0),
        new THREE.Vector3(-0.48, 0.96, 0),
        new THREE.Vector3(0, 1.11, 0),
        new THREE.Vector3(0.48, 0.96, 0),
        new THREE.Vector3(0.74, 0.62, 0),
      ],
      0.27,
      0.088,
      44,
      16
    );

    // Ergonomic swept brushed-gold C-arm yoke connecting stem to earcup pivot
    const makeYokeGeo = (side: -1 | 1) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.01, -0.14, 0),
        new THREE.Vector3(side * 0.08, -0.24, -0.08),
        new THREE.Vector3(side * 0.14, -0.44, -0.26),
        new THREE.Vector3(side * 0.04, -0.60, -0.22),
      ]);
      return new THREE.TubeGeometry(curve, 32, 0.028, 14, false);
    };
    const leftYokeGeo = makeYokeGeo(-1);
    const rightYokeGeo = makeYokeGeo(1);

    // Stepped circular matte-sand earcup shell with crisp beveled outer disc
    const cupPts = [
      new THREE.Vector2(0.0, 0.245),
      new THREE.Vector2(0.44, 0.245),
      new THREE.Vector2(0.485, 0.225),
      new THREE.Vector2(0.495, 0.19),
      new THREE.Vector2(0.505, 0.075),
      new THREE.Vector2(0.565, 0.032),
      new THREE.Vector2(0.59, -0.055),
      new THREE.Vector2(0.56, -0.14),
      new THREE.Vector2(0.0, -0.14),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPts, 72);
    cupGeo.computeVertexNormals();

    // Plush oval lambskin cushion
    const cushionGeo = new THREE.TorusGeometry(0.44, 0.168, 32, 72);
    cushionGeo.scale(0.86, 1.08, 0.88);
    cushionGeo.computeVertexNormals();

    // Fine inner leather piping seam ring inside cushion
    const pipingGeo = new THREE.TorusGeometry(0.325, 0.014, 10, 56);
    pipingGeo.scale(0.85, 1.08, 0.9);

    // Brushed gold accent sleeve wrapping the flattened headband cleanly
    const sleeveGeo = new THREE.CylinderGeometry(0.148, 0.148, 0.115, 32);
    sleeveGeo.scale(0.62, 1, 1.24);

    return {
      archGeo,
      innerPadGeo,
      leftYokeGeo,
      rightYokeGeo,
      cupGeo,
      cushionGeo,
      pipingGeo,
      sleeveGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
    };
  }, [geos]);

  const goldProps = {
    color: '#D2AE5C',
    metalness: 0.96,
    roughness: 0.2,
    roughnessMap: brushedMetal.roughnessMap,
    bumpMap: brushedMetal.bumpMap,
    bumpScale: 0.004,
    envMapIntensity: 1.6,
  };

  const softSandProps = {
    color: '#DDD3C3',
    roughness: 0.52,
    roughnessMap: softTouch.roughnessMap,
    bumpMap: softTouch.bumpMap,
    bumpScale: 0.003,
    metalness: 0.02,
    clearcoat: 0.06,
    clearcoatRoughness: 0.62,
  };

  const renderEarcupAssembly = (side: -1 | 1) => (
    <group position={[side * 0.90, -0.02, 0]}>
      {/* Lower headband end seam cap & recessed hinge notch */}
      <mesh position={[0, 0.02, 0]} castShadow>
        <boxGeometry args={[0.14, 0.024, 0.30]} />
        <meshStandardMaterial color="#B5A692" roughness={0.62} />
      </mesh>
      <mesh position={[0, -0.035, 0]} rotation={[0, Math.PI / 2, 0]}>
        <cylinderGeometry args={[0.044, 0.044, 0.1, 16]} />
        <meshStandardMaterial color="#9C8D79" roughness={0.55} />
      </mesh>

      {/* Swivel gold stem & collar ring */}
      <mesh position={[side * 0.01, -0.09, 0]} castShadow>
        <cylinderGeometry args={[0.048, 0.056, 0.19, 24]} />
        <meshStandardMaterial {...goldProps} />
      </mesh>
      <mesh position={[side * 0.01, -0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.054, 0.01, 10, 24]} />
        <meshStandardMaterial {...goldProps} />
      </mesh>

      {/* Ergonomic swept brushed-gold C-arm yoke */}
      <mesh geometry={side === -1 ? geos.leftYokeGeo : geos.rightYokeGeo} castShadow>
        <meshStandardMaterial {...goldProps} />
      </mesh>
      {/* Flush gold pivot cap where yoke joins earcup shell */}
      <mesh position={[side * 0.04, -0.60, -0.22]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.042, 0.042, 0.08, 20]} />
        <meshStandardMaterial {...goldProps} />
      </mesh>

      {/* Inward-angled earcup housing + plush oval cushion */}
      <group
        position={[-side * 0.16, -0.58, 0.03]}
        rotation={[0.04, side * 0.18, -side * 0.22]}
      >
        <group rotation={[0, 0, -side * Math.PI * 0.5]}>
          <mesh geometry={geos.cupGeo} scale={[0.92, 1, 1.1]} castShadow receiveShadow>
            <meshPhysicalMaterial {...softSandProps} />
          </mesh>
          {/* Tactile ANC button, LED status pinhole & subtle USB-C port on left cup */}
          {side === -1 && (
            <>
              <mesh position={[0.16, 0.06, 0.565]} rotation={[Math.PI / 2, 0, 0]}>
                <boxGeometry args={[0.095, 0.036, 0.028]} />
                <meshStandardMaterial color="#C8BCAA" roughness={0.44} />
              </mesh>
              <mesh position={[0.16, 0.06, 0.548]} rotation={[Math.PI / 2, 0, 0]}>
                <boxGeometry args={[0.108, 0.048, 0.012]} />
                <meshStandardMaterial color="#9E907C" roughness={0.65} />
              </mesh>
              <mesh position={[0.28, 0.06, 0.556]} rotation={[Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.015, 16]} />
                <meshStandardMaterial color="#2E3022" roughness={0.8} />
              </mesh>
              {/* Subtle USB-C charging slot at bottom rim */}
              <mesh position={[0.0, -0.1, 0.52]} rotation={[Math.PI / 2, 0, 0]}>
                <boxGeometry args={[0.065, 0.018, 0.02]} />
                <meshStandardMaterial color="#2B2620" roughness={0.85} />
              </mesh>
            </>
          )}
        </group>

        {/* Plush lambskin oval cushion with deeper compression creases & sheen */}
        <mesh
          geometry={geos.cushionGeo}
          position={[-side * 0.16, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            map={cushionTex.map}
            bumpMap={cushionTex.bumpMap}
            bumpScale={0.018}
            roughnessMap={cushionTex.roughnessMap}
            roughness={0.6}
            sheen={0.42}
            sheenColor="#F2EAE0"
            sheenRoughness={0.68}
          />
        </mesh>

        {/* Inner stitched leather piping seam ring */}
        <mesh
          geometry={geos.pipingGeo}
          position={[-side * 0.155, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <meshStandardMaterial color="#B9A994" roughness={0.68} />
        </mesh>

        {/* Woven dark charcoal acoustic driver mesh scrim */}
        <mesh
          position={[-side * 0.138, 0, 0]}
          rotation={[0, side * Math.PI * 0.5, 0]}
          scale={[0.78, 1.0, 1]}
        >
          <circleGeometry args={[0.38, 40]} />
          <meshStandardMaterial
            map={acousticMesh.map}
            bumpMap={acousticMesh.bumpMap}
            bumpScale={0.01}
            roughness={0.92}
            metalness={0.04}
          />
        </mesh>
      </group>
    </group>
  );

  return (
    <group position={[0, -0.02, 0]} rotation={[0.08, -0.34, 0]} scale={0.95}>
      {/* Sleek flattened matte warm-sand headband arch */}
      <mesh geometry={geos.archGeo} castShadow receiveShadow>
        <meshPhysicalMaterial {...softSandProps} />
      </mesh>

      {/* Padded inner taupe cushion */}
      <mesh geometry={geos.innerPadGeo} receiveShadow>
        <meshStandardMaterial color="#C5B7A3" roughness={0.78} metalness={0} />
      </mesh>

      {/* Two inlaid brushed champagne-gold accent sleeves with tiny recessed fastener pins */}
      {[-1, 1].map((side) => (
        <group key={`sleeve-${side}`} position={[side * 0.77, 0.79, 0]} rotation={[0, 0, side * 0.62]}>
          <mesh geometry={geos.sleeveGeo} castShadow>
            <meshStandardMaterial {...goldProps} />
          </mesh>
          <mesh position={[side * 0.094, 0, 0.02]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.013, 0.013, 0.01, 12]} />
            <meshStandardMaterial color="#5E491E" roughness={0.5} metalness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Symmetrical earcup assemblies */}
      {renderEarcupAssembly(-1)}
      {renderEarcupAssembly(1)}
    </group>
  );
}
