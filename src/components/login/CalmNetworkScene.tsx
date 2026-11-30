import React, { Component, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { WebGLFallback } from '../landing/WebGLFallback';

interface CalmNetworkSceneProps {
  reducedMotion: boolean;
  isMobile: boolean;
}

class CalmWebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.32, 'rgba(196, 181, 253, 0.78)');
    grad.addColorStop(0.65, 'rgba(139, 92, 246, 0.22)');
    grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 91.7 + salt * 271.3) * 43758.5453123;
  return x - Math.floor(x);
}

const RING_RADII = [1.85, 2.75, 3.65] as const;
const RING_TILTS: readonly [number, number][] = [
  [0.38, 0.22],
  [-0.45, 0.3],
  [0.18, -0.5],
];

const CalmOrbitScene: React.FC<CalmNetworkSceneProps> = ({ reducedMotion, isMobile }) => {
  const { pointer } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const wireRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  const count = isMobile ? 90 : 180;
  const glowTexture = useMemo(() => createSoftGlowTexture(), []);

  useEffect(() => {
    return () => glowTexture.dispose();
  }, [glowTexture]);

  const particleData = useMemo(() => {
    const meta = new Float32Array(count * 4); // ringIdx, angle, speed, radialOffset
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const ringIdx = i % 3;
      const angle = (i / count) * Math.PI * 2 * 3 + seeded(i, 1) * 0.35;
      const speed = (0.09 + seeded(i, 2) * 0.08) * (ringIdx % 2 === 0 ? 1 : -1);
      const radialOffset = (seeded(i, 3) - 0.5) * 0.18;

      meta[i * 4] = ringIdx;
      meta[i * 4 + 1] = angle;
      meta[i * 4 + 2] = speed;
      meta[i * 4 + 3] = radialOffset;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { meta, geometry };
  }, [count]);

  const scratch = useMemo(
    () => ({
      vec: new THREE.Vector3(),
      euler: new THREE.Euler(),
      time: 0,
    }),
    []
  );

  useEffect(() => {
    return () => particleData.geometry.dispose();
  }, [particleData]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    scratch.time += delta * (reducedMotion ? 0.1 : 1);
    const t = scratch.time;

    if (groupRef.current) {
      const parallax = reducedMotion ? 0 : 0.08;
      const targetRotY = pointer.x * parallax + t * 0.025;
      const targetRotX = -pointer.y * parallax * 0.6;
      groupRef.current.rotation.y += (targetRotY - groupRef.current.rotation.y) * 0.04;
      groupRef.current.rotation.x += (targetRotX - groupRef.current.rotation.x) * 0.04;
    }

    if (coreRef.current && wireRef.current) {
      const pulse = 1 + Math.sin(t * 1.4) * 0.025;
      coreRef.current.scale.setScalar(0.55 * pulse);
      wireRef.current.rotation.y = t * 0.16;
      wireRef.current.rotation.x = t * 0.09;
    }

    const posAttr = particleData.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const { meta } = particleData;

    for (let i = 0; i < count; i++) {
      const ringIdx = meta[i * 4];
      const baseAngle = meta[i * 4 + 1];
      const speed = meta[i * 4 + 2];
      const offset = meta[i * 4 + 3];

      const radius = RING_RADII[ringIdx] + offset;
      const angle = baseAngle + t * speed;
      const [tiltX, tiltZ] = RING_TILTS[ringIdx];

      scratch.vec.set(
        Math.cos(angle) * radius,
        Math.sin(t * 0.9 + i) * 0.03,
        Math.sin(angle) * radius
      );
      scratch.euler.set(tiltX, 0, tiltZ);
      scratch.vec.applyEuler(scratch.euler);

      arr[i * 3] = scratch.vec.x;
      arr[i * 3 + 1] = scratch.vec.y;
      arr[i * 3 + 2] = scratch.vec.z;
    }
    posAttr.needsUpdate = true;
  });

  return (
    <>
      <color attach="background" args={['#050505']} />
      <fog attach="fog" args={['#050505', 7, 19]} />

      <ambientLight intensity={0.35} />
      <pointLight position={[0, 0, 0]} intensity={2.4} distance={12} color="#8B5CF6" />

      <group ref={groupRef}>
        <mesh ref={coreRef}>
          <sphereGeometry args={[0.52, 28, 28]} />
          <meshStandardMaterial
            color="#8B5CF6"
            emissive="#8B5CF6"
            emissiveIntensity={1.25}
            roughness={0.3}
            metalness={0.2}
          />
        </mesh>

        <mesh ref={wireRef} scale={0.78}>
          <icosahedronGeometry args={[0.68, 1]} />
          <meshBasicMaterial color="#C4B5FD" wireframe transparent opacity={0.18} />
        </mesh>

        <sprite scale={[3.4, 3.4, 1]}>
          <spriteMaterial
            map={glowTexture}
            color="#8B5CF6"
            transparent
            opacity={0.62}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>

        <points geometry={particleData.geometry}>
          <pointsMaterial
            map={glowTexture}
            color="#DDD6FE"
            size={0.12}
            sizeAttenuation
            transparent
            opacity={0.85}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>

        {RING_RADII.map((radius, idx) => (
          <mesh
            key={radius}
            rotation={[Math.PI / 2 + RING_TILTS[idx][0], 0, RING_TILTS[idx][1]]}
          >
            <torusGeometry args={[radius, 0.01, 10, 96]} />
            <meshBasicMaterial
              color={idx === 1 ? '#DDD6FE' : '#8B5CF6'}
              transparent
              opacity={0.32 - idx * 0.05}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>
    </>
  );
};

const CalmNetworkScene: React.FC<CalmNetworkSceneProps> = ({
  reducedMotion,
  isMobile,
}) => {
  return (
    <CalmWebGLErrorBoundary fallback={<WebGLFallback reducedMotion={reducedMotion} />}>
      <Canvas
        dpr={isMobile ? 1 : [1, 1.5]}
        camera={{ position: [0, 0, 7.6], fov: 44, near: 0.1, far: 35 }}
        gl={{ antialias: !isMobile, powerPreference: 'high-performance', alpha: false }}
      >
        <CalmOrbitScene reducedMotion={reducedMotion} isMobile={isMobile} />
      </Canvas>
    </CalmWebGLErrorBoundary>
  );
};

export default CalmNetworkScene;
