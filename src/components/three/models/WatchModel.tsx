import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getBrushedMetalTextures,
  getCognacLeatherTextures,
  getWatchDialTextures,
} from '../pbrTextures';

/** Build a sculpted diamond-ridge Dauphine/lance hand geometry pointing along +Y */
function buildDauphineHandGeometry(
  length: number,
  tail: number,
  baseHalfW: number,
  tipHalfW: number,
  ridgeHeight: number
): THREE.BufferGeometry {
  // 8 vertices forming a tapered double-bevel diamond cross-section (split facet lighting!)
  const positions = new Float32Array([
    // 0: tip front
    0, length, ridgeHeight * 0.25,
    // 1: tip-left
    -tipHalfW, length * 0.94, 0,
    // 2: tip-right
    tipHalfW, length * 0.94, 0,
    // 3: mid-left (widest at base near center pinion)
    -baseHalfW, 0, 0,
    // 4: mid-ridge crest
    0, 0, ridgeHeight,
    // 5: mid-right
    baseHalfW, 0, 0,
    // 6: tail end
    0, -tail, ridgeHeight * 0.2,
    // 7: back flat center
    0, 0, -ridgeHeight * 0.45,
  ]);
  const indices = [
    // Front left facet
    0, 1, 3,
    0, 3, 4,
    // Front right facet
    0, 4, 5,
    0, 5, 2,
    // Tail left/right
    4, 3, 6,
    4, 6, 5,
    // Back closing faces
    0, 3, 1,
    0, 2, 5,
    0, 5, 7,
    0, 7, 3,
    6, 3, 7,
    6, 7, 5,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1:1 photorealistic digital twin of `06-olive-classic-watch.jpg`:
 * - Stepped brushed champagne-gold case, sculptural tapered lugs, spring bars & knurled crown
 * - Deep olive sunburst dial with 60-minute chapter ticks, brushed-gold inner rehaut & beveled 3D indices
 * - Faceted Dauphine gold hour/minute hands & live sweeping second hand with counterweight tail
 * - Slightly domed anti-reflective sapphire crystal (IOR 1.77)
 * - 360° finished caseback, curved cognac pebbled leather strap, cream lining, keepers, holes & tang buckle
 */
export function WatchModel() {
  const hourRef = useRef<THREE.Group | null>(null);
  const minuteRef = useRef<THREE.Group | null>(null);
  const secondRef = useRef<THREE.Group | null>(null);

  const dialTex = useMemo(() => getWatchDialTextures(), []);
  const leatherTex = useMemo(() => getCognacLeatherTextures(), []);
  const radialMetal = useMemo(() => getBrushedMetalTextures('radial'), []);

  const geos = useMemo(() => {
    // Stepped gold watch case profile
    const casePts = [
      new THREE.Vector2(0.0, -0.15),
      new THREE.Vector2(0.76, -0.15),
      new THREE.Vector2(0.84, -0.12),
      new THREE.Vector2(0.88, -0.06),
      new THREE.Vector2(0.88, 0.09),
      new THREE.Vector2(0.85, 0.145),
      new THREE.Vector2(0.78, 0.145),
      new THREE.Vector2(0.765, 0.085),
      new THREE.Vector2(0.75, 0.07),
    ];
    const caseGeo = new THREE.LatheGeometry(casePts, 80);
    caseGeo.rotateX(Math.PI / 2);
    caseGeo.computeVertexNormals();

    // Recessed brushed-gold inner rehaut wall ringing the dial perimeter
    const rehautPts = [
      new THREE.Vector2(0.745, 0.068),
      new THREE.Vector2(0.766, 0.085),
      new THREE.Vector2(0.778, 0.132),
      new THREE.Vector2(0.768, 0.136),
      new THREE.Vector2(0.74, 0.072),
    ];
    const rehautGeo = new THREE.LatheGeometry(rehautPts, 72);
    rehautGeo.rotateX(Math.PI / 2);
    rehautGeo.computeVertexNormals();

    // Sculpted tapered lug
    const lShape = new THREE.Shape();
    lShape.moveTo(-0.075, 0.0);
    lShape.lineTo(0.075, 0.0);
    lShape.quadraticCurveTo(0.065, 0.24, 0.042, 0.34);
    lShape.lineTo(-0.042, 0.34);
    lShape.quadraticCurveTo(-0.065, 0.24, -0.075, 0.0);
    const lugGeo = new THREE.ExtrudeGeometry(lShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    lugGeo.center();

    // Beveled faceted baton index prism geometry
    const makeBatonGeo = (width: number, len: number) => {
      const s = new THREE.Shape();
      const hw = width / 2;
      const hl = len / 2;
      s.moveTo(-hw, -hl);
      s.lineTo(hw, -hl);
      s.lineTo(hw, hl);
      s.lineTo(-hw, hl);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.005,
        bevelSize: 0.0035,
        bevelSegments: 2,
      });
      g.center();
      return g;
    };
    const majorBatonGeo = makeBatonGeo(0.019, 0.135);
    const minorBatonGeo = makeBatonGeo(0.013, 0.115);

    // Sculpted Dauphine faceted hour & minute hands
    const hourHandGeo = buildDauphineHandGeometry(0.41, 0.095, 0.026, 0.004, 0.012);
    const minuteHandGeo = buildDauphineHandGeometry(0.57, 0.115, 0.02, 0.003, 0.01);

    // Curved strap helper swept along X
    const makeCurvedStrap = (
      pts: Array<[number, number]>,
      thickness: number,
      width: number,
      offsetNormal = 0
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([y, z]) => new THREE.Vector3(0, y, z)));
      const samples = curve.getPoints(32);
      const shape = new THREE.Shape();

      const normals = samples.map((_, i) => {
        const prev = samples[Math.max(0, i - 1)];
        const next = samples[Math.min(samples.length - 1, i + 1)];
        const ty = next.y - prev.y;
        const tz = next.z - prev.z;
        const len = Math.hypot(ty, tz) || 1;
        return { ny: -tz / len, nz: ty / len };
      });

      samples.forEach((p, i) => {
        const n = normals[i];
        const py = p.y + n.ny * (offsetNormal + thickness * 0.5);
        const pz = p.z + n.nz * (offsetNormal + thickness * 0.5);
        if (i === 0) shape.moveTo(py, pz);
        else shape.lineTo(py, pz);
      });
      for (let i = samples.length - 1; i >= 0; i--) {
        const p = samples[i];
        const n = normals[i];
        shape.lineTo(p.y + n.ny * (offsetNormal - thickness * 0.5), p.z + n.nz * (offsetNormal - thickness * 0.5));
      }
      shape.closePath();

      const g = new THREE.ExtrudeGeometry(shape, {
        depth: width,
        bevelEnabled: true,
        bevelThickness: 0.016,
        bevelSize: 0.012,
        bevelSegments: 2,
        curveSegments: 20,
      });
      g.translate(0, 0, -width / 2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(i, pos.getZ(i), pos.getX(i), pos.getY(i));
      }
      if (g.index) {
        const arr = g.index.array as Uint16Array | Uint32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const tmp = arr[i + 1];
          arr[i + 1] = arr[i + 2];
          arr[i + 2] = tmp;
        }
        g.index.needsUpdate = true;
      } else {
        for (let i = 0; i < pos.count; i += 3) {
          const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
          const x2 = pos.getX(i + 2), y2 = pos.getY(i + 2), z2 = pos.getZ(i + 2);
          pos.setXYZ(i + 1, x2, y2, z2);
          pos.setXYZ(i + 2, x1, y1, z1);
        }
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      return g;
    };

    const upperPts: Array<[number, number]> = [
      [0.84, -0.02],
      [1.16, -0.14],
      [1.26, -0.52],
      [0.98, -0.94],
      [0.44, -1.10],
      [-0.06, -1.06],
    ];
    const lowerPts: Array<[number, number]> = [
      [-0.84, -0.02],
      [-1.16, -0.16],
      [-1.24, -0.56],
      [-0.90, -0.98],
      [-0.36, -1.12],
      [0.14, -1.08],
    ];

    // Open-frame brushed-gold tang buckle
    const buckleOuter = new THREE.Shape();
    buckleOuter.moveTo(-0.35, -0.16);
    buckleOuter.lineTo(0.35, -0.16);
    buckleOuter.lineTo(0.35, 0.16);
    buckleOuter.lineTo(-0.35, 0.16);
    buckleOuter.closePath();
    const buckleInner = new THREE.Path();
    buckleInner.moveTo(-0.29, -0.105);
    buckleInner.lineTo(-0.29, 0.105);
    buckleInner.lineTo(0.29, 0.105);
    buckleInner.lineTo(0.29, -0.105);
    buckleInner.closePath();
    buckleOuter.holes.push(buckleInner);
    const buckleGeo = new THREE.ExtrudeGeometry(buckleOuter, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    buckleGeo.center();

    // Shallow domed sapphire crystal
    const crystalGeo = new THREE.SphereGeometry(2.1, 56, 22, 0, Math.PI * 2, 0, 0.375);
    crystalGeo.rotateX(Math.PI / 2);
    crystalGeo.scale(1, 1, 0.36);
    crystalGeo.computeVertexNormals();

    return {
      caseGeo,
      rehautGeo,
      lugGeo,
      majorBatonGeo,
      minorBatonGeo,
      hourHandGeo,
      minuteHandGeo,
      upperStrapGeo: makeCurvedStrap(upperPts, 0.095, 0.62, 0.022),
      lowerStrapGeo: makeCurvedStrap(lowerPts, 0.095, 0.62, 0.022),
      liningUpperGeo: makeCurvedStrap(upperPts, 0.04, 0.59, -0.036),
      liningLowerGeo: makeCurvedStrap(lowerPts, 0.04, 0.59, -0.036),
      buckleGeo,
      crystalGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geos).forEach((g) => g.dispose());
    };
  }, [geos]);

  // 12 applied faceted gold baton indices (authentic double baton at 12 o'clock)
  const indices = useMemo(() => {
    const items: Array<{ key: string; x: number; y: number; rot: number; major: boolean }> = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const r = 0.625;
      if (i === 0) {
        items.push({ key: '12a', x: -0.028, y: r, rot: 0, major: true });
        items.push({ key: '12b', x: 0.028, y: r, rot: 0, major: true });
      } else {
        items.push({
          key: `h-${i}`,
          x: Math.sin(angle) * r,
          y: Math.cos(angle) * r,
          rot: -angle,
          major: i % 3 === 0,
        });
      }
    }
    return items;
  }, []);

  // Live analog time synced to real clock
  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    if (hourRef.current) hourRef.current.rotation.z = -(h / 12) * Math.PI * 2;
    if (minuteRef.current) minuteRef.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (secondRef.current) secondRef.current.rotation.z = -(s / 60) * Math.PI * 2;
  });

  const goldMatProps = {
    color: '#D8B565',
    metalness: 0.96,
    roughness: 0.2,
    roughnessMap: radialMetal.roughnessMap,
    bumpMap: radialMetal.bumpMap,
    bumpScale: 0.004,
    envMapIntensity: 1.6,
  };

  return (
    <group position={[0, -0.02, 0.2]} rotation={[-0.22, -0.32, -0.18]} scale={0.9}>
      {/* Brushed champagne-gold watch case */}
      <mesh geometry={geos.caseGeo} castShadow receiveShadow>
        <meshStandardMaterial {...goldMatProps} />
      </mesh>

      {/* Brushed-gold inner rehaut ring framing the dial wall */}
      <mesh geometry={geos.rehautGeo}>
        <meshStandardMaterial color="#DFC072" metalness={0.97} roughness={0.18} envMapIntensity={1.65} />
      </mesh>

      {/* Finished 360° rear caseback plate & concentric engraving groove */}
      <mesh position={[0, 0, -0.155]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.72, 0.72, 0.014, 64]} />
        <meshStandardMaterial {...goldMatProps} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, -0.163]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.56, 0.008, 10, 64]} />
        <meshStandardMaterial color="#9F7E30" metalness={0.9} roughness={0.38} />
      </mesh>

      {/* 4 Sculpted tapered lugs + gold spring bars */}
      {[
        [-0.36, 0.90, 0.12],
        [0.36, 0.90, -0.12],
        [-0.36, -0.90, Math.PI - 0.12],
        [0.36, -0.90, Math.PI + 0.12],
      ].map(([x, y, rot], idx) => (
        <mesh key={idx} geometry={geos.lugGeo} position={[x, y, -0.04]} rotation={[0, 0, rot]} castShadow receiveShadow>
          <meshStandardMaterial {...goldMatProps} />
        </mesh>
      ))}
      {[0.96, -0.96].map((yPos) => (
        <mesh key={yPos} position={[0, yPos, -0.05]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, 0.68, 12]} />
          <meshStandardMaterial {...goldMatProps} />
        </mesh>
      ))}

      {/* Knurled crown at 3 o'clock */}
      <group position={[0.92, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.095, 0.095, 0.1, 24]} />
          <meshStandardMaterial {...goldMatProps} />
        </mesh>
        {Array.from({ length: 14 }).map((_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.092, 0, Math.sin(a) * 0.092]}>
              <boxGeometry args={[0.014, 0.088, 0.014]} />
              <meshStandardMaterial color="#E5C878" metalness={0.96} roughness={0.16} />
            </mesh>
          );
        })}
      </group>

      {/* Deep olive sunburst dial with crisp 60-minute ticks */}
      <mesh position={[0, 0, 0.072]} receiveShadow>
        <circleGeometry args={[0.765, 72]} />
        <meshStandardMaterial
          map={dialTex.map}
          roughnessMap={dialTex.roughnessMap}
          roughness={0.32}
          metalness={0.62}
          envMapIntensity={1.35}
        />
      </mesh>

      {/* 12 Applied faceted 3D gold baton indices */}
      {indices.map((idx) => (
        <mesh
          key={idx.key}
          geometry={idx.major ? geos.majorBatonGeo : geos.minorBatonGeo}
          position={[idx.x, idx.y, 0.084]}
          rotation={[0, 0, idx.rot]}
          castShadow
        >
          <meshStandardMaterial color="#ECD07E" metalness={0.97} roughness={0.12} envMapIntensity={1.7} />
        </mesh>
      ))}

      {/* Faceted Dauphine Hour Hand */}
      <group ref={hourRef} position={[0, 0, 0.097]}>
        <mesh geometry={geos.hourHandGeo} castShadow>
          <meshStandardMaterial color="#ECD07E" metalness={0.97} roughness={0.12} envMapIntensity={1.75} />
        </mesh>
      </group>

      {/* Faceted Dauphine Minute Hand */}
      <group ref={minuteRef} position={[0, 0, 0.112]}>
        <mesh geometry={geos.minuteHandGeo} castShadow>
          <meshStandardMaterial color="#F0D68A" metalness={0.97} roughness={0.12} envMapIntensity={1.75} />
        </mesh>
      </group>

      {/* Live Sweeping Second Hand with counterweight tail & ring hub */}
      <group ref={secondRef} position={[0, 0, 0.126]}>
        <mesh position={[0, 0.21, 0]}>
          <boxGeometry args={[0.009, 0.72, 0.007]} />
          <meshStandardMaterial color="#F6DF94" metalness={0.98} roughness={0.1} />
        </mesh>
        <mesh position={[0, -0.15, 0]}>
          <circleGeometry args={[0.022, 16]} />
          <meshStandardMaterial color="#F6DF94" metalness={0.98} roughness={0.1} />
        </mesh>
      </group>

      {/* Center pinion cap + ring */}
      <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.036, 0.044, 0.022, 24]} />
        <meshStandardMaterial color="#F0D68A" metalness={0.97} roughness={0.12} />
      </mesh>

      {/* Slightly domed anti-reflective sapphire crystal (IOR 1.77) */}
      <mesh geometry={geos.crystalGeo} position={[0, 0, -0.568]}>
        <meshPhysicalMaterial
          color="#FFFFFF"
          transmission={0.96}
          ior={1.77}
          roughness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.015}
          thickness={0.045}
          transparent
          opacity={0.86}
          depthWrite={false}
          envMapIntensity={1.65}
        />
      </mesh>

      {/* Pebbled cognac leather curved straps */}
      <mesh geometry={geos.upperStrapGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={leatherTex.map}
          bumpMap={leatherTex.bumpMap}
          bumpScale={0.016}
          roughnessMap={leatherTex.roughnessMap}
          roughness={0.7}
          metalness={0.02}
        />
      </mesh>
      <mesh geometry={geos.lowerStrapGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={leatherTex.map}
          bumpMap={leatherTex.bumpMap}
          bumpScale={0.016}
          roughnessMap={leatherTex.roughnessMap}
          roughness={0.7}
          metalness={0.02}
        />
      </mesh>

      {/* Cream inner leather linings */}
      <mesh geometry={geos.liningUpperGeo} receiveShadow>
        <meshStandardMaterial color="#D8C3A4" roughness={0.82} metalness={0} />
      </mesh>
      <mesh geometry={geos.liningLowerGeo} receiveShadow>
        <meshStandardMaterial color="#D8C3A4" roughness={0.82} metalness={0} />
      </mesh>

      {/* Two leather keeper loops on the lower rear strap */}
      {[-0.48, -0.68].map((yPos, idx) => (
        <mesh key={idx} position={[0, yPos, -1.07]} rotation={[0.38, 0, 0]} castShadow>
          <boxGeometry args={[0.66, 0.085, 0.16]} />
          <meshStandardMaterial color="#9E6234" roughness={0.72} metalness={0.02} />
        </mesh>
      ))}

      {/* 5 punched adjustment holes along rear strap tail */}
      {[-0.3, -0.16, -0.02, 0.12, 0.26].map((yPos, idx) => (
        <mesh key={idx} position={[0, yPos, -1.11]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 0.13, 12]} />
          <meshStandardMaterial color="#2D1D11" roughness={0.95} />
        </mesh>
      ))}

      {/* Open-frame brushed-gold tang buckle + pin at rear of wrist loop */}
      <group position={[0, 0.04, -1.16]}>
        <mesh geometry={geos.buckleGeo} castShadow>
          <meshStandardMaterial {...goldMatProps} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <boxGeometry args={[0.036, 0.28, 0.032]} />
          <meshStandardMaterial color="#ECD07E" metalness={0.97} roughness={0.14} />
        </mesh>
      </group>
    </group>
  );
}
