import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Edges, PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { config } from '../../config/acsConfig';
import {
  FOCAL_NODE_FS,
  FOCAL_NODE_VS,
  SEGMENTS_PER_THREAD,
  THREAD_FRAGMENT_SHADER,
  THREAD_VERTEX_SHADER,
  seeded,
} from '../landing/threadShaders';
import { WebGLFallback } from '../landing/WebGLFallback';

interface CalmNetworkSceneProps {
  reducedMotion: boolean;
  isMobile: boolean;
  isSmallMobile: boolean;
  paused: boolean;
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

const MAX_PARALLAX_RAD = (3.2 * Math.PI) / 180;

const LOGIN_PARTICLE_VS = /* glsl */ `
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vSeed;

  void main() {
    vSeed = aSeed.z;
    float t = fract(aSeed.x + uTime * (0.025 + aSeed.y * 0.018));
    float x = mix(-0.2, 4.45, t);
    float converge = smoothstep(0.18, 0.97, t);
    float env = 1.0 - converge * 0.92;
    float y = (aSeed.y * 2.0 - 1.0) * 1.28 * env + sin(t * 3.4 + uTime * 0.25) * 0.045 * env;
    float z = (aSeed.z - 0.5) * 0.7 * env;

    vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((4.2 + aSeed.y * 5.0) * uPixelRatio / max(2.0, -mvPos.z), 1.2, 6.5);
  }
`;

const LOGIN_PARTICLE_FS = /* glsl */ `
  varying float vSeed;

  void main() {
    vec2 pt = gl_PointCoord - vec2(0.5);
    float d = length(pt) * 2.0;
    if (d > 1.0) discard;
    float alpha = exp(-d * d * 4.4) * 0.56;
    vec3 col = mix(vec3(0.66, 0.48, 1.0), vec3(0.46, 0.72, 1.0), vSeed);
    gl_FragColor = vec4(col, alpha);
  }
`;

const LoginCalmParticles: React.FC<{ isSmallMobile: boolean; timeRef: React.MutableRefObject<number> }> = ({
  isSmallMobile,
  timeRef,
}) => {
  const { gl } = useThree();
  const count = isSmallMobile ? 160 : 380;

  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      seed[i * 3] = seeded(i, 13);
      seed[i * 3 + 1] = seeded(i, 29);
      seed[i * 3 + 2] = seeded(i, 47);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(2, 0, 0), 14);
    return geo;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: LOGIN_PARTICLE_VS,
        fragmentShader: LOGIN_PARTICLE_FS,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1.2 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    material.uniforms.uTime.value = timeRef.current;
    material.uniforms.uPixelRatio.value = Math.min(1.5, gl.getPixelRatio());
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
};

const LoginGlassPrism: React.FC<{
  reducedMotion: boolean;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  timeRef: React.MutableRefObject<number>;
}> = ({ reducedMotion, mouseRef, timeRef }) => {
  const groupRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  useFrame((_, rawDelta) => {
    const g = groupRef.current;
    if (!g) return;
    const delta = Math.min(rawDelta, 0.05);
    const t = timeRef.current;

    const targetY = -0.35 + (reducedMotion ? 0 : t * 0.14) + mouseRef.current.x * 0.25;
    const targetX = 0.28 + (reducedMotion ? 0 : Math.sin(t * 0.6) * 0.04) - mouseRef.current.y * 0.18;
    const damp = 1 - Math.exp(-delta * 4.0);
    g.rotation.y += (targetY - g.rotation.y) * damp;
    g.rotation.x += (targetX - g.rotation.x) * damp;
    g.position.y = 1.35 + (reducedMotion ? 0 : Math.sin(t * 0.9) * 0.055);

    if (innerRef.current && !reducedMotion) {
      innerRef.current.rotation.y = -t * 0.28;
      innerRef.current.rotation.z = t * 0.14;
    }
  });

  return (
    <group ref={groupRef} position={[2.38, 1.35, 0.45]} scale={0.68}>
      <pointLight position={[1.8, 1.8, 2.4]} intensity={3.8} color="#EDE9FE" distance={9} />
      <pointLight position={[-1.6, -1.2, 2.0]} intensity={2.2} color="#8B5CF6" distance={8} />
      <pointLight position={[0.0, -1.8, 1.5]} intensity={1.4} color="#38BDF8" distance={7} />

      {/* Outer translucent faceted crystal */}
      <mesh>
        <octahedronGeometry args={[0.74, 0]} />
        <meshPhysicalMaterial
          color="#3B2575"
          emissive="#4C1D95"
          emissiveIntensity={0.42}
          transparent
          opacity={0.54}
          roughness={0.08}
          metalness={0.28}
          clearcoat={1}
          clearcoatRoughness={0.05}
          depthWrite={false}
        />
        <Edges threshold={12} color="#F5F3FF" transparent opacity={0.92} />
      </mesh>

      {/* Inner glowing violet heart */}
      <mesh ref={innerRef}>
        <octahedronGeometry args={[0.34, 0]} />
        <meshStandardMaterial
          color="#DDD6FE"
          emissive="#8B5CF6"
          emissiveIntensity={1.9}
          transparent
          opacity={0.9}
          roughness={0.12}
          depthWrite={false}
        />
        <Edges threshold={15} color="#FFFFFF" transparent opacity={0.75} />
      </mesh>

      {/* Faint orbital wireframe halo */}
      <mesh rotation={[Math.PI / 2.6, 0.25, 0]}>
        <torusGeometry args={[1.08, 0.008, 8, 64]} />
        <meshBasicMaterial color="#A78BFA" transparent opacity={0.34} depthWrite={false} />
      </mesh>
    </group>
  );
};

const LoginThreadField: React.FC<
  CalmNetworkSceneProps & { onPerfFallback: () => void }
> = ({ reducedMotion, isMobile, isSmallMobile, paused, onPerfFallback }) => {
  const { camera, pointer, size } = useThree();
  const pivotRef = useRef<THREE.Group>(null);
  const declinesRef = useRef(0);

  const threadCount = isSmallMobile ? 60 : 104;

  const instancedGeometry = useMemo(() => {
    const vertsPerThread = (SEGMENTS_PER_THREAD + 1) * 2;
    const tArray = new Float32Array(vertsPerThread);
    const sideArray = new Float32Array(vertsPerThread);

    for (let s = 0; s <= SEGMENTS_PER_THREAD; s++) {
      const t = s / SEGMENTS_PER_THREAD;
      tArray[s * 2] = t;
      tArray[s * 2 + 1] = t;
      sideArray[s * 2] = -1;
      sideArray[s * 2 + 1] = 1;
    }

    const indices: number[] = [];
    for (let s = 0; s < SEGMENTS_PER_THREAD; s++) {
      const i0 = s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices.push(i0, i1, i2, i1, i3, i2);
    }

    const threadMeta = new Float32Array(threadCount * 4);
    for (let i = 0; i < threadCount; i++) {
      threadMeta[i * 4] = i / Math.max(1, threadCount - 1);
      threadMeta[i * 4 + 1] = 0.58 + seeded(i, 11) * 0.42;
      threadMeta[i * 4 + 2] = (i / Math.max(1, threadCount - 1)) * 2 - 1;
      threadMeta[i * 4 + 3] = seeded(i, 29);
    }

    const geo = new THREE.InstancedBufferGeometry();
    geo.instanceCount = threadCount;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertsPerThread * 3), 3));
    geo.setAttribute('aT', new THREE.BufferAttribute(tArray, 1));
    geo.setAttribute('aSide', new THREE.BufferAttribute(sideArray, 1));
    geo.setAttribute('aThread', new THREE.InstancedBufferAttribute(threadMeta, 4));
    geo.setIndex(indices);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 20);
    return geo;
  }, [threadCount]);

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: THREAD_VERTEX_SHADER,
      fragmentShader: THREAD_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uIntro: { value: 1.0 },
        uOrder: { value: 1.0 },
        uPortal: { value: 0.0 },
        uHeroMask: { value: 0.0 },
        uLeftMask: { value: isMobile ? 0.15 : 0.58 },
        uIsMobile: { value: isMobile ? 1.0 : 0.0 },
        uOpacityScale: { value: 0.92 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uResolution: { value: new THREE.Vector2(1024, 720) },
        uRippleOrigin: { value: new THREE.Vector2(99, 99) },
        uRippleAge: { value: 99.0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  }, [isMobile]);

  const focalMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FOCAL_NODE_VS,
        fragmentShader: FOCAL_NODE_FS,
        uniforms: { uIntensity: { value: 0.48 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    return () => {
      instancedGeometry.dispose();
      shaderMaterial.dispose();
      focalMaterial.dispose();
    };
  }, [instancedGeometry, shaderMaterial, focalMaterial]);

  const timeRef = useRef(0);
  const mouseRef = useRef({ x: 0, y: 0 });
  const rotRef = useRef({ x: 0, y: 0 });

  useFrame((_, rawDelta) => {
    if (paused) return;
    const delta = Math.min(rawDelta, 0.05);
    timeRef.current += delta * (reducedMotion ? 0.06 : 0.45);

    const lookX = isMobile ? 0.35 : 1.45;
    const camZ = isMobile ? 7.8 : 9.4;
    camera.position.set(lookX, 0, camZ);
    camera.lookAt(lookX, 0, 0);

    if (!reducedMotion) {
      const damp = 1 - Math.exp(-delta * 4.2);
      mouseRef.current.x += (pointer.x - mouseRef.current.x) * damp;
      mouseRef.current.y += (pointer.y - mouseRef.current.y) * damp;
      rotRef.current.y += (mouseRef.current.x * MAX_PARALLAX_RAD - rotRef.current.y) * damp;
      rotRef.current.x += (-mouseRef.current.y * MAX_PARALLAX_RAD - rotRef.current.x) * damp;
    }

    if (pivotRef.current) {
      pivotRef.current.rotation.y = rotRef.current.y;
      pivotRef.current.rotation.x = rotRef.current.x;
    }

    shaderMaterial.uniforms.uTime.value = timeRef.current;
    shaderMaterial.uniforms.uLeftMask.value = isMobile ? 0.15 : 0.58;
    shaderMaterial.uniforms.uIsMobile.value = isMobile ? 1.0 : 0.0;
    shaderMaterial.uniforms.uMouse.value.set(mouseRef.current.x, mouseRef.current.y);
    shaderMaterial.uniforms.uResolution.value.set(
      Math.max(1, size.width),
      Math.max(1, size.height)
    );
  });

  return (
    <>
      <color attach="background" args={['#050508']} />
      <ambientLight intensity={0.45} color="#C4B5FD" />

      <PerformanceMonitor
        bounds={() => [15, 45]}
        flipflops={2}
        step={0.15}
        onDecline={() => {
          declinesRef.current += 1;
          if (declinesRef.current >= 6) onPerfFallback();
        }}
      />

      <group ref={pivotRef}>
        <mesh geometry={instancedGeometry} material={shaderMaterial} frustumCulled={false} />

        {config.fx.loginParticles && (
          <LoginCalmParticles isSmallMobile={isSmallMobile} timeRef={timeRef} />
        )}

        {config.fx.loginGlassObject && !isMobile && (
          <LoginGlassPrism
            reducedMotion={reducedMotion}
            mouseRef={mouseRef}
            timeRef={timeRef}
          />
        )}

        {/* Faint Glowing Focal Node middle-right toward the login glass card */}
        <mesh
          position={[isMobile ? 2.9 : 4.45, 0, 0.05]}
          scale={[2.2, 1.35, 1]}
          material={focalMaterial}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      </group>

      <EffectComposer multisampling={0}>
        <Vignette eskil={false} offset={0.32} darkness={0.42} />
        <Noise opacity={0.015} />
      </EffectComposer>
    </>
  );
};

const CalmNetworkScene: React.FC<CalmNetworkSceneProps> = ({
  reducedMotion,
  isMobile,
  isSmallMobile,
  paused,
}) => {
  const [perfDisabled, setPerfDisabled] = useState(false);

  if (perfDisabled || !config.fx.login3D) {
    return <WebGLFallback reducedMotion={reducedMotion} />;
  }

  return (
    <CalmWebGLErrorBoundary fallback={<WebGLFallback reducedMotion={reducedMotion} />}>
      <div className="pointer-events-none absolute inset-0">
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          dpr={isSmallMobile ? 1 : [1, 1.35]}
          camera={{ position: [1.45, 0, 9.4], fov: 42, near: 0.1, far: 40 }}
          gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
        >
          <LoginThreadField
            reducedMotion={reducedMotion}
            isMobile={isMobile}
            isSmallMobile={isSmallMobile}
            paused={paused}
            onPerfFallback={() => setPerfDisabled(true)}
          />
        </Canvas>
      </div>
    </CalmWebGLErrorBoundary>
  );
};

export default CalmNetworkScene;
