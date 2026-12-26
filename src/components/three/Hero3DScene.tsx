import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { BotanicalStage } from './BotanicalStage';
import { Hero3DFallback } from './Hero3DFallback';
import { PerfumeModel } from './models/PerfumeModel';
import { WatchModel } from './models/WatchModel';
import { HeadphonesModel } from './models/HeadphonesModel';
import { CrossbodyBagModel } from './models/CrossbodyBagModel';

export type Hero3DVariant = 'perfume' | 'watch' | 'audio' | 'bag';

export interface Hero3DSceneProps {
  variant?: Hero3DVariant;
  onDragChange?: (dragging: boolean) => void;
  onFirstInteract?: () => void;
}

interface DragState {
  pointerX: number;
  pointerY: number;
  dragging: boolean;
  lastX: number;
  lastY: number;
  targetYaw: number;
  targetPitch: number;
  velocityYaw: number;
  velocityPitch: number;
  hasInteracted: boolean;
}

const MAX_PITCH_RAD = 0.49; // ±28° comfortable vertical tilt without flipping

const VARIANT_ACCENT: Record<Hero3DVariant, string> = {
  perfume: '#F7DFB2',
  watch: '#DDE5BF',
  audio: '#F2E5CF',
  bag: '#F2D8B4',
};

const VARIANT_Y_OFFSET: Record<Hero3DVariant, number> = {
  perfume: 0.2,
  watch: 0.06,
  audio: 0.05,
  bag: -0.14,
};

/** Gentle golden-hour rim light gliding slowly across glass, jade, metal & leather */
function SweepingRimLight() {
  const lightRef = useRef<THREE.PointLight | null>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (lightRef.current) {
      lightRef.current.position.set(
        Math.sin(t * 0.28) * 3.2,
        1.85 + Math.cos(t * 0.22) * 0.4,
        -2.3 + Math.cos(t * 0.28) * 1.0
      );
    }
  });

  return <pointLight ref={lightRef} intensity={3.2} distance={9} decay={2} color="#FFE9BE" />;
}

/** Product turntable with free 360° yaw, ±28° pitch, inertia & cinematic switch-in */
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
  const currentPitch = useRef(0);
  const entryProgress = useRef(1);

  useEffect(() => {
    entryProgress.current = 0;
  }, [variant]);

  const baseY = VARIANT_Y_OFFSET[variant];

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (entryProgress.current < 1) {
      entryProgress.current = Math.min(1, entryProgress.current + dt * 1.85);
    }
    const easeOut = 1 - Math.pow(1 - entryProgress.current, 3);

    if (!drag.current.dragging) {
      drag.current.targetYaw += drag.current.velocityYaw * dt * 60;
      drag.current.velocityYaw *= Math.pow(0.89, dt * 60);

      drag.current.targetPitch = THREE.MathUtils.clamp(
        drag.current.targetPitch + drag.current.velocityPitch * dt * 60,
        -MAX_PITCH_RAD,
        MAX_PITCH_RAD
      );
      drag.current.velocityPitch *= Math.pow(0.86, dt * 60);

      drag.current.targetYaw += Math.sin(t * 0.46) * dt * 0.045;
    }

    const parallaxYaw = drag.current.dragging ? 0 : drag.current.pointerX * 0.14;
    const parallaxPitch = drag.current.dragging ? 0 : drag.current.pointerY * 0.06;
    const entryYawOffset = (1 - easeOut) * 0.65;
    const desiredYaw = drag.current.targetYaw + parallaxYaw + entryYawOffset;
    const desiredPitch = THREE.MathUtils.clamp(
      drag.current.targetPitch + parallaxPitch,
      -MAX_PITCH_RAD,
      MAX_PITCH_RAD
    );

    currentYaw.current = THREE.MathUtils.lerp(currentYaw.current, desiredYaw, Math.min(1, dt * 7.5));
    currentPitch.current = THREE.MathUtils.lerp(currentPitch.current, desiredPitch, Math.min(1, dt * 7));

    if (rootRef.current) {
      rootRef.current.rotation.y = currentYaw.current;
      rootRef.current.rotation.x = currentPitch.current;
      rootRef.current.position.y = baseY - (1 - easeOut) * 0.16 + Math.sin(t * 1.05) * 0.025;
    }

    if (contentRef.current) {
      const s = 0.9 + 0.1 * easeOut;
      contentRef.current.scale.set(s, s, s);
    }
  });

  return (
    <group ref={rootRef} position={[0, baseY, 0]} scale={0.84}>
      <group ref={contentRef}>
        {variant === 'perfume' && <PerfumeModel />}
        {variant === 'watch' && <WatchModel />}
        {variant === 'audio' && <HeadphonesModel />}
        {variant === 'bag' && <CrossbodyBagModel />}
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

export default function Hero3DScene({
  variant = 'perfume',
  onDragChange,
  onFirstInteract,
}: Hero3DSceneProps) {
  const drag = useRef<DragState>({
    pointerX: 0,
    pointerY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    targetYaw: 0,
    targetPitch: 0,
    velocityYaw: 0,
    velocityPitch: 0,
    hasInteracted: false,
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
      if (!canvas.getContext('webgl2') && !canvas.getContext('webgl')) {
        setCanRenderWebGL(false);
      }
    } catch {
      setCanRenderWebGL(false);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setIsInView(entries[0].isIntersecting);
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

  useEffect(() => {
    drag.current.targetYaw = 0;
    drag.current.targetPitch = 0;
    drag.current.velocityYaw = 0;
    drag.current.velocityPitch = 0;
  }, [variant]);

  const dpr = useMemo<[number, number]>(() => [1, 2], []);

  if (!canRenderWebGL) {
    return <Hero3DFallback variant={variant} />;
  }

  const endDrag = (el: HTMLDivElement, pointerId?: number) => {
    if (pointerId !== undefined) {
      try {
        if (el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId);
      } catch {
        // ignore synthetic event capture release errors
      }
    }
    if (drag.current.dragging) {
      drag.current.dragging = false;
      onDragChange?.(false);
    }
  };

  return (
    <SceneErrorBoundary fallback={<Hero3DFallback variant={variant} />}>
      <div
        ref={containerRef}
        className="relative h-full w-full cursor-grab active:cursor-grabbing select-none touch-none"
        aria-label="معاينة ثلاثية الأبعاد تفاعلية — اسحب للتدوير 360 درجة"
        onPointerDown={(e) => {
          drag.current.dragging = true;
          drag.current.lastX = e.clientX;
          drag.current.lastY = e.clientY;
          drag.current.velocityYaw = 0;
          drag.current.velocityPitch = 0;
          try {
            e.currentTarget.setPointerCapture?.(e.pointerId);
          } catch {
            // ignore synthetic event capture errors
          }
          onDragChange?.(true);
          if (!drag.current.hasInteracted) {
            drag.current.hasInteracted = true;
            onFirstInteract?.();
          }
        }}
        onPointerUp={(e) => endDrag(e.currentTarget, e.pointerId)}
        onPointerCancel={(e) => endDrag(e.currentTarget, e.pointerId)}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          drag.current.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          drag.current.pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          if (!drag.current.dragging) return;

          const dx = e.clientX - drag.current.lastX;
          const dy = e.clientY - drag.current.lastY;
          drag.current.lastX = e.clientX;
          drag.current.lastY = e.clientY;

          const deltaYaw = dx * 0.011;
          const deltaPitch = dy * 0.008;
          drag.current.targetYaw += deltaYaw;
          drag.current.targetPitch = THREE.MathUtils.clamp(
            drag.current.targetPitch + deltaPitch,
            -MAX_PITCH_RAD,
            MAX_PITCH_RAD
          );
          drag.current.velocityYaw = deltaYaw * 0.55;
          drag.current.velocityPitch = deltaPitch * 0.45;
        }}
        onPointerLeave={(e) => {
          drag.current.pointerX = 0;
          drag.current.pointerY = 0;
          if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            endDrag(e.currentTarget);
          }
        }}
      >
        <Canvas
          frameloop={isInView && isTabVisible ? 'always' : 'demand'}
          shadows="percentage"
          dpr={dpr}
          camera={{ position: [0, 0.34, 4.95], fov: 32 }}
          gl={{
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          {/* Warm golden-hour editorial photography lighting */}
          <ambientLight intensity={0.44} color="#FFF8EA" />
          <directionalLight
            position={[4.6, 5.0, 3.8]}
            intensity={1.9}
            color="#FFECC8"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
            shadow-camera-left={-2.4}
            shadow-camera-right={2.4}
            shadow-camera-top={2.4}
            shadow-camera-bottom={-2.4}
            shadow-camera-near={1}
            shadow-camera-far={14}
          />
          <directionalLight position={[-4.4, 2.6, -2.4]} intensity={0.72} color="#EBE1CC" />
          <directionalLight position={[0.6, 1.4, -4.6]} intensity={0.42} color={VARIANT_ACCENT[variant]} />

          <SweepingRimLight />

          {/* High-res single-bake studio window + vertical softbox reflections */}
          <Environment resolution={512} frames={1}>
            {/* Overhead warm softbox */}
            <Lightformer form="rect" intensity={2.35} position={[0, 6.5, 1.2]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 6, 1]} color="#FFF8EA" />
            {/* Right vertical strip key light for crisp glass/metal edge speculars */}
            <Lightformer form="rect" intensity={3.4} position={[5.2, 1.8, 2.6]} rotation={[0, -Math.PI / 2.6, 0]} scale={[1.6, 7.6, 1]} color="#FFEFCD" />
            {/* Secondary architectural mullion window panels (authentic reflection on jade & sapphire crystal) */}
            <Lightformer form="rect" intensity={2.6} position={[3.6, 3.1, 4.4]} rotation={[0.25, -Math.PI / 5, 0]} scale={[1.15, 2.2, 1]} color="#FFFDF7" />
            <Lightformer form="rect" intensity={2.6} position={[2.1, 3.1, 4.8]} rotation={[0.25, -Math.PI / 5, 0]} scale={[1.15, 2.2, 1]} color="#FFFDF7" />
            {/* Left warm sand fill card */}
            <Lightformer form="rect" intensity={1.38} position={[-5.4, 1.2, 0.8]} rotation={[0, Math.PI / 2.2, 0]} scale={[7, 6, 1]} color="#DFD0B7" />
            {/* Back rim ring */}
            <Lightformer form="ring" intensity={1.9} position={[0, 3.2, -5.5]} scale={6} color="#FFF2D6" />
            {/* Ground bounce card */}
            <Lightformer form="rect" intensity={0.65} position={[0, -3.5, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[14, 14, 1]} color="#C8B698" />
          </Environment>

          <BotanicalStage />

          <StudioProductRig drag={drag} variant={variant} />

          <ContactShadows
            key={variant}
            position={[0, -1.22, 0]}
            opacity={0.38}
            scale={4.8}
            blur={2.4}
            far={3.2}
            resolution={256}
            frames={1}
            color="#241D13"
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
