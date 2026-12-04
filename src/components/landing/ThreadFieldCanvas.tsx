import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { AdaptiveDpr, Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  Vignette,
} from '@react-three/postprocessing';
import * as THREE from 'three';
import { config } from '../../config/acsConfig';
import { useHoverCapable } from '../../hooks/useHoverCapable';
import { type CenterpiecePerfTier, HeroCenterpiece3D } from './HeroCenterpiece3D';
import { NetworkParticles } from './NetworkParticles';
import {
  FOCAL_NODE_FS,
  FOCAL_NODE_VS,
  SEGMENTS_PER_THREAD,
  THREAD_FRAGMENT_SHADER,
  THREAD_VERTEX_SHADER,
  seeded,
} from './threadShaders';
import { WebGLFallback } from './WebGLFallback';

export {
  FOCAL_NODE_FS,
  FOCAL_NODE_VS,
  SEGMENTS_PER_THREAD,
  THREAD_FRAGMENT_SHADER,
  THREAD_VERTEX_SHADER,
  seeded,
};

export interface ThreadSceneState {
  progress: number;
  order: number;
  drift: number;
  portal: number;
  heroMask: number;
  leftMask: number;
  camZ: number;
  camY: number;
}

export interface RippleTrigger {
  x: number;
  y: number;
  timestamp: number;
}

interface ThreadFieldCanvasProps {
  sceneStateRef: React.MutableRefObject<ThreadSceneState>;
  rippleTriggerRef?: React.MutableRefObject<RippleTrigger | null>;
  reducedMotion: boolean;
  isMobile: boolean;
  paused: boolean;
}

class ThreadWebGLErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error) {
    console.error('[ACS WebGL fallback]', error);
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const DESKTOP_THREADS = 128;
const MOBILE_THREADS = 48;

export type WebGLPerfTier = CenterpiecePerfTier;

function detectInitialPerfTier(isMobile: boolean, hoverCapable: boolean): WebGLPerfTier {
  if (typeof window === 'undefined') return 'medium';
  if (isMobile || !hoverCapable) return 'low';
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (cores <= 4 || (typeof mem === 'number' && mem <= 4)) return 'low';
  if (cores <= 8) return 'medium';
  return 'high';
}

function capTierForRenderer(gl: THREE.WebGLRenderer, currentTier: WebGLPerfTier): WebGLPerfTier {
  try {
    const rawCtx = gl.getContext();
    const debugExt = rawCtx.getExtension('WEBGL_debug_renderer_info');
    if (!debugExt) return currentTier;
    const renderer = String(rawCtx.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '');
    if (/swiftshader|llvmpipe|software|microsoft basic/i.test(renderer)) {
      return currentTier === 'high' ? 'medium' : currentTier;
    }
    const isIntegrated = /intel|uhd|iris|hd graphics|mali|adreno/i.test(renderer);
    const isDiscrete = /nvidia|geforce|rtx|gtx|radeon rx|apple m\d (pro|max|ultra)/i.test(renderer);
    if (isIntegrated && !isDiscrete && currentTier === 'high') {
      return 'medium';
    }
  } catch {
    // Ignore restricted WebGL debug extensions
  }
  return currentTier;
}

function getDprForTier(tier: WebGLPerfTier): [number, number] {
  if (tier === 'high') return [1, 1.5];
  if (tier === 'medium') return [1, 1.25];
  return [1, 1];
}

const PORTAL_GLOW_FS = /* glsl */ `
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    float r2 = dot(vUv, vUv);
    float innerHalo = exp(-r2 * 2.8) * 0.14;
    float outerHalo = exp(-r2 * 1.1) * 0.08;
    vec3 col = mix(vec3(0.545, 0.361, 0.965), vec3(0.388, 0.400, 0.945), clamp(r2 * 0.7, 0.0, 1.0));
    float alpha = (innerHalo + outerHalo) * uIntensity;
    gl_FragColor = vec4(col, alpha);
  }
`;

interface LivingSceneInternalProps extends ThreadFieldCanvasProps {
  tier: WebGLPerfTier;
  hoverCapable: boolean;
}

const LivingNetworkScene: React.FC<LivingSceneInternalProps> = ({
  sceneStateRef,
  rippleTriggerRef,
  reducedMotion,
  isMobile,
  paused,
  tier,
  hoverCapable,
}) => {
  const { camera, pointer, size } = useThree();
  const threadCount = isMobile ? MOBILE_THREADS : DESKTOP_THREADS;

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
      threadMeta[i * 4 + 1] = seeded(i, 11);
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
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 22);
    return geo;
  }, [threadCount]);

  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: THREAD_VERTEX_SHADER,
      fragmentShader: THREAD_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uIntro: { value: config.fx.landingIntroSequence && !reducedMotion ? 0 : 1 },
        uOrder: { value: 0 },
        uPortal: { value: 0 },
        uHeroMask: { value: 1 },
        uLeftMask: { value: 0 },
        uIsMobile: { value: isMobile ? 1 : 0 },
        uOpacityScale: { value: 1.0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uRippleOrigin: { value: new THREE.Vector2(99, 99) },
        uRippleAge: { value: 99 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  }, [isMobile, reducedMotion]);

  const focalMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FOCAL_NODE_VS,
        fragmentShader: FOCAL_NODE_FS,
        uniforms: { uIntensity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  const portalGlowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FOCAL_NODE_VS,
        fragmentShader: PORTAL_GLOW_FS,
        uniforms: { uIntensity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  const chromaOffset = useMemo(() => new THREE.Vector2(0.0001, 0.0001), []);

  useEffect(() => {
    return () => {
      instancedGeometry.dispose();
      shaderMaterial.dispose();
      focalMaterial.dispose();
      portalGlowMaterial.dispose();
    };
  }, [instancedGeometry, shaderMaterial, focalMaterial, portalGlowMaterial]);

  const timeRef = useRef(0);
  const introStartMsRef = useRef<number | null>(null);
  const introRef = useRef(config.fx.landingIntroSequence && !reducedMotion ? 0 : 1);
  const orderRef = useRef(0);
  const portalRef = useRef(0);
  const heroMaskRef = useRef(1);
  const leftMaskRef = useRef(0);
  const mouseRef = useRef({ x: 0, y: 0 });
  const rippleStateRef = useRef({ x: 99, y: 99, age: 99 });
  const lastRippleStampRef = useRef(0);
  const camStateRef = useRef({ camZ: 8.6, camY: 0 });

  useFrame((_, rawDelta) => {
    if (paused) return;
    const delta = Math.min(rawDelta, 0.05);
    const speedFactor = reducedMotion ? 0.08 : 1;
    timeRef.current += delta * speedFactor;

    if (config.fx.landingIntroSequence && !reducedMotion && introRef.current < 1) {
      if (introStartMsRef.current === null) {
        introStartMsRef.current = performance.now();
      }
      const wallElapsed = (performance.now() - introStartMsRef.current) / 1000;
      introRef.current = Math.min(1, wallElapsed / 1.5);
    } else {
      introRef.current = 1;
    }

    const target = sceneStateRef.current;
    const damp = 1 - Math.exp(-delta * 6.5);

    orderRef.current += (target.order - orderRef.current) * damp;
    portalRef.current += (target.portal - portalRef.current) * damp;
    heroMaskRef.current += (target.heroMask - heroMaskRef.current) * damp;
    leftMaskRef.current += (target.leftMask - leftMaskRef.current) * damp;
    camStateRef.current.camZ += (target.camZ - camStateRef.current.camZ) * damp;
    camStateRef.current.camY += (target.camY - camStateRef.current.camY) * damp;

    if (!reducedMotion && hoverCapable) {
      const mouseDamp = 1 - Math.exp(-delta * 4.5);
      mouseRef.current.x += (pointer.x - mouseRef.current.x) * mouseDamp;
      mouseRef.current.y += (pointer.y - mouseRef.current.y) * mouseDamp;
    } else if (!hoverCapable) {
      mouseRef.current.x = 0;
      mouseRef.current.y = 0;
    }

    const trig = rippleTriggerRef?.current;
    if (trig && trig.timestamp !== lastRippleStampRef.current) {
      lastRippleStampRef.current = trig.timestamp;
      rippleStateRef.current = { x: trig.x, y: trig.y, age: 0 };
    } else if (rippleStateRef.current.age < 5.0) {
      rippleStateRef.current.age += delta;
    }

    const useMouseCam = !reducedMotion && hoverCapable;
    const camX = useMouseCam ? mouseRef.current.x * 0.2 * (1 - portalRef.current * 0.5) : 0;
    const camYOffset = useMouseCam ? mouseRef.current.y * 0.12 * (1 - portalRef.current * 0.5) : 0;
    camera.position.set(camX, camStateRef.current.camY + camYOffset, camStateRef.current.camZ);
    camera.lookAt(camX * 0.18, camStateRef.current.camY * 0.35, 0);

    shaderMaterial.uniforms.uTime.value = timeRef.current;
    shaderMaterial.uniforms.uIntro.value = introRef.current;
    shaderMaterial.uniforms.uOrder.value = orderRef.current;
    shaderMaterial.uniforms.uPortal.value = portalRef.current;
    shaderMaterial.uniforms.uHeroMask.value = heroMaskRef.current;
    shaderMaterial.uniforms.uLeftMask.value = leftMaskRef.current;
    shaderMaterial.uniforms.uIsMobile.value = isMobile ? 1 : 0;
    shaderMaterial.uniforms.uMouse.value.set(mouseRef.current.x, mouseRef.current.y);
    shaderMaterial.uniforms.uResolution.value.set(
      Math.max(1, size.width),
      Math.max(1, size.height)
    );
    shaderMaterial.uniforms.uRippleOrigin.value.set(
      rippleStateRef.current.x,
      rippleStateRef.current.y
    );
    shaderMaterial.uniforms.uRippleAge.value = rippleStateRef.current.age;

    focalMaterial.uniforms.uIntensity.value =
      Math.max(0, orderRef.current * (1 - portalRef.current * 1.4));
    portalGlowMaterial.uniforms.uIntensity.value = portalRef.current;
  });

  return (
    <>
      <color attach="background" args={['#050508']} />

      <AdaptiveDpr pixelated />

      {/* Local procedural studio reflections for crystal edges & refraction (zero external downloads) */}
      {config.fx.landingCenterpiece && (
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.9}
            color="#F5F3FF"
            scale={[8, 2.2, 1]}
            position={[-2.5, 4, 4]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={2.3}
            color="#D8B4FE"
            scale={[6, 3, 1]}
            position={[4, 1, 3]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#8B5CF6"
            scale={[5, 2, 1]}
            position={[-3, -3, 2]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.3}
            color="#6366F1"
            scale={[7, 1.8, 1]}
            position={[0, 3.5, -3.5]}
            target={[0, 0, 0]}
          />
        </Environment>
      )}

      {/* Calm Violet/Indigo Flowing Ribbons */}
      <mesh geometry={instancedGeometry} material={shaderMaterial} frustumCulled={false} />

      {/* Sparse Atmospheric Dust Particles (capped <= 1,500 desktop, strictly 3 colors) */}
      {config.fx.landingParticles && (
        <NetworkParticles
          isMobile={isMobile}
          tier={tier}
          hoverCapable={hoverCapable}
          reducedMotion={reducedMotion}
          introRef={introRef}
          orderRef={orderRef}
          portalRef={portalRef}
          heroMaskRef={heroMaskRef}
          leftMaskRef={leftMaskRef}
          mouseRef={mouseRef}
          rippleStateRef={rippleStateRef}
          timeRef={timeRef}
        />
      )}

      {/* Clean Crystal ACS Centerpiece + Refraction + Volumetric Light Beam */}
      {config.fx.landingCenterpiece && (
        <HeroCenterpiece3D
          isMobile={isMobile}
          tier={tier}
          hoverCapable={hoverCapable}
          reducedMotion={reducedMotion}
          introRef={introRef}
          orderRef={orderRef}
          mouseRef={mouseRef}
          rippleStateRef={rippleStateRef}
          timeRef={timeRef}
        />
      )}

      {/* Ordered Focal Node + Thin Lens-Flare */}
      <mesh
        position={[isMobile ? 2.9 : 4.45, 0, 0.05]}
        scale={[2.4, 1.5, 1]}
        material={focalMaterial}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>

      {/* Soft Portal Center Radial Halo */}
      <mesh position={[0, 0, -0.5]} scale={[9.5, 6.2, 1]} material={portalGlowMaterial}>
        <planeGeometry args={[1, 1]} />
      </mesh>

      {/* Restrained Post-Processing (skipped on low tier & reduced-motion) */}
      {config.fx.landingPostProcessing && !reducedMotion && tier !== 'low' && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.84}
            luminanceSmoothing={0.22}
            intensity={0.2}
          />
          <ChromaticAberration
            offset={chromaOffset}
            radialModulation
            modulationOffset={0.5}
          />
          <Vignette eskil={false} offset={0.3} darkness={0.48} />
          <Noise opacity={0.007} />
        </EffectComposer>
      )}
    </>
  );
};

const ThreadFieldCanvas: React.FC<ThreadFieldCanvasProps> = ({
  sceneStateRef,
  rippleTriggerRef,
  reducedMotion,
  isMobile,
  paused,
}) => {
  const hoverCapable = useHoverCapable();
  const [tier, setTier] = useState<WebGLPerfTier>(() =>
    detectInitialPerfTier(isMobile, hoverCapable)
  );
  const [dpr, setDpr] = useState<[number, number]>(() =>
    getDprForTier(detectInitialPerfTier(isMobile, hoverCapable))
  );
  const [contextLost, setContextLost] = useState(false);
  const [permanentlyLost, setPermanentlyLost] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const nextTier = detectInitialPerfTier(isMobile, hoverCapable);
    setTier(nextTier);
    setDpr(getDprForTier(nextTier));
  }, [isMobile, hoverCapable]);

  useEffect(() => {
    setDpr(getDprForTier(tier));
  }, [tier]);

  useEffect(() => {
    if (!contextLost) return;
    const timer = window.setTimeout(() => setPermanentlyLost(true), 4000);
    return () => window.clearTimeout(timer);
  }, [contextLost]);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, []);

  if (permanentlyLost) {
    return <WebGLFallback reducedMotion={reducedMotion} />;
  }

  return (
    <ThreadWebGLErrorBoundary fallback={<WebGLFallback reducedMotion={reducedMotion} />}>
      <div className="pointer-events-none fixed inset-0 z-0">
        <Canvas
          frameloop={paused || contextLost ? 'demand' : 'always'}
          dpr={dpr}
          camera={{ position: [0, 0, 8.6], fov: 42, near: 0.1, far: 40 }}
          gl={{
            antialias: tier !== 'low',
            powerPreference: tier === 'low' ? 'default' : 'high-performance',
            alpha: false,
            stencil: false,
          }}
          onCreated={({ gl }) => {
            setTier((prev) => capTierForRenderer(gl, prev));
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
              setPermanentlyLost(false);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
            canvas.addEventListener('webglcontextrestored', handleRestored, false);
            cleanupRef.current?.();
            cleanupRef.current = () => {
              canvas.removeEventListener('webglcontextlost', handleLost, false);
              canvas.removeEventListener('webglcontextrestored', handleRestored, false);
            };
          }}
        >
          <PerformanceMonitor
            bounds={() => [45, 58]}
            onDecline={() => {
              setTier((prev) => {
                if (prev === 'high') return 'medium';
                if (prev === 'medium') return 'low';
                return 'low';
              });
              setDpr([1, 1]);
            }}
            onIncline={() => {
              const target = detectInitialPerfTier(isMobile, hoverCapable);
              setTier((prev) => {
                if (prev === 'low' && target !== 'low') return 'medium';
                return prev;
              });
            }}
          />
          <LivingNetworkScene
            sceneStateRef={sceneStateRef}
            rippleTriggerRef={rippleTriggerRef}
            reducedMotion={reducedMotion}
            isMobile={isMobile}
            paused={paused || contextLost}
            tier={tier}
            hoverCapable={hoverCapable}
          />
        </Canvas>
      </div>
    </ThreadWebGLErrorBoundary>
  );
};

export default ThreadFieldCanvas;
