import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { Hero3DFallback } from './Hero3DFallback';
import { PerfumeModel } from './models/PerfumeModel';
import { WatchModel } from './models/WatchModel';
import { HeadphonesModel } from './models/HeadphonesModel';
import { CandleModel } from './models/CandleModel';

export type Hero3DVariant = 'perfume' | 'watch' | 'audio' | 'living';

interface DragState {
  pointerX: number;
  pointerY: number;
  dragging: boolean;
  lastX: number;
  targetYaw: number;
  velocityYaw: number;
}

function StudioProductRig({
  drag,
  variant,
}: {
  drag: React.MutableRefObject<DragState>;
  variant: Hero3DVariant;
}) {
  const rootRef = useRef<THREE.Group | null>(null);
  const contentRef = useRef<THREE.Group | null>(null);
  const currentYaw = useRef(0);
  const transitionScale = useRef(0.92);

  useEffect(() => {
    transitionScale.current = 0.88;
  }, [variant]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (!drag.current.dragging) {
      drag.current.targetYaw += drag.current.velocityYaw * dt * 60;
      drag.current.velocityYaw *= Math.pow(0.88, dt * 60);
      // Gentle showroom orbit sway so specular highlights glide across glass & brass
      drag.current.targetYaw += Math.sin(t * 0.45) * dt * 0.04;
    }

    const pointerTargetYaw = drag.current.pointerX * 0.22;
    const desiredYaw = drag.current.targetYaw + pointerTargetYaw;
    currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, desiredYaw, dt * 6);

    if (rootRef.current) {
      rootRef.current.rotation.y = currentYaw.current;
      rootRef.current.rotation.x = THREE.MathUtils.lerp(
        rootRef.current.rotation.x,
        drag.current.pointerY * 0.09,
        dt * 5
      );
      // Calm breathing motion
      rootRef.current.position.y = Math.sin(t * 1.1) * 0.03;
    }

    if (contentRef.current) {
      transitionScale.current = THREE.MathUtils.lerp(transitionScale.current, 1, dt * 7);
      const s = transitionScale.current;
      contentRef.current.scale.set(s, s, s);
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.02, 0]} scale={0.94}>
      <group ref={contentRef}>
        {variant === 'perfume' && <PerfumeModel />}
        {variant === 'watch' && <WatchModel />}
        {variant === 'audio' && <HeadphonesModel />}
        {variant === 'living' && <CandleModel />}
      </group>
    </group>
  );
}

class SceneErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export default function Hero3DScene({ variant = 'perfume' }: { variant?: Hero3DVariant }) {
  const drag = useRef<DragState>({
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    lastX: 0,
    targetYaw: 0,
    velocityYaw: 0,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canRenderWebGL, setCanRenderWebGL] = useState(true);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(
    () => (typeof document === 'undefined' ? true : document.visibilityState === 'visible')
  );

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setCanRenderWebGL(false);
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) setCanRenderWebGL(false);
    } catch {
      setCanRenderWebGL(false);
    }
  }, []);

  // Pause WebGL render loop when hero leaves viewport or tab is backgrounded
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsInView(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [canRenderWebGL]);

  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  // Greet the user head-on whenever switching product
  useEffect(() => {
    drag.current.targetYaw = 0;
    drag.current.velocityYaw = 0;
  }, [variant]);

  const dpr = useMemo<[number, number]>(() => [1, 2], []);

  if (!canRenderWebGL) {
    return <Hero3DFallback variant={variant} />;
  }

  return (
    <SceneErrorBoundary fallback={<Hero3DFallback variant={variant} />}>
      <div
        ref={containerRef}
        className="relative h-full w-full cursor-grab active:cursor-grabbing select-none touch-none"
        aria-label="معاينة ثلاثية الأبعاد تفاعلية — اسحب للتدوير"
        onPointerDown={(e) => {
          drag.current.dragging = true;
          drag.current.lastX = e.clientX;
          drag.current.velocityYaw = 0;
        }}
        onPointerUp={() => {
          drag.current.dragging = false;
        }}
        onPointerCancel={() => {
          drag.current.dragging = false;
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          drag.current.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          drag.current.pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          if (drag.current.dragging) {
            const dx = e.clientX - drag.current.lastX;
            drag.current.lastX = e.clientX;
            const deltaYaw = dx * 0.009;
            drag.current.targetYaw += deltaYaw;
            drag.current.velocityYaw = deltaYaw * 0.55;
          }
        }}
        onPointerLeave={() => {
          drag.current.dragging = false;
          drag.current.pointerX = 0;
          drag.current.pointerY = 0;
        }}
      >
        <Canvas
          frameloop={isInView && isTabVisible ? 'always' : 'demand'}
          shadows="percentage"
          dpr={dpr}
          camera={{ position: [0, 0.24, 4.55], fov: 32 }}
          gl={{
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
        >
          {/* Soft architectural studio lighting matching warm sand photography */}
          <ambientLight intensity={0.42} color="#FFF9EF" />
          <directionalLight
            position={[4.2, 6.2, 4.4]}
            intensity={1.65}
            color="#FFF4DE"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
          />
          <directionalLight position={[-4.5, 2.4, -2.8]} intensity={0.75} color="#E6DEC8" />
          <directionalLight position={[0.4, 1.5, -4.5]} intensity={0.55} color="#FFF6E5" />

          {/* Multi-softbox HDR-style studio reflections for glass, jade & satin brass */}
          <Environment resolution={256} frames={1}>
            {/* Overhead warm studio softbox */}
            <Lightformer form="rect" intensity={2.4} position={[0, 6.5, 1.2]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 6, 1]} color="#FFF9EE" />
            {/* Right vertical key strip for crisp bottle & watch rim reflections */}
            <Lightformer form="rect" intensity={3.2} position={[5.2, 1.6, 2.8]} rotation={[0, -Math.PI / 2.6, 0]} scale={[2.2, 7.5, 1]} color="#FFF1D4" />
            {/* Left warm-sand fill card */}
            <Lightformer form="rect" intensity={1.35} position={[-5.4, 1.2, 0.8]} rotation={[0, Math.PI / 2.2, 0]} scale={[7, 6, 1]} color="#DFD0B7" />
            {/* Subtle top-back rim strip */}
            <Lightformer form="ring" intensity={1.9} position={[0, 3.2, -5.5]} scale={6} color="#FFF4DC" />
            {/* Floor bounce tone */}
            <Lightformer form="rect" intensity={0.65} position={[0, -3.5, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[14, 14, 1]} color="#C8B698" />
          </Environment>

          <StudioProductRig drag={drag} variant={variant} />

          {/* Single-bake grounded contact shadow per product switch */}
          <ContactShadows
            key={variant}
            position={[0, -1.16, 0]}
            opacity={0.32}
            scale={4.4}
            blur={2.4}
            far={2.8}
            resolution={256}
            frames={1}
            color="#2B2418"
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
