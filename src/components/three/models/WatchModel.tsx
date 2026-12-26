import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getBrushedMetalTextures,
  getCognacLeatherTextures,
  getWatchDialTextures,
} from '../pbrTextures';

/**
 * 1:1 digital twin of `06-olive-classic-watch.jpg`:
 * - Stepped brushed champagne-gold case, sculptural tapered lugs, knurled crown
 * - Deep olive sunburst dial with 12 applied 3D gold baton indices (double at 12)
 * - Live real-time animated gold hour, minute & sweeping second hands
 * - Slightly domed sapphire crystal
 * - Curved cognac pebbled leather strap with cream lining, keepers & tang buckle
 */
export function WatchModel() {
  const hourRef = useRef<THREE.Group | null>(null);
  const minuteRef = useRef<THREE.Group | null>(null);
  const secondRef = useRef<THREE.Group | null>(null);

  const dialTex = useMemo(() => getWatchDialTextures(), []);
  const leatherTex = useMemo(() => getCognacLeatherTextures(), []);
  const radialMetal = useMemo(() => getBrushedMetalTextures('radial'), []);

  const { caseGeo, lugGeo, upperStrapGeo, lowerStrapGeo, liningUpperGeo, liningLowerGeo, crystalGeo } =
    useMemo(() => {
      // Stepped gold watch case profile (revolved around Y, rotated to face Z)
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
      const cGeo = new THREE.LatheGeometry(casePts, 72);
      cGeo.rotateX(Math.PI / 2);
      cGeo.computeVertexNormals();

      // Sculpted tapered lug
      const lShape = new THREE.Shape();
      lShape.moveTo(-0.075, 0.0);
      lShape.lineTo(0.075, 0.0);
      lShape.quadraticCurveTo(0.065, 0.24, 0.042, 0.34);
      lShape.lineTo(-0.042, 0.34);
      lShape.quadraticCurveTo(-0.065, 0.24, -0.075, 0.0);
      const lGeo = new THREE.ExtrudeGeometry(lShape, {
        depth: 0.12,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.012,
        bevelSegments: 3,
      });
      lGeo.center();

      // Helper to build a curved strap profile swept along width (X axis)
      const makeCurvedStrap = (
        pts: Array<[number, number]>,
        thickness: number,
        width: number,
        offsetNormal = 0
      ) => {
        const curve = new THREE.CatmullRomCurve3(
          pts.map(([y, z]) => new THREE.Vector3(0, y, z))
        );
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
          const py = p.y + n.ny * (offsetNormal - thickness * 0.5);
          const pz = p.z + n.nz * (offsetNormal - thickness * 0.5);
          shape.lineTo(py, pz);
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
        // Extrude outputs (x=py, y=pz, z=0..width); map to (X=width, Y=py, Z=pz)
        g.translate(0, 0, -width / 2);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          pos.setXYZ(i, z, x, y);
        }
        // Invert face winding after odd coordinate permutation
        if (g.index) {
          const arr = g.index.array;
          for (let i = 0; i < arr.length; i += 3) {
            const tmp = arr[i + 1];
            (arr as Uint16Array | Uint32Array)[i + 1] = arr[i + 2];
            (arr as Uint16Array | Uint32Array)[i + 2] = tmp;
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

      // Shallow domed sapphire crystal
      const crGeo = new THREE.SphereGeometry(2.1, 48, 20, 0, Math.PI * 2, 0, 0.375);
      crGeo.rotateX(Math.PI / 2);
      crGeo.scale(1, 1, 0.36);
      crGeo.computeVertexNormals();

      return {
        caseGeo: cGeo,
        lugGeo: lGeo,
        upperStrapGeo: makeCurvedStrap(upperPts, 0.095, 0.62, 0.022),
        lowerStrapGeo: makeCurvedStrap(lowerPts, 0.095, 0.62, 0.022),
        liningUpperGeo: makeCurvedStrap(upperPts, 0.04, 0.59, -0.036),
        liningLowerGeo: makeCurvedStrap(lowerPts, 0.04, 0.59, -0.036),
        crystalGeo: crGeo,
      };
    }, []);

  // Precomputed 12 applied gold baton indices (authentic double baton at 12 o'clock)
  const indices = useMemo(() => {
    const items: Array<{ key: string; x: number; y: number; rot: number; len: number; width: number }> = [];
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const r = 0.64;
      if (i === 0) {
        // Double baton at 12 o'clock
        items.push({ key: '12a', x: -0.028, y: r, rot: 0, len: 0.14, width: 0.018 });
        items.push({ key: '12b', x: 0.028, y: r, rot: 0, len: 0.14, width: 0.018 });
      } else {
        items.push({
          key: `h-${i}`,
          x: Math.sin(angle) * r,
          y: Math.cos(angle) * r,
          rot: -angle,
          len: i % 3 === 0 ? 0.135 : 0.115,
          width: i % 3 === 0 ? 0.022 : 0.016,
        });
      }
    }
    return items;
  }, []);

  // Live analog time synced to real clock
  useFrame(() => {
    const now = new Date();
    const ms = now.getMilliseconds();
    const s = now.getSeconds() + ms / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    if (hourRef.current) hourRef.current.rotation.z = -(h / 12) * Math.PI * 2;
    if (minuteRef.current) minuteRef.current.rotation.z = -(m / 60) * Math.PI * 2;
    if (secondRef.current) secondRef.current.rotation.z = -(s / 60) * Math.PI * 2;
  });

  const goldMatProps = {
    color: '#D4B161',
    metalness: 0.94,
    roughness: 0.22,
    roughnessMap: radialMetal.roughnessMap,
    bumpMap: radialMetal.bumpMap,
    bumpScale: 0.004,
    envMapIntensity: 1.45,
  };

  return (
    <group position={[0, -0.02, 0.2]} rotation={[-0.22, -0.32, -0.18]} scale={0.9}>
      {/* Brushed champagne-gold watch case */}
      <mesh geometry={caseGeo} castShadow receiveShadow>
        <meshStandardMaterial {...goldMatProps} />
      </mesh>

      {/* 4 Sculpted tapered lugs */}
      {[
        [-0.36, 0.90, 0.12],
        [0.36, 0.90, -0.12],
        [-0.36, -0.90, Math.PI - 0.12],
        [0.36, -0.90, Math.PI + 0.12],
      ].map(([x, y, rot], idx) => (
        <mesh key={idx} geometry={lugGeo} position={[x, y, -0.04]} rotation={[0, 0, rot]} castShadow receiveShadow>
          <meshStandardMaterial {...goldMatProps} />
        </mesh>
      ))}

      {/* Knurled crown at 3 o'clock */}
      <group position={[0.92, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.095, 0.095, 0.1, 24]} />
          <meshStandardMaterial {...goldMatProps} />
        </mesh>
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.092, 0, Math.sin(a) * 0.092]}>
              <boxGeometry args={[0.015, 0.088, 0.015]} />
              <meshStandardMaterial color="#DFBE70" metalness={0.96} roughness={0.18} />
            </mesh>
          );
        })}
      </group>

      {/* Deep olive sunburst dial */}
      <mesh position={[0, 0, 0.072]} receiveShadow>
        <circleGeometry args={[0.765, 72]} />
        <meshStandardMaterial
          map={dialTex.map}
          roughnessMap={dialTex.roughnessMap}
          roughness={0.34}
          metalness={0.58}
          envMapIntensity={1.25}
        />
      </mesh>

      {/* 12 Applied 3D gold baton indices */}
      {indices.map((idx) => (
        <mesh
          key={idx.key}
          position={[idx.x, idx.y, 0.086]}
          rotation={[0, 0, idx.rot]}
          castShadow
        >
          <boxGeometry args={[idx.width, idx.len, 0.018]} />
          <meshStandardMaterial color="#E6C56F" metalness={0.96} roughness={0.14} />
        </mesh>
      ))}

      {/* Live Hour Hand */}
      <group ref={hourRef} position={[0, 0, 0.098]}>
        <mesh position={[0, 0.19, 0]} castShadow>
          <boxGeometry args={[0.036, 0.42, 0.012]} />
          <meshStandardMaterial color="#E6C56F" metalness={0.96} roughness={0.15} />
        </mesh>
      </group>

      {/* Live Minute Hand */}
      <group ref={minuteRef} position={[0, 0, 0.112]}>
        <mesh position={[0, 0.27, 0]} castShadow>
          <boxGeometry args={[0.025, 0.58, 0.011]} />
          <meshStandardMaterial color="#E9CA79" metalness={0.96} roughness={0.14} />
        </mesh>
      </group>

      {/* Live Sweeping Second Hand */}
      <group ref={secondRef} position={[0, 0, 0.125]}>
        <mesh position={[0, 0.23, 0]}>
          <boxGeometry args={[0.01, 0.68, 0.008]} />
          <meshStandardMaterial color="#F2D785" metalness={0.98} roughness={0.12} />
        </mesh>
      </group>

      {/* Center pinion cap */}
      <mesh position={[0, 0, 0.128]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.038, 0.044, 0.022, 24]} />
        <meshStandardMaterial color="#E9CA79" metalness={0.96} roughness={0.14} />
      </mesh>

      {/* Slightly domed sapphire crystal */}
      <mesh geometry={crystalGeo} position={[0, 0, -0.568]}>
        <meshPhysicalMaterial
          color="#FFFFFF"
          transmission={0.95}
          ior={1.77}
          roughness={0.03}
          clearcoat={1}
          clearcoatRoughness={0.02}
          thickness={0.05}
          transparent
          opacity={0.92}
          depthWrite={false}
          envMapIntensity={1.5}
        />
      </mesh>

      {/* Pebbled cognac leather curved straps */}
      <mesh geometry={upperStrapGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={leatherTex.map}
          bumpMap={leatherTex.bumpMap}
          bumpScale={0.015}
          roughnessMap={leatherTex.roughnessMap}
          roughness={0.72}
          metalness={0.02}
        />
      </mesh>
      <mesh geometry={lowerStrapGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={leatherTex.map}
          bumpMap={leatherTex.bumpMap}
          bumpScale={0.015}
          roughnessMap={leatherTex.roughnessMap}
          roughness={0.72}
          metalness={0.02}
        />
      </mesh>

      {/* Cream inner leather linings */}
      <mesh geometry={liningUpperGeo} receiveShadow>
        <meshStandardMaterial color="#D8C3A4" roughness={0.82} metalness={0} />
      </mesh>
      <mesh geometry={liningLowerGeo} receiveShadow>
        <meshStandardMaterial color="#D8C3A4" roughness={0.82} metalness={0} />
      </mesh>

      {/* Brushed gold clasp buckle at rear of wrist loop */}
      <group position={[0, 0.04, -1.16]}>
        <mesh castShadow>
          <boxGeometry args={[0.72, 0.24, 0.06]} />
          <meshStandardMaterial {...goldMatProps} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <boxGeometry args={[0.045, 0.26, 0.06]} />
          <meshStandardMaterial color="#E6C56F" metalness={0.96} roughness={0.18} />
        </mesh>
      </group>
    </group>
  );
}
