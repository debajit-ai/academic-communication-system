import React, { useEffect, useMemo, useRef } from 'react';
import { Edges } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const PLATE_FRESNEL_VS = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PLATE_FRESNEL_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  uniform vec3 uTint;

  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float ndotv = clamp(abs(dot(normalize(vViewDir), normalize(vNormal))), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 3.2);

    vec3 rimCol = mix(uTint, vec3(0.92, 0.89, 1.0), fresnel * 0.72);
    float alpha = (fresnel * 0.42 + uPulse * fresnel * 0.22) * uOpacity;
    gl_FragColor = vec4(rimCol * (1.1 + uPulse * 0.3), clamp(alpha, 0.0, 0.65));
  }
`;

const GLOW_HALO_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GLOW_HALO_FS = /* glsl */ `
  uniform float uOpacity;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    float r = length(vUv);
    float r2 = r * r;
    float edgeClamp = smoothstep(0.98, 0.35, r);
    float inner = exp(-r2 * 6.0) * 0.24;
    float outer = exp(-r2 * 2.2) * 0.09;
    vec3 violet = vec3(0.54, 0.36, 0.96);
    vec3 softLavender = vec3(0.76, 0.70, 1.0);
    vec3 col = mix(violet, softLavender, exp(-r2 * 6.0));
    float alpha = (inner + outer) * edgeClamp * (1.0 + uPulse * 0.45) * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.52));
  }
`;

function createRoundedHexPlateGeometry(radius: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const sides = 6;
  const cornerRadius = 0.16;

  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / 6;
    pts.push(new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius));
  }

  for (let i = 0; i < sides; i++) {
    const prev = pts[(i - 1 + sides) % sides];
    const curr = pts[i];
    const next = pts[(i + 1) % sides];

    const vPrev = prev.clone().sub(curr).normalize().multiplyScalar(cornerRadius);
    const vNext = next.clone().sub(curr).normalize().multiplyScalar(cornerRadius);

    const pStart = curr.clone().add(vPrev);
    const pEnd = curr.clone().add(vNext);

    if (i === 0) shape.moveTo(pStart.x, pStart.y);
    else shape.lineTo(pStart.x, pStart.y);

    shape.quadraticCurveTo(curr.x, curr.y, pEnd.x, pEnd.y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

interface HeroCenterpiece3DProps {
  isMobile: boolean;
  reducedMotion: boolean;
  introRef: React.MutableRefObject<number>;
  orderRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  rippleStateRef: React.MutableRefObject<{ x: number; y: number; age: number }>;
  timeRef: React.MutableRefObject<number>;
}

export const HeroCenterpiece3D: React.FC<HeroCenterpiece3DProps> = ({
  isMobile,
  reducedMotion,
  introRef,
  orderRef,
  mouseRef,
  rippleStateRef,
  timeRef,
}) => {
  const { size } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const stackRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const plateTopRef = useRef<THREE.Group>(null);
  const plateMidRef = useRef<THREE.Group>(null);
  const plateBotRef = useRef<THREE.Group>(null);

  const hexGeo = useMemo(() => createRoundedHexPlateGeometry(0.92, 0.064), []);

  const plateFresnelMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PLATE_FRESNEL_VS,
        fragmentShader: PLATE_FRESNEL_FS,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uPulse: { value: 0 },
          uTint: { value: new THREE.Color('#A78BFA') },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  const glowHaloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GLOW_HALO_VS,
        fragmentShader: GLOW_HALO_FS,
        uniforms: {
          uOpacity: { value: 1 },
          uPulse: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    return () => {
      hexGeo.dispose();
      plateFresnelMat.dispose();
      glowHaloMat.dispose();
    };
  }, [hexGeo, plateFresnelMat, glowHaloMat]);

  useFrame((_, rawDelta) => {
    const root = rootRef.current;
    if (!root) return;

    const delta = Math.min(rawDelta, 0.05);
    const t = timeRef.current;
    const order = orderRef.current;
    const intro = introRef.current;

    const heroVisibility = Math.max(0, 1 - order * 2.2) * intro;
    root.visible = heroVisibility > 0.015;
    if (!root.visible) return;

    // Clean architectural glass centerpiece sized proportionally to viewport aspect ratio
    const aspect = size.width / Math.max(1, size.height);
    const desktopAspectFit = Math.min(1, aspect / 1.72);
    const baseScale = isMobile ? 0.85 : 1.32 * desktopAspectFit;
    const introEase = 0.84 + 0.16 * (1 - Math.pow(1 - intro, 3));
    const finalScale = baseScale * introEase * Math.max(0.01, 1 - order * 1.15);
    root.scale.setScalar(finalScale);

    const baseX = isMobile ? 0.0 : 2.12 * desktopAspectFit;
    const baseY = isMobile ? -1.12 : 0.02;
    const floatY = reducedMotion ? 0 : Math.sin(t * 0.95) * 0.055;
    root.position.set(baseX, baseY + floatY, 0.15);

    const rippleAge = rippleStateRef.current.age;
    const ripplePulse = rippleAge < 1.6 ? Math.exp(-rippleAge * 2.8) : 0;

    if (stackRef.current) {
      const targetRotY = -0.32 + (reducedMotion ? 0 : t * 0.14) + mouseRef.current.x * 0.28;
      const targetRotX = 0.34 + (reducedMotion ? 0 : Math.sin(t * 0.6) * 0.04) - mouseRef.current.y * 0.2;
      const damp = 1 - Math.exp(-delta * 4.5);
      stackRef.current.rotation.y += (targetRotY - stackRef.current.rotation.y) * damp;
      stackRef.current.rotation.x += (targetRotX - stackRef.current.rotation.x) * damp;
    }

    if (plateTopRef.current && plateBotRef.current && !reducedMotion) {
      const layerGap = 0.31 + Math.sin(t * 1.15) * 0.025 + ripplePulse * 0.04;
      plateTopRef.current.position.y = layerGap;
      plateBotRef.current.position.y = -layerGap;
    }

    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.y = -t * 0.28;
      coreRef.current.rotation.x = t * 0.18;
      const s = 1 + Math.sin(t * 1.8) * 0.04 + ripplePulse * 0.12;
      coreRef.current.scale.setScalar(s);
    }

    plateFresnelMat.uniforms.uTime.value = t;
    plateFresnelMat.uniforms.uOpacity.value = heroVisibility;
    plateFresnelMat.uniforms.uPulse.value = ripplePulse;

    glowHaloMat.uniforms.uOpacity.value = heroVisibility;
    glowHaloMat.uniforms.uPulse.value = ripplePulse;
  });

  return (
    <group ref={rootRef} position={[isMobile ? 0 : 2.12, isMobile ? -1.12 : 0.02, 0.15]}>
      {/* Clean Studio Rim Lighting for sharp crystal edges */}
      <directionalLight position={[-3, 4, 5]} intensity={1.9} color="#F5F3FF" />
      <pointLight position={[2.4, 2.2, 3.0]} intensity={2.8} color="#C4B5FD" distance={9} />
      <pointLight position={[-2.2, -1.8, 2.4]} intensity={2.0} color="#8B5CF6" distance={8} />

      {/* Soft violet inner aura strictly behind centerpiece (smooth radial falloff) */}
      <mesh position={[0, 0, -0.55]} scale={[3.4, 3.4, 1]} material={glowHaloMat}>
        <planeGeometry args={[1, 1]} />
      </mesh>

      {/* Ultra-faint hairline halo strictly behind centerpiece, well clear of all cards */}
      <mesh position={[0, 0, -0.45]} rotation={[0.18, -0.22, 0]}>
        <torusGeometry args={[0.88, 0.0035, 8, 96]} />
        <meshBasicMaterial color="#A78BFA" transparent opacity={0.075} />
      </mesh>

      <group ref={stackRef}>
        {/* Top Stacked ACS Layer Plate — crisp smoked crystal glass */}
        <group ref={plateTopRef} position={[0, 0.31, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh geometry={hexGeo}>
            <meshPhysicalMaterial
              color="#1E1438"
              transparent
              opacity={0.38}
              roughness={0.05}
              metalness={0.22}
              clearcoat={1}
              clearcoatRoughness={0.03}
              reflectivity={1}
              envMapIntensity={2.8}
              depthWrite={false}
            />
            <Edges threshold={35} color="#DDD6FE" transparent opacity={0.44} />
          </mesh>
          <mesh geometry={hexGeo} material={plateFresnelMat} />
        </group>

        {/* Middle Stacked ACS Layer Plate — slightly brighter hero bevel */}
        <group ref={plateMidRef} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, Math.PI / 12]}>
          <mesh geometry={hexGeo}>
            <meshPhysicalMaterial
              color="#251946"
              transparent
              opacity={0.44}
              roughness={0.04}
              metalness={0.24}
              clearcoat={1}
              clearcoatRoughness={0.025}
              reflectivity={1}
              envMapIntensity={3.1}
              depthWrite={false}
            />
            <Edges threshold={35} color="#F5F3FF" transparent opacity={0.58} />
          </mesh>
          <mesh geometry={hexGeo} material={plateFresnelMat} />
        </group>

        {/* Bottom Stacked ACS Layer Plate */}
        <group ref={plateBotRef} position={[0, -0.31, 0]} rotation={[Math.PI / 2, 0, -Math.PI / 12]}>
          <mesh geometry={hexGeo}>
            <meshPhysicalMaterial
              color="#1A1132"
              transparent
              opacity={0.36}
              roughness={0.05}
              metalness={0.22}
              clearcoat={1}
              clearcoatRoughness={0.03}
              reflectivity={1}
              envMapIntensity={2.6}
              depthWrite={false}
            />
            <Edges threshold={35} color="#C4B5FD" transparent opacity={0.38} />
          </mesh>
          <mesh geometry={hexGeo} material={plateFresnelMat} />
        </group>

        {/* Soft Violet Translucent Crystal Core + One Tiny Gold Heart Accent */}
        <mesh ref={coreRef} renderOrder={2}>
          <octahedronGeometry args={[0.27, 0]} />
          <meshPhysicalMaterial
            color="#C4B5FD"
            emissive="#6D28D9"
            emissiveIntensity={0.85}
            transparent
            opacity={0.45}
            roughness={0.08}
            metalness={0.18}
            clearcoat={1}
            depthWrite={false}
          />
          <Edges threshold={15} color="#F5F3FF" transparent opacity={0.58} />
        </mesh>

        {/* Single tiny gold accent spark gleaming inside the crystal heart */}
        <mesh position={[0, 0, 0]} renderOrder={1}>
          <octahedronGeometry args={[0.075, 0]} />
          <meshBasicMaterial color="#FFD54A" />
        </mesh>
      </group>
    </group>
  );
};
