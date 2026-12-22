import * as THREE from 'three';
import { CruiserSimulation } from '../sim/cruisers';
import {
  applyAnglerfishShader,
  applyMantaSwimShader,
  applySharkSwimShader,
  applySquidBiolumShader,
  applyTurtleSwimShader,
  createSiphonophoreMaterial,
  type MegafaunaUniforms,
} from '../shaders/megafauna.glsl';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _bankQuat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _forward = new THREE.Vector3(0, 0, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _right = new THREE.Vector3();
const _correctedUp = new THREE.Vector3();
const _basis = new THREE.Matrix4();

export type MegafaunaSpeciesKey =
  | 'giantMantaRay'
  | 'greenSeaTurtle'
  | 'greyReefShark'
  | 'fireflySquid'
  | 'humpbackAnglerfish'
  | 'giantSiphonophore';

/**
 * Merges non-indexed BufferGeometries preserving position, normal, and optional custom float attribute.
 */
function mergeGeometriesWithMask(
  parts: Array<{ geometry: THREE.BufferGeometry; escaMask?: number }>,
  includeEscaMask = false,
): THREE.BufferGeometry {
  const nonIndexed = parts.map((p) => ({
    geo: p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone(),
    escaMask: p.escaMask ?? 0,
  }));

  let totalVerts = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    totalVerts += nonIndexed[i].geo.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const escaMasks = includeEscaMask ? new Float32Array(totalVerts) : null;
  let offset = 0;

  for (let i = 0; i < nonIndexed.length; i++) {
    const { geo, escaMask } = nonIndexed[i];
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const count = geo.attributes.position.count;
    positions.set(geo.attributes.position.array as Float32Array, offset * 3);
    normals.set(geo.attributes.normal.array as Float32Array, offset * 3);
    if (escaMasks) {
      escaMasks.fill(escaMask, offset, offset + count);
    }
    offset += count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (escaMasks) {
    merged.setAttribute('aEscaMask', new THREE.BufferAttribute(escaMasks, 1));
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * 0: Giant Oceanic Manta Ray (+Z nose, +Y dorsal).
 */
function buildMantaGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  // Diamond flattened disc body + wingspan along X
  const disc = new THREE.SphereGeometry(1.0, 20, 12);
  disc.scale(2.8, 0.22, 1.55);
  disc.rotateY(0);
  parts.push({ geometry: disc });

  // Taper wingtips slightly swept back
  const posAttr = disc.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const span = Math.abs(x) / 2.8;
    posAttr.setZ(i, z * (1.0 - span * 0.58) - span * 0.65);
  }
  disc.computeVertexNormals();

  // Cephalic lobes projecting forward (+Z)
  for (const side of [-1, 1]) {
    const lobe = new THREE.BoxGeometry(0.22, 0.16, 0.72);
    lobe.rotateY(side * 0.14);
    lobe.translate(side * 0.42, -0.04, 1.62);
    parts.push({ geometry: lobe });
  }

  // Slender whip tail (-Z)
  const tail = new THREE.ConeGeometry(0.11, 3.2, 6);
  tail.rotateX(-Math.PI * 0.5);
  tail.translate(0, -0.02, -2.5);
  parts.push({ geometry: tail });

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 1: Green Sea Turtle (+Z head, +Y shell top).
 */
function buildTurtleGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  // Sculpted oval carapace
  const shell = new THREE.SphereGeometry(0.68, 14, 10);
  shell.scale(0.88, 0.42, 1.25);
  shell.translate(0, 0.08, -0.02);
  parts.push({ geometry: shell });

  // Head (+Z)
  const head = new THREE.SphereGeometry(0.22, 10, 8);
  head.scale(0.88, 0.78, 1.22);
  head.translate(0, 0.02, 0.96);
  parts.push({ geometry: head });

  // Front paddle flippers (swept outward & slightly back)
  for (const side of [-1, 1]) {
    const front = new THREE.SphereGeometry(0.32, 10, 6);
    front.scale(2.1, 0.16, 0.62);
    front.rotateY(side * -0.45);
    front.translate(side * 0.88, -0.02, 0.34);
    parts.push({ geometry: front });

    // Hind flippers
    const hind = new THREE.SphereGeometry(0.2, 8, 6);
    hind.scale(1.15, 0.14, 0.55);
    hind.rotateY(side * 0.55);
    hind.translate(side * 0.44, -0.04, -0.82);
    parts.push({ geometry: hind });
  }

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 2: Grey Reef Shark (+Z snout, +Y dorsal fin).
 */
function buildSharkGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  // Streamlined fusiform torso
  const body = new THREE.SphereGeometry(0.45, 16, 10);
  body.scale(0.76, 0.86, 4.1);
  parts.push({ geometry: body });

  // Iconic dorsal fin
  const dorsal = new THREE.ConeGeometry(0.28, 0.92, 4);
  dorsal.scale(0.22, 1.0, 1.35);
  dorsal.rotateX(-0.34);
  dorsal.translate(0, 0.62, 0.12);
  parts.push({ geometry: dorsal });

  // Swept pectoral fins
  for (const side of [-1, 1]) {
    const pec = new THREE.ConeGeometry(0.22, 1.25, 4);
    pec.scale(0.2, 1.0, 1.25);
    pec.rotateZ(side * -1.25);
    pec.rotateY(side * -0.35);
    pec.translate(side * 0.66, -0.18, 0.42);
    parts.push({ geometry: pec });
  }

  // Heterocercal tail fin (upper & lower lobes)
  const upperTail = new THREE.ConeGeometry(0.22, 1.22, 4);
  upperTail.scale(0.18, 1.0, 1.0);
  upperTail.rotateX(-Math.PI * 0.64);
  upperTail.translate(0, 0.34, -2.02);
  parts.push({ geometry: upperTail });

  const lowerTail = new THREE.ConeGeometry(0.18, 0.72, 4);
  lowerTail.scale(0.18, 1.0, 1.0);
  lowerTail.rotateX(-Math.PI * 0.36);
  lowerTail.translate(0, -0.18, -1.92);
  parts.push({ geometry: lowerTail });

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 3: Firefly Squid (+Z mantle tip, -Z trailing arms).
 */
function buildSquidGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  // Torpedo mantle
  const mantle = new THREE.ConeGeometry(0.16, 0.72, 10);
  mantle.rotateX(Math.PI * 0.5);
  mantle.translate(0, 0, 0.24);
  parts.push({ geometry: mantle });

  // Side mantle fins
  for (const side of [-1, 1]) {
    const fin = new THREE.ConeGeometry(0.14, 0.32, 4);
    fin.scale(0.22, 0.22, 1.0);
    fin.rotateZ(side * Math.PI * 0.5);
    fin.translate(side * 0.14, 0, 0.34);
    parts.push({ geometry: fin });
  }

  // Trailing arm cluster (-Z)
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const arm = new THREE.ConeGeometry(0.032, 0.68, 4);
    arm.rotateX(-Math.PI * 0.5);
    arm.translate(Math.cos(angle) * 0.085, Math.sin(angle) * 0.085, -0.44);
    parts.push({ geometry: arm });
  }

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 4: Humpback Anglerfish (+Z mouth/lure, +Y dorsal illicium + glowing esca bulb).
 */
function buildAnglerfishGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry; escaMask?: number }> = [];

  // Globular body
  const body = new THREE.SphereGeometry(0.68, 16, 12);
  body.scale(0.88, 0.92, 1.18);
  parts.push({ geometry: body, escaMask: 0 });

  // Prominent lower jaw (+Z)
  const jaw = new THREE.SphereGeometry(0.46, 12, 8);
  jaw.scale(0.95, 0.36, 0.92);
  jaw.translate(0, -0.26, 0.56);
  parts.push({ geometry: jaw, escaMask: 0 });

  // Tail fin (-Z)
  const tail = new THREE.ConeGeometry(0.32, 0.85, 5);
  tail.scale(0.18, 1.2, 1.0);
  tail.rotateX(-Math.PI * 0.5);
  tail.translate(0, 0.04, -1.02);
  parts.push({ geometry: tail, escaMask: 0 });

  // Arching dorsal illicium stalk
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.45, 0.25),
    new THREE.Vector3(0, 0.92, 0.62),
    new THREE.Vector3(0, 0.68, 1.16),
    new THREE.Vector3(0, 0.34, 1.32),
  ]);
  const stalk = new THREE.TubeGeometry(stalkCurve, 10, 0.032, 6, false);
  parts.push({ geometry: stalk, escaMask: 0 });

  // High-HDR glowing esca lure bulb
  const esca = new THREE.SphereGeometry(0.12, 10, 8);
  esca.translate(0, 0.3, 1.34);
  parts.push({ geometry: esca, escaMask: 1 });

  const merged = mergeGeometriesWithMask(parts, true);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 5: Giant Siphonophore — long sinuous colonial ribbon (12m length along -Z).
 */
function buildSiphonophoreGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(12.0, 0.72, 48, 4);
  // Rotate so length runs along Z (u.x from 0 head at +Z to 1 tail at -Z)
  geo.rotateY(Math.PI * 0.5);
  geo.computeBoundingSphere();
  return geo;
}

interface MegafaunaBatch {
  mesh: THREE.InstancedMesh;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  cruiserIndices: Int32Array;
  speciesKey: MegafaunaSpeciesKey;
}

export class MegafaunaSystem {
  public readonly group = new THREE.Group();
  private readonly sim: CruiserSimulation;
  private readonly uniforms: MegafaunaUniforms = { uTime: { value: 0 } };
  private readonly batches: MegafaunaBatch[] = [];

  constructor() {
    this.group.name = 'MegafaunaSystem';
    this.sim = new CruiserSimulation();

    // Group cruiser indices by speciesIndex
    const speciesLists: number[][] = [[], [], [], [], [], []];
    for (let i = 0; i < this.sim.totalCount; i++) {
      speciesLists[this.sim.speciesIndices[i]].push(i);
    }

    const mantaMat = new THREE.MeshStandardMaterial({
      color: 0x2c3c52,
      roughness: 0.48,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    applyMantaSwimShader(mantaMat, this.uniforms);

    const turtleMat = new THREE.MeshStandardMaterial({
      color: 0x4b6e49,
      roughness: 0.62,
      metalness: 0.06,
    });
    applyTurtleSwimShader(turtleMat, this.uniforms);

    const sharkMat = new THREE.MeshStandardMaterial({
      color: 0x6f7e8e,
      roughness: 0.36,
      metalness: 0.22,
    });
    applySharkSwimShader(sharkMat, this.uniforms);

    const squidMat = new THREE.MeshStandardMaterial({
      color: 0x243a5c,
      emissive: 0x0a2e52,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.18,
    });
    applySquidBiolumShader(squidMat, this.uniforms);

    const anglerMat = new THREE.MeshStandardMaterial({
      color: 0x1b1614,
      roughness: 0.72,
      metalness: 0.1,
    });
    applyAnglerfishShader(anglerMat, this.uniforms);

    const siphonophoreMat = createSiphonophoreMaterial(this.uniforms);

    const specs: Array<{
      name: string;
      speciesKey: MegafaunaSpeciesKey;
      geometry: THREE.BufferGeometry;
      material: THREE.Material;
    }> = [
      {
        name: 'MantaRayCruisers',
        speciesKey: 'giantMantaRay',
        geometry: buildMantaGeometry(),
        material: mantaMat,
      },
      {
        name: 'SeaTurtleCruisers',
        speciesKey: 'greenSeaTurtle',
        geometry: buildTurtleGeometry(),
        material: turtleMat,
      },
      {
        name: 'ReefSharkCruisers',
        speciesKey: 'greyReefShark',
        geometry: buildSharkGeometry(),
        material: sharkMat,
      },
      {
        name: 'FireflySquidPods',
        speciesKey: 'fireflySquid',
        geometry: buildSquidGeometry(),
        material: squidMat,
      },
      {
        name: 'AnglerfishCruisers',
        speciesKey: 'humpbackAnglerfish',
        geometry: buildAnglerfishGeometry(),
        material: anglerMat,
      },
      {
        name: 'SiphonophoreChains',
        speciesKey: 'giantSiphonophore',
        geometry: buildSiphonophoreGeometry(),
        material: siphonophoreMat,
      },
    ];

    for (let s = 0; s < specs.length; s++) {
      const indices = speciesLists[s];
      const count = indices.length;
      if (count === 0) {
        specs[s].geometry.dispose();
        specs[s].material.dispose();
        continue;
      }

      const spec = specs[s];
      const phases = new Float32Array(count);
      const cruiserIndices = new Int32Array(count);

      for (let i = 0; i < count; i++) {
        const cIdx = indices[i];
        cruiserIndices[i] = cIdx;
        phases[i] = this.sim.phases[cIdx];
      }

      spec.geometry.setAttribute('aCruiserPhase', new THREE.InstancedBufferAttribute(phases, 1));
      spec.geometry.computeBoundingSphere();

      const mesh = new THREE.InstancedMesh(spec.geometry, spec.material, count);
      mesh.name = spec.name;
      mesh.frustumCulled = false;
      mesh.boundingSphere = null;

      this.batches.push({
        mesh,
        geometry: spec.geometry,
        material: spec.material,
        cruiserIndices,
        speciesKey: spec.speciesKey,
      });
      this.group.add(mesh);
    }

    this.syncMatrices();
  }

  public setDensityScale(scale: number): void {
    const clamped = Math.max(0.25, Math.min(1, scale));
    for (let b = 0; b < this.batches.length; b++) {
      const batch = this.batches[b];
      const maxCount = batch.cruiserIndices.length;
      const minKeep = Math.min(2, maxCount);
      batch.mesh.count = Math.max(minKeep, Math.round(maxCount * clamped));
    }
  }

  public update(dt: number, elapsedTime: number, cameraPos: THREE.Vector3): void {
    this.uniforms.uTime.value = elapsedTime;
    this.sim.update(dt, elapsedTime, cameraPos.x, cameraPos.y, cameraPos.z);
    this.syncMatrices();
  }

  private syncMatrices(): void {
    const pos = this.sim.positions;
    const dir = this.sim.directions;
    const bank = this.sim.bankAngles;
    const scales = this.sim.scales;

    for (let b = 0; b < this.batches.length; b++) {
      const batch = this.batches[b];
      const mesh = batch.mesh;
      const cruiserIndices = batch.cruiserIndices;
      const count = cruiserIndices.length;

      for (let i = 0; i < count; i++) {
        const idx = cruiserIndices[i];
        const i3 = idx * 3;

        _pos.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
        _dir.set(dir[i3], dir[i3 + 1], dir[i3 + 2]);
        const lenSq = _dir.lengthSq();
        if (lenSq > 0.0001) {
          _dir.multiplyScalar(1 / Math.sqrt(lenSq));
        } else {
          _dir.copy(_forward);
        }

        if (Math.abs(_dir.y) > 0.96) {
          _right.set(1, 0, 0).cross(_dir).normalize();
        } else {
          _right.crossVectors(_up, _dir).normalize();
        }
        _correctedUp.crossVectors(_dir, _right);
        _basis.makeBasis(_right, _correctedUp, _dir);
        _quat.setFromRotationMatrix(_basis);

        // Apply natural banking roll around local forward axis (+Z)
        _bankQuat.setFromAxisAngle(_forward, bank[idx]);
        _quat.multiply(_bankQuat);

        const s = scales[idx];
        _scale.set(s, s, s);
        _mat4.compose(_pos, _quat, _scale);
        mesh.setMatrixAt(i, _mat4);
      }

      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getInspectableTargets(): Array<{ object: THREE.Object3D; speciesKey: MegafaunaSpeciesKey }> {
    const out: Array<{ object: THREE.Object3D; speciesKey: MegafaunaSpeciesKey }> = [];
    for (let i = 0; i < this.batches.length; i++) {
      out.push({ object: this.batches[i].mesh, speciesKey: this.batches[i].speciesKey });
    }
    return out;
  }

  public dispose(): void {
    for (let i = 0; i < this.batches.length; i++) {
      const batch = this.batches[i];
      batch.geometry.dispose();
      batch.material.dispose();
      batch.mesh.dispose();
    }
    this.batches.length = 0;
    this.group.clear();
  }
}
