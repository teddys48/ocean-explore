import * as THREE from 'three';
import { createBiomeSample, getTerrainHeight, getTerrainSlope, sampleBiomeAt } from '../sim/terrainMath';
import { applyInfiniteBounds } from '../entities/InspectRegistry';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import { applyUnderwaterCaustics } from '../shaders/caustics.glsl';
import type { AssetLoader } from '../engine/AssetLoader';

const CHUNK_SIZE = 64;
const GRID_RADIUS = 2; // 5x5 chunk grid
const GRID_DIM = GRID_RADIUS * 2 + 1; // 5
const SLOT_COUNT = GRID_DIM * GRID_DIM; // 25

const EELS_PER_CHUNK = 2;
const CLAMS_PER_CHUNK = 3;

const MAX_EELS = SLOT_COUNT * EELS_PER_CHUNK;
const MAX_CLAMS = SLOT_COUNT * CLAMS_PER_CHUNK;

const _dummyMat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _hiddenScale = new THREE.Vector3(0, 0, 0);
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _biomeSample = createBiomeSample();

function hashChunkSeed(cx: number, cz: number, salt: number): number {
  let h = (Math.imul(cx, 374761393) + Math.imul(cz, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function createMulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildMorayEelGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.11, 0.16, 1.9, 8, 12, false);
  // Orient upward/slightly angled forward (+Z) from crevice base at Y=0
  geo.translate(0, 0.85, 0);
  geo.rotateX(0.42);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildGiantClamGeometry(): THREE.BufferGeometry {
  // Sculpted fluted bivalve shell base + upper valve hinge
  const base = new THREE.SphereGeometry(0.72, 12, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
  base.scale(1.18, 0.55, 0.88);
  base.translate(0, 0.24, 0);
  const nonIndexed = base.index ? base.toNonIndexed() : base.clone();
  base.dispose();

  const count = nonIndexed.attributes.position.count;
  const posAttr = nonIndexed.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(count * 3);
  const valveMask = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    // Fluted ridges along shell rim
    const flute = Math.sin(x * 9.5) * 0.045;
    posAttr.setY(i, y + flute);

    // Mantle inner lip glows vivid turquoise/violet
    const isRim = y > 0.19 && Math.abs(z) < 0.26;
    if (isRim) {
      colors[i * 3] = 0.16;
      colors[i * 3 + 1] = 0.88;
      colors[i * 3 + 2] = 0.92;
      valveMask[i] = 1.0;
    } else {
      colors[i * 3] = 0.72;
      colors[i * 3 + 1] = 0.68;
      colors[i * 3 + 2] = 0.6;
      valveMask[i] = z > 0 ? 1.0 : -1.0;
    }
  }

  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIndexed.setAttribute('aValveSide', new THREE.BufferAttribute(valveMask, 1));
  nonIndexed.computeVertexNormals();
  nonIndexed.computeBoundingSphere();
  return nonIndexed;
}

export class SeabedLifeSystem {
  public readonly group = new THREE.Group();
  public readonly morayMesh: THREE.InstancedMesh;
  public readonly clamMesh: THREE.InstancedMesh;

  private readonly morayGeo: THREE.BufferGeometry;
  private readonly morayMat: THREE.MeshStandardMaterial;
  private readonly morayUsesExternalGeo: boolean;
  private readonly clamGeo: THREE.BufferGeometry;
  private readonly clamMat: THREE.MeshStandardMaterial;
  private readonly clamUsesExternalGeo: boolean;

  private readonly uTime = { value: 0 };
  private readonly causticUniforms = { uTime: this.uTime };

  // Per-slot chunk coordinates
  private readonly slotChunkX = new Int32Array(SLOT_COUNT);
  private readonly slotChunkZ = new Int32Array(SLOT_COUNT);
  private readonly slotValid = new Uint8Array(SLOT_COUNT);

  // Per-instance local positions & states
  private readonly eelLocalX = new Float32Array(MAX_EELS);
  private readonly eelLocalY = new Float32Array(MAX_EELS);
  private readonly eelLocalZ = new Float32Array(MAX_EELS);
  private readonly eelActive = new Uint8Array(MAX_EELS);
  private readonly eelEmergence: Float32Array;
  private readonly eelEmergenceAttr: THREE.InstancedBufferAttribute;

  private readonly clamLocalX = new Float32Array(MAX_CLAMS);
  private readonly clamLocalY = new Float32Array(MAX_CLAMS);
  private readonly clamLocalZ = new Float32Array(MAX_CLAMS);
  private readonly clamActive = new Uint8Array(MAX_CLAMS);
  private readonly clamClose: Float32Array;
  private readonly clamCloseAttr: THREE.InstancedBufferAttribute;

  private lastCenterChunkX = 999999;
  private lastCenterChunkZ = 999999;

  constructor(sonarUniforms?: SonarPulseUniforms, assetLoader?: AssetLoader) {
    this.group.name = 'SeabedLifeSystem';

    // --- Giant Moray Eel ---
    const morayOverride = assetLoader?.getInstancedAsset('morayEel') ?? null;
    this.morayUsesExternalGeo = morayOverride !== null;
    this.morayGeo = morayOverride ? morayOverride.geometry : buildMorayEelGeometry();
    this.eelEmergence = new Float32Array(MAX_EELS);
    this.eelEmergenceAttr = new THREE.InstancedBufferAttribute(this.eelEmergence, 1);
    this.morayGeo.setAttribute('aEmergence', this.eelEmergenceAttr);

    const eelPhases = new Float32Array(MAX_EELS);
    for (let i = 0; i < MAX_EELS; i++) eelPhases[i] = (i * 2.13) % (Math.PI * 2);
    this.morayGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(eelPhases, 1));

    this.morayMat = morayOverride
      ? morayOverride.material.clone()
      : new THREE.MeshStandardMaterial({
          color: 0x4e6638,
          roughness: 0.52,
          metalness: 0.08,
        });
    this.morayMat.customProgramCacheKey = () => 'moray-eel-v1';
    this.morayMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute float aEmergence;
        attribute float aPhase;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float h = clamp(transformed.y / 1.8, 0.0, 1.0);
        transformed.z += (aEmergence - 0.5) * 0.85;
        transformed.y += (aEmergence - 0.5) * 0.55;
        transformed.x += sin(uTime * 2.3 + aPhase + h * 4.2) * 0.14 * h;`,
      );
    };
    applyUnderwaterCaustics(this.morayMat, this.causticUniforms, { intensity: 0.24, scale: 1.0 });
    if (sonarUniforms) applySonarPulse(this.morayMat, sonarUniforms);

    this.morayMesh = new THREE.InstancedMesh(this.morayGeo, this.morayMat, MAX_EELS);
    this.morayMesh.name = 'GiantMorayEels';
    this.morayMesh.count = MAX_EELS;
    applyInfiniteBounds(this.morayMesh);

    // --- Giant Clam ---
    const clamOverride = assetLoader?.getInstancedAsset('giantClam') ?? null;
    this.clamUsesExternalGeo = clamOverride !== null;
    this.clamGeo = clamOverride ? clamOverride.geometry : buildGiantClamGeometry();
    this.clamClose = new Float32Array(MAX_CLAMS);
    this.clamCloseAttr = new THREE.InstancedBufferAttribute(this.clamClose, 1);
    this.clamGeo.setAttribute('aClose', this.clamCloseAttr);

    if (clamOverride && !this.clamGeo.attributes.aValveSide) {
      const posAttr = this.clamGeo.attributes.position as THREE.BufferAttribute;
      const sides = new Float32Array(posAttr.count);
      for (let i = 0; i < posAttr.count; i++) {
        sides[i] = posAttr.getZ(i) >= 0 ? 1.0 : -1.0;
      }
      this.clamGeo.setAttribute('aValveSide', new THREE.BufferAttribute(sides, 1));
    }

    this.clamMat = clamOverride
      ? clamOverride.material.clone()
      : new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.62,
          metalness: 0.06,
          side: THREE.DoubleSide,
        });
    this.clamMat.customProgramCacheKey = () => 'giant-clam-v1';
    this.clamMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        attribute float aClose;
        attribute float aValveSide;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float pinch = aClose * 0.22 * smoothstep(0.05, 0.4, transformed.y);
        transformed.z -= aValveSide * pinch;
        transformed.y *= mix(1.0, 0.78, aClose * 0.5);`,
      );
    };
    applyUnderwaterCaustics(this.clamMat, this.causticUniforms, { intensity: 0.26, scale: 1.0 });
    if (sonarUniforms) applySonarPulse(this.clamMat, sonarUniforms);

    this.clamMesh = new THREE.InstancedMesh(this.clamGeo, this.clamMat, MAX_CLAMS);
    this.clamMesh.name = 'GiantClams';
    this.clamMesh.count = MAX_CLAMS;
    applyInfiniteBounds(this.clamMesh);

    for (let i = 0; i < MAX_EELS; i++) {
      this.morayMesh.setMatrixAt(i, _zeroMat);
      this.eelEmergence[i] = 0.5;
    }
    for (let i = 0; i < MAX_CLAMS; i++) {
      this.clamMesh.setMatrixAt(i, _zeroMat);
      this.clamClose[i] = 0.0;
    }

    this.group.add(this.morayMesh, this.clamMesh);
  }

  private slotIndex(cx: number, cz: number): number {
    const mx = ((cx % GRID_DIM) + GRID_DIM) % GRID_DIM;
    const mz = ((cz % GRID_DIM) + GRID_DIM) % GRID_DIM;
    return mz * GRID_DIM + mx;
  }

  private rebuildChunkSlot(
    slot: number,
    cx: number,
    cz: number,
    worldOriginX: number,
    worldOriginZ: number,
  ): void {
    this.slotChunkX[slot] = cx;
    this.slotChunkZ[slot] = cz;
    this.slotValid[slot] = 1;

    const eelBase = slot * EELS_PER_CHUNK;
    const eelRng = createMulberry32(hashChunkSeed(cx, cz, 811));
    for (let i = 0; i < EELS_PER_CHUNK; i++) {
      const idx = eelBase + i;
      const wx = cx * CHUNK_SIZE + eelRng() * CHUNK_SIZE;
      const wz = cz * CHUNK_SIZE + eelRng() * CHUNK_SIZE;
      const wy = getTerrainHeight(wx, wz);
      const slope = getTerrainSlope(wx, wz);
      sampleBiomeAt(wx, wz, _biomeSample);
      const isReefBiome =
        _biomeSample.biomeId === 'coral_atoll' || _biomeSample.biomeId === 'kelp_forest';

      if (wy <= -10 && wy >= -34 && slope < 0.65 && isReefBiome) {
        const lx = wx - worldOriginX;
        const lz = wz - worldOriginZ;
        this.eelLocalX[idx] = lx;
        this.eelLocalY[idx] = wy - 0.15;
        this.eelLocalZ[idx] = lz;
        this.eelActive[idx] = 1;
        this.eelEmergence[idx] = 0.5;
        _pos.set(lx, wy - 0.15, lz);
        _quat.setFromAxisAngle(_yAxis, eelRng() * Math.PI * 2);
        const s = 0.9 + eelRng() * 0.4;
        _scale.set(s, s, s);
        _dummyMat.compose(_pos, _quat, _scale);
        this.morayMesh.setMatrixAt(idx, _dummyMat);
      } else {
        this.eelActive[idx] = 0;
        _scale.copy(_hiddenScale);
        this.morayMesh.setMatrixAt(idx, _zeroMat);
      }
    }

    const clamBase = slot * CLAMS_PER_CHUNK;
    const clamRng = createMulberry32(hashChunkSeed(cx, cz, 947));
    for (let i = 0; i < CLAMS_PER_CHUNK; i++) {
      const idx = clamBase + i;
      const wx = cx * CHUNK_SIZE + clamRng() * CHUNK_SIZE;
      const wz = cz * CHUNK_SIZE + clamRng() * CHUNK_SIZE;
      const wy = getTerrainHeight(wx, wz);
      const slope = getTerrainSlope(wx, wz);
      sampleBiomeAt(wx, wz, _biomeSample);
      const isAtoll = _biomeSample.biomeId === 'coral_atoll';

      if (wy <= -8 && wy >= -24 && slope < 0.35 && isAtoll) {
        const lx = wx - worldOriginX;
        const lz = wz - worldOriginZ;
        this.clamLocalX[idx] = lx;
        this.clamLocalY[idx] = wy - 0.05;
        this.clamLocalZ[idx] = lz;
        this.clamActive[idx] = 1;
        this.clamClose[idx] = 0.0;
        _pos.set(lx, wy - 0.05, lz);
        _quat.setFromAxisAngle(_yAxis, clamRng() * Math.PI * 2);
        const s = 0.85 + clamRng() * 0.45;
        _scale.set(s, s, s);
        _dummyMat.compose(_pos, _quat, _scale);
        this.clamMesh.setMatrixAt(idx, _dummyMat);
      } else {
        this.clamActive[idx] = 0;
        this.clamMesh.setMatrixAt(idx, _zeroMat);
      }
    }

    this.morayMesh.instanceMatrix.needsUpdate = true;
    this.clamMesh.instanceMatrix.needsUpdate = true;
    this.eelEmergenceAttr.needsUpdate = true;
    this.clamCloseAttr.needsUpdate = true;
  }

  public shiftOrigin(dx: number, dz: number): void {
    const morayArr = this.morayMesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < MAX_EELS; i++) {
      if (!this.eelActive[i]) continue;
      this.eelLocalX[i] -= dx;
      this.eelLocalZ[i] -= dz;
      const o = i * 16;
      morayArr[o + 12] -= dx;
      morayArr[o + 14] -= dz;
    }
    this.morayMesh.instanceMatrix.needsUpdate = true;

    const clamArr = this.clamMesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < MAX_CLAMS; i++) {
      if (!this.clamActive[i]) continue;
      this.clamLocalX[i] -= dx;
      this.clamLocalZ[i] -= dz;
      const o = i * 16;
      clamArr[o + 12] -= dx;
      clamArr[o + 14] -= dz;
    }
    this.clamMesh.instanceMatrix.needsUpdate = true;
  }

  public update(
    dt: number,
    elapsedTime: number,
    cameraPos: THREE.Vector3,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    this.uTime.value = elapsedTime;

    const worldX = cameraPos.x + worldOriginX;
    const worldZ = cameraPos.z + worldOriginZ;
    const ccx = Math.floor(worldX / CHUNK_SIZE);
    const ccz = Math.floor(worldZ / CHUNK_SIZE);

    if (ccx !== this.lastCenterChunkX || ccz !== this.lastCenterChunkZ) {
      this.lastCenterChunkX = ccx;
      this.lastCenterChunkZ = ccz;
      for (let dz = -GRID_RADIUS; dz <= GRID_RADIUS; dz++) {
        for (let dx = -GRID_RADIUS; dx <= GRID_RADIUS; dx++) {
          const cx = ccx + dx;
          const cz = ccz + dz;
          const slot = this.slotIndex(cx, cz);
          if (!this.slotValid[slot] || this.slotChunkX[slot] !== cx || this.slotChunkZ[slot] !== cz) {
            this.rebuildChunkSlot(slot, cx, cz, worldOriginX, worldOriginZ);
          }
        }
      }
    }

    const lerpRate = Math.min(1, dt * 4.5);
    let eelDirty = false;
    for (let i = 0; i < MAX_EELS; i++) {
      if (!this.eelActive[i]) continue;
      const dx = this.eelLocalX[i] - cameraPos.x;
      const dy = this.eelLocalY[i] - cameraPos.y;
      const dz = this.eelLocalZ[i] - cameraPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      // Retreat if < 4m (16), surprise dart forward between 4m and 10m (100), else peek halfway
      const target = distSq < 16 ? 0.08 : distSq < 100 ? 0.96 : 0.5;
      const prev = this.eelEmergence[i];
      const next = prev + (target - prev) * lerpRate;
      if (Math.abs(next - prev) > 0.002) {
        this.eelEmergence[i] = next;
        eelDirty = true;
      }
    }
    if (eelDirty) this.eelEmergenceAttr.needsUpdate = true;

    let clamDirty = false;
    for (let i = 0; i < MAX_CLAMS; i++) {
      if (!this.clamActive[i]) continue;
      const dx = this.clamLocalX[i] - cameraPos.x;
      const dy = this.clamLocalY[i] - cameraPos.y;
      const dz = this.clamLocalZ[i] - cameraPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      const target = distSq < 25 ? 1.0 : 0.0; // snap shut within ~5m
      const prev = this.clamClose[i];
      const next = prev + (target - prev) * lerpRate;
      if (Math.abs(next - prev) > 0.002) {
        this.clamClose[i] = next;
        clamDirty = true;
      }
    }
    if (clamDirty) this.clamCloseAttr.needsUpdate = true;
  }

  public dispose(): void {
    if (!this.morayUsesExternalGeo) this.morayGeo.dispose();
    this.morayMat.dispose();
    this.morayMesh.dispose();
    if (!this.clamUsesExternalGeo) this.clamGeo.dispose();
    this.clamMat.dispose();
    this.clamMesh.dispose();
    this.group.clear();
  }
}
