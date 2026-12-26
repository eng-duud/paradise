import { useMemo } from 'react';
import * as THREE from 'three';
import { getBrushedMetalTextures, getJadeStoneTextures } from '../pbrTextures';

/**
 * 1:1 digital twin of `01-paradise-sands-perfume.jpg`:
 * - Heavy-base cylindrical frosted apothecary glass bottle
 * - Pale-amber liquid core & curved translucent dip-tube
 * - Horizontal-ribbed brushed champagne-gold collar
 * - Polished spherical olive-jade stone cap with mineral veining
 */
export function PerfumeModel() {
  const jadeTex = useMemo(() => getJadeStoneTextures(), []);
  const brushedTex = useMemo(() => getBrushedMetalTextures('horizontal'), []);

  const { bottleGeo, liquidGeo, dipTubeGeo, collarGeo } = useMemo(() => {
    // Apothecary bottle profile matching the rounded shoulder & sturdy base
    const bottlePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.48, 0.0),
      new THREE.Vector2(0.56, 0.03),
      new THREE.Vector2(0.60, 0.11),
      new THREE.Vector2(0.60, 0.90),
      new THREE.Vector2(0.58, 1.04),
      new THREE.Vector2(0.51, 1.17),
      new THREE.Vector2(0.39, 1.28),
      new THREE.Vector2(0.25, 1.34),
      new THREE.Vector2(0.21, 1.37),
      new THREE.Vector2(0.21, 1.56),
      new THREE.Vector2(0.0, 1.56),
    ];
    const bGeo = new THREE.LatheGeometry(bottlePoints, 72);
    bGeo.computeVertexNormals();

    // Inner pale-amber liquid volume sitting above thick glass punt
    const liquidPoints = [
      new THREE.Vector2(0.0, 0.14),
      new THREE.Vector2(0.48, 0.14),
      new THREE.Vector2(0.535, 0.19),
      new THREE.Vector2(0.535, 0.92),
      new THREE.Vector2(0.505, 1.06),
      new THREE.Vector2(0.42, 1.16),
      new THREE.Vector2(0.26, 1.21),
      new THREE.Vector2(0.0, 1.20),
    ];
    const lGeo = new THREE.LatheGeometry(liquidPoints, 64);
    lGeo.computeVertexNormals();

    // Subtle curved atomizer dip-tube inside the liquid
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 1.48, 0.0),
      new THREE.Vector3(0.015, 1.02, 0.01),
      new THREE.Vector3(0.09, 0.56, 0.03),
      new THREE.Vector3(0.22, 0.16, 0.04),
    ]);
    const tGeo = new THREE.TubeGeometry(curve, 32, 0.016, 10, false);

    // Ribbed horizontal brushed champagne-gold collar with top/bottom flanges
    const collarPoints = [
      new THREE.Vector2(0.20, 1.335),
      new THREE.Vector2(0.325, 1.335),
      new THREE.Vector2(0.34, 1.352),
      new THREE.Vector2(0.312, 1.368),
      new THREE.Vector2(0.322, 1.392),
      new THREE.Vector2(0.308, 1.416),
      new THREE.Vector2(0.322, 1.440),
      new THREE.Vector2(0.308, 1.464),
      new THREE.Vector2(0.322, 1.488),
      new THREE.Vector2(0.308, 1.512),
      new THREE.Vector2(0.322, 1.536),
      new THREE.Vector2(0.312, 1.556),
      new THREE.Vector2(0.34, 1.572),
      new THREE.Vector2(0.325, 1.59),
      new THREE.Vector2(0.20, 1.59),
    ];
    const cGeo = new THREE.LatheGeometry(collarPoints, 72);
    cGeo.computeVertexNormals();

    return { bottleGeo: bGeo, liquidGeo: lGeo, dipTubeGeo: tGeo, collarGeo: cGeo };
  }, []);

  return (
    <group position={[0, -1.16, 0]} scale={0.96}>
      {/* Frosted glass bottle body */}
      <mesh geometry={bottleGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#F0EAE0"
          transmission={0.78}
          roughness={0.34}
          thickness={1.35}
          ior={1.52}
          attenuationColor="#DFCFAE"
          attenuationDistance={2.2}
          clearcoat={0.2}
          clearcoatRoughness={0.42}
          envMapIntensity={1.2}
        />
      </mesh>

      {/* Pale-amber perfume liquid inside */}
      <mesh geometry={liquidGeo}>
        <meshPhysicalMaterial
          color="#DEC99E"
          roughness={0.18}
          metalness={0.0}
          transparent
          opacity={0.74}
          transmission={0.25}
          ior={1.36}
          depthWrite={false}
        />
      </mesh>

      {/* Thick refractive base highlight ring */}
      <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.50, 0.032, 12, 64]} />
        <meshPhysicalMaterial
          color="#EAE1D0"
          roughness={0.25}
          transparent
          opacity={0.45}
          clearcoat={0.5}
        />
      </mesh>

      {/* Translucent curved dip-tube */}
      <mesh geometry={dipTubeGeo}>
        <meshPhysicalMaterial color="#F8F3EA" roughness={0.28} transparent opacity={0.42} />
      </mesh>

      {/* Precision horizontal-ribbed brushed champagne-gold collar */}
      <mesh geometry={collarGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color="#D6AE52"
          metalness={0.94}
          roughness={0.28}
          roughnessMap={brushedTex.roughnessMap}
          bumpMap={brushedTex.bumpMap}
          bumpScale={0.008}
          envMapIntensity={1.45}
        />
      </mesh>

      {/* Polished olive-jade serpentine stone spherical cap */}
      <mesh position={[0, 1.94, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.39, 64, 64]} />
        <meshPhysicalMaterial
          map={jadeTex.map}
          roughnessMap={jadeTex.roughnessMap}
          roughness={0.16}
          metalness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.05}
          envMapIntensity={1.55}
        />
      </mesh>
    </group>
  );
}
