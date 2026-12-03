import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { AdaptiveDpr, Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  Noise,
  Vignette,
} from '@react-three/postprocessing';
import * as THREE from 'three';
import { config } from '../../config/acsConfig';
import { HeroCenterpiece3D } from './HeroCenterpiece3D';
import { NetworkParticles } from './NetworkParticles';
import { WebGLFallback } from './WebGLFallback';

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
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export const SEGMENTS_PER_THREAD = 96;
const DESKTOP_THREADS = 180;
const MOBILE_THREADS = 72;

export const THREAD_VERTEX_SHADER = /* glsl */ `
  attribute float aT;
  attribute float aSide;
  attribute vec4 aThread;

  uniform float uTime;
  uniform float uIntro;
  uniform float uOrder;
  uniform float uPortal;
  uniform float uIsMobile;
  uniform vec2 uMouse;
  uniform vec2 uResolution;
  uniform vec2 uRippleOrigin;
  uniform float uRippleAge;

  varying float vT;
  varying float vSide;
  varying float vColorSeed;
  varying float vPhaseSeed;
  varying float vIdxNorm;
  varying float vPulse;
  varying float vRipple;
  varying float vIntro;
  varying vec2 vScreenUv;

  vec3 evaluateThread(float t, vec4 meta) {
    float idxNorm = meta.x;
    float phase = meta.y * 6.2831853;
    float lane = meta.z;
    float speedVar = 0.65 + meta.w * 0.6;

    // 1) HERO / CHAOS: Airy flowing threads weighted to the right side
    float chaosXStart = uIsMobile > 0.5 ? -3.4 : -0.35;
    float chaosXEnd = uIsMobile > 0.5 ? 3.4 : 5.1;
    float chaosX = mix(chaosXStart, chaosXEnd, t);

    float flow = uTime * 0.22 * speedVar;
    float chaosY = sin(t * 4.4 + phase + flow) * 1.05
                 + cos(t * 7.1 - phase * 1.3 + flow * 0.8) * 0.42
                 + lane * 1.55;
    if (uIsMobile > 0.5) {
      chaosY -= 1.15;
    }
    float chaosZ = cos(t * 3.8 + phase * 1.7 + flow * 0.7) * 0.95
                 + sin(t * 6.2 + lane * 2.5) * 0.34;
    vec3 chaosPos = vec3(chaosX, chaosY, chaosZ);

    // 2) ORDERED BAND (Section 3): Slim parallel curves in right 55%,
    // converging gently into the small glowing focal node at (4.45, 0, 0)
    float orderXStart = uIsMobile > 0.5 ? -2.9 : -0.3;
    float orderXEnd = uIsMobile > 0.5 ? 2.9 : 4.45;
    float orderX = mix(orderXStart, orderXEnd, t);

    float converge = smoothstep(0.18, 0.97, t);
    float env = 1.0 - converge * 0.94;
    float arch = sin(t * 3.14159265) * (0.24 + lane * 0.06);
    float orderY = lane * 1.24 * env
                 + sin(t * 3.4 + uTime * 0.28 + idxNorm * 0.9) * 0.045 * env
                 + arch * 0.16;
    float orderZ = (idxNorm - 0.5) * 0.58 * env
                 + cos(t * 2.2 + uTime * 0.22) * 0.03 * env;
    vec3 orderPos = vec3(orderX, orderY, orderZ);

    // Blend Chaos -> Ordered
    vec3 flowPos = mix(chaosPos, orderPos, uOrder);

    // Smooth wide-radius C-infinity Gaussian cursor drift (clamped so no kinks ever form)
    vec2 mousePlane = vec2(uMouse.x * 4.0, uMouse.y * 2.3);
    vec2 delta = flowPos.xy - mousePlane;
    float distSq = dot(delta, delta);
    float gauss = exp(-distSq * 0.11);
    float swayScale = (1.0 - uOrder * 0.55) * (1.0 - uPortal);
    vec2 cursorDisp = clamp(delta * gauss * 0.15 * swayScale, vec2(-0.22), vec2(0.22));
    flowPos.xy += cursorDisp;
    flowPos.z += clamp(gauss * 0.14 * swayScale, 0.0, 0.18);

    // Soft click ripple displacement
    if (uRippleAge < 2.2) {
      float rWave = uRippleAge * 4.4;
      float rDist = length(flowPos.xy - uRippleOrigin);
      float wave = exp(-pow(rDist - rWave, 2.0) * 2.4) * exp(-uRippleAge * 1.35);
      flowPos.z += wave * 0.35;
    }

    // 3) PORTAL (Section 6): 6 concentric symmetrical elliptical rings centered on CTA
    float threadsTotal = uIsMobile > 0.5 ? 72.0 : 180.0;
    float threadIndex = floor(idxNorm * (threadsTotal - 1.0) + 0.5);
    float ringBucketSize = uIsMobile > 0.5 ? 12.0 : 30.0;
    float ringCount = 6.0;
    float ringId = min(ringCount - 1.0, floor(threadIndex / ringBucketSize));
    float ringFrac = ringId / (ringCount - 1.0);
    float spinDir = mod(ringId, 2.0) < 0.5 ? 1.0 : -1.0;
    float ringSpeed = 0.045 + ringFrac * 0.025;
    float rotPhase = uTime * ringSpeed * spinDir + ringId * 0.52;

    float rx = mix(2.75, 4.55, ringFrac);
    float ry = mix(1.72, 2.82, ringFrac);
    if (uIsMobile > 0.5) {
      rx = mix(1.16, 1.42, ringFrac);
      ry = mix(1.88, 2.82, ringFrac);
    }

    float theta = t * 6.2831853 + rotPhase;
    float ex = cos(theta) * rx;
    float ey = sin(theta) * ry;

    float tiltAngle = sin(uTime * 0.16 * spinDir + ringId * 1.15) * 0.045;
    float ca = cos(tiltAngle);
    float sa = sin(tiltAngle);
    float portalX = ex * ca - ey * sa;
    float portalY = ex * sa + ey * ca;
    float portalZ = sin(theta * 2.0 + rotPhase) * 0.14 - ringFrac * 0.25;
    vec3 portalPos = vec3(portalX, portalY, portalZ);

    return mix(flowPos, portalPos, uPortal);
  }

  void main() {
    vT = aT;
    vSide = aSide;
    vColorSeed = aThread.w;
    vPhaseSeed = aThread.y;
    vIdxNorm = aThread.x;
    vIntro = uIntro;

    float dt = 0.01;
    vec3 curr = evaluateThread(aT, aThread);
    vec3 next = evaluateThread(mod(aT + dt, 1.0), aThread);
    if (uPortal < 0.5) {
      next = evaluateThread(min(1.0, aT + dt), aThread);
    }

    float rWave = 0.0;
    if (uRippleAge < 2.2) {
      float rad = uRippleAge * 4.4;
      float rDist = length(curr.xy - uRippleOrigin);
      rWave = exp(-pow(rDist - rad, 2.0) * 2.4) * exp(-uRippleAge * 1.35);
    }
    vRipple = rWave;

    vec4 clipCurr = projectionMatrix * modelViewMatrix * vec4(curr, 1.0);
    vec4 clipNext = projectionMatrix * modelViewMatrix * vec4(next, 1.0);

    vec2 ndcCurr = clipCurr.xy / max(0.001, clipCurr.w);
    vec2 ndcNext = clipNext.xy / max(0.001, clipNext.w);

    vec2 screenDir = (ndcNext - ndcCurr) * uResolution;
    float len = length(screenDir);
    vec2 tangent = len > 0.0001 ? screenDir / len : vec2(1.0, 0.0);
    vec2 normal = vec2(-tangent.y, tangent.x);

    float halfWidthPx = mix(1.15, 0.8, uPortal) + rWave * 0.55;
    vec2 offsetNdc = normal * aSide * (halfWidthPx * 2.0 / uResolution);
    clipCurr.xy += offsetNdc * clipCurr.w;

    gl_Position = clipCurr;
    vScreenUv = (clipCurr.xy / max(0.001, clipCurr.w)) * 0.5 + 0.5;

    float wavePos = fract(aT - uTime * (0.12 + aThread.w * 0.08) + aThread.y);
    vPulse = smoothstep(0.2, 0.0, abs(wavePos - 0.5));
  }
`;

export const THREAD_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOrder;
  uniform float uPortal;
  uniform float uHeroMask;
  uniform float uLeftMask;
  uniform float uIsMobile;
  uniform float uOpacityScale;
  uniform vec2 uResolution;

  varying float vT;
  varying float vSide;
  varying float vColorSeed;
  varying float vPhaseSeed;
  varying float vIdxNorm;
  varying float vPulse;
  varying float vRipple;
  varying float vIntro;
  varying vec2 vScreenUv;

  void main() {
    float profile = exp(-vSide * vSide * 5.6);

    // 1.5s intro unfurl reveal
    float introDraw = smoothstep(vT * 0.55, vT * 0.55 + 0.45, vIntro);

    // 1) Band endpoint falloff (~12% each end) in Hero/Ordered; seamless continuous stroke in Portal
    float bandEndFade = smoothstep(0.0, 0.14, vT) * smoothstep(1.0, 0.88, vT);
    float endFade = mix(bandEndFade, 1.0, uPortal);

    // 2) Viewport edge alpha falloff so nothing ever hard-clips at screen borders
    float edgeX = smoothstep(0.0, 0.12, vScreenUv.x) * smoothstep(1.0, 0.88, vScreenUv.x);
    float edgeY = mix(1.0, smoothstep(0.0, 0.14, vScreenUv.y) * smoothstep(1.0, 0.86, vScreenUv.y), uPortal);
    float edgeFade = edgeX * edgeY;

    // 3) Readability masks:
    float heroSafe = uIsMobile > 0.5
      ? smoothstep(0.58, 0.36, vScreenUv.y)
      : smoothstep(0.43, 0.56, vScreenUv.x);
    float orderedSafe = uIsMobile > 0.5
      ? smoothstep(0.56, 0.34, vScreenUv.y)
      : smoothstep(0.41, 0.55, vScreenUv.x);
    float flowMask = mix(1.0, heroSafe, uHeroMask) * mix(1.0, orderedSafe, uLeftMask * (1.0 - uPortal));

    // - Portal (Section 6): keep >= 40px away from centered text stack
    vec2 pxOffset = abs((vScreenUv - vec2(0.5)) * uResolution);
    vec2 safeHalf = uIsMobile > 0.5 ? vec2(175.0, 165.0) : vec2(260.0, 162.0);
    vec2 dBox = pxOffset - safeHalf;
    float boxDist = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);
    float portalSafe = mix(1.0, smoothstep(-2.0, 26.0, boxDist), uPortal);

    // 4) Density control
    float chaosDensity = smoothstep(0.32, 0.40, vColorSeed);
    float orderedDensity = smoothstep(0.46, 0.54, vPhaseSeed);
    float flowDensity = mix(chaosDensity, orderedDensity, uOrder);

    float ringBucketCount = 6.0;
    float threadsTotalFrag = uIsMobile > 0.5 ? 72.0 : 180.0;
    float ringBucketSize = uIsMobile > 0.5 ? 12.0 : 30.0;
    float threadIndexFrag = floor(vIdxNorm * (threadsTotalFrag - 1.0) + 0.5);
    float ringLeader = 1.0 - step(0.6, mod(threadIndexFrag + 0.25, ringBucketSize));
    float densityFade = mix(flowDensity, ringLeader, uPortal);

    // 5) Colors: violet -> indigo -> cyan + subtle gold accent
    vec3 deepViolet = vec3(0.47, 0.22, 0.94);
    vec3 indigo = vec3(0.39, 0.44, 0.98);
    vec3 cyanHint = vec3(0.18, 0.84, 0.95);
    vec3 goldAccent = vec3(1.0, 0.835, 0.29);

    float ringIdFrag = min(ringBucketCount - 1.0, floor(threadIndexFrag / ringBucketSize));
    float ringIndexFrac = ringIdFrag / (ringBucketCount - 1.0);
    vec3 flowColor = mix(deepViolet, indigo, smoothstep(0.0, 0.72, vColorSeed));
    flowColor = mix(flowColor, cyanHint, smoothstep(0.74, 0.94, vColorSeed) * 0.8);

    // Subtle warm gold thread accent (~7% of threads + passing pulses / click ripple)
    float isGoldThread = smoothstep(0.92, 0.96, vColorSeed) * (1.0 - uPortal * 0.5);
    flowColor = mix(flowColor, goldAccent, isGoldThread * 0.65);

    vec3 portalColor = mix(deepViolet, cyanHint, ringIndexFrac);
    vec3 baseColor = mix(flowColor, portalColor, uPortal);
    baseColor = mix(baseColor, goldAccent, clamp(vRipple * 0.75, 0.0, 0.75));

    float convergeZone = smoothstep(0.68, 0.94, vT) * (1.0 - uPortal);
    float focalBoost = convergeZone * uOrder * 0.45;
    float brightness = 0.54 + vPulse * 0.48 + vRipple * 0.75 + focalBoost + uPortal * (0.28 + vPulse * 0.22);

    float chaosAlpha = 0.12 + vPulse * 0.13 + vRipple * 0.16;
    float orderedAlpha = 0.085 + vPulse * 0.065 + convergeZone * 0.055;
    float portalAlpha = 0.22 + vPulse * 0.12;
    float stateAlpha = mix(mix(chaosAlpha, orderedAlpha, uOrder), portalAlpha, uPortal);

    float alpha = profile * introDraw * endFade * edgeFade * flowMask * portalSafe * densityFade * stateAlpha;
    gl_FragColor = vec4(baseColor * brightness, alpha * uOpacityScale);
  }
`;

export const FOCAL_NODE_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const FOCAL_NODE_FS = /* glsl */ `
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    float r2 = dot(vUv, vUv);
    float core = exp(-r2 * 36.0) * 0.65;
    float halo = exp(-r2 * 4.5) * 0.24;
    float flareLine = exp(-vUv.y * vUv.y * 340.0) * exp(-vUv.x * vUv.x * 5.2) * 0.52;

    vec3 glowCol = vec3(0.62, 0.48, 0.98);
    vec3 coreCol = vec3(0.88, 0.84, 1.0);
    vec3 flareCol = vec3(0.45, 0.85, 0.98);

    vec3 col = glowCol * halo + coreCol * core + flareCol * flareLine;
    float alpha = clamp((core + halo + flareLine) * uIntensity, 0.0, 0.85);
    gl_FragColor = vec4(col, alpha);
  }
`;

const PORTAL_GLOW_FS = /* glsl */ `
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    float r2 = dot(vUv, vUv);
    float innerHalo = exp(-r2 * 2.8) * 0.16;
    float outerHalo = exp(-r2 * 1.1) * 0.09;
    vec3 col = mix(vec3(0.46, 0.24, 0.92), vec3(0.22, 0.72, 0.92), clamp(r2 * 0.7, 0.0, 1.0));
    float alpha = (innerHalo + outerHalo) * uIntensity;
    gl_FragColor = vec4(col, alpha);
  }
`;

interface LivingNetworkSceneProps extends ThreadFieldCanvasProps {
  highQualityFx: boolean;
  onDeclinePerf: () => void;
  onInclinePerf: () => void;
}

const LivingNetworkScene: React.FC<LivingNetworkSceneProps> = ({
  sceneStateRef,
  rippleTriggerRef,
  reducedMotion,
  isMobile,
  paused,
  highQualityFx,
  onDeclinePerf,
  onInclinePerf,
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

  const chromaOffset = useMemo(() => new THREE.Vector2(0.00045, 0.00045), []);

  useEffect(() => {
    return () => {
      instancedGeometry.dispose();
      shaderMaterial.dispose();
      focalMaterial.dispose();
      portalGlowMaterial.dispose();
    };
  }, [instancedGeometry, shaderMaterial, focalMaterial, portalGlowMaterial]);

  const timeRef = useRef(0);
  const introElapsedRef = useRef(0);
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

    // 1.5s Intro Assembly Progress
    if (config.fx.landingIntroSequence && !reducedMotion && introRef.current < 1) {
      introElapsedRef.current += delta;
      introRef.current = Math.min(1, introElapsedRef.current / 1.5);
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

    if (!reducedMotion) {
      const mouseDamp = 1 - Math.exp(-delta * 4.5);
      mouseRef.current.x += (pointer.x - mouseRef.current.x) * mouseDamp;
      mouseRef.current.y += (pointer.y - mouseRef.current.y) * mouseDamp;
    }

    // Track click ripple
    const trig = rippleTriggerRef?.current;
    if (trig && trig.timestamp !== lastRippleStampRef.current) {
      lastRippleStampRef.current = trig.timestamp;
      rippleStateRef.current = { x: trig.x, y: trig.y, age: 0 };
    } else if (rippleStateRef.current.age < 5.0) {
      rippleStateRef.current.age += delta;
    }

    // Scroll + mouse camera parallax
    const camX = reducedMotion ? 0 : mouseRef.current.x * 0.24 * (1 - portalRef.current * 0.5);
    const camYOffset = reducedMotion ? 0 : mouseRef.current.y * 0.14 * (1 - portalRef.current * 0.5);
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

  const enableFullPost = config.fx.landingPostProcessing && !reducedMotion && !isMobile && highQualityFx;
  const enableLightPost = config.fx.landingPostProcessing && !reducedMotion && !enableFullPost;

  return (
    <>
      <color attach="background" args={['#050508']} />

      <AdaptiveDpr pixelated />
      <PerformanceMonitor
        bounds={() => [44, 58]}
        onDecline={onDeclinePerf}
        onIncline={onInclinePerf}
      />

      {/* Local procedural Lightformer Environment for glassy centerpiece reflections (zero network requests) */}
      {config.fx.landingCenterpiece && (
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#A78BFA"
            scale={[6, 3, 1]}
            position={[-3, 3, 3]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={2.1}
            color="#22D3EE"
            scale={[5, 2.5, 1]}
            position={[4, 0, 2]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="ring"
            intensity={1.6}
            color="#FFD54A"
            scale={[3.2, 3.2, 1]}
            position={[1, -3.5, 2]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#F5F3FF"
            scale={[8, 1.2, 1]}
            position={[0, 5, -2]}
            target={[0, 0, 0]}
          />
        </Environment>
      )}

      {/* Living Communication Network Ribbons */}
      <mesh geometry={instancedGeometry} material={shaderMaterial} frustumCulled={false} />

      {/* GPU-Instanced Particle Constellation (8,000 desktop / 2,500 mobile) */}
      {config.fx.landingParticles && (
        <NetworkParticles
          isMobile={isMobile}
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

      {/* Glassy ACS Stacked-Layers Hero Centerpiece */}
      {config.fx.landingCenterpiece && (
        <HeroCenterpiece3D
          isMobile={isMobile}
          highQualityFx={highQualityFx}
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

      {enableFullPost && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.72}
            luminanceSmoothing={0.28}
            intensity={0.42}
          />
          <DepthOfField
            worldFocusDistance={9.6}
            worldFocusRange={18.0}
            bokehScale={0.65}
          />
          <ChromaticAberration
            offset={chromaOffset}
            radialModulation
            modulationOffset={0.38}
          />
          <Vignette eskil={false} offset={0.24} darkness={0.54} />
          <Noise opacity={0.018} />
        </EffectComposer>
      )}

      {enableLightPost && (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.74}
            luminanceSmoothing={0.28}
            intensity={0.38}
          />
          <Vignette eskil={false} offset={0.24} darkness={0.54} />
          <Noise opacity={0.018} />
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
  const [dpr, setDpr] = useState<[number, number]>(isMobile ? [1, 1.15] : [1, 1.5]);
  const [highQualityFx, setHighQualityFx] = useState(!isMobile);

  useEffect(() => {
    setDpr(isMobile ? [1, 1.15] : [1, 1.5]);
    setHighQualityFx(!isMobile);
  }, [isMobile]);

  return (
    <ThreadWebGLErrorBoundary fallback={<WebGLFallback reducedMotion={reducedMotion} />}>
      <div className="pointer-events-none fixed inset-0 z-0">
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          dpr={dpr}
          camera={{ position: [0, 0, 8.6], fov: 42, near: 0.1, far: 40 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            alpha: false,
          }}
        >
          <LivingNetworkScene
            sceneStateRef={sceneStateRef}
            rippleTriggerRef={rippleTriggerRef}
            reducedMotion={reducedMotion}
            isMobile={isMobile}
            paused={paused}
            highQualityFx={highQualityFx}
            onDeclinePerf={() => {
              setDpr([1, 1]);
              setHighQualityFx(false);
            }}
            onInclinePerf={() => {
              if (!isMobile) {
                setDpr([1, 1.5]);
                setHighQualityFx(true);
              }
            }}
          />
        </Canvas>
      </div>
    </ThreadWebGLErrorBoundary>
  );
};

export default ThreadFieldCanvas;
