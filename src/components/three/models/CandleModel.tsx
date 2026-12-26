import { useMemo } from 'react';
import * as THREE from 'three';
import { getBrushedMetalTextures, getTravertineTextures } from '../pbrTextures';

/**
 * 1:1 digital twin of `14-oud-vanilla-candle.jpg`:
 * - Single-mesh 24-flute vertically scalloped natural travertine vessel
 * - Authentic porous limestone sediment texture + bump + roughness maps
 * - Flush closed radially brushed satin-brass lid
 */
export function CandleModel() {
  const travertine = useMemo(() => getTravertineTextures(), []);
  const brushedRadial = useMemo(() => getBrushedMetalTextures('radial'), []);

  const { vesselGeo, lidGeo } = useMemo(() => {
    // 24 crisp vertical concave flutes around the perimeter
    const fluteCount = 24;
    const outerR = 0.78;
    const fluteDepth = 0.052;
    const segments = fluteCount * 10;

    const shape = new THREE.Shape();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const angle = t * Math.PI * 2;
      const flutePhase = (t * fluteCount) % 1;
      // Scalloped ridge + concave trough
      const wave = Math.sin(flutePhase * Math.PI);
      const r = outerR - fluteDepth * Math.pow(wave, 1.35);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const vGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.48,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.02,
      bevelSegments: 4,
      curveSegments: 1,
    });
    // Orient upright (Y up)
    vGeo.rotateX(-Math.PI / 2);

    // Remap side UVs cylindrically so horizontal travertine strata wrap seamlessly
    const pos = vGeo.attributes.position;
    const uv = vGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const u = (Math.atan2(z, x) + Math.PI) / (Math.PI * 2);
      const v = (y + 0.04) / 1.56;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    vGeo.computeVertexNormals();

    // Flush closed radially brushed satin-brass lid with subtle upper chamfer
    const lidPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.75, 0.0),
      new THREE.Vector2(0.79, 0.015),
      new THREE.Vector2(0.795, 0.21),
      new THREE.Vector2(0.785, 0.235),
      new THREE.Vector2(0.76, 0.245),
      new THREE.Vector2(0.0, 0.245),
    ];
    const lGeo = new THREE.LatheGeometry(lidPts, 72);
    lGeo.computeVertexNormals();

    return { vesselGeo: vGeo, lidGeo: lGeo };
  }, []);

  return (
    <group position={[0, -0.96, 0]} scale={0.94}>
      {/* Single-mesh 24-flute porous travertine vessel */}
      <mesh geometry={vesselGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={travertine.map}
          bumpMap={travertine.bumpMap}
          bumpScale={0.028}
          roughnessMap={travertine.roughnessMap}
          roughness={0.85}
          metalness={0.02}
          envMapIntensity={0.85}
        />
      </mesh>

      {/* Flush closed radially brushed satin-brass lid */}
      <mesh geometry={lidGeo} position={[0, 1.515, 0]} castShadow receiveShadow>
        <meshStandardMaterial
          color="#C9A24B"
          metalness={0.94}
          roughness={0.26}
          roughnessMap={brushedRadial.roughnessMap}
          bumpMap={brushedRadial.bumpMap}
          bumpScale={0.005}
          envMapIntensity={1.45}
        />
      </mesh>
    </group>
  );
}
