import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export const DESKTOP_PARTICLES = 1400;
export const MEDIUM_PARTICLES = 900;
export const MOBILE_PARTICLES = 420;
export const LOW_PARTICLES = 420;

function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aMeta;
  attribute vec4 aExtra;
  attribute vec3 aScatter;

  uniform float uTime;
  uniform float uIntro;
  uniform float uOrder;
  uniform float uPortal;
  uniform float uIsMobile;
  uniform float uPixelRatio;
  uniform float uInteractive;
  uniform vec2 uMouse;
  uniform vec2 uRippleOrigin;
  uniform float uRippleAge;

  varying float vColorSeed;
  varying float vPhase;
  varying float vMagnet;
  varying float vRipple;
  varying float vIntro;
  varying float vDepthFade;
  varying vec2 vScreenUv;

  void main() {
    float idxNorm = aMeta.x;
    float phase = aMeta.y * 6.2831853;
    float lane = aMeta.z;
    float colorSeed = aMeta.w;

    float spreadA = aExtra.x;
    float orbitAngle = aExtra.y * 6.2831853;
    float sizeSeed = aExtra.z;
    float spreadB = aExtra.w;

    vColorSeed = colorSeed;
    vPhase = aMeta.y;
    vIntro = uIntro;

    // 1) HERO STARFIELD HALO: Sparse, even distribution gently following the ribbon flow
    // Centered across the right hero stage with zero dense clumps
    float tFlow = fract(aMeta.y + uTime * (0.018 + spreadA * 0.014));
    float heroX = mix(uIsMobile > 0.5 ? -3.4 : -0.1, uIsMobile > 0.5 ? 3.4 : 5.45, tFlow);
    // Wide, calm Gaussian-like vertical dispersion around the flowing bands
    float verticalBand = lane * (1.85 + spreadB * 0.85);
    float heroY = sin(tFlow * 3.8 + phase + uTime * 0.14) * 0.82
                + verticalBand
                + (uIsMobile > 0.5 ? -1.1 : 0.0);
    float heroZ = (spreadA - 0.5) * 3.2 - 0.65 + cos(tFlow * 3.2 + phase) * 0.45;
    vec3 heroPos = vec3(heroX, heroY, heroZ);

    // 2) ORDERED CONVERGING BAND (Section 3: The Shift)
    float tOrd = fract(aMeta.y + uTime * (0.03 + spreadA * 0.018));
    float orderX = mix(uIsMobile > 0.5 ? -2.9 : -0.3, uIsMobile > 0.5 ? 2.9 : 4.45, tOrd);
    float converge = smoothstep(0.18, 0.97, tOrd);
    float env = 1.0 - converge * 0.92;
    float orderY = lane * 1.3 * env + sin(tOrd * 3.4 + uTime * 0.22 + idxNorm) * 0.04 * env;
    float orderZ = (spreadA - 0.5) * 0.8 * env - 0.2;
    vec3 orderPos = vec3(orderX, orderY, orderZ);

    vec3 flowPos = mix(heroPos, orderPos, uOrder);

    // 3) PORTAL CONSTELLATION (Section 6: Symmetrical 6 orbital rings)
    float ringId = floor(spreadA * 6.0);
    float ringFrac = min(1.0, ringId / 5.0);
    float spinDir = mod(ringId, 2.0) < 0.5 ? 1.0 : -1.0;
    float theta = orbitAngle + uTime * (0.035 + ringFrac * 0.02) * spinDir;
    float rx = uIsMobile > 0.5 ? mix(1.18, 1.48, ringFrac) : mix(2.75, 4.65, ringFrac);
    float ry = uIsMobile > 0.5 ? mix(1.88, 2.86, ringFrac) : mix(1.72, 2.86, ringFrac);
    vec3 portalPos = vec3(
      cos(theta) * rx + (spreadB - 0.5) * 0.25,
      sin(theta) * ry + lane * 0.16,
      sin(theta * 2.0 + phase) * 0.16 - ringFrac * 0.25
    );

    vec3 targetPos = mix(flowPos, portalPos, uPortal);

    // 4) 1.5s INTRO ASSEMBLY (calm drift inward from wider outer field)
    float pIntro = smoothstep(idxNorm * 0.2, 0.65 + idxNorm * 0.35, uIntro);
    float easeIntro = 1.0 - pow(1.0 - pIntro, 3.0);
    vec3 assembledPos = mix(aScatter, targetPos, easeIntro);

    // 5) SUBTLE MAGNETIC CURSOR ATTRACTION (desktop fine-pointer only, gentle pull)
    vec2 mousePlane = vec2(uMouse.x * 4.3, uMouse.y * 2.5);
    vec2 toCursor = mousePlane - assembledPos.xy;
    float distSq = dot(toCursor, toCursor);
    float magnetPull = exp(-distSq * 0.28) * (1.0 - uOrder * 0.6) * (1.0 - uPortal * 0.7) * easeIntro * uInteractive;
    assembledPos.xy += toCursor * magnetPull * 0.14;
    assembledPos.z += magnetPull * 0.18;
    vMagnet = magnetPull;

    // 6) SOFT CLICK RIPPLE WAVE
    float rippleWave = 0.0;
    if (uRippleAge < 2.2) {
      float rWave = uRippleAge * 4.2;
      vec2 rVec = assembledPos.xy - uRippleOrigin;
      float rDist = length(rVec);
      rippleWave = exp(-pow(rDist - rWave, 2.0) * 2.5) * exp(-uRippleAge * 1.45);
      vec2 rDir = rVec / max(0.001, rDist);
      assembledPos.xy += rDir * rippleWave * 0.12;
      assembledPos.z += rippleWave * 0.32;
    }
    vRipple = rippleWave;

    vec4 mvPos = modelViewMatrix * vec4(assembledPos, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;
    gl_Position = clipPos;
    vScreenUv = (clipPos.xy / max(0.001, clipPos.w)) * 0.5 + 0.5;

    vDepthFade = smoothstep(13.5, 6.2, -mvPos.z);

    float baseSize = mix(3.6, 8.8, sizeSeed);
    float boostSize = magnetPull * 3.8 + rippleWave * 4.8;
    gl_PointSize = clamp((baseSize + boostSize) * uPixelRatio / max(1.8, -mvPos.z), 1.1, 7.8);
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOrder;
  uniform float uPortal;
  uniform float uHeroMask;
  uniform float uLeftMask;
  uniform float uIsMobile;
  uniform vec2 uResolution;

  varying float vColorSeed;
  varying float vPhase;
  varying float vMagnet;
  varying float vRipple;
  varying float vIntro;
  varying float vDepthFade;
  varying vec2 vScreenUv;

  void main() {
    vec2 pt = gl_PointCoord - vec2(0.5);
    float dist = length(pt) * 2.0;
    if (dist > 1.0) discard;

    float core = exp(-dist * dist * 6.5);
    float halo = exp(-dist * dist * 2.2) * 0.32;
    float shape = core + halo;

    // Viewport edge falloff
    float edgeX = smoothstep(0.0, 0.10, vScreenUv.x) * smoothstep(1.0, 0.90, vScreenUv.x);
    float edgeY = smoothstep(0.0, 0.10, vScreenUv.y) * smoothstep(1.0, 0.90, vScreenUv.y);
    float edgeFade = edgeX * edgeY;

    // Readability masks keeping left headline & Portal center completely clean
    float heroSafe = uIsMobile > 0.5
      ? smoothstep(0.58, 0.36, vScreenUv.y)
      : smoothstep(0.45, 0.60, vScreenUv.x);
    float orderedSafe = uIsMobile > 0.5
      ? smoothstep(0.56, 0.34, vScreenUv.y)
      : smoothstep(0.42, 0.56, vScreenUv.x);
    float flowMask = mix(1.0, heroSafe, uHeroMask) * mix(1.0, orderedSafe, uLeftMask * (1.0 - uPortal));

    vec2 pxOffset = abs((vScreenUv - vec2(0.5)) * uResolution);
    vec2 safeHalf = uIsMobile > 0.5 ? vec2(175.0, 165.0) : vec2(260.0, 162.0);
    vec2 dBox = pxOffset - safeHalf;
    float boxDist = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);
    float portalSafe = mix(1.0, smoothstep(-2.0, 26.0, boxDist), uPortal);

    // Restrained 3-color atmospheric dust: violet, indigo, and very sparse soft lavender highlight
    vec3 violet = vec3(0.545, 0.361, 0.965);
    vec3 indigo = vec3(0.388, 0.400, 0.945);
    vec3 softLavender = vec3(0.847, 0.706, 1.0);

    vec3 col = mix(violet, indigo, smoothstep(0.0, 0.85, vColorSeed));
    col = mix(col, softLavender, smoothstep(0.88, 0.99, vColorSeed) * 0.48);

    // Subtle click ripple glint in soft lavender
    col = mix(col, softLavender, clamp(vRipple * 0.45, 0.0, 0.45));

    float twinkle = 0.74 + 0.26 * sin(uTime * 1.15 + vPhase * 12.0);
    float brightness = (0.82 + vMagnet * 0.38 + vRipple * 0.55) * twinkle;

    float baseAlpha = mix(0.22, 0.16, uOrder);
    baseAlpha = mix(baseAlpha, 0.21, uPortal);
    float introAlpha = smoothstep(0.0, 0.45, vIntro);

    float alpha = shape * edgeFade * flowMask * portalSafe * vDepthFade * baseAlpha * introAlpha * (1.0 + vMagnet * 0.3 + vRipple * 0.45);
    gl_FragColor = vec4(col * brightness, clamp(alpha, 0.0, 0.48));
  }
`;

export type ParticlePerfTier = 'high' | 'medium' | 'low';

export interface NetworkParticlesProps {
  isMobile: boolean;
  tier?: ParticlePerfTier;
  hoverCapable?: boolean;
  reducedMotion: boolean;
  introRef: React.MutableRefObject<number>;
  orderRef: React.MutableRefObject<number>;
  portalRef: React.MutableRefObject<number>;
  heroMaskRef: React.MutableRefObject<number>;
  leftMaskRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  rippleStateRef: React.MutableRefObject<{ x: number; y: number; age: number }>;
  timeRef: React.MutableRefObject<number>;
}

export const NetworkParticles: React.FC<NetworkParticlesProps> = ({
  isMobile,
  tier = 'high',
  hoverCapable = true,
  introRef,
  orderRef,
  portalRef,
  heroMaskRef,
  leftMaskRef,
  mouseRef,
  rippleStateRef,
  timeRef,
}) => {
  const { gl, size } = useThree();
  const maxCount = isMobile ? LOW_PARTICLES : DESKTOP_PARTICLES;
  const activeCount =
    isMobile || tier === 'low'
      ? LOW_PARTICLES
      : tier === 'medium'
        ? MEDIUM_PARTICLES
        : DESKTOP_PARTICLES;

  const geometry = useMemo(() => {
    const pos = new Float32Array(maxCount * 3);
    const meta = new Float32Array(maxCount * 4);
    const extra = new Float32Array(maxCount * 4);
    const scatter = new Float32Array(maxCount * 3);

    for (let i = 0; i < maxCount; i++) {
      const idxNorm = i / Math.max(1, maxCount - 1);
      // Golden-ratio quasi-random stratification prevents clusters or clumps
      const qx = (i * 0.6180339887498949) % 1;
      const qy = (i * 0.7548776662466927) % 1;
      const s1 = qx;
      const s2 = seeded(i, 19);
      const s3 = seeded(i, 37);
      const s4 = seeded(i, 53);
      const s5 = seeded(i, 71);
      const s6 = seeded(i, 97);

      meta[i * 4] = idxNorm;
      meta[i * 4 + 1] = s1;
      // Smooth stratified lane spread across height without dense center clumps
      const laneSpread = (qy - 0.5) * 1.7 + (s2 - 0.5) * 0.3;
      meta[i * 4 + 2] = laneSpread;
      meta[i * 4 + 3] = s3;

      extra[i * 4] = s4;
      extra[i * 4 + 1] = s5;
      extra[i * 4 + 2] = Math.pow(s6, 1.85);
      extra[i * 4 + 3] = seeded(i, 113);

      // Gentle wider scatter positions for 1.5s intro convergence
      const ang = s1 * Math.PI * 2;
      const dist = 4.6 + s4 * 6.4;
      scatter[i * 3] = (isMobile ? 0 : 2.2) + Math.cos(ang) * dist;
      scatter[i * 3 + 1] = Math.sin(ang) * dist * 0.65 + laneSpread * 1.4;
      scatter[i * 3 + 2] = (s6 - 0.5) * 5.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
    geo.setAttribute('aExtra', new THREE.BufferAttribute(extra, 4));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 25);
    return geo;
  }, [maxCount, isMobile]);

  useEffect(() => {
    geometry.setDrawRange(0, activeCount);
  }, [geometry, activeCount]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uIntro: { value: 1 },
        uOrder: { value: 0 },
        uPortal: { value: 0 },
        uHeroMask: { value: 1 },
        uLeftMask: { value: 0 },
        uIsMobile: { value: isMobile ? 1 : 0 },
        uPixelRatio: { value: 1.5 },
        uInteractive: { value: hoverCapable && tier !== 'low' ? 1 : 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uRippleOrigin: { value: new THREE.Vector2(99, 99) },
        uRippleAge: { value: 99 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [isMobile]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    const u = material.uniforms;
    u.uTime.value = timeRef.current;
    u.uIntro.value = introRef.current;
    u.uOrder.value = orderRef.current;
    u.uPortal.value = portalRef.current;
    u.uHeroMask.value = heroMaskRef.current;
    u.uLeftMask.value = leftMaskRef.current;
    u.uIsMobile.value = isMobile ? 1 : 0;
    u.uPixelRatio.value = Math.min(2, gl.getPixelRatio());
    u.uInteractive.value = hoverCapable && tier !== 'low' ? 1 : 0;
    u.uMouse.value.set(mouseRef.current.x, mouseRef.current.y);
    u.uResolution.value.set(Math.max(1, size.width), Math.max(1, size.height));
    u.uRippleOrigin.value.set(rippleStateRef.current.x, rippleStateRef.current.y);
    u.uRippleAge.value = rippleStateRef.current.age;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
};
