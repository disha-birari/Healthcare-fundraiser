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

    // Volumetric Fresnel rim lighting
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.0);

    // Subtle anatomical horizontal contour lines
    float contour = sin(vWorldPos.y * 54.0) * 0.5 + 0.5;
    contour = smoothstep(0.88, 0.99, contour) * 0.14;

    // Holographic biometric surface node matrix (subtle glowing points)
    float gridX = sin(vWorldPos.x * 48.0);
    float gridY = sin(vWorldPos.y * 48.0);
    float gridZ = sin(vWorldPos.z * 48.0);
    float nodeDot = smoothstep(0.92, 0.995, gridX * gridY * gridZ) * 0.55;

    // Smooth vertical scan band
    float scanDist = abs(vWorldPos.y - uScanY);
    float scanBand = exp(-scanDist * 14.0) * 0.65;

    vec3 color = mix(uPrimaryColor, uHighlightColor, clamp(fresnel * 0.85 + scanBand + nodeDot, 0.0, 1.0));
    float alpha = clamp(uOpacity * (0.18 + fresnel * 0.78 + contour + nodeDot * 0.45 + scanBand * 0.5), 0.0, 0.95);

    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * Builds an anatomically sculpted human torso (pelvis -> waist -> ribcage -> pectorals -> shoulders -> neck)
 * with anterior/posterior asymmetry (pectorals, sternum, scapulae, spinal groove).
 */
function createSculptedTorsoGeometry(): THREE.BufferGeometry {
  const vSegs = 52;
  const rSegs = 48;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= vSegs; iy++) {
    const v = iy / vSegs; // 0 = pelvis bottom (-0.36), 1 = upper neck (0.68)
    const y = -0.36 + v * 1.04;

    // Base anatomical width (rx) and depth (rz) along height
    let rx = 0.18;
    let rz = 0.12;
    let zOffset = 0;

    if (v < 0.16) {
      // Pelvis / hips
      const t = v / 0.16;
      rx = 0.08 + Math.sin(t * Math.PI * 0.5) * 0.145;
      rz = 0.07 + Math.sin(t * Math.PI * 0.5) * 0.075;
    } else if (v < 0.36) {
      // Waist taper
      const t = (v - 0.16) / 0.2;
      rx = 0.225 - Math.sin(t * Math.PI) * 0.038;
      rz = 0.145 - Math.sin(t * Math.PI) * 0.022;
      zOffset = Math.sin(t * Math.PI) * 0.012;
    } else if (v < 0.72) {
      // Ribcage & chest expansion
      const t = (v - 0.36) / 0.36;
      rx = 0.205 + Math.sin(t * Math.PI * 0.65) * 0.082;
      rz = 0.132 + Math.sin(t * Math.PI * 0.7) * 0.046;
      zOffset = t * 0.016;
    } else if (v < 0.85) {
      // Trapezius / shoulder slope to neck base
      const t = (v - 0.72) / 0.13;
      const smooth = t * t * (3 - 2 * t);
      rx = 0.285 * (1 - smooth) + 0.078 * smooth;
      rz = 0.168 * (1 - smooth) + 0.074 * smooth;
      zOffset = 0.016 * (1 - smooth);
    } else {
      // Neck column
      const t = (v - 0.85) / 0.15;
      rx = 0.078 - t * 0.01;
      rz = 0.074 - t * 0.008;
      zOffset = t * 0.012;
    }

    for (let ir = 0; ir <= rSegs; ir++) {
      const theta = (ir / rSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const localRx = rx;
      let localRz = rz;

      // Pectoral & sternum definition (anterior chest, sinT > 0)
      if (v > 0.48 && v < 0.74 && sinT > 0) {
        const chestBand = Math.sin(((v - 0.48) / 0.26) * Math.PI);
        const pecLobes = Math.pow(Math.abs(cosT), 0.7) * sinT;
        localRz += chestBand * pecLobes * 0.024;
        // Subtle sternum groove
        if (Math.abs(cosT) < 0.25) {
          localRz -= chestBand * (1 - Math.abs(cosT) / 0.25) * 0.012;
        }
      }

      // Spinal groove & scapulae (posterior, sinT < 0)
      if (v > 0.18 && v < 0.76 && sinT < 0) {
        const backBand = Math.sin(((v - 0.18) / 0.58) * Math.PI);
        if (Math.abs(cosT) < 0.22) {
          localRz -= backBand * (1 - Math.abs(cosT) / 0.22) * 0.018;
        } else if (v > 0.50 && v < 0.72) {
          localRz += Math.abs(sinT) * 0.014;
        }
      }

      const x = cosT * localRx;
      const z = sinT * localRz + zOffset;
      positions.push(x, y, z);
    }
  }

  for (let iy = 0; iy < vSegs; iy++) {
    for (let ir = 0; ir < rSegs; ir++) {
      const a = iy * (rSegs + 1) + ir;
      const b = a + rSegs + 1;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c);
      indices.push(c, b, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted, vertex-deformed human cranium with brow ridge, cheekbones,
 * orbital recesses, nasal bridge, and tapered jawline/chin.
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.145, 48, 36);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Cranial elongation
    x *= 0.82;
    y *= 1.16;
    z *= 0.96;

    // Narrower jawline & chin taper below midline
    if (y < -0.02) {
      const jawT = Math.min(1, (-0.02 - y) / 0.14);
      x *= 1 - jawT * 0.42;
      if (z > 0) {
        z *= 1 - jawT * 0.12;
      } else {
        // Taper back of jaw into neck
        z *= 1 - jawT * 0.45;
      }
    }

    // Occipital fullness at back of skull
    if (z < -0.03 && y > -0.02) {
      z -= 0.018 * Math.exp(-Math.pow((y - 0.02) * 8, 2));
    }

    // Brow ridge & subtle orbital sockets (front face)
    if (z > 0.05) {
      if (y > 0.025 && y < 0.065) {
        z += 0.014 * Math.exp(-Math.pow((y - 0.042) * 35, 2));
      }
      // Eye sockets
      if (y > -0.005 && y < 0.032 && Math.abs(x) > 0.02 && Math.abs(x) < 0.065) {
        z -= 0.013;
      }
      // Nasal bridge
      if (y > -0.04 && y < 0.03 && Math.abs(x) < 0.018) {
        const noseCurve = 1 - Math.abs(x) / 0.018;
        const noseH = Math.max(0, 1 - Math.abs(y + 0.008) / 0.038);
        z += 0.022 * noseCurve * noseH;
      }
      // Chin prominence
      if (y < -0.095 && Math.abs(x) < 0.035) {
        z += 0.014 * (1 - Math.abs(x) / 0.035);
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Lofts a smooth, muscular variable-radius limb along a 3D spline curve
 * (eliminating ball-joint seams).
 */
function createContouredLimb(
  curve: THREE.CatmullRomCurve3,
  radiusFn: (t: number, angle: number) => number,
  segments = 40,
  radialSegments = 20
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const r = radiusFn(t, angle);
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);

      const vx = pt.x + r * (cos * N.x + sin * B.x);
      const vy = pt.y + r * (cos * N.y + sin * B.y);
      const vz = pt.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c);
      indices.push(c, b, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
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
    camera.position.set(0, 0.22, 4.45);
    camera.lookAt(0, 0.02, 0);

    // Studio 3-point holographic lighting
    const ambientLight = new THREE.AmbientLight(0xbae6fd, 0.9);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.6);
    keyLight.position.set(3, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.5);
    rimLight.position.set(-4, 2, -3);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x0ea5e9, 1.1, 10);
    fillLight.position.set(0, -1.5, 2.5);
    scene.add(fillLight);

    // Master Turntable Group
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const humanGroup = new THREE.Group();
    humanGroup.position.y = -0.06;
    rootGroup.add(humanGroup);

    // Shared Translucent Holographic Cyan-Blue Body Material
    const bodyShaderMat = new THREE.ShaderMaterial({
      vertexShader: BODY_VERTEX_SHADER,
      fragmentShader: BODY_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uScanY: { value: 0 },
        uPrimaryColor: { value: new THREE.Color('#0284C7') },
        uHighlightColor: { value: new THREE.Color('#BAE6FD') },
        uOpacity: { value: 0.95 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    const wireframeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.05,
    });

    // 1. Anatomically Sculpted Torso
    const torsoGeo = createSculptedTorsoGeometry();
    const torsoMesh = new THREE.Mesh(torsoGeo, bodyShaderMat);
    const torsoWire = new THREE.Mesh(torsoGeo, wireframeMat);
    humanGroup.add(torsoMesh, torsoWire);

    // 2. Sculpted Head & Cranium
    const headGeo = createSculptedHeadGeometry();
    const headMesh = new THREE.Mesh(headGeo, bodyShaderMat);
    headMesh.position.set(0, 0.83, 0.018);
    const headWire = new THREE.Mesh(headGeo, wireframeMat);
    headWire.position.copy(headMesh.position);
    humanGroup.add(headMesh, headWire);

    // 3. Continuous Muscular Arms & Sculpted Hands
    [-1, 1].forEach((side) => {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.23, 0.44, 0.0),   // Shoulder socket
        new THREE.Vector3(side * 0.31, 0.37, -0.005), // Deltoid cap
        new THREE.Vector3(side * 0.35, 0.16, 0.005),  // Bicep/tricep
        new THREE.Vector3(side * 0.37, -0.02, 0.02),  // Elbow
        new THREE.Vector3(side * 0.39, -0.20, 0.05),  // Forearm
        new THREE.Vector3(side * 0.41, -0.37, 0.08),  // Wrist
      ]);

      const armGeo = createContouredLimb(
        armCurve,
        (t) => {
          if (t < 0.22) return 0.068 + Math.sin((t / 0.22) * Math.PI * 0.5) * 0.012; // Deltoid
          if (t < 0.52) return 0.064 - (t - 0.22) * 0.04; // Upper arm taper
          if (t < 0.72) return 0.052 + Math.sin(((t - 0.52) / 0.2) * Math.PI) * 0.008; // Forearm swell
          return 0.052 - (t - 0.72) * 0.07; // Wrist taper
        },
        42,
        22
      );
      humanGroup.add(new THREE.Mesh(armGeo, bodyShaderMat));

      // Sculpted palm + 5 anatomical fingers (anatomical open-palm pose)
      const handCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.41, -0.37, 0.08),
        new THREE.Vector3(side * 0.43, -0.43, 0.09),
        new THREE.Vector3(side * 0.44, -0.47, 0.095),
      ]);
      const handGeo = createContouredLimb(
        handCurve,
        (t, angle) => {
          const base = 0.034 - t * 0.006;
          return Math.max(0.008, base * (0.72 + 0.28 * Math.abs(Math.cos(angle))));
        },
        10,
        14
      );
      humanGroup.add(new THREE.Mesh(handGeo, bodyShaderMat));

      const fingerOffsets = [
        { dx: -0.022, len: 0.042, spread: -0.25 }, // Thumb
        { dx: -0.011, len: 0.058, spread: -0.08 }, // Index
        { dx: 0.0, len: 0.064, spread: 0.0 },      // Middle
        { dx: 0.011, len: 0.056, spread: 0.07 },   // Ring
        { dx: 0.021, len: 0.045, spread: 0.14 },   // Pinky
      ];
      fingerOffsets.forEach((f) => {
        const fCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * (0.435 + f.dx * 0.6), -0.46, 0.092),
          new THREE.Vector3(side * (0.44 + f.dx + f.spread * 0.04), -0.46 - f.len, 0.095),
        ]);
        const fGeo = createContouredLimb(
          fCurve,
          (t) => 0.0065 * (1 - t * 0.45),
          6,
          8
        );
        humanGroup.add(new THREE.Mesh(fGeo, bodyShaderMat));
      });
    });

    // 4. Continuous Muscular Legs & Anatomical Feet
    [-1, 1].forEach((side) => {
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.125, -0.27, 0.0),   // Hip
        new THREE.Vector3(side * 0.145, -0.54, 0.012), // Mid-thigh
        new THREE.Vector3(side * 0.152, -0.82, 0.015), // Knee
        new THREE.Vector3(side * 0.155, -1.04, -0.01), // Calf belly
        new THREE.Vector3(side * 0.155, -1.31, -0.01), // Ankle
      ]);

      const legGeo = createContouredLimb(
        legCurve,
        (t) => {
          if (t < 0.22) return 0.105 - t * 0.04; // Upper thigh
          if (t < 0.50) return 0.096 - (t - 0.22) * 0.11; // Lower thigh -> knee
          if (t < 0.72) return 0.064 + Math.sin(((t - 0.50) / 0.22) * Math.PI) * 0.014; // Calf gastrocnemius
          return 0.064 - (t - 0.72) * 0.085; // Achilles -> ankle
        },
        48,
        24
      );
      humanGroup.add(new THREE.Mesh(legGeo, bodyShaderMat));

      // Sculpted anatomical foot (heel -> arch -> forefoot)
      const footCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.155, -1.34, -0.04),
        new THREE.Vector3(side * 0.155, -1.355, 0.03),
        new THREE.Vector3(side * 0.155, -1.36, 0.13),
      ]);
      const footGeo = createContouredLimb(
        footCurve,
        (t, angle) => {
          const width = 0.042 + Math.sin(t * Math.PI * 0.7) * 0.014 - t * 0.018;
          return Math.max(0.01, width * (0.65 + 0.35 * Math.abs(Math.sin(angle))));
        },
        14,
        16
      );
      humanGroup.add(new THREE.Mesh(footGeo, bodyShaderMat));
    });

    // -------------------------------------------------------
    // Internal Anatomical Systems
    // -------------------------------------------------------

    // A. Ribcage & Clavicles (Structural Skeletal Realism)
    const ribMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f766e,
      emissive: 0x0f766e,
      emissiveIntensity: 0.2,
      roughness: 0.4,
      transparent: true,
      opacity: 0.32,
    });
    for (let r = 0; r < 8; r++) {
      const t = r / 7;
      const y = 0.43 - t * 0.32;
      const ribW = 0.145 + Math.sin(t * Math.PI * 0.8) * 0.065;
      const ribD = 0.085 + Math.sin(t * Math.PI * 0.8) * 0.035;
      [-1, 1].forEach((side) => {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.02, y + 0.015, -0.055),
          new THREE.Vector3(side * ribW, y, 0.0),
          new THREE.Vector3(side * 0.025, y - 0.018, ribD),
        ]);
        humanGroup.add(new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 18, 0.005, 6, false), ribMat));
      });
    }

    // Clavicles
    [-1, 1].forEach((side) => {
      const clavCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.015, 0.48, 0.055),
        new THREE.Vector3(side * 0.12, 0.50, 0.045),
        new THREE.Vector3(side * 0.24, 0.46, 0.0),
      ]);
      humanGroup.add(new THREE.Mesh(new THREE.TubeGeometry(clavCurve, 14, 0.006, 6, false), ribMat));
    });

    // B. Cardiovascular System (Sculpted Multi-Chamber Heart + Aortic Arch & Branches)
    const cardiacGroup = new THREE.Group();
    humanGroup.add(cardiacGroup);

    const heartMat = new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x9f1239,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.94,
    });

    const heartCluster = new THREE.Group();
    heartCluster.position.set(0.042, 0.26, 0.042);
    heartCluster.rotation.z = 0.28;
    cardiacGroup.add(heartCluster);

    // Left & right ventricular myocardium
    const lvGeo = new THREE.SphereGeometry(0.068, 24, 20);
    lvGeo.scale(0.82, 1.24, 0.85);
    const lvMesh = new THREE.Mesh(lvGeo, heartMat);
    heartCluster.add(lvMesh);

    const raGeo = new THREE.SphereGeometry(0.044, 18, 16);
    const raMesh = new THREE.Mesh(raGeo, heartMat);
    raMesh.position.set(-0.042, 0.032, 0.012);
    heartCluster.add(raMesh);

    const arteryMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.6,
    });

    const aortaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.04, 0.29, 0.04),
      new THREE.Vector3(0.015, 0.41, 0.02),
      new THREE.Vector3(-0.01, 0.36, -0.025),
      new THREE.Vector3(0.0, 0.16, -0.025),
      new THREE.Vector3(0.0, -0.24, 0.0),
    ]);
    cardiacGroup.add(new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 32, 0.012, 10, false), arteryMat));

    // Carotid & Subclavian arterial branches
    [-1, 1].forEach((side) => {
      const carotidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.01, 0.40, 0.01),
        new THREE.Vector3(side * 0.045, 0.56, 0.01),
        new THREE.Vector3(side * 0.055, 0.78, 0.015),
      ]);
      cardiacGroup.add(new THREE.Mesh(new THREE.TubeGeometry(carotidCurve, 16, 0.005, 6, false), arteryMat));

      const brachialCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.01, 0.40, 0.01),
        new THREE.Vector3(side * 0.25, 0.41, 0.0),
        new THREE.Vector3(side * 0.36, 0.02, 0.02),
        new THREE.Vector3(side * 0.40, -0.34, 0.075),
      ]);
      cardiacGroup.add(new THREE.Mesh(new THREE.TubeGeometry(brachialCurve, 22, 0.005, 6, false), arteryMat));

      const femoralCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.24, 0),
        new THREE.Vector3(side * 0.125, -0.35, 0.01),
        new THREE.Vector3(side * 0.152, -0.82, 0.015),
        new THREE.Vector3(side * 0.155, -1.28, -0.005),
      ]);
      cardiacGroup.add(new THREE.Mesh(new THREE.TubeGeometry(femoralCurve, 26, 0.007, 8, false), arteryMat));
    });

    // C. Respiratory System (Trachea, Bronchi & Anatomically Tapered Lungs)
    const lungMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d9488,
      emissive: 0x0f766e,
      emissiveIntensity: 0.3,
      roughness: 0.38,
      transparent: true,
      opacity: 0.34,
    });
    const tracheaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.58, 0.02),
      new THREE.Vector3(0, 0.38, 0.015),
    ]);
    humanGroup.add(new THREE.Mesh(new THREE.TubeGeometry(tracheaCurve, 10, 0.011, 8, false), lungMat));

    const lungs: THREE.Mesh[] = [];
    [-1, 1].forEach((side) => {
      const lungGeo = new THREE.SphereGeometry(0.105, 24, 20);
      const lPos = lungGeo.attributes.position;
      for (let i = 0; i < lPos.count; i++) {
        let lx = lPos.getX(i);
        const ly = lPos.getY(i);
        let lz = lPos.getZ(i);
        // Taper apex at top, flatten diaphragm base at bottom
        const tY = (ly + 0.105) / 0.21;
        const apexTaper = tY > 0.5 ? 1 - (tY - 0.5) * 0.75 : 1.05;
        lx *= 0.80 * apexTaper;
        lz *= 0.72 * apexTaper;
        lPos.setXYZ(i, lx, ly * 1.48, lz);
      }
      lungGeo.computeVertexNormals();
      const lung = new THREE.Mesh(lungGeo, lungMat);
      lung.position.set(side * 0.118, 0.26, 0.008);
      lung.rotation.z = -side * 0.10;
      humanGroup.add(lung);
      lungs.push(lung);
    });

    // D. Neurological System (Gyri-Sculpted Cerebral Hemispheres + Brainstem)
    const neuroGroup = new THREE.Group();
    humanGroup.add(neuroGroup);

    const brainMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.5,
      roughness: 0.32,
      transparent: true,
      opacity: 0.9,
    });
    [-1, 1].forEach((side) => {
      const lobeGeo = new THREE.SphereGeometry(0.082, 28, 22);
      const bPos = lobeGeo.attributes.position;
      for (let i = 0; i < bPos.count; i++) {
        const bx = bPos.getX(i) * 0.66;
        const by = bPos.getY(i) * 0.88;
        const bz = bPos.getZ(i) * 1.12;
        // Subtle cortical gyri fold ripple
        const fold = 1 + Math.sin(bx * 90) * Math.cos(bz * 80) * 0.045;
        bPos.setXYZ(i, bx * fold, by * fold, bz * fold);
      }
      lobeGeo.computeVertexNormals();
      const lobe = new THREE.Mesh(lobeGeo, brainMat);
      lobe.position.set(side * 0.036, 0.86, 0.015);
      neuroGroup.add(lobe);
    });

    // E. Orthopedic Spine (24 Articulated Vertebrae along Anatomical S-Curve)
    const spineGroup = new THREE.Group();
    humanGroup.add(spineGroup);

    const spineMat = new THREE.MeshPhysicalMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      transparent: true,
      opacity: 0.9,
    });
    const vertebraGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.022, 14);
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const y = -0.24 + t * 0.94;
      const z = Math.sin(t * Math.PI * 1.7) * 0.026 - 0.048;
      const scale = 1.15 - t * 0.42; // Larger lumbar vertebrae, smaller cervical
      const disc = new THREE.Mesh(vertebraGeo, spineMat);
      disc.position.set(0, y, z);
      disc.scale.set(scale, 1, scale);
      spineGroup.add(disc);
    }

    // -------------------------------------------------------
    // Stacked Holographic Concentric Scan Rings & Vertical Light Beams
    // -------------------------------------------------------
    const pedestalGroup = new THREE.Group();
    scene.add(pedestalGroup);

    const ringHeights = [-1.42, -0.94, -0.42, 0.12, 0.64, 1.12];
    const holoRings: THREE.Mesh[] = [];
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });
    const flareMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });

    ringHeights.forEach((ry, idx) => {
      const rRadius = 0.76 + (idx === 0 || idx === ringHeights.length - 1 ? 0.03 : 0);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(rRadius, 0.006, 10, 80),
        ringMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      pedestalGroup.add(ring);
      holoRings.push(ring);

      // Luminous flare nodes along each ring
      for (let f = 0; f < 3; f++) {
        const angle = (idx * 1.1) + (f * Math.PI * 2) / 3;
        const flare = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), flareMat);
        flare.position.set(Math.cos(angle) * rRadius, ry, Math.sin(angle) * rRadius);
        pedestalGroup.add(flare);
      }
    });

    // Vertical holographic projection light pillars
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamCount = 12;
    for (let b = 0; b < beamCount; b++) {
      const angle = (b / beamCount) * Math.PI * 2;
      const beamRadius = 0.76;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 2.85, 6), beamMat);
      beam.position.set(Math.cos(angle) * beamRadius, -0.15, Math.sin(angle) * beamRadius);
      pedestalGroup.add(beam);
    }

    // Subtle moving scan ring
    const scanRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.005, 8, 64),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
      })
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
      const scanY = Math.sin(t * 0.9) * 1.15 - 0.15;
      bodyShaderMat.uniforms.uTime.value = t;
      bodyShaderMat.uniforms.uScanY.value = scanY;
      scanRing.position.y = scanY + 0.08;

      // Realistic 72 BPM double-beat cardiac pulse
      const beatCycle = (t * 1.2) % 1;
      const pulse1 = Math.exp(-Math.pow((beatCycle - 0.15) * 14, 2));
      const pulse2 = Math.exp(-Math.pow((beatCycle - 0.32) * 16, 2)) * 0.65;
      const heartScale = 1 + (pulse1 + pulse2) * 0.14;
      heartCluster.scale.setScalar(heartScale);

      // Smooth 4-second respiratory breathing cycle
      const breath = 1 + Math.sin(t * 1.55) * 0.045;
      lungs.forEach((lung) => {
        lung.scale.set(breath, 1, breath);
      });

      // Layer highlight transitions
      const sys = activeSystemRef.current;
      heartMat.opacity = sys === 'all' || sys === 'cardiac' ? 0.95 : 0.15;
      arteryMat.opacity = sys === 'all' || sys === 'cardiac' ? 0.62 : 0.08;
      brainMat.opacity = sys === 'all' || sys === 'neuro' ? 0.92 : 0.15;
      spineMat.opacity = sys === 'all' || sys === 'spine' ? 0.92 : 0.15;
      lungMat.opacity = sys === 'all' ? 0.34 : 0.12;
      ribMat.opacity = sys === 'all' || sys === 'spine' ? 0.34 : 0.12;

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
              <span className="text-[10px] font-mono font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] px-2 py-0.5 rounded-full">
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
        <div className="lg:col-span-7 relative bg-gradient-to-b from-[#040D1E] via-[#081A38] to-[#040E21] min-h-[380px] sm:min-h-[440px] flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[#E5E7EB] overflow-hidden">
          {webglError ? (
            <div className="p-6 text-center text-xs text-sky-200">
              WebGL 3D context unavailable in this browser environment.
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-[380px] sm:h-[440px]" />
          )}

          {/* Subtle Top-Left Coordinate Pill */}
          <div className="absolute top-3.5 left-3.5 pointer-events-none bg-[#07142B]/80 backdrop-blur-xs border border-sky-400/30 rounded-lg px-2.5 py-1 text-[10px] font-mono text-sky-200">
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
            Sculpted 3D anatomical model renders cardiovascular pulse, respiratory expansion, cortical folds, ribcage, and 24-vertebra spinal alignment in real time.
          </div>
        </div>
      </div>
    </div>
  );
}
