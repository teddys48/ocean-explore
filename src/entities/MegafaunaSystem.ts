import * as THREE from 'three';
import { CruiserSimulation } from '../sim/cruisers';
import { applyInfiniteBounds } from './InspectRegistry';
import {
  applyAnglerfishShader,
  applyDumboOctopusShader,
  applyGiantSquidShader,
  applyHammerheadSwimShader,
  applyMantaSwimShader,
  applyOarfishSwimShader,
  applySharkSwimShader,
  applySquidBiolumShader,
  applySunfishSwimShader,
  applyTurtleSwimShader,
  applyVampireSquidShader,
  applyWhaleSwimShader,
  createSiphonophoreMaterial,
  type MegafaunaUniforms,
} from '../shaders/megafauna.glsl';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import type { AnimatedHeroHandle, AssetLoader } from '../engine/AssetLoader';
import type { InkCloudSystem } from './InkCloudSystem';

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
  | 'giantSiphonophore'
  | 'humpbackWhale'
  | 'giantOarfish'
  | 'giantSquid'
  | 'dumboOctopus'
  | 'hammerheadShark'
  | 'oceanSunfish'
  | 'vampireSquid';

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

/**
 * 6: Humpback Whale (+Z snout, +Y dorsal hump, wide tail fluke & long pectoral fins).
 */
function buildWhaleGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  const body = new THREE.SphereGeometry(2.1, 20, 14);
  body.scale(0.95, 0.85, 3.8);
  parts.push({ geometry: body });

  // Head/rostrum taper (+Z)
  const head = new THREE.SphereGeometry(1.5, 14, 10);
  head.scale(0.95, 0.65, 2.2);
  head.translate(0, 0.1, 5.2);
  parts.push({ geometry: head });

  // Long signature pectoral fins
  for (const side of [-1, 1]) {
    const pec = new THREE.BoxGeometry(4.6, 0.28, 1.35);
    pec.rotateY(side * -0.42);
    pec.rotateZ(side * -0.14);
    pec.translate(side * 3.1, -0.55, 2.1);
    parts.push({ geometry: pec });
  }

  // Small dorsal ridge hump
  const dorsal = new THREE.ConeGeometry(0.55, 0.9, 5);
  dorsal.scale(0.35, 1.0, 1.8);
  dorsal.rotateX(-0.35);
  dorsal.translate(0, 1.75, -2.4);
  parts.push({ geometry: dorsal });

  // Wide horizontal tail fluke (-Z)
  const fluke = new THREE.BoxGeometry(5.6, 0.22, 1.9);
  fluke.scale(1.0, 1.0, 0.85);
  fluke.translate(0, 0.05, -7.8);
  parts.push({ geometry: fluke });

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 7: Giant Oarfish (+Z head, elongated metallic-silver ribbon 10m along Z).
 */
function buildOarfishGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  const ribbon = new THREE.BoxGeometry(0.22, 0.62, 10.2);
  parts.push({ geometry: ribbon });

  // Crimson dorsal crest along top
  const crest = new THREE.BoxGeometry(0.1, 0.34, 9.6);
  crest.translate(0, 0.44, -0.1);
  parts.push({ geometry: crest });

  // Head crown rays (+Z)
  const crown = new THREE.ConeGeometry(0.28, 1.15, 5);
  crown.scale(0.22, 1.0, 1.0);
  crown.rotateX(-0.55);
  crown.translate(0, 0.68, 4.95);
  parts.push({ geometry: crown });

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 8: Giant Squid (+Z mantle, -Z sweeping tentacles).
 */
function buildGiantSquidGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  const mantle = new THREE.ConeGeometry(0.75, 4.2, 12);
  mantle.rotateX(Math.PI * 0.5);
  mantle.translate(0, 0, 1.6);
  parts.push({ geometry: mantle });

  for (const side of [-1, 1]) {
    const fin = new THREE.ConeGeometry(0.65, 1.6, 4);
    fin.scale(0.24, 0.24, 1.0);
    fin.rotateZ(side * Math.PI * 0.5);
    fin.translate(side * 0.62, 0, 2.2);
    parts.push({ geometry: fin });
  }

  // Sweeping tentacles (-Z)
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const len = i < 2 ? 6.2 : 3.8;
    const arm = new THREE.ConeGeometry(0.11, len, 5);
    arm.rotateX(-Math.PI * 0.5);
    arm.translate(Math.cos(angle) * 0.36, Math.sin(angle) * 0.36, -0.4 - len * 0.5);
    parts.push({ geometry: arm });
  }

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 9: Dumbo Octopus (+Z forward, +Y bell with charming lateral ear fins).
 */
function buildDumboOctopusGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  const bell = new THREE.SphereGeometry(0.58, 14, 10);
  bell.scale(1.0, 0.92, 1.05);
  parts.push({ geometry: bell });

  // Webbed skirt base
  const skirt = new THREE.ConeGeometry(0.76, 0.48, 10);
  skirt.translate(0, -0.32, 0);
  parts.push({ geometry: skirt });

  // Signature flapping ear fins
  for (const side of [-1, 1]) {
    const ear = new THREE.SphereGeometry(0.28, 10, 8);
    ear.scale(1.75, 0.22, 0.72);
    ear.translate(side * 0.62, 0.24, 0.05);
    parts.push({ geometry: ear });
  }

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 10: Scalloped Hammerhead Shark (+Z cephalofoil head, +Y tall dorsal fin).
 */
function buildHammerheadGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  // Sleek fusiform body
  const body = new THREE.SphereGeometry(0.46, 16, 10);
  body.scale(0.72, 0.84, 4.35);
  parts.push({ geometry: body });

  // Distinctive T-shaped cephalofoil head
  const hammer = new THREE.BoxGeometry(2.15, 0.22, 0.54);
  hammer.translate(0, 0.04, 1.92);
  parts.push({ geometry: hammer });

  // Tall curved dorsal fin
  const dorsal = new THREE.ConeGeometry(0.32, 1.28, 4);
  dorsal.scale(0.2, 1.0, 1.45);
  dorsal.rotateX(-0.32);
  dorsal.translate(0, 0.82, 0.16);
  parts.push({ geometry: dorsal });

  // Pectoral fins
  for (const side of [-1, 1]) {
    const pec = new THREE.ConeGeometry(0.24, 1.38, 4);
    pec.scale(0.18, 1.0, 1.2);
    pec.rotateZ(side * -1.25);
    pec.rotateY(side * -0.32);
    pec.translate(side * 0.72, -0.18, 0.44);
    parts.push({ geometry: pec });
  }

  // Swept heterocercal tail
  const upperTail = new THREE.ConeGeometry(0.24, 1.45, 4);
  upperTail.scale(0.18, 1.0, 1.0);
  upperTail.rotateX(-Math.PI * 0.64);
  upperTail.translate(0, 0.44, -2.18);
  parts.push({ geometry: upperTail });

  const lowerTail = new THREE.ConeGeometry(0.18, 0.82, 4);
  lowerTail.scale(0.16, 1.0, 1.0);
  lowerTail.rotateX(-Math.PI * 0.36);
  lowerTail.translate(0, -0.26, -2.02);
  parts.push({ geometry: lowerTail });

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 11: Ocean Sunfish / Mola mola (+Z mouth, +Y tall compressed disc + long dorsal/anal fins).
 */
function buildSunfishGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  // Compressed disc body
  const disc = new THREE.SphereGeometry(1.15, 16, 12);
  disc.scale(0.32, 1.05, 1.18);
  parts.push({ geometry: disc });

  // Tall dorsal fin
  const dorsal = new THREE.ConeGeometry(0.38, 1.85, 6);
  dorsal.scale(0.22, 1.0, 1.2);
  dorsal.rotateX(-0.18);
  dorsal.translate(0, 1.72, -0.45);
  parts.push({ geometry: dorsal });

  // Tall anal fin
  const anal = new THREE.ConeGeometry(0.34, 1.72, 6);
  anal.scale(0.22, 1.0, 1.15);
  anal.rotateX(Math.PI + 0.18);
  anal.translate(0, -1.65, -0.45);
  parts.push({ geometry: anal });

  // Blunt clavus (scalloped tail edge)
  const clavus = new THREE.BoxGeometry(0.22, 1.55, 0.42);
  clavus.translate(0, 0, -1.25);
  parts.push({ geometry: clavus });

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

/**
 * 12: Vampire Squid (+Z mantle with ear-like fins, -Z webbed velvety cloak).
 */
function buildVampireSquidGeometry(): THREE.BufferGeometry {
  const parts: Array<{ geometry: THREE.BufferGeometry }> = [];

  // Rounded deep-sea mantle head
  const mantle = new THREE.SphereGeometry(0.54, 14, 10);
  mantle.scale(0.95, 0.9, 1.25);
  mantle.translate(0, 0.04, 0.25);
  parts.push({ geometry: mantle });

  // Webbed umbrella cloak trailing -Z
  const cloak = new THREE.ConeGeometry(0.92, 1.48, 10, 2, true);
  cloak.rotateX(Math.PI * 0.5);
  cloak.translate(0, 0.0, -0.58);
  parts.push({ geometry: cloak });

  // Signature ear-like fins
  for (const side of [-1, 1]) {
    const ear = new THREE.SphereGeometry(0.26, 8, 6);
    ear.scale(1.65, 0.18, 0.65);
    ear.translate(side * 0.64, 0.18, 0.38);
    parts.push({ geometry: ear });
  }

  const merged = mergeGeometriesWithMask(parts);
  parts.forEach((p) => p.geometry.dispose());
  return merged;
}

interface MegafaunaBatch {
  mesh: THREE.InstancedMesh;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  cruiserIndices: Int32Array;
  speciesKey: MegafaunaSpeciesKey;
  ownsGeometry: boolean;
}

interface MegafaunaHeroEntry {
  cruiserIndex: number;
  speciesKey: MegafaunaSpeciesKey;
  handle: AnimatedHeroHandle;
}

export class MegafaunaSystem {
  public readonly group = new THREE.Group();
  private readonly sim: CruiserSimulation;
  private readonly uniforms: MegafaunaUniforms = {
    uTime: { value: 0 },
    uAnglerLightDim: { value: 1.0 },
  };
  private readonly batches: MegafaunaBatch[] = [];
  private readonly heroEntries: MegafaunaHeroEntry[] = [];
  private readonly inkCooldowns: Float32Array;
  private readonly sharkIndices: Int32Array;
  private readonly whaleIndices: Int32Array;
  private vampireSquidIndices: Int32Array = new Int32Array(0);
  private vampireFlareAttr: THREE.InstancedBufferAttribute | null = null;
  private vampireFlareValues: Float32Array = new Float32Array(0);
  public readonly sharkPositions: Float32Array;
  public readonly sharkCount: number;

  constructor(sonarUniforms?: SonarPulseUniforms, assetLoader?: AssetLoader) {
    this.group.name = 'MegafaunaSystem';
    this.sim = new CruiserSimulation();
    this.inkCooldowns = new Float32Array(this.sim.totalCount);

    // Group cruiser indices by speciesIndex (0..12)
    const speciesLists: number[][] = [[], [], [], [], [], [], [], [], [], [], [], [], []];
    for (let i = 0; i < this.sim.totalCount; i++) {
      speciesLists[this.sim.speciesIndices[i]].push(i);
    }

    this.sharkIndices = Int32Array.from(speciesLists[2]);
    this.sharkCount = this.sharkIndices.length;
    this.sharkPositions = new Float32Array(this.sharkCount * 3);
    this.whaleIndices = Int32Array.from(speciesLists[6]);

    const mantaMat = new THREE.MeshStandardMaterial({
      color: 0x2c3c52,
      roughness: 0.48,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    applyMantaSwimShader(mantaMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(mantaMat, sonarUniforms);

    const turtleMat = new THREE.MeshStandardMaterial({
      color: 0x4b6e49,
      roughness: 0.62,
      metalness: 0.06,
    });
    applyTurtleSwimShader(turtleMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(turtleMat, sonarUniforms);

    const sharkMat = new THREE.MeshStandardMaterial({
      color: 0x6f7e8e,
      roughness: 0.36,
      metalness: 0.22,
    });
    applySharkSwimShader(sharkMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(sharkMat, sonarUniforms);

    const squidMat = new THREE.MeshStandardMaterial({
      color: 0x243a5c,
      emissive: 0x0a2e52,
      emissiveIntensity: 0.45,
      roughness: 0.32,
      metalness: 0.18,
    });
    applySquidBiolumShader(squidMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(squidMat, sonarUniforms);

    const anglerMat = new THREE.MeshStandardMaterial({
      color: 0x1b1614,
      roughness: 0.72,
      metalness: 0.1,
    });
    applyAnglerfishShader(anglerMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(anglerMat, sonarUniforms);

    const siphonophoreMat = createSiphonophoreMaterial(this.uniforms);

    const whaleMat = new THREE.MeshStandardMaterial({
      color: 0x263547,
      roughness: 0.56,
      metalness: 0.1,
    });
    applyWhaleSwimShader(whaleMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(whaleMat, sonarUniforms);

    const oarfishMat = new THREE.MeshStandardMaterial({
      color: 0xc8d4e3,
      roughness: 0.24,
      metalness: 0.72,
    });
    applyOarfishSwimShader(oarfishMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(oarfishMat, sonarUniforms);

    const giantSquidMat = new THREE.MeshStandardMaterial({
      color: 0x5c2330,
      emissive: 0x1a0814,
      emissiveIntensity: 0.38,
      roughness: 0.38,
      metalness: 0.16,
    });
    applyGiantSquidShader(giantSquidMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(giantSquidMat, sonarUniforms);

    const dumboMat = new THREE.MeshStandardMaterial({
      color: 0xd9a7b8,
      emissive: 0x2b101a,
      emissiveIntensity: 0.22,
      roughness: 0.65,
      metalness: 0.04,
    });
    applyDumboOctopusShader(dumboMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(dumboMat, sonarUniforms);

    const hammerheadMat = new THREE.MeshStandardMaterial({
      color: 0x5c6f7e,
      roughness: 0.42,
      metalness: 0.16,
    });
    applyHammerheadSwimShader(hammerheadMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(hammerheadMat, sonarUniforms);

    const sunfishMat = new THREE.MeshStandardMaterial({
      color: 0x7a8a98,
      roughness: 0.54,
      metalness: 0.14,
    });
    applySunfishSwimShader(sunfishMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(sunfishMat, sonarUniforms);

    const vampireSquidMat = new THREE.MeshStandardMaterial({
      color: 0x4b1224,
      emissive: 0x1e050d,
      emissiveIntensity: 0.35,
      roughness: 0.62,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    applyVampireSquidShader(vampireSquidMat, this.uniforms);
    if (sonarUniforms) applySonarPulse(vampireSquidMat, sonarUniforms);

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
      {
        name: 'HumpbackWhaleCruisers',
        speciesKey: 'humpbackWhale',
        geometry: buildWhaleGeometry(),
        material: whaleMat,
      },
      {
        name: 'GiantOarfishCruisers',
        speciesKey: 'giantOarfish',
        geometry: buildOarfishGeometry(),
        material: oarfishMat,
      },
      {
        name: 'GiantSquidCruisers',
        speciesKey: 'giantSquid',
        geometry: buildGiantSquidGeometry(),
        material: giantSquidMat,
      },
      {
        name: 'DumboOctopusCruisers',
        speciesKey: 'dumboOctopus',
        geometry: buildDumboOctopusGeometry(),
        material: dumboMat,
      },
      {
        name: 'HammerheadSharkCruisers',
        speciesKey: 'hammerheadShark',
        geometry: buildHammerheadGeometry(),
        material: hammerheadMat,
      },
      {
        name: 'OceanSunfishCruisers',
        speciesKey: 'oceanSunfish',
        geometry: buildSunfishGeometry(),
        material: sunfishMat,
      },
      {
        name: 'VampireSquidCruisers',
        speciesKey: 'vampireSquid',
        geometry: buildVampireSquidGeometry(),
        material: vampireSquidMat,
      },
    ];

    for (let s = 0; s < specs.length; s++) {
      const indices = speciesLists[s];
      const count = indices.length;
      const spec = specs[s];
      if (count === 0) {
        spec.geometry.dispose();
        spec.material.dispose();
        continue;
      }

      // Path 2: Skinned animated hero clones for low-count megafauna when enabled in manifest
      if (assetLoader && count <= 4) {
        let createdAnyHero = false;
        for (let i = 0; i < count; i++) {
          const hero = assetLoader.createAnimatedHero(spec.speciesKey, sonarUniforms, false);
          if (!hero) break;
          createdAnyHero = true;
          this.heroEntries.push({
            cruiserIndex: indices[i],
            speciesKey: spec.speciesKey,
            handle: hero,
          });
          this.group.add(hero.group);
        }
        if (createdAnyHero) {
          spec.geometry.dispose();
          spec.material.dispose();
          continue;
        }
      }

      // Path 1: Instanced .glb override (merged single draw call) or procedural fallback
      const instancedOverride = assetLoader?.getInstancedAsset(spec.speciesKey) ?? null;
      const geometry = instancedOverride ? instancedOverride.geometry : spec.geometry;
      let material: THREE.Material = spec.material;
      const ownsGeometry = instancedOverride === null;

      if (instancedOverride) {
        spec.geometry.dispose();
        if (spec.speciesKey !== 'giantSiphonophore') {
          const clonedMat = instancedOverride.material.clone();
          if (spec.speciesKey === 'giantMantaRay') applyMantaSwimShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'greenSeaTurtle') applyTurtleSwimShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'greyReefShark') applySharkSwimShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'fireflySquid') applySquidBiolumShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'humpbackAnglerfish') applyAnglerfishShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'humpbackWhale') applyWhaleSwimShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'giantOarfish') applyOarfishSwimShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'giantSquid') applyGiantSquidShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'dumboOctopus') applyDumboOctopusShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'hammerheadShark') applyHammerheadSwimShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'oceanSunfish') applySunfishSwimShader(clonedMat, this.uniforms);
          else if (spec.speciesKey === 'vampireSquid') applyVampireSquidShader(clonedMat, this.uniforms);
          if (sonarUniforms) applySonarPulse(clonedMat, sonarUniforms);
          spec.material.dispose();
          material = clonedMat;
        }
      }

      const phases = new Float32Array(count);
      const cruiserIndices = new Int32Array(count);

      for (let i = 0; i < count; i++) {
        const cIdx = indices[i];
        cruiserIndices[i] = cIdx;
        phases[i] = this.sim.phases[cIdx];
      }

      geometry.setAttribute('aCruiserPhase', new THREE.InstancedBufferAttribute(phases, 1));
      if (spec.speciesKey === 'vampireSquid') {
        const flares = new Float32Array(count);
        const flareAttr = new THREE.InstancedBufferAttribute(flares, 1);
        geometry.setAttribute('aFlare', flareAttr);
        this.vampireSquidIndices = cruiserIndices;
        this.vampireFlareValues = flares;
        this.vampireFlareAttr = flareAttr;
      }
      geometry.computeBoundingSphere();

      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.name = spec.name;
      applyInfiniteBounds(mesh);

      this.batches.push({
        mesh,
        geometry,
        material,
        cruiserIndices,
        speciesKey: spec.speciesKey,
        ownsGeometry,
      });
      this.group.add(mesh);
    }

    this.syncMatrices();
  }

  public shiftOrigin(dx: number, dz: number): void {
    this.sim.shiftOrigin(dx, dz);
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

  public update(
    dt: number,
    elapsedTime: number,
    cameraPos: THREE.Vector3,
    flashlightOn = false,
    inkClouds?: InkCloudSystem,
    fwdX = 0,
    fwdZ = -1,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    this.uniforms.uTime.value = elapsedTime;
    // Anglerfish light sensitivity: dims slightly under dive flashlight, brighter in pitch dark
    const targetDim = flashlightOn ? 0.58 : 1.25;
    this.uniforms.uAnglerLightDim.value +=
      (targetDim - this.uniforms.uAnglerLightDim.value) * Math.min(1, dt * 3.0);

    this.sim.update(
      dt,
      elapsedTime,
      cameraPos.x,
      cameraPos.y,
      cameraPos.z,
      fwdX,
      fwdZ,
      worldOriginX,
      worldOriginZ,
    );

    // Sync zero-allocation shark position buffer for fish bait-ball reaction
    for (let i = 0; i < this.sharkCount; i++) {
      const idx = this.sharkIndices[i];
      const i3 = idx * 3;
      this.sharkPositions[i * 3] = this.sim.positions[i3];
      this.sharkPositions[i * 3 + 1] = this.sim.positions[i3 + 1];
      this.sharkPositions[i * 3 + 2] = this.sim.positions[i3 + 2];
    }

    // Defensive squid ink clouds (Firefly Squid = speciesIndex 3, Giant Squid = speciesIndex 8)
    if (inkClouds) {
      for (let i = 0; i < this.sim.totalCount; i++) {
        if (this.inkCooldowns[i] > 0) {
          this.inkCooldowns[i] -= dt;
          continue;
        }
        const sp = this.sim.speciesIndices[i];
        if (sp !== 3 && sp !== 8) continue;
        const i3 = i * 3;
        const dx = this.sim.positions[i3] - cameraPos.x;
        const dy = this.sim.positions[i3 + 1] - cameraPos.y;
        const dz = this.sim.positions[i3 + 2] - cameraPos.z;
        if (dx * dx + dy * dy + dz * dz < 42.25) {
          // 6.5m trigger radius
          inkClouds.emitPuff(this.sim.positions[i3], this.sim.positions[i3 + 1], this.sim.positions[i3 + 2]);
          this.inkCooldowns[i] = 12.0;
        }
      }
    }

    // Defensive vampire squid bioluminescent flare when diver approaches within ~8m
    if (this.vampireFlareAttr) {
      let anyChanged = false;
      const vsCount = this.vampireSquidIndices.length;
      const lerpRate = Math.min(1, dt * 4.5);
      for (let i = 0; i < vsCount; i++) {
        const idx = this.vampireSquidIndices[i];
        const i3 = idx * 3;
        const dx = this.sim.positions[i3] - cameraPos.x;
        const dy = this.sim.positions[i3 + 1] - cameraPos.y;
        const dz = this.sim.positions[i3 + 2] - cameraPos.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const targetFlare = distSq < 64.0 ? 1.0 : 0.0; // 8m trigger
        const prev = this.vampireFlareValues[i];
        const next = prev + (targetFlare - prev) * lerpRate;
        if (Math.abs(next - prev) > 0.002) {
          this.vampireFlareValues[i] = next;
          anyChanged = true;
        }
      }
      if (anyChanged) {
        this.vampireFlareAttr.needsUpdate = true;
      }
    }

    const heroCullDistSq = 140 * 140;
    const pos = this.sim.positions;
    for (let i = 0; i < this.heroEntries.length; i++) {
      const entry = this.heroEntries[i];
      const i3 = entry.cruiserIndex * 3;
      const dx = pos[i3] - cameraPos.x;
      const dy = pos[i3 + 1] - cameraPos.y;
      const dz = pos[i3 + 2] - cameraPos.z;
      const isVisible = dx * dx + dy * dy + dz * dz <= heroCullDistSq;
      entry.handle.group.visible = isVisible;
      if (isVisible) {
        entry.handle.mixer.update(dt);
      }
    }

    this.syncMatrices();
  }

  public getClosestWhaleDistance(cameraPos: THREE.Vector3): number {
    let bestSq = Infinity;
    for (let i = 0; i < this.whaleIndices.length; i++) {
      const i3 = this.whaleIndices[i] * 3;
      const dx = this.sim.positions[i3] - cameraPos.x;
      const dy = this.sim.positions[i3 + 1] - cameraPos.y;
      const dz = this.sim.positions[i3 + 2] - cameraPos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestSq) bestSq = dSq;
    }
    return bestSq < Infinity ? Math.sqrt(bestSq) : Infinity;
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

    // Sync skinned hero clones from cruiser sim (zero allocations)
    for (let i = 0; i < this.heroEntries.length; i++) {
      const entry = this.heroEntries[i];
      const idx = entry.cruiserIndex;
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

      _bankQuat.setFromAxisAngle(_forward, bank[idx]);
      _quat.multiply(_bankQuat);

      entry.handle.group.position.copy(_pos);
      entry.handle.group.quaternion.copy(_quat);
      const s = scales[idx];
      entry.handle.group.scale.set(s, s, s);
    }
  }

  public getInspectableTargets(): Array<{ object: THREE.Object3D; speciesKey: MegafaunaSpeciesKey }> {
    const out: Array<{ object: THREE.Object3D; speciesKey: MegafaunaSpeciesKey }> = [];
    for (let i = 0; i < this.batches.length; i++) {
      out.push({ object: this.batches[i].mesh, speciesKey: this.batches[i].speciesKey });
    }
    for (let i = 0; i < this.heroEntries.length; i++) {
      out.push({ object: this.heroEntries[i].handle.group, speciesKey: this.heroEntries[i].speciesKey });
    }
    return out;
  }

  public dispose(): void {
    for (let i = 0; i < this.heroEntries.length; i++) {
      this.heroEntries[i].handle.dispose();
    }
    this.heroEntries.length = 0;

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
