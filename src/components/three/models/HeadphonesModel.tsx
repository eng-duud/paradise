import { useMemo } from 'react';
import * as THREE from 'three';
import { getBrushedMetalTextures, getEarCushionTextures } from '../pbrTextures';

/**
 * 1:1 digital twin of `11-sand-anc-headphones.jpg`:
 * - Matte warm-sand headband arch with padded inner cushion
 * - Inlaid brushed champagne-gold accent sleeves & sculpted Y-fork yokes
 * - Stepped circular earcups with tactile button & LED pinhole
 * - Plush inward-angled oval lambskin ear cushions with radial crease maps
 */
export function HeadphonesModel() {
  const cushionTex = useMemo(() => getEarCushionTextures(), []);
  const brushedMetal = useMemo(() => getBrushedMetalTextures('radial'), []);

  const { archGeo, innerPadGeo, cupGeo, cushionGeo, sleeveCurveGeo } = useMemo(() => {
    const outerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.92, -0.02, 0),
      new THREE.Vector3(-0.88, 0.62, 0),
      new THREE.Vector3(-0.56, 1.06, 0),
      new THREE.Vector3(0, 1.22, 0),
      new THREE.Vector3(0.56, 1.06, 0),
      new THREE.Vector3(0.88, 0.62, 0),
      new THREE.Vector3(0.92, -0.02, 0),
    ]);
    const aGeo = new THREE.TubeGeometry(outerCurve, 64, 0.135, 24, false);
    aGeo.scale(1, 1, 1.18);

    // Inner padded headband cushion tucked beneath the arch
    const padCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, 0.56, 0),
      new THREE.Vector3(-0.50, 0.94, 0),
      new THREE.Vector3(0, 1.08, 0),
      new THREE.Vector3(0.50, 0.94, 0),
      new THREE.Vector3(0.78, 0.56, 0),
    ]);
    const pGeo = new THREE.TubeGeometry(padCurve, 48, 0.088, 18, false);
    pGeo.scale(1, 1, 1.25);

    // Stepped circular matte-sand earcup shell
    const cupPts = [
      new THREE.Vector2(0.0, 0.24),
      new THREE.Vector2(0.46, 0.24),
      new THREE.Vector2(0.50, 0.21),
      new THREE.Vector2(0.51, 0.07),
      new THREE.Vector2(0.57, 0.03),
      new THREE.Vector2(0.59, -0.06),
      new THREE.Vector2(0.56, -0.14),
      new THREE.Vector2(0.0, -0.14),
    ];
    const cGeo = new THREE.LatheGeometry(cupPts, 64);
    cGeo.computeVertexNormals();

    // Plush oval lambskin cushion
    const cuGeo = new THREE.TorusGeometry(0.44, 0.165, 28, 64);
    cuGeo.scale(0.86, 1.08, 0.88);
    cuGeo.computeVertexNormals();

    // Short gold sleeve geometry for the headband joint
    const sGeo = new THREE.CylinderGeometry(0.144, 0.144, 0.11, 32);
    sGeo.scale(1, 1, 1.18);

    return {
      archGeo: aGeo,
      innerPadGeo: pGeo,
      cupGeo: cGeo,
      cushionGeo: cuGeo,
      sleeveCurveGeo: sGeo,
    };
  }, []);

  const goldProps = {
    color: '#CCA758',
    metalness: 0.94,
    roughness: 0.23,
    roughnessMap: brushedMetal.roughnessMap,
    bumpMap: brushedMetal.bumpMap,
    bumpScale: 0.004,
    envMapIntensity: 1.45,
  };

  const renderEarcupAssembly = (side: -1 | 1) => (
    <group position={[side * 0.90, -0.06, 0]}>
      {/* Swivel gold stem */}
      <mesh position={[side * 0.01, -0.08, 0]} castShadow>
        <cylinderGeometry args={[0.048, 0.056, 0.24, 24]} />
        <meshStandardMaterial {...goldProps} />
      </mesh>
      {/* Brushed gold curved Y-fork yoke */}
      <mesh position={[side * 0.03, -0.26, 0]} rotation={[0, 0, side * 0.12]} castShadow>
        <torusGeometry args={[0.20, 0.032, 16, 32, Math.PI]} />
        <meshStandardMaterial {...goldProps} />
      </mesh>
      {/* Gold pivot caps on cup */}
      <mesh position={[side * 0.08, -0.44, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.045, 0.045, 0.14, 20]} />
        <meshStandardMaterial {...goldProps} />
      </mesh>

      {/* Inward-angled earcup housing + plush oval cushion */}
      <group
        position={[-side * 0.16, -0.58, 0.03]}
        rotation={[0.04, side * 0.18, -side * 0.22]}
      >
        <group rotation={[0, 0, -side * Math.PI * 0.5]}>
          <mesh geometry={cupGeo} scale={[0.92, 1, 1.1]} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#DDD3C3"
              roughness={0.5}
              metalness={0.02}
              clearcoat={0.08}
              clearcoatRoughness={0.55}
            />
          </mesh>
          {/* Subtle ANC button & status pinhole on left cup */}
          {side === -1 && (
            <>
              <mesh position={[0.16, 0.06, 0.56]} rotation={[Math.PI / 2, 0, 0]}>
                <boxGeometry args={[0.09, 0.035, 0.03]} />
                <meshStandardMaterial color="#C8BCAA" roughness={0.45} />
              </mesh>
              <mesh position={[0.28, 0.06, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.015, 16]} />
                <meshStandardMaterial color="#3A3C2B" roughness={0.8} />
              </mesh>
            </>
          )}
        </group>

        {/* Plush lambskin oval cushion */}
        <mesh
          geometry={cushionGeo}
          position={[-side * 0.16, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            map={cushionTex.map}
            bumpMap={cushionTex.bumpMap}
            bumpScale={0.012}
            roughnessMap={cushionTex.roughnessMap}
            roughness={0.62}
            sheen={0.35}
            sheenColor="#EFE7DA"
            sheenRoughness={0.7}
          />
        </mesh>

        {/* Inner dark acoustic driver fabric scrim */}
        <mesh
          position={[-side * 0.14, 0, 0]}
          rotation={[0, side * Math.PI * 0.5, 0]}
          scale={[0.78, 1.0, 1]}
        >
          <circleGeometry args={[0.38, 36]} />
          <meshStandardMaterial color="#4A463E" roughness={0.95} metalness={0} />
        </mesh>
      </group>
    </group>
  );

  return (
    <group position={[0, -0.02, 0]} rotation={[0.08, -0.34, 0]} scale={0.95}>
      {/* Matte warm-sand headband arch */}
      <mesh geometry={archGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#DDD3C3"
          roughness={0.5}
          metalness={0.02}
          clearcoat={0.08}
          clearcoatRoughness={0.55}
        />
      </mesh>

      {/* Padded inner taupe cushion */}
      <mesh geometry={innerPadGeo} receiveShadow>
        <meshStandardMaterial color="#C6B9A6" roughness={0.78} metalness={0} />
      </mesh>

      {/* Two inlaid brushed champagne-gold accent bands */}
      <mesh geometry={sleeveCurveGeo} position={[-0.78, 0.78, 0]} rotation={[0, 0, -0.58]} castShadow>
        <meshStandardMaterial {...goldProps} />
      </mesh>
      <mesh geometry={sleeveCurveGeo} position={[0.78, 0.78, 0]} rotation={[0, 0, 0.58]} castShadow>
        <meshStandardMaterial {...goldProps} />
      </mesh>

      {/* Symmetrical earcup assemblies */}
      {renderEarcupAssembly(-1)}
      {renderEarcupAssembly(1)}
    </group>
  );
}
