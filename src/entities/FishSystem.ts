import * as THREE from 'three';
import { BoidsSimulation } from '../sim/boids';
import { applyFishSwimShader, type FishSwimUniforms } from '../shaders/fishSwim.glsl';
import { applyInfiniteBounds } from './InspectRegistry';
import type { AssetLoader } from '../engine/AssetLoader';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _forward = new THREE.Vector3(0, 0, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _right = new THREE.Vector3();
const _correctedUp = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _color = new THREE.Color();

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Merges an array of non-indexed BufferGeometries with position & normal attributes.
 */
function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  for (let i = 0; i < nonIndexed.length; i++) {
    totalVerts += nonIndexed[i].attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i];
    if (!g.attributes.normal) g.computeVertexNormals();
    const posArr = g.attributes.position.array as Float32Array;
    const normArr = g.attributes.normal.array as Float32Array;
    positions.set(posArr, offset * 3);
    normals.set(normArr, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

/**
 * Species 0: Slender Reef Anthias / Chromis (+Z nose, -Z forked tail).
 */
function buildAnthiasGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const body = new THREE.SphereGeometry(0.22, 10, 8);
  body.scale(0.55, 0.92, 2.35);
  body.translate(0, 0, 0.06);
  parts.push(body);

  // Forked tail fin
  const upperTail = new THREE.ConeGeometry(0.11, 0.42, 4);
  upperTail.scale(0.28, 1.0, 1.0);
  upperTail.rotateX(-Math.PI * 0.58);
  upperTail.translate(0, 0.1, -0.58);
  parts.push(upperTail);

  const lowerTail = new THREE.ConeGeometry(0.11, 0.42, 4);
  lowerTail.scale(0.28, 1.0, 1.0);
  lowerTail.rotateX(-Math.PI * 0.42);
  lowerTail.translate(0, -0.1, -0.58);
  parts.push(lowerTail);

  // Subtle dorsal fin
  const dorsal = new THREE.ConeGeometry(0.12, 0.28, 4);
  dorsal.scale(0.2, 1.0, 1.4);
  dorsal.rotateX(-0.35);
  dorsal.translate(0, 0.22, -0.05);
  parts.push(dorsal);

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Species 1: Deeper-bodied Reef Fusilier / Tang (+Z nose, -Z tail).
 */
function buildFusilierGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const body = new THREE.SphereGeometry(0.26, 10, 8);
  body.scale(0.45, 1.18, 2.05);
  body.translate(0, 0, 0.04);
  parts.push(body);

  const tail = new THREE.ConeGeometry(0.18, 0.42, 4);
  tail.scale(0.26, 1.35, 1.0);
  tail.rotateX(-Math.PI * 0.5);
  tail.translate(0, 0, -0.58);
  parts.push(tail);

  const dorsal = new THREE.ConeGeometry(0.16, 0.34, 4);
  dorsal.scale(0.18, 1.0, 1.85);
  dorsal.rotateX(-0.28);
  dorsal.translate(0, 0.29, -0.04);
  parts.push(dorsal);

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Species 2: Sleek Twilight Lanternfish (+Z nose, -Z tail).
 */
function buildLanternfishGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const body = new THREE.SphereGeometry(0.19, 10, 8);
  body.scale(0.5, 0.78, 2.65);
  body.translate(0, 0, 0.08);
  parts.push(body);

  const tail = new THREE.ConeGeometry(0.14, 0.4, 4);
  tail.scale(0.24, 1.15, 1.0);
  tail.rotateX(-Math.PI * 0.5);
  tail.translate(0, 0, -0.58);
  parts.push(tail);

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Adds a per-vertex color attribute computed from vertex positions.
 */
function addVertexColors(
  geometry: THREE.BufferGeometry,
  colorFn: (x: number, y: number, z: number, out: THREE.Color) => void,
): THREE.BufferGeometry {
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Species 3: Ocellaris Clownfish — compact rounded body with bold orange/white stripes.
 */
function buildClownfishGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const body = new THREE.SphereGeometry(0.28, 12, 9);
  body.scale(0.52, 1.05, 1.72);
  body.translate(0, 0, 0.04);
  parts.push(body);

  const tail = new THREE.ConeGeometry(0.19, 0.36, 5);
  tail.scale(0.25, 1.12, 1.0);
  tail.rotateX(-Math.PI * 0.5);
  tail.translate(0, 0, -0.52);
  parts.push(tail);

  const dorsal = new THREE.ConeGeometry(0.15, 0.24, 4);
  dorsal.scale(0.22, 1.0, 1.85);
  dorsal.rotateX(-0.22);
  dorsal.translate(0, 0.3, -0.02);
  parts.push(dorsal);

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());

  return addVertexColors(merged, (_x, _y, z, out) => {
    // Three crisp white vertical bars over vibrant clownfish orange with subtle dark trims
    const inFrontBar = z > 0.2 && z < 0.31;
    const inMidBar = z > -0.09 && z < 0.03;
    const inTailBar = z > -0.4 && z < -0.3;
    const nearEdge =
      Math.abs(z - 0.2) < 0.022 ||
      Math.abs(z - 0.31) < 0.022 ||
      Math.abs(z + 0.09) < 0.022 ||
      Math.abs(z - 0.03) < 0.022;
    if (inFrontBar || inMidBar || inTailBar) {
      out.setHex(0xffffff);
    } else if (nearEdge) {
      out.setHex(0x1f1916);
    } else {
      out.setHex(0xff6b1a);
    }
  });
}

/**
 * Species 4: Threadfin Butterflyfish — high disc-shaped profile with white/yellow/dark accent coloring.
 */
function buildButterflyfishGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const body = new THREE.SphereGeometry(0.32, 12, 10);
  body.scale(0.34, 1.38, 1.48);
  body.translate(0, 0, 0.0);
  parts.push(body);

  // Subtle pointed snout (+Z)
  const snout = new THREE.ConeGeometry(0.11, 0.26, 6);
  snout.rotateX(Math.PI * 0.5);
  snout.translate(0, -0.02, 0.52);
  parts.push(snout);

  const tail = new THREE.ConeGeometry(0.16, 0.34, 4);
  tail.scale(0.22, 1.25, 1.0);
  tail.rotateX(-Math.PI * 0.5);
  tail.translate(0, 0, -0.54);
  parts.push(tail);

  const dorsal = new THREE.ConeGeometry(0.18, 0.36, 4);
  dorsal.scale(0.18, 1.0, 1.6);
  dorsal.rotateX(-0.32);
  dorsal.translate(0, 0.38, -0.08);
  parts.push(dorsal);

  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());

  return addVertexColors(merged, (_x, y, z, out) => {
    // Dark vertical eye bar on front head
    if (z > 0.22 && z < 0.34 && y > -0.22) {
      out.setHex(0x1c2129);
    } else if (z < -0.1 || y > 0.14) {
      // Bright yellow posterior & dorsal region
      out.setHex(0xffd23f);
    } else if (z < -0.42 && Math.abs(y) < 0.22) {
      out.setHex(0xffc021);
    } else {
      // Crisp pearl-white anterior flanks
      out.setHex(0xf7f7f2);
    }
  });
}

interface SpeciesBatch {
  mesh: THREE.InstancedMesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  boidIndices: Int32Array;
  ownsGeometry: boolean;
}

export class FishSystem {
  public readonly group = new THREE.Group();
  private readonly sim: BoidsSimulation;
  private readonly uniforms: FishSwimUniforms = { uTime: { value: 0 } };
  private readonly batches: SpeciesBatch[] = [];

  constructor(assetLoader?: AssetLoader) {
    this.group.name = 'FishSystem';
    this.sim = new BoidsSimulation();

    const rng = createRng(987654);

    // Group boid indices by species
    const speciesLists: number[][] = [[], [], [], [], []];
    for (let i = 0; i < this.sim.totalCount; i++) {
      speciesLists[this.sim.speciesIndices[i]].push(i);
    }

    const specs = [
      {
        assetId: 'reefAnthias',
        name: 'ReefAnthiasSchool',
        buildGeometry: buildAnthiasGeometry,
        fallbackMaterial: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.42,
          metalness: 0.1,
        }),
        palette: [0xff7a3d, 0xff9b4a, 0xff5f6d, 0xffbe55],
        swimOptions: { frequency: 9.2, amplitude: 0.21, waveLength: 4.5, headPivot: 0.12 },
      },
      {
        assetId: 'reefFusilier',
        name: 'ReefFusilierSchool',
        buildGeometry: buildFusilierGeometry,
        fallbackMaterial: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.36,
          metalness: 0.18,
        }),
        palette: [0x2980e8, 0x1ea8e8, 0x3664d9, 0xf2c94c],
        swimOptions: { frequency: 8.2, amplitude: 0.19, waveLength: 4.0, headPivot: 0.14 },
      },
      {
        assetId: 'twilightLanternfish',
        name: 'TwilightLanternfishSchool',
        buildGeometry: buildLanternfishGeometry,
        fallbackMaterial: new THREE.MeshStandardMaterial({
          color: 0x4b6a88,
          emissive: 0x22d0ff,
          emissiveIntensity: 1.55,
          roughness: 0.28,
          metalness: 0.45,
        }),
        palette: [0x6fdcff, 0x4bb8e8, 0x8deaff, 0x5aa0d6],
        swimOptions: { frequency: 6.4, amplitude: 0.17, waveLength: 3.8, headPivot: 0.13 },
      },
      {
        assetId: 'ocellarisClownfish',
        name: 'ClownfishSchool',
        buildGeometry: buildClownfishGeometry,
        fallbackMaterial: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.38,
          metalness: 0.08,
        }),
        palette: [0xffffff, 0xfff5ee, 0xffe8dc],
        swimOptions: { frequency: 9.8, amplitude: 0.22, waveLength: 4.8, headPivot: 0.14 },
      },
      {
        assetId: 'threadfinButterflyfish',
        name: 'ButterflyfishSchool',
        buildGeometry: buildButterflyfishGeometry,
        fallbackMaterial: new THREE.MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: 0.34,
          metalness: 0.12,
        }),
        palette: [0xffffff, 0xfff9e8, 0xf5f8ff],
        swimOptions: { frequency: 7.4, amplitude: 0.18, waveLength: 4.2, headPivot: 0.12 },
      },
    ];

    for (let s = 0; s < specs.length; s++) {
      const indices = speciesLists[s];
      const count = indices.length;
      const spec = specs[s];
      if (count === 0) {
        spec.fallbackMaterial.dispose();
        continue;
      }

      const override = assetLoader?.getInstancedAsset(spec.assetId) ?? null;
      const geometry = override ? override.geometry : spec.buildGeometry();
      const material = override ? override.material.clone() : spec.fallbackMaterial;
      if (override) {
        spec.fallbackMaterial.dispose();
      }
      applyFishSwimShader(material, this.uniforms, spec.swimOptions);

      const swimParams = new Float32Array(count * 2);
      const boidIndices = new Int32Array(count);

      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.name = spec.name;
      applyInfiniteBounds(mesh);

      for (let i = 0; i < count; i++) {
        const bIdx = indices[i];
        boidIndices[i] = bIdx;
        swimParams[i * 2] = this.sim.phases[bIdx];
        swimParams[i * 2 + 1] = 0.82 + rng() * 0.36;

        const hex = spec.palette[Math.floor(rng() * spec.palette.length)];
        _color.setHex(hex);
        mesh.setColorAt(i, _color);
      }

      geometry.setAttribute('aSwimParams', new THREE.InstancedBufferAttribute(swimParams, 2));
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }

      this.batches.push({
        mesh,
        geometry,
        material,
        boidIndices,
        ownsGeometry: override === null,
      });
      this.group.add(mesh);
    }

    // Initialize instance matrices immediately
    this.syncMatrices();
  }

  public shiftOrigin(dx: number, dz: number): void {
    this.sim.shiftOrigin(dx, dz);
  }

  public setDensityScale(scale: number): void {
    const clamped = Math.max(0.1, Math.min(1, scale));
    for (let b = 0; b < this.batches.length; b++) {
      const batch = this.batches[b];
      batch.mesh.count = Math.max(1, Math.round(batch.boidIndices.length * clamped));
    }
  }

  public update(
    dt: number,
    elapsedTime: number,
    cameraPos: THREE.Vector3,
    sharkPositions?: Float32Array,
    sharkCount = 0,
    fwdX = 0,
    fwdZ = -1,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    this.uniforms.uTime.value = elapsedTime;
    this.sim.update(
      dt,
      cameraPos.x,
      cameraPos.y,
      cameraPos.z,
      sharkPositions,
      sharkCount,
      fwdX,
      fwdZ,
      worldOriginX,
      worldOriginZ,
    );
    this.syncMatrices();
  }

  private syncMatrices(): void {
    const pos = this.sim.positions;
    const vel = this.sim.velocities;
    const scales = this.sim.scales;

    for (let b = 0; b < this.batches.length; b++) {
      const batch = this.batches[b];
      const mesh = batch.mesh;
      const boidIndices = batch.boidIndices;
      const count = boidIndices.length;

      for (let i = 0; i < count; i++) {
        const idx = boidIndices[i];
        const i3 = idx * 3;

        _pos.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
        _dir.set(vel[i3], vel[i3 + 1], vel[i3 + 2]);
        const lenSq = _dir.lengthSq();
        if (lenSq > 0.0001) {
          _dir.multiplyScalar(1 / Math.sqrt(lenSq));
        } else {
          _dir.copy(_forward);
        }

        // Build orthonormal basis with +Z forward and world +Y up (guarded near vertical)
        if (Math.abs(_dir.y) > 0.96) {
          _right.set(1, 0, 0).cross(_dir).normalize();
        } else {
          _right.crossVectors(_up, _dir).normalize();
        }
        _correctedUp.crossVectors(_dir, _right);
        _basis.makeBasis(_right, _correctedUp, _dir);
        _quat.setFromRotationMatrix(_basis);

        const s = scales[idx];
        _scale.set(s, s, s);
        _mat4.compose(_pos, _quat, _scale);
        mesh.setMatrixAt(i, _mat4);
      }

      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getInspectableTargets(): Array<{
    object: THREE.Object3D;
    speciesKey: 'reefAnthias' | 'reefFusilier' | 'twilightLanternfish' | 'ocellarisClownfish' | 'threadfinButterflyfish';
  }> {
    const map: Record<
      string,
      'reefAnthias' | 'reefFusilier' | 'twilightLanternfish' | 'ocellarisClownfish' | 'threadfinButterflyfish'
    > = {
      ReefAnthiasSchool: 'reefAnthias',
      ReefFusilierSchool: 'reefFusilier',
      TwilightLanternfishSchool: 'twilightLanternfish',
      ClownfishSchool: 'ocellarisClownfish',
      ButterflyfishSchool: 'threadfinButterflyfish',
    };
    const out: Array<{
      object: THREE.Object3D;
      speciesKey: 'reefAnthias' | 'reefFusilier' | 'twilightLanternfish' | 'ocellarisClownfish' | 'threadfinButterflyfish';
    }> = [];
    for (let i = 0; i < this.batches.length; i++) {
      const mesh = this.batches[i].mesh;
      const key = map[mesh.name];
      if (key) out.push({ object: mesh, speciesKey: key });
    }
    return out;
  }

  public dispose(): void {
    for (let i = 0; i < this.batches.length; i++) {
      const batch = this.batches[i];
      if (batch.ownsGeometry) batch.geometry.dispose();
      batch.material.dispose();
      batch.mesh.dispose();
    }
    this.batches.length = 0;
    this.group.clear();
  }
}
