import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  getBrushedMetalTextures,
  getFrostedGlassTextures,
  getJadeStoneTextures,
} from '../pbrTextures';

/**
 * 1:1 photorealistic digital twin of `01-paradise-sands-perfume.jpg`:
 * - Acid-etched frosted apothecary glass bottle with micro-grain roughness/bump & thick glass punt
 * - Pale-amber liquid core with curved meniscus ring & refracted curved dip-tube
 * - Precision horizontal-ribbed brushed champagne-gold collar with flange lip & jade seat ring
 * - Deep olive-jade serpentine stone spherical cap with mineral bump, veining & clearcoat (IOR 1.66)
 */
export function PerfumeModel() {
  const jadeTex = useMemo(() => getJadeStoneTextures(), []);
  const brushedTex = useMemo(() => getBrushedMetalTextures('horizontal'), []);
  const frostTex = useMemo(() => getFrostedGlassTextures(), []);

  const geos = useMemo(() => {
    // Apothecary bottle profile matching the rounded shoulder & sturdy base
    const bottlePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.49, 0.0),
      new THREE.Vector2(0.565, 0.025),
      new THREE.Vector2(0.60, 0.11),
      new THREE.Vector2(0.60, 0.90),
      new THREE.Vector2(0.582, 1.035),
      new THREE.Vector2(0.515, 1.17),
      new THREE.Vector2(0.39, 1.28),
      new THREE.Vector2(0.255, 1.34),
      new THREE.Vector2(0.212, 1.37),
      new THREE.Vector2(0.212, 1.56),
      new THREE.Vector2(0.0, 1.56),
    ];
    const bottleGeo = new THREE.LatheGeometry(bottlePoints, 80);
    bottleGeo.computeVertexNormals();

    // Inner thick glass punt (concave bottom lens dome visible in real apothecary flacons)
    const puntPts = [
      new THREE.Vector2(0.0, 0.135),
      new THREE.Vector2(0.18, 0.12),
      new THREE.Vector2(0.38, 0.095),
      new THREE.Vector2(0.49, 0.135),
      new THREE.Vector2(0.515, 0.045),
      new THREE.Vector2(0.47, 0.015),
      new THREE.Vector2(0.0, 0.015),
    ];
    const puntGeo = new THREE.LatheGeometry(puntPts, 64);
    puntGeo.computeVertexNormals();

    // Inner pale-amber liquid volume sitting above thick glass punt
    const liquidPoints = [
      new THREE.Vector2(0.0, 0.155),
      new THREE.Vector2(0.48, 0.155),
      new THREE.Vector2(0.538, 0.205),
      new THREE.Vector2(0.538, 0.925),
      new THREE.Vector2(0.508, 1.06),
      new THREE.Vector2(0.422, 1.16),
      new THREE.Vector2(0.26, 1.20),
      new THREE.Vector2(0.0, 1.19),
    ];
    const liquidGeo = new THREE.LatheGeometry(liquidPoints, 72);
    liquidGeo.computeVertexNormals();

    // Subtle curved atomizer dip-tube extending from neck down into corner
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 1.48, 0.0),
      new THREE.Vector3(0.014, 1.05, 0.008),
      new THREE.Vector3(0.088, 0.58, 0.028),
      new THREE.Vector3(0.215, 0.18, 0.036),
    ]);
    const dipTubeGeo = new THREE.TubeGeometry(curve, 36, 0.015, 12, false);

    // Finer horizontal-ribbed brushed champagne-gold collar with crisp stepped flanges
    const collarPoints = [
      new THREE.Vector2(0.20, 1.334),
      new THREE.Vector2(0.328, 1.334),
      new THREE.Vector2(0.344, 1.348),
      new THREE.Vector2(0.344, 1.358),
      new THREE.Vector2(0.312, 1.368),
      new THREE.Vector2(0.324, 1.384),
      new THREE.Vector2(0.308, 1.40),
      new THREE.Vector2(0.324, 1.418),
      new THREE.Vector2(0.308, 1.436),
      new THREE.Vector2(0.324, 1.454),
      new THREE.Vector2(0.308, 1.472),
      new THREE.Vector2(0.324, 1.49),
      new THREE.Vector2(0.308, 1.508),
      new THREE.Vector2(0.324, 1.526),
      new THREE.Vector2(0.312, 1.544),
      new THREE.Vector2(0.344, 1.558),
      new THREE.Vector2(0.344, 1.576),
      new THREE.Vector2(0.328, 1.592),
      new THREE.Vector2(0.20, 1.592),
    ];
    const collarGeo = new THREE.LatheGeometry(collarPoints, 80);
    collarGeo.computeVertexNormals();

    return { bottleGeo, puntGeo, liquidGeo, dipTubeGeo, collarGeo };
  }, []);

  useEffect(() => {
    return () => {
      geos.bottleGeo.dispose();
      geos.puntGeo.dispose();
      geos.liquidGeo.dispose();
      geos.dipTubeGeo.dispose();
      geos.collarGeo.dispose();
    };
  }, [geos]);

  return (
    <group position={[0, -1.16, 0]} scale={0.96}>
      {/* Acid-etched frosted apothecary glass body */}
      <mesh geometry={geos.bottleGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#F2ECE2"
          transmission={0.82}
          roughness={0.36}
          roughnessMap={frostTex.roughnessMap}
          bumpMap={frostTex.bumpMap}
          bumpScale={0.0025}
          thickness={1.45}
          ior={1.52}
          attenuationColor="#E2D2B2"
          attenuationDistance={2.0}
          clearcoat={0.18}
          clearcoatRoughness={0.38}
          envMapIntensity={1.25}
        />
      </mesh>

      {/* Thick refractive glass punt dome inside base */}
      <mesh geometry={geos.puntGeo}>
        <meshPhysicalMaterial
          color="#EDE5D6"
          roughness={0.28}
          transparent
          opacity={0.42}
          clearcoat={0.55}
          clearcoatRoughness={0.24}
          depthWrite={false}
        />
      </mesh>

      {/* Thick base glass edge refraction ring */}
      <mesh position={[0, 0.055, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.50, 0.03, 14, 64]} />
        <meshPhysicalMaterial
          color="#F4EEE2"
          roughness={0.22}
          transparent
          opacity={0.48}
          clearcoat={0.65}
          depthWrite={false}
        />
      </mesh>

      {/* Pale-amber perfume liquid inside */}
      <mesh geometry={geos.liquidGeo}>
        <meshPhysicalMaterial
          color="#DFC99B"
          roughness={0.16}
          metalness={0.0}
          transparent
          opacity={0.76}
          transmission={0.28}
          ior={1.36}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle bright meniscus rim along top liquid edge */}
      <mesh position={[0, 1.182, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.295, 0.012, 10, 48]} />
        <meshPhysicalMaterial
          color="#FFF3D2"
          roughness={0.15}
          transparent
          opacity={0.5}
          depthWrite={false}
        />
      </mesh>

      {/* Translucent curved atomizer dip-tube */}
      <mesh geometry={geos.dipTubeGeo}>
        <meshPhysicalMaterial color="#FAF5EC" roughness={0.28} transparent opacity={0.45} />
      </mesh>

      {/* Precision horizontal-ribbed brushed champagne-gold collar */}
      <mesh geometry={geos.collarGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#D8B154"
          metalness={0.96}
          roughness={0.25}
          roughnessMap={brushedTex.roughnessMap}
          bumpMap={brushedTex.bumpMap}
          bumpScale={0.008}
          envMapIntensity={1.6}
        />
      </mesh>

      {/* Recessed satin brass seat ring cradling the spherical jade cap */}
      <mesh position={[0, 1.594, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.215, 0.016, 12, 48]} />
        <meshStandardMaterial color="#B58E36" metalness={0.94} roughness={0.34} />
      </mesh>

      {/* Polished olive-jade serpentine stone spherical cap (real jade IOR 1.66) */}
      <mesh position={[0, 1.94, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.39, 72, 72]} />
        <meshPhysicalMaterial
          map={jadeTex.map}
          bumpMap={jadeTex.bumpMap}
          bumpScale={0.0018}
          roughnessMap={jadeTex.roughnessMap}
          roughness={0.14}
          metalness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.03}
          ior={1.66}
          envMapIntensity={1.7}
        />
      </mesh>
    </group>
  );
}
