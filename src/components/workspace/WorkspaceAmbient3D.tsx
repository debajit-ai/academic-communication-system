import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Edges, PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { config } from '../../config/acsConfig';

interface WorkspaceAmbient3DProps {
  theme: 'dark' | 'light';
  reducedMotion: boolean;
  paused: boolean;
}

class AmbientWebGLErrorBoundary extends Component<
  { children: React.ReactNode; onErrorFallback: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onErrorFallback();
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const AMBIENT_PARTICLE_VS = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vSeed;

  void main() {
    vSeed = aSeed.z;
    float phase = aSeed.x * 6.2831853;
    float speed = 0.08 + aSeed.y * 0.08;

    vec3 p = position;
    p.x += sin(uTime * speed + phase) * 0.35;
    p.y += cos(uTime * speed * 0.8 + phase * 1.3) * 0.28;
    p.z += sin(uTime * speed * 0.6 + phase * 0.7) * 0.22;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((5.5 + aSeed.y * 5.0) * uPixelRatio / max(2.2, -mvPos.z), 1.0, 5.5);
  }
`;

const AMBIENT_PARTICLE_FS = /* glsl */ `
  uniform float uOpacity;
  uniform float uIsLight;
  varying float vSeed;

  void main() {
    vec2 pt = gl_PointCoord - vec2(0.5);
    float d = length(pt) * 2.0;
    if (d > 1.0) discard;

    float soft = exp(-d * d * 4.5);
    vec3 darkCol = mix(vec3(0.54, 0.36, 0.96), vec3(0.39, 0.44, 0.98), vSeed);
    vec3 lightCol = mix(vec3(0.43, 0.16, 0.85), vec3(0.31, 0.27, 0.90), vSeed);
    vec3 col = mix(darkCol, lightCol, uIsLight);

    gl_FragColor = vec4(col, soft * uOpacity);
  }
`;

const AmbientFieldScene: React.FC<{
  theme: 'dark' | 'light';
  isMobile: boolean;
  paused: boolean;
}> = ({ theme, isMobile, paused }) => {
  const { gl, pointer } = useThree();
  const prismRef = useRef<THREE.Mesh>(null);
  const count = isMobile ? 160 : 380;

  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (seeded(i, 3) - 0.5) * 14;
      pos[i * 3 + 1] = (seeded(i, 17) - 0.5) * 8.5;
      pos[i * 3 + 2] = -2.5 - seeded(i, 31) * 5.0;

      seed[i * 3] = seeded(i, 43);
      seed[i * 3 + 1] = seeded(i, 61);
      seed[i * 3 + 2] = seeded(i, 79);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    return geo;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: AMBIENT_PARTICLE_VS,
        fragmentShader: AMBIENT_PARTICLE_FS,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uOpacity: { value: 0.15 },
          uIsLight: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: theme === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
    [theme]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const timeRef = useRef(0);

  useFrame((_, rawDelta) => {
    if (paused) return;
    const delta = Math.min(rawDelta, 0.05);
    timeRef.current += delta;

    material.uniforms.uTime.value = timeRef.current;
    material.uniforms.uPixelRatio.value = Math.min(1.5, gl.getPixelRatio());
    material.uniforms.uOpacity.value = theme === 'light' ? 0.09 : 0.16;
    material.uniforms.uIsLight.value = theme === 'light' ? 1 : 0;

    if (prismRef.current) {
      prismRef.current.rotation.y = timeRef.current * 0.06 + pointer.x * 0.08;
      prismRef.current.rotation.x = timeRef.current * 0.04 - pointer.y * 0.06;
    }
  });

  return (
    <>
      <points geometry={geometry} material={material} frustumCulled={false} />

      {/* Ultra-faint architectural wireframe silhouette in far top-right */}
      <mesh ref={prismRef} position={[4.2, 2.0, -5.5]}>
        <icosahedronGeometry args={[1.9, 0]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges
          threshold={10}
          color={theme === 'light' ? '#7C3AED' : '#A78BFA'}
          transparent
          opacity={theme === 'light' ? 0.055 : 0.065}
        />
      </mesh>
    </>
  );
};

const WorkspaceAmbient3D: React.FC<WorkspaceAmbient3DProps> = ({
  theme,
  reducedMotion,
  paused,
}) => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [perfDisabled, setPerfDisabled] = useState(false);
  const declinesRef = useRef(0);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!config.fx.workspaceAmbient3D || reducedMotion || perfDisabled) {
    return null;
  }

  return (
    <AmbientWebGLErrorBoundary onErrorFallback={() => setPerfDisabled(true)}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          dpr={[1, 1.25]}
          camera={{ position: [0, 0, 6], fov: 45, near: 0.1, far: 30 }}
          gl={{
            antialias: false,
            powerPreference: 'low-power',
            alpha: true,
          }}
        >
          <PerformanceMonitor
            bounds={() => [36, 55]}
            onDecline={() => {
              declinesRef.current += 1;
              if (declinesRef.current >= 2) {
                setPerfDisabled(true);
              }
            }}
            onFallback={() => setPerfDisabled(true)}
          />
          <AmbientFieldScene theme={theme} isMobile={isMobile} paused={paused} />
        </Canvas>
      </div>
    </AmbientWebGLErrorBoundary>
  );
};

export default WorkspaceAmbient3D;
