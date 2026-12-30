import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getTerrainHeight } from '../sim/terrainMath';
import { applyInfiniteBounds } from '../entities/InspectRegistry';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import type { AssetLoader } from '../engine/AssetLoader';

const VENT_TARGET_COUNT = 5;
const PARTICLES_PER_VENT = 68;

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildChimneyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Main jagged smoker spire
  const mainSpire = new THREE.CylinderGeometry(0.95, 2.35, 8.2, 9, 4);
  mainSpire.translate(0, 3.8, 0);
  const pos = mainSpire.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.85 + Math.sin(y * 1.4 + x * 1.9) * 0.14 + Math.cos(z * 2.1 - y * 0.8) * 0.1;
    pos.setXYZ(i, x * n, y, z * n);
  }
  mainSpire.computeVertexNormals();
  parts.push(mainSpire);

  // Secondary side vent cone
  const sideSpire = new THREE.CylinderGeometry(0.5, 1.35, 4.9, 8, 2);
  sideSpire.translate(1.55, 2.1, 0.7);
  parts.push(sideSpire);

  // Broad mineral mound base
  const base = new THREE.DodecahedronGeometry(2.6, 1);
  base.scale(1.2, 0.42, 1.1);
  base.translate(0.2, 0.35, 0.15);
  parts.push(base);

  const nonIndexed = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexed, false);
  for (const p of parts) p.dispose();
  for (const p of nonIndexed) p.dispose();
  if (!merged) throw new Error('Failed to build HydrothermalVent chimney geometry');
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

function buildGlowAndTubeWormsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Glowing hydrothermal mouth ring on main spire
  const mainMouth = new THREE.CylinderGeometry(0.75, 0.6, 0.55, 9);
  mainMouth.translate(0, 7.85, 0);
  parts.push(mainMouth);

  // Secondary spire glow
  const sideMouth = new THREE.CylinderGeometry(0.38, 0.3, 0.4, 7);
  sideMouth.translate(1.55, 4.5, 0.7);
  parts.push(sideMouth);

  // Cluster of giant tube worm plumes around the base
  const wormOffsets: Array<[number, number, number, number]> = [
    [-1.4, 1.4, 0.9, 0.14],
    [-1.65, 1.15, 0.55, 0.12],
    [-1.1, 1.25, 1.25, 0.13],
    [0.9, 1.1, -1.55, 0.14],
    [1.3, 1.0, -1.3, 0.12],
    [-0.5, 1.1, -1.7, 0.13],
    [0.3, 1.05, 1.85, 0.12],
  ];
  for (let i = 0; i < wormOffsets.length; i++) {
    const [wx, wh, wz, wr] = wormOffsets[i];
    const worm = new THREE.CylinderGeometry(wr * 1.15, wr * 0.55, wh, 6);
    worm.rotateZ((wx > 0 ? -1 : 1) * 0.18);
    worm.translate(wx, wh * 0.48 + 0.2, wz);
    parts.push(worm);
  }

  const nonIndexed = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexed, false);
  for (const p of parts) p.dispose();
  for (const p of nonIndexed) p.dispose();
  if (!merged) throw new Error('Failed to build HydrothermalVent glow geometry');
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

export class HydrothermalVents {
  public readonly group = new THREE.Group();
  public readonly chimneyMesh: THREE.InstancedMesh;
  private readonly glowMesh: THREE.InstancedMesh;
  private readonly plumePoints: THREE.Points;

  private readonly chimneyGeometry: THREE.BufferGeometry;
  private readonly chimneyUsesExternalGeo: boolean;
  private readonly glowGeometry: THREE.BufferGeometry;
  private readonly plumeGeometry: THREE.BufferGeometry;
  private readonly chimneyMaterial: THREE.MeshStandardMaterial;
  private readonly glowMaterial: THREE.MeshStandardMaterial;
  private readonly plumeMaterial: THREE.ShaderMaterial;

  private readonly uTime = { value: 0 };

  constructor(assetLoader?: AssetLoader, sonarUniforms?: SonarPulseUniforms) {
    this.group.name = 'HydrothermalVents';

    const rng = createRng(773311);
    const placements: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];

    // Find 5 well-spaced trench floor spots (Y < -85)
    const candidates: Array<[number, number]> = [
      [-18, -82],
      [22, -96],
      [-42, -112],
      [8, -124],
      [44, -108],
      [-8, -102],
      [34, -88],
      [-28, -94],
    ];

    for (let i = 0; i < candidates.length && placements.length < VENT_TARGET_COUNT; i++) {
      const [x, z] = candidates[i];
      const y = getTerrainHeight(x, z);
      if (y < -85) {
        placements.push({
          x,
          y: y - 0.65,
          z,
          scale: 0.85 + rng() * 0.48,
          rotY: rng() * Math.PI * 2,
        });
      }
    }

    // Fallback random search if terrain shape changes
    let attempts = 0;
    while (placements.length < VENT_TARGET_COUNT && attempts < 80) {
      attempts += 1;
      const x = (rng() * 2 - 1) * 70;
      const z = -55 - rng() * 90;
      const y = getTerrainHeight(x, z);
      if (y < -85) {
        placements.push({
          x,
          y: y - 0.65,
          z,
          scale: 0.85 + rng() * 0.45,
          rotY: rng() * Math.PI * 2,
        });
      }
    }

    const count = placements.length;
    const ventOverride = assetLoader?.getInstancedAsset('hydrothermal_vent') ?? null;
    this.chimneyUsesExternalGeo = ventOverride !== null;
    this.chimneyGeometry = ventOverride ? ventOverride.geometry : buildChimneyGeometry();
    this.glowGeometry = buildGlowAndTubeWormsGeometry();

    this.chimneyMaterial = ventOverride
      ? ventOverride.material.clone()
      : new THREE.MeshStandardMaterial({
          color: 0x2a262c,
          roughness: 0.92,
          metalness: 0.14,
        });
    if (sonarUniforms) applySonarPulse(this.chimneyMaterial, sonarUniforms);

    this.glowMaterial = new THREE.MeshStandardMaterial({
      color: 0xff9b4a,
      emissive: 0xff5a18,
      emissiveIntensity: 1.85,
      roughness: 0.4,
      metalness: 0.1,
    });

    this.chimneyMesh = new THREE.InstancedMesh(this.chimneyGeometry, this.chimneyMaterial, count);
    this.chimneyMesh.name = 'HydrothermalVentChimneys';
    applyInfiniteBounds(this.chimneyMesh);

    this.glowMesh = new THREE.InstancedMesh(this.glowGeometry, this.glowMaterial, count);
    this.glowMesh.name = 'HydrothermalVentGlow';
    applyInfiniteBounds(this.glowMesh);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const p = placements[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      this.chimneyMesh.setMatrixAt(i, dummy.matrix);
      this.glowMesh.setMatrixAt(i, dummy.matrix);
    }
    this.chimneyMesh.instanceMatrix.needsUpdate = true;
    this.glowMesh.instanceMatrix.needsUpdate = true;

    // GPU-driven thermal plume & glowing mineral sparks (1 draw call)
    const particleCount = count * PARTICLES_PER_VENT;
    const basePositions = new Float32Array(particleCount * 3);
    const params = new Float32Array(particleCount * 3); // phase, speed, isSpark
    for (let v = 0; v < count; v++) {
      const p = placements[v];
      for (let j = 0; j < PARTICLES_PER_VENT; j++) {
        const idx = v * PARTICLES_PER_VENT + j;
        const i3 = idx * 3;
        basePositions[i3] = p.x + (rng() - 0.5) * 0.9 * p.scale;
        basePositions[i3 + 1] = p.y + 7.6 * p.scale;
        basePositions[i3 + 2] = p.z + (rng() - 0.5) * 0.9 * p.scale;

        params[i3] = rng();
        params[i3 + 1] = 0.2 + rng() * 0.22;
        params[i3 + 2] = j % 5 === 0 ? 1.0 : 0.0; // 20% glowing embers/sparks
      }
    }

    this.plumeGeometry = new THREE.BufferGeometry();
    this.plumeGeometry.setAttribute('position', new THREE.BufferAttribute(basePositions, 3));
    this.plumeGeometry.setAttribute('aPlume', new THREE.BufferAttribute(params, 3));

    this.plumeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.uTime,
        ...THREE.UniformsLib.fog,
      },
      fog: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        #include <common>
        #include <fog_pars_vertex>

        uniform float uTime;
        attribute vec3 aPlume;

        varying float vLife;
        varying float vSpark;

        void main() {
          float life = fract(aPlume.x + uTime * aPlume.y);
          vLife = life;
          vSpark = aPlume.z;

          vec3 pos = position;
          pos.y += life * 16.5;
          float swirl = life * 2.4;
          pos.x += sin(uTime * 1.4 + aPlume.x * 20.0 + life * 4.0) * swirl;
          pos.z += cos(uTime * 1.2 + aPlume.x * 16.0 + life * 3.5) * swirl;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          float baseSize = vSpark > 0.5 ? 26.0 : 120.0 * (0.4 + life * 1.3);
          gl_PointSize = clamp(baseSize / max(1.0, -mvPosition.z), 1.5, 42.0);
          gl_Position = projectionMatrix * mvPosition;

          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <fog_pars_fragment>

        varying float vLife;
        varying float vSpark;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;

          float soft = smoothstep(0.5, 0.05, d);
          float fade = sin(vLife * 3.14159);

          vec3 smokeColor = vec3(0.18, 0.16, 0.22);
          vec3 sparkColor = vec3(2.1, 0.85, 0.22); // HDR amber-orange spark
          vec3 col = mix(smokeColor, sparkColor, vSpark);
          float alpha = soft * fade * (vSpark > 0.5 ? 0.9 : 0.28);

          gl_FragColor = vec4(col, alpha);
          #include <fog_fragment>
        }
      `,
    });

    this.plumePoints = new THREE.Points(this.plumeGeometry, this.plumeMaterial);
    this.plumePoints.name = 'HydrothermalPlume';
    this.plumePoints.frustumCulled = false;

    this.group.add(this.chimneyMesh);
    this.group.add(this.glowMesh);
    this.group.add(this.plumePoints);
  }

  public shiftOrigin(dx: number, dz: number): void {
    this.group.position.x -= dx;
    this.group.position.z -= dz;
  }

  public getInspectableTargets(): THREE.Object3D[] {
    return [this.chimneyMesh, this.glowMesh];
  }

  public update(elapsedTime: number): void {
    this.uTime.value = elapsedTime;
  }

  public dispose(): void {
    if (!this.chimneyUsesExternalGeo) this.chimneyGeometry.dispose();
    this.glowGeometry.dispose();
    this.plumeGeometry.dispose();
    this.chimneyMaterial.dispose();
    this.glowMaterial.dispose();
    this.plumeMaterial.dispose();
    this.chimneyMesh.dispose();
    this.glowMesh.dispose();
    this.group.clear();
  }
}
