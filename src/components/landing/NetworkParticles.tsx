import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export const DESKTOP_PARTICLES = 8000;
export const MOBILE_PARTICLES = 2500;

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
  uniform vec2 uMouse;
  uniform vec2 uRippleOrigin;
  uniform float uRippleAge;

  varying float vColorSeed;
  varying float vPhase;
  varying float vMagnet;
  varying float vRipple;
  varying float vIntro;
  varying float vIdxNorm;
  varying float vBokeh;
  varying vec2 vScreenUv;

  void main() {
    float idxNorm = aMeta.x;
    float phase = aMeta.y * 6.2831853;
    float lane = aMeta.z;
    float colorSeed = aMeta.w;

    float radiusNorm = aExtra.x;
    float orbitAngle = aExtra.y * 6.2831853;
    float sizeSeed = aExtra.z;
    float flowMode = aExtra.w;

    vColorSeed = colorSeed;
    vPhase = aMeta.y;
    vIdxNorm = idxNorm;
    vIntro = uIntro;

    // 1) HERO NEURAL + ORBITAL FIELD (right stage centered around centerpiece)
    vec3 centerStage = uIsMobile > 0.5 ? vec3(0.0, -1.15, 0.1) : vec3(2.45, 0.04, 0.2);

    // Orbital cloud around centerpiece (~55% of particles)
    float orbitSpd = (0.14 + radiusNorm * 0.16) * (mod(floor(idxNorm * 100.0), 2.0) < 0.5 ? 1.0 : -1.0);
    float ang = orbitAngle + uTime * orbitSpd;
    float rad = mix(1.05, 3.35, pow(radiusNorm, 0.72));
    float elev = sin(ang * 2.0 + phase) * 0.52 + lane * 0.85;
    vec3 orbitalHero = centerStage + vec3(
      cos(ang) * rad * (uIsMobile > 0.5 ? 0.75 : 1.05),
      elev * (uIsMobile > 0.5 ? 0.75 : 0.95),
      sin(ang) * rad * 0.82 - 0.35
    );

    // Flowing communication stream threads (~45% of particles)
    float tFlow = fract(aMeta.y + uTime * (0.045 + radiusNorm * 0.04));
    float streamX = mix(uIsMobile > 0.5 ? -3.2 : -0.35, uIsMobile > 0.5 ? 3.2 : 5.25, tFlow);
    float streamY = sin(tFlow * 4.6 + phase + uTime * 0.25) * 1.1
                  + cos(tFlow * 7.2 - phase * 1.2) * 0.35
                  + lane * 1.55
                  + (uIsMobile > 0.5 ? -1.15 : 0.0);
    float streamZ = cos(tFlow * 3.8 + phase * 1.5 + uTime * 0.2) * 0.95;
    vec3 streamHero = vec3(streamX, streamY, streamZ);

    vec3 heroPos = mix(streamHero, orbitalHero, step(0.45, flowMode));

    // 2) ORDERED CONVERGING BAND (Section 3: The Shift)
    float tOrd = fract(aMeta.y + uTime * (0.06 + radiusNorm * 0.03));
    float orderX = mix(uIsMobile > 0.5 ? -2.9 : -0.3, uIsMobile > 0.5 ? 2.9 : 4.45, tOrd);
    float converge = smoothstep(0.18, 0.97, tOrd);
    float env = 1.0 - converge * 0.94;
    float orderY = lane * 1.26 * env + sin(tOrd * 3.6 + uTime * 0.28 + idxNorm) * 0.05 * env;
    float orderZ = (idxNorm - 0.5) * 0.62 * env;
    vec3 orderPos = vec3(orderX, orderY, orderZ);

    vec3 flowPos = mix(heroPos, orderPos, uOrder);

    // 3) PORTAL CONSTELLATION (Section 6: Symmetrical 6 orbital rings)
    float ringId = floor(radiusNorm * 6.0);
    float ringFrac = min(1.0, ringId / 5.0);
    float spinDir = mod(ringId, 2.0) < 0.5 ? 1.0 : -1.0;
    float theta = orbitAngle + uTime * (0.05 + ringFrac * 0.03) * spinDir;
    float rx = uIsMobile > 0.5 ? mix(1.18, 1.48, ringFrac) : mix(2.75, 4.65, ringFrac);
    float ry = uIsMobile > 0.5 ? mix(1.88, 2.86, ringFrac) : mix(1.72, 2.86, ringFrac);
    vec3 portalPos = vec3(
      cos(theta) * rx + (radiusNorm - 0.5) * 0.22,
      sin(theta) * ry + (lane * 0.14),
      sin(theta * 2.0 + phase) * 0.18 - ringFrac * 0.25
    );

    vec3 targetPos = mix(flowPos, portalPos, uPortal);

    // 4) 1.5s INTRO ASSEMBLY (swirl inward from outer orbital scatter)
    float pIntro = smoothstep(idxNorm * 0.22, 0.62 + idxNorm * 0.38, uIntro);
    float easeIntro = 1.0 - pow(1.0 - pIntro, 3.0);
    float swirlAngle = (1.0 - easeIntro) * 1.4 * (flowMode > 0.5 ? 1.0 : -1.0);
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    vec3 scattered = aScatter;
    vec2 swirledXY = vec2(
      scattered.x * cs - scattered.y * sn,
      scattered.x * sn + scattered.y * cs
    );
    scattered.xy = swirledXY;
    vec3 assembledPos = mix(scattered, targetPos, easeIntro);

    // 5) MAGNETIC CURSOR ATTRACTION (particles gently pull & glow toward cursor)
    vec2 mousePlane = vec2(uMouse.x * 4.3, uMouse.y * 2.5);
    vec2 toCursor = mousePlane - assembledPos.xy;
    float distSq = dot(toCursor, toCursor);
    float magnetPull = exp(-distSq * 0.26) * (1.0 - uOrder * 0.55) * (1.0 - uPortal * 0.65) * easeIntro;
    assembledPos.xy += toCursor * magnetPull * 0.34;
    assembledPos.z += magnetPull * 0.48;
    vMagnet = magnetPull;

    // 6) SOFT CLICK RIPPLE WAVE
    float rippleWave = 0.0;
    if (uRippleAge < 2.2) {
      float rWave = uRippleAge * 4.4;
      vec2 rVec = assembledPos.xy - uRippleOrigin;
      float rDist = length(rVec);
      rippleWave = exp(-pow(rDist - rWave, 2.0) * 2.6) * exp(-uRippleAge * 1.35);
      vec2 rDir = rVec / max(0.001, rDist);
      assembledPos.xy += rDir * rippleWave * 0.18;
      assembledPos.z += rippleWave * 0.52;
    }
    vRipple = rippleWave;

    vec4 mvPos = modelViewMatrix * vec4(assembledPos, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;
    gl_Position = clipPos;
    vScreenUv = (clipPos.xy / max(0.001, clipPos.w)) * 0.5 + 0.5;

    // Scroll-linked analytic depth-of-field circle-of-confusion around focal depth
    float focusDepth = mix(8.3, 9.8, uOrder);
    float coc = smoothstep(1.2, 5.0, abs(-mvPos.z - focusDepth));
    vBokeh = coc;

    float baseSize = mix(10.0, 26.0, sizeSeed);
    float boostSize = magnetPull * 14.0 + rippleWave * 18.0 + coc * 16.0;
    gl_PointSize = clamp((baseSize + boostSize) * uPixelRatio / max(1.6, -mvPos.z), 1.4, 28.0);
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
  varying float vIdxNorm;
  varying float vBokeh;
  varying vec2 vScreenUv;

  void main() {
    vec2 pt = gl_PointCoord - vec2(0.5);
    float dist = length(pt) * 2.0;
    if (dist > 1.0) discard;

    float sharpness = mix(7.5, 2.2, vBokeh);
    float core = exp(-dist * dist * sharpness);
    float halo = exp(-dist * dist * 2.1) * mix(0.45, 0.72, vBokeh);
    float shape = (core + halo) * mix(1.0, 0.48, vBokeh);

    // Viewport edge falloff
    float edgeX = smoothstep(0.0, 0.09, vScreenUv.x) * smoothstep(1.0, 0.91, vScreenUv.x);
    float edgeY = smoothstep(0.0, 0.09, vScreenUv.y) * smoothstep(1.0, 0.91, vScreenUv.y);
    float edgeFade = edgeX * edgeY;

    // Readability masks keeping left headline & Portal center protected
    float heroSafe = uIsMobile > 0.5
      ? smoothstep(0.56, 0.34, vScreenUv.y)
      : smoothstep(0.42, 0.55, vScreenUv.x);
    float orderedSafe = uIsMobile > 0.5
      ? smoothstep(0.56, 0.34, vScreenUv.y)
      : smoothstep(0.41, 0.55, vScreenUv.x);
    float flowMask = mix(1.0, heroSafe, uHeroMask) * mix(1.0, orderedSafe, uLeftMask * (1.0 - uPortal));

    vec2 pxOffset = abs((vScreenUv - vec2(0.5)) * uResolution);
    vec2 safeHalf = uIsMobile > 0.5 ? vec2(175.0, 165.0) : vec2(260.0, 162.0);
    vec2 dBox = pxOffset - safeHalf;
    float boxDist = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);
    float portalSafe = mix(1.0, smoothstep(-2.0, 26.0, boxDist), uPortal);

    // Palette: violet -> indigo -> cyan + subtle gold accent
    vec3 violet = vec3(0.55, 0.36, 0.98);
    vec3 indigo = vec3(0.39, 0.44, 0.98);
    vec3 cyan = vec3(0.14, 0.84, 0.94);
    vec3 gold = vec3(1.0, 0.835, 0.29);

    vec3 col = mix(violet, indigo, smoothstep(0.0, 0.6, vColorSeed));
    col = mix(col, cyan, smoothstep(0.58, 0.90, vColorSeed) * 0.88);
    float isGold = smoothstep(0.90, 0.95, vColorSeed);
    col = mix(col, gold, isGold * 0.92);

    // Cursor magnetism shifts slightly cyan-violet; ripple flashes warm gold-cyan
    col = mix(col, cyan, clamp(vMagnet * 0.65, 0.0, 0.7));
    col = mix(col, gold, clamp(vRipple * 0.85, 0.0, 0.85));

    float twinkle = 0.68 + 0.32 * sin(uTime * 2.1 + vPhase * 12.0);
    float brightness = (0.72 + vMagnet * 0.85 + vRipple * 1.15) * twinkle;

    float baseAlpha = mix(0.34, 0.24, uOrder);
    baseAlpha = mix(baseAlpha, 0.36, uPortal);
    float introAlpha = smoothstep(0.0, 0.35, vIntro);

    float alpha = shape * edgeFade * flowMask * portalSafe * baseAlpha * introAlpha * (1.0 + vMagnet * 0.55 + vRipple * 0.85);
    gl_FragColor = vec4(col * brightness, clamp(alpha, 0.0, 0.95));
  }
`;

export interface NetworkParticlesProps {
  isMobile: boolean;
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
  const count = isMobile ? MOBILE_PARTICLES : DESKTOP_PARTICLES;

  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const meta = new Float32Array(count * 4);
    const extra = new Float32Array(count * 4);
    const scatter = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const idxNorm = i / Math.max(1, count - 1);
      const s1 = seeded(i, 7);
      const s2 = seeded(i, 19);
      const s3 = seeded(i, 37);
      const s4 = seeded(i, 53);
      const s5 = seeded(i, 71);
      const s6 = seeded(i, 97);

      meta[i * 4] = idxNorm;
      meta[i * 4 + 1] = s1;
      meta[i * 4 + 2] = s2 * 2 - 1;
      meta[i * 4 + 3] = s3;

      extra[i * 4] = s4;
      extra[i * 4 + 1] = s5;
      extra[i * 4 + 2] = Math.pow(s6, 2.2);
      extra[i * 4 + 3] = seeded(i, 113);

      // Outer cosmic nebula scatter positions for 1.5s intro convergence
      const ang = s1 * Math.PI * 2;
      const dist = 5.5 + s4 * 8.5;
      scatter[i * 3] = (isMobile ? 0 : 2.0) + Math.cos(ang) * dist;
      scatter[i * 3 + 1] = Math.sin(ang) * dist * 0.72 + (s2 - 0.5) * 3.0;
      scatter[i * 3 + 2] = (s6 - 0.5) * 7.0 + 2.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
    geo.setAttribute('aExtra', new THREE.BufferAttribute(extra, 4));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 25);
    return geo;
  }, [count, isMobile]);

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
    u.uMouse.value.set(mouseRef.current.x, mouseRef.current.y);
    u.uResolution.value.set(Math.max(1, size.width), Math.max(1, size.height));
    u.uRippleOrigin.value.set(rippleStateRef.current.x, rippleStateRef.current.y);
    u.uRippleAge.value = rippleStateRef.current.age;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
};
