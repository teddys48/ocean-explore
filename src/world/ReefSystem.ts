import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLAYABLE_BOUND, getTerrainHeight, getTerrainSlope } from '../sim/terrainMath';
import { applyUnderwaterCaustics } from '../shaders/caustics.glsl';
import { applyUnderwaterSway } from '../shaders/sway.glsl';

const SPAWN_X = 0;
const SPAWN_Z = 54;
const SPAWN_CLEAR_RADIUS = 10;

const BOULDER_COUNT = 300;
const TABLE_CORAL_COUNT = 160;
const BRAIN_CORAL_COUNT = 180;
const STAGHORN_CORAL_COUNT = 160;
const SEA_FAN_COUNT = 300;
const SEAGRASS_COUNT = 1450;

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

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'CoralReefBiome';

    const rng = createRng(20261222);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    // 1. Reef Boulders / Limestone Outcrops
    const boulderGeo = buildBoulderGeometry();
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    });
    applyUnderwaterCaustics(boulderMat, this.sharedUniforms, { intensity: 0.3, scale: 1.0 });
    this.geometries.push(boulderGeo);
    this.materials.push(boulderMat);

    const boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, BOULDER_COUNT);
    boulderMesh.name = 'ReefBoulders';
    const boulderPalette = ['#7d8882', '#6b7778', '#8d8776', '#5c696d'];
    let placed = 0;
    let attempts = 0;
    while (placed < BOULDER_COUNT && attempts < BOULDER_COUNT * 18) {
      attempts++;
      const x = (rng() * 2 - 1) * (PLAYABLE_BOUND - 14);
      const z = -45 + rng() * (PLAYABLE_BOUND + 30);
      if (isNearSpawn(x, z)) continue;
      const y = getTerrainHeight(x, z);
      const slope = getTerrainSlope(x, z);
      if (y < -55 || y > -5 || slope >= 0.65) continue;

      const s = 0.8 + rng() * 2.1;
      dummy.position.set(x, y - s * 0.28, z);
      dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      dummy.scale.set(s * (0.85 + rng() * 0.45), s * (0.65 + rng() * 0.55), s * (0.85 + rng() * 0.45));
      dummy.updateMatrix();
      boulderMesh.setMatrixAt(placed, dummy.matrix);
      color.set(boulderPalette[Math.floor(rng() * boulderPalette.length)]);
      boulderMesh.setColorAt(placed, color);
      placed++;
    }
    boulderMesh.count = placed;
    boulderMesh.instanceMatrix.needsUpdate = true;
    if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;
    this.batches.push({ mesh: boulderMesh, maxCount: placed });
    this.group.add(boulderMesh);

    // 2. Hard Corals (Table, Brain, Staghorn) — strictly Sunlight Zone Y: -7 to -29
    const coralPalette = ['#c87a5e', '#d1a15c', '#a96b7c', '#6c9c87', '#b8856b', '#879468'];

    const placeHardCoralBatch = (
      name: string,
      geo: THREE.BufferGeometry,
      count: number,
      minScale: number,
      maxScale: number,
      embedOffset: number,
    ): void => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.78,
        metalness: 0.05,
      });
      applyUnderwaterCaustics(mat, this.sharedUniforms, { intensity: 0.34, scale: 1.05 });
      this.geometries.push(geo);
      this.materials.push(mat);

      const mesh = new THREE.InstancedMesh(geo, mat, count);
      mesh.name = name;
      let cPlaced = 0;
      let cAttempts = 0;
      while (cPlaced < count && cAttempts < count * 22) {
        cAttempts++;
        const x = (rng() * 2 - 1) * (PLAYABLE_BOUND - 24);
        const z = -10 + rng() * (PLAYABLE_BOUND - 10);
        if (isNearSpawn(x, z)) continue;
        const y = getTerrainHeight(x, z);
        const slope = getTerrainSlope(x, z);
        if (y < -29 || y > -7 || slope >= 0.42) continue;

        const s = minScale + rng() * (maxScale - minScale);
        dummy.position.set(x, y - embedOffset * s, z);
        dummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
        dummy.scale.set(s, s * (0.85 + rng() * 0.3), s);
        dummy.updateMatrix();
        mesh.setMatrixAt(cPlaced, dummy.matrix);
        color.set(coralPalette[Math.floor(rng() * coralPalette.length)]);
        color.offsetHSL((rng() - 0.5) * 0.03, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.06);
        mesh.setColorAt(cPlaced, color);
        cPlaced++;
      }
      mesh.count = cPlaced;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.batches.push({ mesh, maxCount: cPlaced });
      this.group.add(mesh);
    };

    placeHardCoralBatch('TableCorals', buildTableCoralGeometry(), TABLE_CORAL_COUNT, 0.75, 1.85, 0.18);
    placeHardCoralBatch('BrainCorals', buildBrainCoralGeometry(), BRAIN_CORAL_COUNT, 0.65, 1.65, 0.22);
    placeHardCoralBatch('StaghornCorals', buildStaghornCoralGeometry(), STAGHORN_CORAL_COUNT, 0.7, 1.6, 0.14);

    // 3. Soft Corals / Sea Fans (sway + caustics)
    const seaFanGeo = buildSeaFanGeometry();
    const seaFanMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    applyUnderwaterSway(seaFanMat, this.sharedUniforms, {
      amplitude: 0.18,
      frequency: 1.35,
      maxHeight: 1.7,
    });
    applyUnderwaterCaustics(seaFanMat, this.sharedUniforms, { intensity: 0.28, scale: 1.0 });
    this.geometries.push(seaFanGeo);
    this.materials.push(seaFanMat);

    const seaFanMesh = new THREE.InstancedMesh(seaFanGeo, seaFanMat, SEA_FAN_COUNT);
    seaFanMesh.name = 'SeaFans';
    const fanPalette = ['#b46a64', '#a56e8c', '#c18e58', '#6a9688'];
    let fPlaced = 0;
    let fAttempts = 0;
    while (fPlaced < SEA_FAN_COUNT && fAttempts < SEA_FAN_COUNT * 24) {
      fAttempts++;
      const x = (rng() * 2 - 1) * (PLAYABLE_BOUND - 20);
      const z = -18 + rng() * (PLAYABLE_BOUND - 2);
      if (isNearSpawn(x, z)) continue;
      const y = getTerrainHeight(x, z);
      const slope = getTerrainSlope(x, z);
      if (y < -32 || y > -8 || slope >= 0.5) continue;

      const s = 0.65 + rng() * 1.1;
      dummy.position.set(x, y - 0.12 * s, z);
      dummy.rotation.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      seaFanMesh.setMatrixAt(fPlaced, dummy.matrix);
      color.set(fanPalette[Math.floor(rng() * fanPalette.length)]);
      seaFanMesh.setColorAt(fPlaced, color);
      fPlaced++;
    }
    seaFanMesh.count = fPlaced;
    seaFanMesh.instanceMatrix.needsUpdate = true;
    if (seaFanMesh.instanceColor) seaFanMesh.instanceColor.needsUpdate = true;
    this.batches.push({ mesh: seaFanMesh, maxCount: fPlaced });
    this.group.add(seaFanMesh);

    // 4. Seagrass / Kelp Tufts (sway, DoubleSide, sandy flats)
    const grassGeo = buildSeagrassTuftGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    applyUnderwaterSway(grassMat, this.sharedUniforms, {
      amplitude: 0.24,
      frequency: 1.55,
      maxHeight: 1.6,
    });
    this.geometries.push(grassGeo);
    this.materials.push(grassMat);

    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, SEAGRASS_COUNT);
    grassMesh.name = 'SeagrassTufts';
    const grassPalette = ['#4b7e54', '#5c8c58', '#6a9150', '#3f6e4e', '#769156'];
    let gPlaced = 0;
    let gAttempts = 0;
    while (gPlaced < SEAGRASS_COUNT && gAttempts < SEAGRASS_COUNT * 16) {
      gAttempts++;
      const x = (rng() * 2 - 1) * (PLAYABLE_BOUND - 24);
      const z = -6 + rng() * (PLAYABLE_BOUND - 14);
      if (isNearSpawn(x, z, 6)) continue;
      const y = getTerrainHeight(x, z);
      const slope = getTerrainSlope(x, z);
      if (y < -26 || y > -8 || slope >= 0.25) continue;

      const s = 0.65 + rng() * 0.9;
      dummy.position.set(x, y - 0.08, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.75 + rng() * 0.6), s);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(gPlaced, dummy.matrix);
      color.set(grassPalette[Math.floor(rng() * grassPalette.length)]);
      color.offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.05);
      grassMesh.setColorAt(gPlaced, color);
      gPlaced++;
    }
    grassMesh.count = gPlaced;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.batches.push({ mesh: grassMesh, maxCount: gPlaced });
    this.group.add(grassMesh);
  }

  public setDensityScale(scale: number): void {
    const clamped = Math.max(0.1, Math.min(1, scale));
    for (let i = 0; i < this.batches.length; i++) {
      const batch = this.batches[i];
      batch.mesh.count = Math.max(1, Math.round(batch.maxCount * clamped));
    }
  }

  public update(elapsedTime: number): void {
    this.sharedUniforms.uTime.value = elapsedTime;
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
