import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getTerrainHeight, getTerrainSlope } from '../sim/terrainMath';
import { applyUnderwaterCaustics } from '../shaders/caustics.glsl';
import { applyUnderwaterSway } from '../shaders/sway.glsl';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import { applyInfiniteBounds } from '../entities/InspectRegistry';
import type { AssetLoader } from '../engine/AssetLoader';

const SPAWN_X = 0;
const SPAWN_Z = 54;
const SPAWN_CLEAR_RADIUS = 10;

const BOULDERS_PER_CHUNK = 12;
const TABLE_CORAL_PER_CHUNK = 8;
const BRAIN_CORAL_PER_CHUNK = 8;
const STAGHORN_CORAL_PER_CHUNK = 8;
const SEA_FAN_PER_CHUNK = 12;
const SEAGRASS_PER_CHUNK = 58;
const KELP_PER_CHUNK = 10;

const REEF_CHUNK_SIZE = 64;
const REEF_GRID_RADIUS = 2; // 5x5 = 25 persistent chunk slots
const REEF_SLOT_COUNT = (REEF_GRID_RADIUS * 2 + 1) * (REEF_GRID_RADIUS * 2 + 1);

const BOULDER_COUNT = BOULDERS_PER_CHUNK * REEF_SLOT_COUNT;
const TABLE_CORAL_COUNT = TABLE_CORAL_PER_CHUNK * REEF_SLOT_COUNT;
const BRAIN_CORAL_COUNT = BRAIN_CORAL_PER_CHUNK * REEF_SLOT_COUNT;
const STAGHORN_CORAL_COUNT = STAGHORN_CORAL_PER_CHUNK * REEF_SLOT_COUNT;
const SEA_FAN_COUNT = SEA_FAN_PER_CHUNK * REEF_SLOT_COUNT;
const SEAGRASS_COUNT = SEAGRASS_PER_CHUNK * REEF_SLOT_COUNT;
const KELP_COUNT = KELP_PER_CHUNK * REEF_SLOT_COUNT;

const SALT_BOULDER = 101;
const SALT_TABLE = 202;
const SALT_BRAIN = 303;
const SALT_STAGHORN = 404;
const SALT_SEA_FAN = 505;
const SALT_SEAGRASS = 606;
const SALT_KELP = 707;

interface ReefChunkSlot {
  cx: number;
  cz: number;
  active: boolean;
}

/**
 * Pure deterministic integer 2D hash for per-chunk prop seeding.
 */
function hashChunkSeed(cx: number, cz: number, salt: number): number {
  let h = (Math.imul(cx, 374761393) + Math.imul(cz, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Deterministic seeded PRNG (Mulberry32).
 */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isNearSpawn(x: number, z: number, minRadius = SPAWN_CLEAR_RADIUS): boolean {
  const dx = x - SPAWN_X;
  const dz = z - SPAWN_Z;
  return dx * dx + dz * dz < minRadius * minRadius;
}

function buildBoulderGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      0.86 +
      Math.sin(x * 2.7 + z * 1.9) * 0.14 +
      Math.cos(y * 3.1 - x * 2.2) * 0.1;
    pos.setXYZ(i, x * n * 1.15, y * n * 0.68, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildTableCoralGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const stalk = new THREE.CylinderGeometry(0.18, 0.34, 0.85, 7);
  stalk.translate(0, 0.32, 0);
  parts.push(stalk);

  const plateMain = new THREE.CylinderGeometry(1.25, 0.88, 0.22, 12);
  plateMain.translate(0, 0.78, 0);
  parts.push(plateMain);

  const plateSub = new THREE.CylinderGeometry(0.75, 0.52, 0.16, 10);
  plateSub.translate(0.58, 0.52, 0.34);
  parts.push(plateSub);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build TableCoral geometry');
  merged.computeVertexNormals();
  return merged;
}

function buildBrainCoralGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.95, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ridge = Math.sin(x * 6.5 + Math.cos(z * 5.0)) * 0.08;
    const ny = Math.max(-0.28, y * 0.72);
    pos.setXYZ(i, x * (1.0 + ridge), ny + 0.16, z * (1.0 + ridge));
  }
  geo.computeVertexNormals();
  return geo;
}

function buildStaghornCoralGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const branches: Array<{ x: number; z: number; rx: number; rz: number; h: number; r: number }> = [
    { x: 0, z: 0, rx: 0.08, rz: -0.05, h: 1.55, r: 0.13 },
    { x: 0.28, z: 0.12, rx: 0.25, rz: -0.45, h: 1.25, r: 0.1 },
    { x: -0.26, z: 0.18, rx: 0.34, rz: 0.38, h: 1.2, r: 0.1 },
    { x: 0.15, z: -0.28, rx: -0.42, rz: -0.22, h: 1.15, r: 0.095 },
    { x: -0.18, z: -0.22, rx: -0.32, rz: 0.36, h: 1.05, r: 0.09 },
    { x: 0.42, z: -0.08, rx: -0.18, rz: -0.68, h: 0.85, r: 0.075 },
  ];

  for (const b of branches) {
    const cyl = new THREE.CylinderGeometry(b.r * 0.42, b.r, b.h, 6);
    cyl.translate(0, b.h * 0.45, 0);
    cyl.rotateX(b.rx);
    cyl.rotateZ(b.rz);
    cyl.translate(b.x, 0.02, b.z);
    parts.push(cyl);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build StaghornCoral geometry');
  merged.computeVertexNormals();
  return merged;
}

function buildSeaFanGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const fanRays = 5;

  for (let i = 0; i < fanRays; i++) {
    const angle = -0.78 + (i / (fanRays - 1)) * 1.56;
    const h = 1.65 - Math.abs(angle) * 0.48;
    const blade = new THREE.BoxGeometry(0.16, h, 0.045, 1, 4, 1);
    const pos = blade.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = (y + h * 0.5) / h;
      pos.setX(v, pos.getX(v) * (0.45 + Math.sin(t * Math.PI) * 1.05));
      pos.setZ(v, pos.getZ(v) + Math.sin(t * 2.2) * 0.09);
    }
    blade.translate(0, h * 0.48, 0);
    blade.rotateZ(angle);
    parts.push(blade);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build SeaFan geometry');
  merged.computeVertexNormals();
  return merged;
}

function buildSeagrassTuftGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blades = 5;

  for (let i = 0; i < blades; i++) {
    const angle = (i / blades) * Math.PI * 2;
    const h = 1.15 + (i % 3) * 0.28;
    const blade = new THREE.PlaneGeometry(0.14, h, 1, 4);
    const pos = blade.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const t = (y + h * 0.5) / h;
      // Taper blade tip smoothly & shift base to y = 0.
      pos.setX(v, pos.getX(v) * (1.0 - t * 0.85));
      pos.setY(v, y + h * 0.5);
      // Natural outward arch.
      pos.setZ(v, t * t * 0.22);
    }
    blade.rotateY(angle);
    blade.translate(Math.cos(angle) * 0.09, 0, Math.sin(angle) * 0.09);
    parts.push(blade);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build Seagrass geometry');
  merged.computeVertexNormals();
  return merged;
}

export class ReefSystem {
  public readonly group: THREE.Group;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly batches: Array<{ mesh: THREE.InstancedMesh; maxCount: number }> = [];
  private readonly sharedUniforms = { uTime: { value: 0 } };

  private readonly boulderMesh: THREE.InstancedMesh;
  private readonly tableMesh: THREE.InstancedMesh;
  private readonly brainMesh: THREE.InstancedMesh;
  private readonly staghornMesh: THREE.InstancedMesh;
  private readonly seaFanMesh: THREE.InstancedMesh;
  private readonly grassMesh: THREE.InstancedMesh;
  private readonly kelpMesh: THREE.InstancedMesh;

  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly slots: ReefChunkSlot[] = [];
  private readonly freeSlotIndices: number[] = [];
  private centerChunkX = Number.NaN;
  private centerChunkZ = Number.NaN;

  constructor(assetLoader?: AssetLoader, sonarUniforms?: SonarPulseUniforms) {
    this.group = new THREE.Group();
    this.group.name = 'CoralReefBiome';

    const resolveAsset = (
      id: string,
      buildFallbackGeo: () => THREE.BufferGeometry,
      fallbackMat: THREE.MeshStandardMaterial,
    ): { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } => {
      const override = assetLoader?.getInstancedAsset(id) ?? null;
      if (override) {
        const mat = override.material.clone();
        this.materials.push(mat);
        fallbackMat.dispose();
        return { geo: override.geometry, mat };
      }
      const geo = buildFallbackGeo();
      this.geometries.push(geo);
      this.materials.push(fallbackMat);
      return { geo, mat: fallbackMat };
    };

    // 1. Reef Boulders / Limestone Outcrops
    const { geo: boulderGeo, mat: boulderMat } = resolveAsset(
      'boulder',
      buildBoulderGeometry,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.04,
        flatShading: true,
      }),
    );
    applyUnderwaterCaustics(boulderMat, this.sharedUniforms, { intensity: 0.3, scale: 1.0 });
    if (sonarUniforms) applySonarPulse(boulderMat, sonarUniforms);

    this.boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, BOULDER_COUNT);
    this.boulderMesh.name = 'ReefBoulders';
    applyInfiniteBounds(this.boulderMesh);
    this.batches.push({ mesh: this.boulderMesh, maxCount: 0 });
    this.group.add(this.boulderMesh);

    // 2. Hard Corals (Table, Brain, Staghorn)
    const makeHardCoralMesh = (
      assetId: string,
      name: string,
      buildGeo: () => THREE.BufferGeometry,
      capacity: number,
    ): THREE.InstancedMesh => {
      const { geo, mat } = resolveAsset(
        assetId,
        buildGeo,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.78,
          metalness: 0.05,
        }),
      );
      applyUnderwaterCaustics(mat, this.sharedUniforms, { intensity: 0.34, scale: 1.05 });
      if (sonarUniforms) applySonarPulse(mat, sonarUniforms);
      const mesh = new THREE.InstancedMesh(geo, mat, capacity);
      mesh.name = name;
      applyInfiniteBounds(mesh);
      this.batches.push({ mesh, maxCount: 0 });
      this.group.add(mesh);
      return mesh;
    };

    this.tableMesh = makeHardCoralMesh('tableCoral', 'TableCorals', buildTableCoralGeometry, TABLE_CORAL_COUNT);
    this.brainMesh = makeHardCoralMesh('brainCoral', 'BrainCorals', buildBrainCoralGeometry, BRAIN_CORAL_COUNT);
    this.staghornMesh = makeHardCoralMesh('staghornCoral', 'StaghornCorals', buildStaghornCoralGeometry, STAGHORN_CORAL_COUNT);

    // 3. Soft Corals / Sea Fans (sway + caustics)
    const { geo: seaFanGeo, mat: seaFanMat } = resolveAsset(
      'seaFan',
      buildSeaFanGeometry,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.74,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }),
    );
    applyUnderwaterSway(seaFanMat, this.sharedUniforms, {
      amplitude: 0.18,
      frequency: 1.35,
      maxHeight: 1.7,
    });
    applyUnderwaterCaustics(seaFanMat, this.sharedUniforms, { intensity: 0.28, scale: 1.0 });
    if (sonarUniforms) applySonarPulse(seaFanMat, sonarUniforms);

    this.seaFanMesh = new THREE.InstancedMesh(seaFanGeo, seaFanMat, SEA_FAN_COUNT);
    this.seaFanMesh.name = 'SeaFans';
    applyInfiniteBounds(this.seaFanMesh);
    this.batches.push({ mesh: this.seaFanMesh, maxCount: 0 });
    this.group.add(this.seaFanMesh);

    // 4. Seagrass / Kelp Tufts (sway, DoubleSide, sandy flats)
    const { geo: grassGeo, mat: grassMat } = resolveAsset(
      'seagrass',
      buildSeagrassTuftGeometry,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    );
    applyUnderwaterSway(grassMat, this.sharedUniforms, {
      amplitude: 0.24,
      frequency: 1.55,
      maxHeight: 1.6,
    });
    if (sonarUniforms) applySonarPulse(grassMat, sonarUniforms);

    this.grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, SEAGRASS_COUNT);
    this.grassMesh.name = 'SeagrassTufts';
    applyInfiniteBounds(this.grassMesh);
    this.batches.push({ mesh: this.grassMesh, maxCount: 0 });
    this.group.add(this.grassMesh);

    // 5. Tall Giant Kelp Stalks (10–18m towering stalks)
    const { geo: kelpGeo, mat: kelpMat } = resolveAsset(
      'giantKelp',
      () => {
        const g = new THREE.CylinderGeometry(0.08, 0.14, 14.0, 5, 10);
        g.translate(0, 7.0, 0);
        return g;
      },
      new THREE.MeshStandardMaterial({
        color: '#3f7d4e',
        roughness: 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    );
    applyUnderwaterSway(kelpMat, this.sharedUniforms, {
      maxHeight: 14.0,
      amplitude: 0.95,
      frequency: 0.45,
    });
    if (sonarUniforms) applySonarPulse(kelpMat, sonarUniforms);

    this.kelpMesh = new THREE.InstancedMesh(kelpGeo, kelpMat, KELP_COUNT);
    this.kelpMesh.name = 'GiantKelpForest';
    applyInfiniteBounds(this.kelpMesh);
    this.batches.push({ mesh: this.kelpMesh, maxCount: 0 });
    this.group.add(this.kelpMesh);

    for (let i = 0; i < REEF_SLOT_COUNT; i++) {
      this.slots.push({ cx: 0, cz: 0, active: false });
    }
    this.batches[0].maxCount = BOULDER_COUNT;
    this.batches[1].maxCount = TABLE_CORAL_COUNT;
    this.batches[2].maxCount = BRAIN_CORAL_COUNT;
    this.batches[3].maxCount = STAGHORN_CORAL_COUNT;
    this.batches[4].maxCount = SEA_FAN_COUNT;
    this.batches[5].maxCount = SEAGRASS_COUNT;
    this.batches[6].maxCount = KELP_COUNT;

    this.update(0, 0, 54, 0, 0);
  }

  private parkInstance(mesh: THREE.InstancedMesh, index: number): void {
    this.dummy.position.set(0, -10000, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(index, this.dummy.matrix);
  }

  private populateChunkSlot(
    slotIdx: number,
    cx: number,
    cz: number,
    worldOriginX: number,
    worldOriginZ: number,
  ): void {
    const slot = this.slots[slotIdx];
    slot.cx = cx;
    slot.cz = cz;
    slot.active = true;

    const baseWorldX = cx * REEF_CHUNK_SIZE;
    const baseWorldZ = cz * REEF_CHUNK_SIZE;
    const dummy = this.dummy;
    const color = this.color;

    // 1. Boulders — deterministic per-chunk seed & world coordinates
    {
      const rng = createRng(hashChunkSeed(cx, cz, SALT_BOULDER));
      const palette = ['#7d8882', '#6b7778', '#8d8776', '#5c696d'];
      const start = slotIdx * BOULDERS_PER_CHUNK;
      let placed = 0;
      let attempts = 0;
      while (placed < BOULDERS_PER_CHUNK && attempts < BOULDERS_PER_CHUNK * 10) {
        attempts++;
        const wx = baseWorldX + rng() * REEF_CHUNK_SIZE;
        const wz = baseWorldZ + rng() * REEF_CHUNK_SIZE;
        if (isNearSpawn(wx, wz)) continue;
        const y = getTerrainHeight(wx, wz);
        const slope = getTerrainSlope(wx, wz);
        if (y < -120 || y > -4 || slope >= 0.78) continue;

        const s = 0.8 + rng() * 2.1;
        dummy.position.set(wx - worldOriginX, y - s * 0.28, wz - worldOriginZ);
        dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
        dummy.scale.set(s * (0.85 + rng() * 0.45), s * (0.65 + rng() * 0.55), s * (0.85 + rng() * 0.45));
        dummy.updateMatrix();
        this.boulderMesh.setMatrixAt(start + placed, dummy.matrix);
        color.set(palette[Math.floor(rng() * palette.length)]);
        this.boulderMesh.setColorAt(start + placed, color);
        placed++;
      }
      for (let i = placed; i < BOULDERS_PER_CHUNK; i++) {
        this.parkInstance(this.boulderMesh, start + i);
      }
    }

    // 2. Hard Corals (Table, Brain, Staghorn)
    const coralPalette = ['#c87a5e', '#d1a15c', '#a96b7c', '#6c9c87', '#b8856b', '#879468'];
    const placeHard = (
      mesh: THREE.InstancedMesh,
      salt: number,
      perChunk: number,
      minScale: number,
      maxScale: number,
      embedOffset: number,
    ): void => {
      const rng = createRng(hashChunkSeed(cx, cz, salt));
      const start = slotIdx * perChunk;
      let cPlaced = 0;
      let cAttempts = 0;
      while (cPlaced < perChunk && cAttempts < perChunk * 12) {
        cAttempts++;
        const wx = baseWorldX + rng() * REEF_CHUNK_SIZE;
        const wz = baseWorldZ + rng() * REEF_CHUNK_SIZE;
        if (isNearSpawn(wx, wz)) continue;
        const y = getTerrainHeight(wx, wz);
        const slope = getTerrainSlope(wx, wz);
        if (y < -42 || y > -6 || slope >= 0.55) continue;

        const s = minScale + rng() * (maxScale - minScale);
        dummy.position.set(wx - worldOriginX, y - embedOffset * s, wz - worldOriginZ);
        dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
        dummy.scale.set(s, s * (0.85 + rng() * 0.3), s);
        dummy.updateMatrix();
        mesh.setMatrixAt(start + cPlaced, dummy.matrix);
        color.set(coralPalette[Math.floor(rng() * coralPalette.length)]);
        color.offsetHSL((rng() - 0.5) * 0.03, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.06);
        mesh.setColorAt(start + cPlaced, color);
        cPlaced++;
      }
      for (let i = cPlaced; i < perChunk; i++) {
        this.parkInstance(mesh, start + i);
      }
    };

    placeHard(this.tableMesh, SALT_TABLE, TABLE_CORAL_PER_CHUNK, 0.75, 1.85, 0.18);
    placeHard(this.brainMesh, SALT_BRAIN, BRAIN_CORAL_PER_CHUNK, 0.65, 1.65, 0.22);
    placeHard(this.staghornMesh, SALT_STAGHORN, STAGHORN_CORAL_PER_CHUNK, 0.7, 1.6, 0.14);

    // 3. Sea Fans
    {
      const rng = createRng(hashChunkSeed(cx, cz, SALT_SEA_FAN));
      const palette = ['#b46a64', '#a56e8c', '#c18e58', '#6a9688'];
      const start = slotIdx * SEA_FAN_PER_CHUNK;
      let fPlaced = 0;
      let fAttempts = 0;
      while (fPlaced < SEA_FAN_PER_CHUNK && fAttempts < SEA_FAN_PER_CHUNK * 12) {
        fAttempts++;
        const wx = baseWorldX + rng() * REEF_CHUNK_SIZE;
        const wz = baseWorldZ + rng() * REEF_CHUNK_SIZE;
        if (isNearSpawn(wx, wz)) continue;
        const y = getTerrainHeight(wx, wz);
        const slope = getTerrainSlope(wx, wz);
        if (y < -68 || y > -7 || slope >= 0.62) continue;

        const s = 0.65 + rng() * 1.1;
        dummy.position.set(wx - worldOriginX, y - 0.12 * s, wz - worldOriginZ);
        dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        this.seaFanMesh.setMatrixAt(start + fPlaced, dummy.matrix);
        color.set(palette[Math.floor(rng() * palette.length)]);
        this.seaFanMesh.setColorAt(start + fPlaced, color);
        fPlaced++;
      }
      for (let i = fPlaced; i < SEA_FAN_PER_CHUNK; i++) {
        this.parkInstance(this.seaFanMesh, start + i);
      }
    }

    // 4. Seagrass Tufts
    {
      const rng = createRng(hashChunkSeed(cx, cz, SALT_SEAGRASS));
      const palette = ['#4b7e54', '#5c8c58', '#6a9150', '#3f6e4e', '#769156'];
      const start = slotIdx * SEAGRASS_PER_CHUNK;
      let gPlaced = 0;
      let gAttempts = 0;
      while (gPlaced < SEAGRASS_PER_CHUNK && gAttempts < SEAGRASS_PER_CHUNK * 8) {
        gAttempts++;
        const wx = baseWorldX + rng() * REEF_CHUNK_SIZE;
        const wz = baseWorldZ + rng() * REEF_CHUNK_SIZE;
        if (isNearSpawn(wx, wz, 6)) continue;
        const y = getTerrainHeight(wx, wz);
        const slope = getTerrainSlope(wx, wz);
        if (y < -36 || y > -7 || slope >= 0.35) continue;

        const s = 0.65 + rng() * 0.9;
        dummy.position.set(wx - worldOriginX, y - 0.08, wz - worldOriginZ);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s, s * (0.75 + rng() * 0.6), s);
        dummy.updateMatrix();
        this.grassMesh.setMatrixAt(start + gPlaced, dummy.matrix);
        color.set(palette[Math.floor(rng() * palette.length)]);
        color.offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.05);
        this.grassMesh.setColorAt(start + gPlaced, color);
        gPlaced++;
      }
      for (let i = gPlaced; i < SEAGRASS_PER_CHUNK; i++) {
        this.parkInstance(this.grassMesh, start + i);
      }
    }

    // 5. Giant Kelp Forest
    {
      const rng = createRng(hashChunkSeed(cx, cz, SALT_KELP));
      const palette = ['#2f6b3e', '#3c7a49', '#4a8543', '#27593a'];
      const start = slotIdx * KELP_PER_CHUNK;
      let kPlaced = 0;
      let attempts = 0;
      while (kPlaced < KELP_PER_CHUNK && attempts < KELP_PER_CHUNK * 12) {
        attempts++;
        const wx = baseWorldX + rng() * REEF_CHUNK_SIZE;
        const wz = baseWorldZ + rng() * REEF_CHUNK_SIZE;
        const y = getTerrainHeight(wx, wz);
        const slope = getTerrainSlope(wx, wz);
        if (y < -48 || y > -9 || slope >= 0.45) continue;

        const heightScale = 0.72 + rng() * 0.58;
        dummy.position.set(wx - worldOriginX, y - 0.3, wz - worldOriginZ);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(0.85 + rng() * 0.45, heightScale, 0.85 + rng() * 0.45);
        dummy.updateMatrix();
        this.kelpMesh.setMatrixAt(start + kPlaced, dummy.matrix);
        color.set(palette[Math.floor(rng() * palette.length)]);
        this.kelpMesh.setColorAt(start + kPlaced, color);
        kPlaced++;
      }
      for (let i = kPlaced; i < KELP_PER_CHUNK; i++) {
        this.parkInstance(this.kelpMesh, start + i);
      }
    }
  }

  private markAllBatchesDirty(): void {
    for (let i = 0; i < this.batches.length; i++) {
      const mesh = this.batches[i].mesh;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private applyDensityCounts(): void {
    for (let i = 0; i < this.batches.length; i++) {
      const batch = this.batches[i];
      // Keep full capacity active so chunk slots stay contiguous and visible props never pop out.
      batch.mesh.count = batch.maxCount;
    }
  }

  public shiftOrigin(dx: number, dz: number): void {
    for (let b = 0; b < this.batches.length; b++) {
      const mesh = this.batches[b].mesh;
      const arr = mesh.instanceMatrix.array as Float32Array;
      const count = mesh.count;
      for (let i = 0; i < count; i++) {
        const base = i * 16;
        arr[base + 12] -= dx;
        arr[base + 14] -= dz;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public setDensityScale(_scale: number): void {
    this.applyDensityCounts();
  }

  public update(
    elapsedTime: number,
    worldX = 0,
    worldZ = 54,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    this.sharedUniforms.uTime.value = elapsedTime;
    const targetCx = Math.floor(worldX / REEF_CHUNK_SIZE);
    const targetCz = Math.floor(worldZ / REEF_CHUNK_SIZE);
    if (targetCx === this.centerChunkX && targetCz === this.centerChunkZ) {
      return;
    }

    const isInitial = Number.isNaN(this.centerChunkX);
    this.centerChunkX = targetCx;
    this.centerChunkZ = targetCz;

    this.freeSlotIndices.length = 0;
    for (let i = 0; i < REEF_SLOT_COUNT; i++) {
      const slot = this.slots[i];
      if (
        !slot.active ||
        isInitial ||
        Math.abs(slot.cx - targetCx) > REEF_GRID_RADIUS ||
        Math.abs(slot.cz - targetCz) > REEF_GRID_RADIUS
      ) {
        slot.active = false;
        this.freeSlotIndices.push(i);
      }
    }

    let changed = false;
    let freeCursor = 0;
    for (let dz = -REEF_GRID_RADIUS; dz <= REEF_GRID_RADIUS; dz++) {
      for (let dx = -REEF_GRID_RADIUS; dx <= REEF_GRID_RADIUS; dx++) {
        const cx = targetCx + dx;
        const cz = targetCz + dz;
        let exists = false;
        for (let i = 0; i < REEF_SLOT_COUNT; i++) {
          const slot = this.slots[i];
          if (slot.active && slot.cx === cx && slot.cz === cz) {
            exists = true;
            break;
          }
        }
        if (!exists && freeCursor < this.freeSlotIndices.length) {
          const slotIdx = this.freeSlotIndices[freeCursor++];
          this.populateChunkSlot(slotIdx, cx, cz, worldOriginX, worldOriginZ);
          changed = true;
        }
      }
    }

    if (changed) {
      this.markAllBatchesDirty();
      this.applyDensityCounts();
    }
  }

  public getInspectableTargets(): Array<{ object: THREE.Object3D; speciesKey: 'tableCoral' | 'brainCoral' | 'staghornCoral' | 'seaFan' }> {
    const map: Record<string, 'tableCoral' | 'brainCoral' | 'staghornCoral' | 'seaFan'> = {
      TableCorals: 'tableCoral',
      BrainCorals: 'brainCoral',
      StaghornCorals: 'staghornCoral',
      SeaFans: 'seaFan',
    };
    const out: Array<{ object: THREE.Object3D; speciesKey: 'tableCoral' | 'brainCoral' | 'staghornCoral' | 'seaFan' }> = [];
    for (let i = 0; i < this.group.children.length; i++) {
      const child = this.group.children[i];
      const key = map[child.name];
      if (key) out.push({ object: child, speciesKey: key });
    }
    return out;
  }

  public dispose(): void {
    for (let i = 0; i < this.batches.length; i++) {
      this.batches[i].mesh.dispose();
    }
    this.batches.length = 0;
    for (const geo of this.geometries) {
      geo.dispose();
    }
    for (const mat of this.materials) {
      mat.dispose();
    }
    this.group.clear();
  }
}
