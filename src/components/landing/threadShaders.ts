export function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export const SEGMENTS_PER_THREAD = 96;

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

    float chaosXStart = uIsMobile > 0.5 ? -3.4 : -0.35;
    float chaosXEnd = uIsMobile > 0.5 ? 3.4 : 5.1;
    float chaosX = mix(chaosXStart, chaosXEnd, t);

    float flow = uTime * 0.2 * speedVar;
    float chaosY = sin(t * 4.4 + phase + flow) * 1.0
                 + cos(t * 7.1 - phase * 1.3 + flow * 0.8) * 0.38
                 + lane * 1.5;
    if (uIsMobile > 0.5) {
      chaosY -= 1.15;
    }
    float chaosZ = cos(t * 3.8 + phase * 1.7 + flow * 0.7) * 0.88
                 + sin(t * 6.2 + lane * 2.5) * 0.3
                 - 0.25;
    vec3 chaosPos = vec3(chaosX, chaosY, chaosZ);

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

    vec3 flowPos = mix(chaosPos, orderPos, uOrder);

    vec2 mousePlane = vec2(uMouse.x * 4.0, uMouse.y * 2.3);
    vec2 delta = flowPos.xy - mousePlane;
    float distSq = dot(delta, delta);
    float gauss = exp(-distSq * 0.11);
    float swayScale = (1.0 - uOrder * 0.55) * (1.0 - uPortal);
    vec2 cursorDisp = clamp(delta * gauss * 0.12 * swayScale, vec2(-0.18), vec2(0.18));
    flowPos.xy += cursorDisp;
    flowPos.z += clamp(gauss * 0.11 * swayScale, 0.0, 0.14);

    if (uRippleAge < 2.2) {
      float rWave = uRippleAge * 4.2;
      float rDist = length(flowPos.xy - uRippleOrigin);
      float wave = exp(-pow(rDist - rWave, 2.0) * 2.4) * exp(-uRippleAge * 1.45);
      flowPos.z += wave * 0.28;
    }

    float threadsTotal = uIsMobile > 0.5 ? 48.0 : 128.0;
    float threadIndex = floor(idxNorm * (threadsTotal - 1.0) + 0.5);
    float ringBucketSize = uIsMobile > 0.5 ? 8.0 : 21.333;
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
      float rad = uRippleAge * 4.2;
      float rDist = length(curr.xy - uRippleOrigin);
      rWave = exp(-pow(rDist - rad, 2.0) * 2.4) * exp(-uRippleAge * 1.45);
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

    float halfWidthPx = mix(0.82, 0.62, uPortal) + rWave * 0.25;
    vec2 offsetNdc = normal * aSide * (halfWidthPx * 2.0 / uResolution);
    clipCurr.xy += offsetNdc * clipCurr.w;

    gl_Position = clipCurr;
    vScreenUv = (clipCurr.xy / max(0.001, clipCurr.w)) * 0.5 + 0.5;

    float wavePos = fract(aT - uTime * (0.11 + aThread.w * 0.07) + aThread.y);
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
    float profile = exp(-vSide * vSide * 5.8);

    float introDraw = smoothstep(vT * 0.5, vT * 0.5 + 0.5, vIntro);

    float bandEndFade = smoothstep(0.0, 0.14, vT) * smoothstep(1.0, 0.88, vT);
    float endFade = mix(bandEndFade, 1.0, uPortal);

    float edgeX = smoothstep(0.0, 0.12, vScreenUv.x) * smoothstep(1.0, 0.88, vScreenUv.x);
    float edgeY = mix(1.0, smoothstep(0.0, 0.14, vScreenUv.y) * smoothstep(1.0, 0.86, vScreenUv.y), uPortal);
    float edgeFade = edgeX * edgeY;

    float heroSafe = uIsMobile > 0.5
      ? smoothstep(0.58, 0.36, vScreenUv.y)
      : smoothstep(0.43, 0.56, vScreenUv.x);
    float orderedSafe = uIsMobile > 0.5
      ? smoothstep(0.56, 0.34, vScreenUv.y)
      : smoothstep(0.41, 0.55, vScreenUv.x);
    float flowMask = mix(1.0, heroSafe, uHeroMask) * mix(1.0, orderedSafe, uLeftMask * (1.0 - uPortal));

    vec2 pxOffset = abs((vScreenUv - vec2(0.5)) * uResolution);
    vec2 safeHalf = uIsMobile > 0.5 ? vec2(175.0, 165.0) : vec2(260.0, 162.0);
    vec2 dBox = pxOffset - safeHalf;
    float boxDist = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);
    float portalSafe = mix(1.0, smoothstep(-2.0, 26.0, boxDist), uPortal);

    float chaosDensity = smoothstep(0.46, 0.58, vColorSeed);
    float orderedDensity = smoothstep(0.44, 0.54, vPhaseSeed);
    float flowDensity = mix(chaosDensity, orderedDensity, uOrder);

    float ringBucketCount = 6.0;
    float threadsTotalFrag = uIsMobile > 0.5 ? 48.0 : 128.0;
    float ringBucketSize = uIsMobile > 0.5 ? 8.0 : 21.333;
    float threadIndexFrag = floor(vIdxNorm * (threadsTotalFrag - 1.0) + 0.5);
    float ringLeader = 1.0 - step(0.6, mod(threadIndexFrag + 0.25, ringBucketSize));
    float densityFade = mix(flowDensity, ringLeader, uPortal);

    // Restrained 3-color ACS palette: violet (#8B5CF6), indigo (#6366F1), soft lavender (#D8B4FE)
    vec3 deepViolet = vec3(0.545, 0.361, 0.965);
    vec3 indigo = vec3(0.388, 0.400, 0.945);
    vec3 softLavender = vec3(0.847, 0.706, 1.0);

    float ringIdFrag = min(ringBucketCount - 1.0, floor(threadIndexFrag / ringBucketSize));
    float ringIndexFrac = ringIdFrag / (ringBucketCount - 1.0);
    vec3 flowColor = mix(deepViolet, indigo, smoothstep(0.0, 0.82, vColorSeed));
    flowColor = mix(flowColor, softLavender, smoothstep(0.88, 1.0, vColorSeed) * 0.32);

    vec3 portalColor = mix(deepViolet, softLavender, ringIndexFrac * 0.68);
    vec3 baseColor = mix(flowColor, portalColor, uPortal);
    baseColor = mix(baseColor, softLavender, clamp(vRipple * 0.5, 0.0, 0.5));

    float convergeZone = smoothstep(0.68, 0.94, vT) * (1.0 - uPortal);
    float focalBoost = convergeZone * uOrder * 0.38;
    float brightness = 0.68 + vPulse * 0.42 + vRipple * 0.45 + focalBoost + uPortal * (0.24 + vPulse * 0.18);

    float chaosAlpha = 0.088 + vPulse * 0.085 + vRipple * 0.11;
    float orderedAlpha = 0.088 + vPulse * 0.065 + convergeZone * 0.055;
    float portalAlpha = 0.19 + vPulse * 0.1;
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

    vec3 glowCol = vec3(0.545, 0.361, 0.965);
    vec3 coreCol = vec3(0.92, 0.89, 1.0);
    vec3 flareCol = vec3(0.847, 0.706, 1.0);

    vec3 col = glowCol * halo + coreCol * core + flareCol * flareLine;
    float alpha = clamp((core + halo + flareLine) * uIntensity, 0.0, 0.85);
    gl_FragColor = vec4(col, alpha);
  }
`;

export const VOLUMETRIC_BEAM_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const VOLUMETRIC_BEAM_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntro;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    // Gentle diagonal cone widening downward across the centerpiece
    float tiltedX = vUv.x + vUv.y * 0.16;
    float coneWidth = mix(0.28, 0.54, clamp(0.5 - vUv.y * 0.5, 0.0, 1.0));
    float beamCore = exp(-pow(tiltedX / coneWidth, 2.0) * 3.4);
    float innerCore = exp(-pow(tiltedX / (coneWidth * 0.45), 2.0) * 4.5);

    // Smooth vertical veil fade + hard zero at quad boundary so no edge ever clips
    float yFade = smoothstep(0.98, 0.22, abs(vUv.y)) * smoothstep(-0.98, 0.15, vUv.y);
    float edgeClamp = smoothstep(0.98, 0.52, length(vec2(vUv.x * 1.15, vUv.y)));

    // Centerpiece emergence light peak during 1.5s intro, settling into calm architectural atmosphere
    float introFlare = 0.65 + 0.55 * sin(uIntro * 3.14159265) * 0.5;
    float breath = 0.92 + 0.08 * sin(uTime * 0.65);

    vec3 indigo = vec3(0.388, 0.400, 0.945);
    vec3 violet = vec3(0.545, 0.361, 0.965);
    vec3 lavender = vec3(0.847, 0.706, 1.0);

    vec3 col = mix(indigo, violet, beamCore);
    col = mix(col, lavender, innerCore * 0.55);

    float intensity = (beamCore * 0.12 + innerCore * 0.075) * yFade * edgeClamp;
    float alpha = intensity * uOpacity * introFlare * breath * (1.0 + uPulse * 0.35);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.26));
  }
`;
