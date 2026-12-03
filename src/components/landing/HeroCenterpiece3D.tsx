import React, { useEffect, useMemo, useRef } from 'react';
import { MeshTransmissionMaterial } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const FRESNEL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRESNEL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;

  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float ndotv = abs(dot(normalize(vViewDir), normalize(vNormal)));
    float fresnel = pow(1.0 - ndotv, 2.5);

    vec3 violet = vec3(0.65, 0.54, 0.98);
    vec3 cyan = vec3(0.18, 0.85, 0.96);
    vec3 gold = vec3(1.0, 0.835, 0.29);

    float mixWave = 0.5 + 0.5 * sin(uTime * 1.4 + vNormal.y * 2.5);
    vec3 rimCol = mix(violet, cyan, mixWave * 0.72);
    rimCol = mix(rimCol, gold, clamp(0.16 + uPulse * 0.55, 0.0, 0.72));

    float alpha = fresnel * (0.62 + uPulse * 0.45) * uOpacity;
    gl_FragColor = vec4(rimCol * (1.15 + uPulse * 0.6), clamp(alpha, 0.0, 0.9));
  }
`;

function createRoundedHexPlateGeometry(radius: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const sides = 6;
  const cornerRadius = 0.14;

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
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

interface HeroCenterpiece3DProps {
  isMobile: boolean;
  highQualityFx: boolean;
  reducedMotion: boolean;
  introRef: React.MutableRefObject<number>;
  orderRef: React.MutableRefObject<number>;
  mouseRef: React.MutableRefObject<{ x: number; y: number }>;
  rippleStateRef: React.MutableRefObject<{ x: number; y: number; age: number }>;
  timeRef: React.MutableRefObject<number>;
}

export const HeroCenterpiece3D: React.FC<HeroCenterpiece3DProps> = ({
  isMobile,
  highQualityFx,
  reducedMotion,
  introRef,
  orderRef,
  mouseRef,
  rippleStateRef,
  timeRef,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const stackRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const plateTopRef = useRef<THREE.Mesh>(null);
  const plateBotRef = useRef<THREE.Mesh>(null);

  const hexGeo = useMemo(() => createRoundedHexPlateGeometry(0.84, 0.068), []);

  const fresnelMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FRESNEL_VERTEX_SHADER,
        fragmentShader: FRESNEL_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uPulse: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      }),
    []
  );

  useEffect(() => {
    return () => {
      hexGeo.dispose();
      fresnelMaterial.dispose();
    };
  }, [hexGeo, fresnelMaterial]);

  useFrame((_, rawDelta) => {
    const root = rootRef.current;
    if (!root) return;

    const delta = Math.min(rawDelta, 0.05);
    const t = timeRef.current;
    const order = orderRef.current;
    const intro = introRef.current;

    // Smoothly fade out as user scrolls out of Hero into The Shift
    const heroVisibility = Math.max(0, 1 - order * 2.15) * intro;
    root.visible = heroVisibility > 0.015;
    if (!root.visible) return;

    const baseScale = isMobile ? 0.66 : 0.94;
    const introEase = 0.8 + 0.2 * (1 - Math.pow(1 - intro, 3));
    const finalScale = baseScale * introEase * Math.max(0.01, 1 - order * 1.15);
    root.scale.setScalar(finalScale);

    const baseX = isMobile ? 0.0 : 2.38;
    const baseY = isMobile ? -1.18 : 0.04;
    const floatY = reducedMotion ? 0 : Math.sin(t * 1.1) * 0.09;
    root.position.set(baseX, baseY + floatY, 0.35);

    const rippleAge = rippleStateRef.current.age;
    const ripplePulse = rippleAge < 1.6 ? Math.exp(-rippleAge * 2.6) : 0;

    if (stackRef.current) {
      const targetRotY = -0.35 + (reducedMotion ? 0 : t * 0.22) + mouseRef.current.x * 0.35;
      const targetRotX = 0.28 + (reducedMotion ? 0 : Math.sin(t * 0.7) * 0.06) - mouseRef.current.y * 0.24;
      const damp = 1 - Math.exp(-delta * 5.0);
      stackRef.current.rotation.y += (targetRotY - stackRef.current.rotation.y) * damp;
      stackRef.current.rotation.x += (targetRotX - stackRef.current.rotation.x) * damp;
    }

    if (plateTopRef.current && plateBotRef.current && !reducedMotion) {
      const breathe = 0.33 + Math.sin(t * 1.35) * 0.035 + ripplePulse * 0.06;
      plateTopRef.current.position.y = breathe;
      plateBotRef.current.position.y = -breathe;
    }

    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.y = -t * 0.45;
      coreRef.current.rotation.x = t * 0.32;
      const coreScale = 1 + Math.sin(t * 2.2) * 0.05 + ripplePulse * 0.16;
      coreRef.current.scale.setScalar(coreScale);
    }

    if (ringARef.current && !reducedMotion) {
      ringARef.current.rotation.z = t * 0.28;
      ringARef.current.rotation.x = 1.18 + Math.sin(t * 0.6) * 0.08;
    }

    if (ringBRef.current && !reducedMotion) {
      ringBRef.current.rotation.z = -t * 0.22;
      ringBRef.current.rotation.y = 0.78 + Math.cos(t * 0.5) * 0.08;
    }

    fresnelMaterial.uniforms.uTime.value = t;
    fresnelMaterial.uniforms.uOpacity.value = heroVisibility;
    fresnelMaterial.uniforms.uPulse.value = ripplePulse;
  });

  const useTransmission = !isMobile && highQualityFx;

  return (
    <group ref={rootRef} position={[isMobile ? 0 : 2.38, isMobile ? -1.18 : 0.04, 0.35]}>
      {/* Soft Point Lights illuminating the glass stack */}
      <pointLight position={[2.2, 2.0, 2.5]} intensity={2.2} color="#A78BFA" distance={8} />
      <pointLight position={[-2.0, -1.6, 2.0]} intensity={1.6} color="#22D3EE" distance={7} />
      <pointLight position={[0.4, 1.5, -1.5]} intensity={1.2} color="#FFD54A" distance={6} />

      <group ref={stackRef}>
        {/* Top Stacked ACS Layer Plate (lightweight clearcoat glass) */}
        <mesh
          ref={plateTopRef}
          geometry={hexGeo}
          position={[0, 0.33, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <meshPhysicalMaterial
            color="#c4b5fd"
            transparent
            opacity={0.34}
            roughness={0.07}
            metalness={0.14}
            clearcoat={1}
            clearcoatRoughness={0.06}
            ior={1.45}
            reflectivity={0.9}
            envMapIntensity={1.75}
          />
        </mesh>

        {/* Middle Stacked ACS Layer Plate (single real-time refractive transmission pass) */}
        <mesh
          geometry={hexGeo}
          position={[0, 0, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 12]}
        >
          {useTransmission ? (
            <MeshTransmissionMaterial
              transmission={0.9}
              thickness={0.42}
              roughness={0.07}
              ior={1.45}
              chromaticAberration={0.04}
              anisotropy={0.14}
              samples={3}
              resolution={256}
              color="#ddd6fe"
              attenuationColor="#8B5CF6"
              attenuationDistance={1.6}
            />
          ) : (
            <meshPhysicalMaterial
              color="#ddd6fe"
              transparent
              opacity={0.4}
              roughness={0.08}
              metalness={0.16}
              clearcoat={1}
              clearcoatRoughness={0.08}
              envMapIntensity={1.65}
            />
          )}
        </mesh>

        {/* Bottom Stacked ACS Layer Plate (lightweight clearcoat glass) */}
        <mesh
          ref={plateBotRef}
          geometry={hexGeo}
          position={[0, -0.33, 0]}
          rotation={[Math.PI / 2, 0, -Math.PI / 12]}
        >
          <meshPhysicalMaterial
            color="#a5f3fc"
            transparent
            opacity={0.3}
            roughness={0.08}
            metalness={0.14}
            clearcoat={1}
            clearcoatRoughness={0.06}
            ior={1.45}
            reflectivity={0.9}
            envMapIntensity={1.65}
          />
        </mesh>

        {/* Inner Luminous Crystal Core + Fresnel Rim Shell */}
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial
            color="#A78BFA"
            emissive="#6D28D9"
            emissiveIntensity={1.35}
            roughness={0.18}
            metalness={0.35}
          />
        </mesh>

        <mesh material={fresnelMaterial}>
          <icosahedronGeometry args={[0.52, 2]} />
        </mesh>

        {/* Orbital Ring A (Violet-Cyan Telemetry) */}
        <mesh ref={ringARef} rotation={[1.18, 0.32, 0]}>
          <torusGeometry args={[1.32, 0.01, 12, 96]} />
          <meshBasicMaterial color="#67E8F9" transparent opacity={0.48} />
        </mesh>

        {/* Orbital Ring B (Subtle Gold Accent + Orbiting Node) */}
        <mesh ref={ringBRef} rotation={[0.52, 0.78, 0.4]}>
          <torusGeometry args={[1.56, 0.0085, 12, 96]} />
          <meshBasicMaterial color="#FFD54A" transparent opacity={0.42} />
          <mesh position={[1.56, 0, 0]}>
            <sphereGeometry args={[0.045, 12, 12]} />
            <meshBasicMaterial color="#FFD54A" />
          </mesh>
          <mesh position={[-1.56, 0, 0]}>
            <sphereGeometry args={[0.036, 12, 12]} />
            <meshBasicMaterial color="#22D3EE" />
          </mesh>
        </mesh>
      </group>
    </group>
  );
};
