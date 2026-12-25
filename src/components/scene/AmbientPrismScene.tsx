import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return reduced;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function GeometricCore({
  progress = 0,
  isLight = false,
  variant = 'hero',
}: {
  progress?: number;
  isLight?: boolean;
  variant?: 'hero' | 'processing';
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const particlePositions = useMemo(() => {
    const count = variant === 'processing' ? 220 : 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 2.0 + Math.random() * 1.4;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    return positions;
  }, [variant]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const speedMult = variant === 'processing' ? 0.55 + (progress / 100) * 1.15 : 0.22;
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * speedMult;
      groupRef.current.rotation.x = Math.sin(t * 0.35) * 0.14;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= delta * (variant === 'processing' ? 0.45 : 0.12);
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.x += delta * (variant === 'processing' ? 0.35 : 0.1);
    }
  });

  const primary = isLight ? '#1b4ef5' : '#3b7bff';
  const secondary = isLight ? '#4f86f7' : '#7cb0ff';

  return (
    <group ref={groupRef}>
      <mesh>
        <icosahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial
          color={primary}
          emissive={primary}
          emissiveIntensity={isLight ? 0.22 : 0.42}
          roughness={0.28}
          metalness={0.65}
          wireframe
        />
      </mesh>
      <mesh>
        <octahedronGeometry args={[0.72, 0]} />
        <meshStandardMaterial
          color={secondary}
          emissive={primary}
          emissiveIntensity={isLight ? 0.18 : 0.5}
          roughness={0.2}
          metalness={0.85}
          transparent
          opacity={0.42}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[1.75, 0.014, 16, 120]} />
        <meshBasicMaterial color={secondary} transparent opacity={isLight ? 0.5 : 0.65} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[0.5, Math.PI / 3, 0]}>
        <torusGeometry args={[2.05, 0.009, 12, 120]} />
        <meshBasicMaterial color={primary} transparent opacity={isLight ? 0.35 : 0.45} />
      </mesh>
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particlePositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color={secondary}
          size={0.03}
          transparent
          opacity={isLight ? 0.45 : 0.65}
          sizeAttenuation
        />
      </points>
    </group>
  );
}

function StaticFallback({
  variant = 'hero',
  progress = 0,
}: {
  variant?: 'hero' | 'processing';
  progress?: number;
}) {
  const dashOffset = 440 - (440 * Math.min(100, Math.max(0, progress))) / 100;
  return (
    <div
      className="flex h-full w-full items-center justify-center"
      role="img"
      aria-label={
        variant === 'processing'
          ? `Validation progress indicator at ${progress} percent`
          : 'Structured corporate identifier geometric emblem'
      }
    >
      <svg viewBox="0 0 240 240" className="h-56 w-56 md:h-72 md:w-72">
        <defs>
          <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#3b7bff" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#3b7bff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="120" cy="120" r="102" fill="url(#coreGlow)" />
        <circle
          cx="120"
          cy="120"
          r="84"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeWidth="1.2"
          strokeDasharray="6 6"
        />
        <circle
          cx="120"
          cy="120"
          r="70"
          fill="none"
          stroke="#3b7bff"
          strokeWidth="2"
          strokeDasharray={variant === 'processing' ? '440' : '12 10'}
          strokeDashoffset={variant === 'processing' ? dashOffset : 0}
          strokeLinecap="round"
          transform="rotate(-90 120 120)"
          opacity={variant === 'processing' ? 0.9 : 0.45}
        />
        <polygon
          points="120,56 176,88 176,152 120,184 64,152 64,88"
          fill="none"
          stroke="#5691ff"
          strokeWidth="1.4"
          opacity="0.7"
        />
        <polygon
          points="120,76 158,98 158,142 120,164 82,142 82,98"
          fill="rgba(47,107,255,0.12)"
          stroke="#8db8ff"
          strokeWidth="1.2"
        />
        {variant === 'processing' && (
          <text
            x="120"
            y="126"
            textAnchor="middle"
            fill="currentColor"
            className="font-mono text-2xl font-semibold"
          >
            {Math.round(progress)}%
          </text>
        )}
      </svg>
    </div>
  );
}

export function AmbientPrismScene({
  variant = 'hero',
  progress = 0,
  isLight = false,
  className = '',
}: {
  variant?: 'hero' | 'processing';
  progress?: number;
  isLight?: boolean;
  className?: string;
}) {
  const reducedMotion = usePrefersReducedMotion();

  if (reducedMotion) {
    return (
      <div className={className}>
        <StaticFallback variant={variant} progress={progress} />
      </div>
    );
  }

  return (
    <div className={className}>
      <WebGLErrorBoundary fallback={<StaticFallback variant={variant} progress={progress} />}>
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [0, 0, 5.2], fov: 42 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
          aria-hidden="true"
        >
          <ambientLight intensity={isLight ? 0.9 : 0.45} />
          <pointLight position={[5, 5, 5]} intensity={isLight ? 1.1 : 1.6} color="#8db8ff" />
          <pointLight position={[-4, -3, 3]} intensity={0.8} color="#2563eb" />
          <GeometricCore progress={progress} isLight={isLight} variant={variant} />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
