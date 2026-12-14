'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Activity,
  Brain,
  HeartPulse,
  Bone,
  Layers,
  RotateCw,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';

export type AnatomicalSystem = 'all' | 'cardiac' | 'neuro' | 'spine';

interface ClinicalHuman3DProps {
  patientName?: string;
  disease?: string;
  hospitalName?: string;
  trustScore?: number;
  isVerified?: boolean;
}

const SYSTEM_TABS: { id: AnatomicalSystem; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'all', label: 'All Systems', icon: Layers },
  { id: 'cardiac', label: 'Cardiac', icon: HeartPulse },
  { id: 'neuro', label: 'Neuro', icon: Brain },
  { id: 'spine', label: 'Spine', icon: Bone },
];

const BODY_VERTEX_SHADER = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = viewMatrix * worldPosition;
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const BODY_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uScanY;
  uniform vec3 uPrimaryColor;
  uniform vec3 uHighlightColor;
  uniform float uOpacity;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewDir);

    // Fresnel rim lighting for volumetric clinical depth
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);

    // Subtle anatomical contour lines
    float contour = sin(vWorldPos.y * 42.0) * 0.5 + 0.5;
    contour = smoothstep(0.86, 0.98, contour) * 0.14;

    // Smooth vertical MRI/CT scan plane
    float scanDist = abs(vWorldPos.y - uScanY);
    float scanBand = exp(-scanDist * 14.0) * 0.75;

    vec3 color = mix(uPrimaryColor, uHighlightColor, clamp(fresnel + scanBand, 0.0, 1.0));
    float alpha = clamp(uOpacity * (0.14 + fresnel * 0.78 + contour + scanBand * 0.65), 0.0, 0.92);

    gl_FragColor = vec4(color, alpha);
  }
`;

function createLimb(
  rTop: number,
  rBottom: number,
  length: number,
  material: THREE.Material
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, length, 20, 8, false);
  return new THREE.Mesh(geo, material);
}

export default function ClinicalHuman3D({
  patientName = 'Active Patient Twin',
  disease = 'Multi-System Clinical Scan',
  hospitalName = 'Partner Medical Center',
  trustScore = 94,
  isVerified = true,
}: ClinicalHuman3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeSystem, setActiveSystem] = useState<AnatomicalSystem>('all');
  const [autoRotate, setAutoRotate] = useState(true);
  const [webglError, setWebglError] = useState(false);

  const activeSystemRef = useRef<AnatomicalSystem>(activeSystem);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const resetTriggerRef = useRef<number>(0);

  useEffect(() => {
    activeSystemRef.current = activeSystem;
  }, [activeSystem]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      const errTimer = setTimeout(() => setWebglError(true), 0);
      return () => clearTimeout(errTimer);
    }

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.25, 4.35);
    camera.lookAt(0, 0.05, 0);

    // Studio 3-point lighting for realistic anatomical depth
    const ambientLight = new THREE.AmbientLight(0xf8fafc, 0.9);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x0d9488, 1.2);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x059669, 0.8, 10);
    fillLight.position.set(0, -1.5, 2.5);
    scene.add(fillLight);

    // Master Turntable Group
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const humanGroup = new THREE.Group();
    humanGroup.position.y = -0.08;
    rootGroup.add(humanGroup);

    // Shared Translucent Fresnel Body Material
    const bodyShaderMat = new THREE.ShaderMaterial({
      vertexShader: BODY_VERTEX_SHADER,
      fragmentShader: BODY_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uScanY: { value: 0 },
        uPrimaryColor: { value: new THREE.Color('#0F766E') },
        uHighlightColor: { value: new THREE.Color('#14B8A6') },
        uOpacity: { value: 0.9 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const wireframeMat = new THREE.MeshBasicMaterial({
      color: 0x0f766e,
      wireframe: true,
      transparent: true,
      opacity: 0.045,
    });

    // 1. Sculpted Torso (LatheGeometry with anatomical chest/waist/pelvis profile)
    const torsoProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.01, -0.34),
      new THREE.Vector2(0.18, -0.32),
      new THREE.Vector2(0.24, -0.22), // Pelvis
      new THREE.Vector2(0.20, -0.04), // Waist taper
      new THREE.Vector2(0.25, 0.16),  // Lower ribcage
      new THREE.Vector2(0.29, 0.36),  // Broad chest/pectorals
      new THREE.Vector2(0.24, 0.49),  // Shoulders slope
      new THREE.Vector2(0.095, 0.54), // Neck base
      new THREE.Vector2(0.082, 0.67), // Upper neck
      new THREE.Vector2(0.01, 0.69),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoProfile, 36);
    torsoGeo.scale(1.0, 1.0, 0.64); // Realistic anterior-posterior chest depth
    const torsoMesh = new THREE.Mesh(torsoGeo, bodyShaderMat);
    const torsoWire = new THREE.Mesh(torsoGeo, wireframeMat);
    humanGroup.add(torsoMesh, torsoWire);

    // 2. Sculpted Head & Cranium
    const headGeo = new THREE.SphereGeometry(0.165, 32, 24);
    headGeo.scale(0.84, 1.08, 0.94);
    const headMesh = new THREE.Mesh(headGeo, bodyShaderMat);
    headMesh.position.set(0, 0.85, 0.01);
    const headWire = new THREE.Mesh(headGeo, wireframeMat);
    headWire.position.copy(headMesh.position);
    humanGroup.add(headMesh, headWire);

    // 3. Articulated Shoulders, Arms & Hands
    [-1, 1].forEach((side) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 16), bodyShaderMat);
      shoulder.position.set(side * 0.31, 0.42, 0);
      humanGroup.add(shoulder);

      const upperArm = createLimb(0.072, 0.056, 0.42, bodyShaderMat);
      upperArm.position.set(side * 0.35, 0.21, 0);
      upperArm.rotation.z = side * 0.14;
      humanGroup.add(upperArm);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), bodyShaderMat);
      elbow.position.set(side * 0.38, 0.01, 0.01);
      humanGroup.add(elbow);

      const forearm = createLimb(0.054, 0.038, 0.38, bodyShaderMat);
      forearm.position.set(side * 0.41, -0.18, 0.04);
      forearm.rotation.z = side * 0.1;
      forearm.rotation.x = -0.14;
      humanGroup.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), bodyShaderMat);
      hand.scale.set(0.75, 1.35, 0.55);
      hand.position.set(side * 0.43, -0.39, 0.07);
      humanGroup.add(hand);
    });

    // 4. Articulated Legs & Feet
    [-1, 1].forEach((side) => {
      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 16), bodyShaderMat);
      hip.position.set(side * 0.135, -0.30, 0);
      humanGroup.add(hip);

      const thigh = createLimb(0.105, 0.072, 0.52, bodyShaderMat);
      thigh.position.set(side * 0.145, -0.56, 0);
      thigh.rotation.z = -side * 0.035;
      humanGroup.add(thigh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), bodyShaderMat);
      knee.position.set(side * 0.155, -0.82, 0.01);
      humanGroup.add(knee);

      const calf = createLimb(0.07, 0.046, 0.52, bodyShaderMat);
      calf.position.set(side * 0.155, -1.08, -0.01);
      humanGroup.add(calf);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.19), bodyShaderMat);
      foot.position.set(side * 0.155, -1.35, 0.05);
      humanGroup.add(foot);
    });

    // -------------------------------------------------------
    // Internal Anatomical Systems
    // -------------------------------------------------------

    // A. Cardiovascular System (Beating Heart + Arterial Paths)
    const cardiacGroup = new THREE.Group();
    humanGroup.add(cardiacGroup);

    const heartMat = new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x9f1239,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.1,
      transparent: true,
      opacity: 0.92,
    });
    const heartGeo = new THREE.SphereGeometry(0.078, 24, 20);
    heartGeo.scale(0.88, 1.15, 0.85);
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(0.045, 0.25, 0.05); // Anatomically left-offset
    heartMesh.rotation.z = 0.25;
    cardiacGroup.add(heartMesh);

    const arteryMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.55,
    });

    const aortaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.28, 0.04),
      new THREE.Vector3(0.01, 0.39, 0.02),
      new THREE.Vector3(0.0, 0.22, -0.02),
      new THREE.Vector3(0.0, -0.24, 0.0),
    ]);
    const aortaMesh = new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 28, 0.014, 10, false), arteryMat);
    cardiacGroup.add(aortaMesh);

    [-1, 1].forEach((side) => {
      const femoralCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.24, 0),
        new THREE.Vector3(side * 0.12, -0.35, 0.01),
        new THREE.Vector3(side * 0.15, -0.82, 0.01),
        new THREE.Vector3(side * 0.155, -1.28, 0.0),
      ]);
      cardiacGroup.add(
        new THREE.Mesh(new THREE.TubeGeometry(femoralCurve, 24, 0.008, 8, false), arteryMat)
      );
    });

    // B. Respiratory Lungs (Gentle Breathing Cycle)
    const lungMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d9488,
      emissive: 0x0f766e,
      emissiveIntensity: 0.3,
      roughness: 0.4,
      transparent: true,
      opacity: 0.35,
    });
    const lungs: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const lungGeo = new THREE.SphereGeometry(0.11, 20, 16);
      lungGeo.scale(0.82, 1.45, 0.72);
      const lung = new THREE.Mesh(lungGeo, lungMat);
      lung.position.set(side * 0.115, 0.25, 0.01);
      lung.rotation.z = -side * 0.12;
      humanGroup.add(lung);
      lungs.push(lung);
    });

    // C. Neurological System (Cerebral Cortex + Brainstem)
    const neuroGroup = new THREE.Group();
    humanGroup.add(neuroGroup);

    const brainMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      transparent: true,
      opacity: 0.88,
    });
    [-1, 1].forEach((side) => {
      const lobeGeo = new THREE.SphereGeometry(0.088, 22, 18);
      lobeGeo.scale(0.68, 0.92, 1.08);
      const lobe = new THREE.Mesh(lobeGeo, brainMat);
      lobe.position.set(side * 0.042, 0.87, 0.01);
      neuroGroup.add(lobe);
    });

    // D. Orthopedic Spine (20 Articulated Vertebrae along S-Curve)
    const spineGroup = new THREE.Group();
    humanGroup.add(spineGroup);

    const spineMat = new THREE.MeshPhysicalMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.5,
      roughness: 0.35,
      transparent: true,
      opacity: 0.9,
    });
    const vertebraGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.024, 14);
    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const y = -0.22 + t * 0.88;
      const z = Math.sin(t * Math.PI * 1.6) * 0.028 - 0.045;
      const disc = new THREE.Mesh(vertebraGeo, spineMat);
      disc.position.set(0, y, z);
      spineGroup.add(disc);
    }

    // -------------------------------------------------------
    // Precision Orbital Pedestal & Scan Ring
    // -------------------------------------------------------
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.y = -1.42;
    scene.add(pedestalGroup);

    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.785, 64),
      new THREE.MeshBasicMaterial({ color: 0x0f766e, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    outerRing.rotation.x = -Math.PI / 2;
    pedestalGroup.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.54, 0.555, 48),
      new THREE.MeshBasicMaterial({ color: 0x059669, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    pedestalGroup.add(innerRing);

    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.004, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x14b8a6, transparent: true, opacity: 0.55 })
    );
    scanRing.rotation.x = Math.PI / 2;
    humanGroup.add(scanRing);

    // -------------------------------------------------------
    // Pointer Drag Orbit + Smooth Inertia
    // -------------------------------------------------------
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = 0.25;
    let targetRotX = 0.04;
    let currentRotY = 0.25;
    let currentRotX = 0.04;
    let lastResetVal = resetTriggerRef.current;

    const canvas = renderer.domElement;
    canvas.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotY += dx * 0.01;
      targetRotX = Math.max(-0.35, Math.min(0.35, targetRotX + dy * 0.005));
    };

    const onPointerUp = () => {
      isDragging = false;
      canvas.style.cursor = 'grab';
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // Animation Loop
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (resetTriggerRef.current !== lastResetVal) {
        lastResetVal = resetTriggerRef.current;
        targetRotY = 0.25;
        targetRotX = 0.04;
      }

      if (!isDragging && autoRotateRef.current) {
        targetRotY += 0.0055;
      }

      currentRotY += (targetRotY - currentRotY) * 0.08;
      currentRotX += (targetRotX - currentRotX) * 0.08;
      rootGroup.rotation.y = currentRotY;
      rootGroup.rotation.x = currentRotX;

      // Subtle floating & scan plane oscillation
      const scanY = Math.sin(t * 0.9) * 1.1 - 0.15;
      bodyShaderMat.uniforms.uTime.value = t;
      bodyShaderMat.uniforms.uScanY.value = scanY;
      scanRing.position.y = scanY + 0.08;

      // Realistic 72 BPM double-beat cardiac pulse
      const beatCycle = (t * 1.2) % 1;
      const pulse1 = Math.exp(-Math.pow((beatCycle - 0.15) * 14, 2));
      const pulse2 = Math.exp(-Math.pow((beatCycle - 0.32) * 16, 2)) * 0.65;
      const heartScale = 1 + (pulse1 + pulse2) * 0.14;
      heartMesh.scale.set(0.88 * heartScale, 1.15 * heartScale, 0.85 * heartScale);

      // Smooth 4-second respiratory breathing cycle
      const breath = 1 + Math.sin(t * 1.55) * 0.045;
      lungs.forEach((lung) => {
        lung.scale.set(0.82 * breath, 1.45, 0.72 * breath);
      });

      // Layer highlight transitions
      const sys = activeSystemRef.current;
      heartMat.opacity = sys === 'all' || sys === 'cardiac' ? 0.95 : 0.15;
      arteryMat.opacity = sys === 'all' || sys === 'cardiac' ? 0.6 : 0.08;
      brainMat.opacity = sys === 'all' || sys === 'neuro' ? 0.92 : 0.15;
      spineMat.opacity = sys === 'all' || sys === 'spine' ? 0.92 : 0.15;
      lungMat.opacity = sys === 'all' ? 0.35 : 0.12;

      pedestalGroup.rotation.y = -t * 0.15;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    };
  }, []);

  return (
    <div className="surface-card rounded-2xl overflow-hidden">
      {/* Header Bar */}
      <div className="px-6 py-4 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center text-[#0F766E]">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[#111827]">
                3D Clinical Digital Twin
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-[10px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                Interactive WebGL
              </span>
            </div>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Drag to inspect 360° anatomical telemetry for <span className="font-medium text-[#111827]">{patientName}</span>
            </p>
          </div>
        </div>

        {/* Anatomical System Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F3F1EC] p-1 rounded-xl border border-[#E5E7EB]">
          {SYSTEM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSystem === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSystem(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#111827] shadow-2xs border border-[#E5E7EB]/80'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#0F766E]' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 3D Stage + Clinical Telemetry Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* 3D Canvas Viewport */}
        <div className="lg:col-span-7 relative bg-[#FAF9F6] bg-grid-clinical min-h-[380px] sm:min-h-[420px] flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#E5E7EB]">
          {webglError ? (
            <div className="p-6 text-center text-xs text-[#6B7280]">
              WebGL 3D context unavailable in this browser environment.
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-[380px] sm:h-[420px]" />
          )}

          {/* Subtle Top-Left Coordinate Pill */}
          <div className="absolute top-3.5 left-3.5 pointer-events-none bg-white/90 backdrop-blur-xs border border-[#E5E7EB] rounded-lg px-2.5 py-1 text-[10px] font-mono text-[#6B7280]">
            MODE: {activeSystem.toUpperCase()} · 72 BPM
          </div>

          {/* Bottom-Right Viewport Controls */}
          <div className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoRotate((prev) => !prev)}
              className="bg-white/95 hover:bg-white border border-[#E5E7EB] text-[#111827] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            >
              {autoRotate ? <Pause className="w-3 h-3 text-[#0F766E]" /> : <Play className="w-3 h-3 text-[#0F766E]" />}
              <span>{autoRotate ? 'Pause' : 'Rotate'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetTriggerRef.current += 1;
              }}
              aria-label="Reset 3D camera angle"
              className="bg-white/95 hover:bg-white border border-[#E5E7EB] text-[#6B7280] hover:text-[#111827] p-1.5 rounded-lg shadow-2xs cursor-pointer transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Clinical Readout Sidebar */}
        <div className="lg:col-span-5 p-6 bg-white flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7280] block">
                Active Case Telemetry
              </span>
              <h3 className="text-base font-bold text-[#111827] mt-1">{patientName}</h3>
              <p className="text-xs text-[#0F766E] font-medium mt-0.5">{disease}</p>
              <p className="text-xs text-[#6B7280] mt-0.5">{hospitalName}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-xl p-3">
                <span className="text-[10px] font-mono text-[#6B7280] uppercase block">Cardiac Pulse</span>
                <span className="text-lg font-bold text-[#111827] tabular-nums mt-0.5 block">72 BPM</span>
                <span className="text-[10px] text-[#059669] font-medium">Sinus rhythm</span>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-xl p-3">
                <span className="text-[10px] font-mono text-[#6B7280] uppercase block">SpO₂ Saturation</span>
                <span className="text-lg font-bold text-[#111827] tabular-nums mt-0.5 block">98%</span>
                <span className="text-[10px] text-[#059669] font-medium">Respiratory normal</span>
              </div>
            </div>

            <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#6B7280] font-medium">AI Clinical Trust Index</span>
                <span className="font-bold text-[#111827] tabular-nums">{trustScore}%</span>
              </div>
              <div className="w-full bg-[#E5E7EB] h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#0F766E] h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, trustScore))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1">
                <span className="text-[#6B7280]">Verification Status</span>
                <span className={`inline-flex items-center gap-1 font-semibold ${isVerified ? 'text-[#059669]' : 'text-amber-700'}`}>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isVerified ? 'Hospital Verified' : 'Pending Audit'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] text-[11px] text-[#6B7280] leading-relaxed">
            Interactive 3D anatomical model renders cardiovascular pulse, respiratory expansion, neurological cortex, and 20-disc spinal alignment in real time.
          </div>
        </div>
      </div>
    </div>
  );
}
