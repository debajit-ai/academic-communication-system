import React, { Component, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import {
  FOCAL_NODE_FS,
  FOCAL_NODE_VS,
  SEGMENTS_PER_THREAD,
  THREAD_FRAGMENT_SHADER,
  THREAD_VERTEX_SHADER,
  seeded,
} from '../landing/ThreadFieldCanvas';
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

const MAX_PARALLAX_RAD = (3 * Math.PI) / 180; // Max 3 degrees cursor parallax

const LoginThreadField: React.FC<CalmNetworkSceneProps> = ({
  reducedMotion,
  isMobile,
  isSmallMobile,
  paused,
}) => {
  const { camera, pointer, size } = useThree();
  const pivotRef = useRef<THREE.Group>(null);

  // Desktop: 104 threads (within 80–120); <640px mobile: 60 threads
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
      // Keep vPhaseSeed above 0.58 so all Login threads remain smoothly visible in Ordered state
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
        uLeftMask: { value: isMobile ? 0.2 : 0.85 },
        uIsMobile: { value: isMobile ? 1.0 : 0.0 },
        uOpacityScale: { value: 0.42 },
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

  const smoothState = useMemo(
    () => ({
      time: 0,
      mouseX: 0,
      mouseY: 0,
      rotX: 0,
      rotY: 0,
    }),
    []
  );

  useFrame((_, rawDelta) => {
    if (paused) return;
    const delta = Math.min(rawDelta, 0.05);
    smoothState.time += delta * (reducedMotion ? 0.06 : 0.45);

    const lookX = isMobile ? 0.35 : 1.45;
    const camZ = isMobile ? 7.8 : 9.4;
    camera.position.set(lookX, 0, camZ);
    camera.lookAt(lookX, 0, 0);

    if (!reducedMotion) {
      const damp = 1 - Math.exp(-delta * 4.2);
      smoothState.mouseX += (pointer.x - smoothState.mouseX) * damp;
      smoothState.mouseY += (pointer.y - smoothState.mouseY) * damp;
      smoothState.rotY += (smoothState.mouseX * MAX_PARALLAX_RAD - smoothState.rotY) * damp;
      smoothState.rotX += (-smoothState.mouseY * MAX_PARALLAX_RAD - smoothState.rotX) * damp;
    }

    if (pivotRef.current) {
      pivotRef.current.rotation.y = smoothState.rotY;
      pivotRef.current.rotation.x = smoothState.rotX;
    }

    shaderMaterial.uniforms.uTime.value = smoothState.time;
    shaderMaterial.uniforms.uLeftMask.value = isMobile ? 0.2 : 0.85;
    shaderMaterial.uniforms.uIsMobile.value = isMobile ? 1.0 : 0.0;
    shaderMaterial.uniforms.uMouse.value.set(smoothState.mouseX, smoothState.mouseY);
    shaderMaterial.uniforms.uResolution.value.set(
      Math.max(1, size.width),
      Math.max(1, size.height)
    );
  });

  return (
    <>
      <color attach="background" args={['#050508']} />
      <group ref={pivotRef}>
        <mesh geometry={instancedGeometry} material={shaderMaterial} frustumCulled={false} />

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
        <Vignette eskil={false} offset={0.28} darkness={0.55} />
        <Noise opacity={0.024} />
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
  return (
    <CalmWebGLErrorBoundary fallback={<WebGLFallback reducedMotion={reducedMotion} />}>
      <div className="pointer-events-none absolute inset-0">
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          dpr={isSmallMobile ? 1 : [1, 1.5]}
          camera={{ position: [1.45, 0, 9.4], fov: 42, near: 0.1, far: 40 }}
          gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
        >
          <LoginThreadField
            reducedMotion={reducedMotion}
            isMobile={isMobile}
            isSmallMobile={isSmallMobile}
            paused={paused}
          />
        </Canvas>
      </div>
    </CalmWebGLErrorBoundary>
  );
};

export default CalmNetworkScene;
