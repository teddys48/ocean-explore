import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBiomeSample, getTerrainHeight, sampleBiomeAt } from '../sim/terrainMath';
import { applyInfiniteBounds } from '../entities/InspectRegistry';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import { applyUnderwaterCaustics } from '../shaders/caustics.glsl';
import type { AssetLoader } from '../engine/AssetLoader';

export const MACRO_CELL_SIZE = 320;
const ACTIVE_RADIUS_CELLS = 1; // 3x3 macro-cells around diver
const MAX_CELLS = (ACTIVE_RADIUS_CELLS * 2 + 1) * (ACTIVE_RADIUS_CELLS * 2 + 1);

export type LandmarkKind = 'sea_arch' | 'shipwreck' | 'brine_pool' | 'bathysphere' | 'monolith';

export interface LandmarkInfo {
  cellX: number;
  cellZ: number;
  kind: LandmarkKind;
  name: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  distSq: number;
}

function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const _queryBiome = createBiomeSample();

/**
 * Pure deterministic query returning the POI inside a given macro-cell.
 */
export function getLandmarkInCell(cellX: number, cellZ: number, out: LandmarkInfo): void {
  const rx = hash2(cellX * 3 + 17, cellZ * 5 - 11);
  const rz = hash2(cellX * 7 - 23, cellZ * 2 + 31);
  const worldX = cellX * MACRO_CELL_SIZE + (rx - 0.5) * (MACRO_CELL_SIZE * 0.55);
  const worldZ = cellZ * MACRO_CELL_SIZE + (rz - 0.5) * (MACRO_CELL_SIZE * 0.55);

  sampleBiomeAt(worldX, worldZ, _queryBiome);
  const y = _queryBiome.terrainY;

  out.cellX = cellX;
  out.cellZ = cellZ;
  out.worldX = worldX;
  out.worldY = y;
  out.worldZ = worldZ;

  if (_queryBiome.biomeId === 'abyssal_basin' || y < -110) {
    if (rx > 0.55) {
      out.kind = 'bathysphere';
      out.name = 'Sunken Research Bathysphere';
    } else {
      out.kind = 'brine_pool';
      out.name = 'Abyssal Brine Pool';
    }
  } else if (
    (_queryBiome.biomeId === 'kelp_forest' || _queryBiome.biomeId === 'twilight_canyon') &&
    rz > 0.58
  ) {
    out.kind = 'monolith';
    out.name = 'Ancient Monolith Ruins';
  } else if (_queryBiome.biomeId === 'kelp_forest' || (y >= -42 && y <= -14 && rx > 0.45)) {
    out.kind = 'shipwreck';
    out.name = 'Sunken Shipwreck';
  } else {
    out.kind = 'sea_arch';
    out.name = 'Natural Sea Arch';
  }
}

/**
 * Pure deterministic query writing the nearest landmark to (worldX, worldZ) into `out`.
 */
export function getNearestLandmark(worldX: number, worldZ: number, out: LandmarkInfo): void {
  const cx = Math.floor((worldX + MACRO_CELL_SIZE * 0.5) / MACRO_CELL_SIZE);
  const cz = Math.floor((worldZ + MACRO_CELL_SIZE * 0.5) / MACRO_CELL_SIZE);

  let bestDistSq = Infinity;
  let bestKind: LandmarkKind = 'sea_arch';
  let bestName = 'Natural Sea Arch';
  let bestX = 0;
  let bestY = -20;
  let bestZ = 0;
  let bestCx = cx;
  let bestCz = cz;

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      getLandmarkInCell(cx + dx, cz + dz, out);
      const ddx = out.worldX - worldX;
      const ddz = out.worldZ - worldZ;
      const distSq = ddx * ddx + ddz * ddz;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestKind = out.kind;
        bestName = out.name;
        bestX = out.worldX;
        bestY = out.worldY;
        bestZ = out.worldZ;
        bestCx = out.cellX;
        bestCz = out.cellZ;
      }
    }
  }

  out.cellX = bestCx;
  out.cellZ = bestCz;
  out.kind = bestKind;
  out.name = bestName;
  out.worldX = bestX;
  out.worldY = bestY;
  out.worldZ = bestZ;
  out.distSq = bestDistSq;
}

function buildSeaArchGeometry(): THREE.BufferGeometry {
  const arch = new THREE.TorusGeometry(11.5, 2.8, 10, 22, Math.PI);
  arch.scale(1.15, 1.0, 0.95);
  arch.translate(0, -1.2, 0);
  arch.computeVertexNormals();
  return arch;
}

function buildShipwreckGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Keel & deck hull
  const hull = new THREE.BoxGeometry(22, 3.6, 6.2);
  hull.translate(0, 1.8, 0);
  parts.push(hull);

  // Tapered bow
  const bow = new THREE.ConeGeometry(4.2, 8.0, 4);
  bow.rotateZ(-Math.PI / 2);
  bow.rotateY(Math.PI / 4);
  bow.scale(1, 0.72, 1.0);
  bow.translate(13.2, 2.2, 0);
  parts.push(bow);

  // Hull ribs
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.BoxGeometry(0.45, 5.2, 6.8);
    rib.translate(i * 2.8, 2.7, 0);
    parts.push(rib);
  }

  // Broken mast
  const mast = new THREE.CylinderGeometry(0.28, 0.42, 12.5, 7);
  mast.rotateZ(0.24);
  mast.translate(-1.5, 8.5, 0);
  parts.push(mast);

  // Cross yardarm
  const yard = new THREE.CylinderGeometry(0.16, 0.2, 6.2, 6);
  yard.rotateX(Math.PI / 2);
  yard.rotateZ(0.15);
  yard.translate(-0.2, 10.6, 0);
  parts.push(yard);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build Shipwreck geometry');
  merged.computeVertexNormals();
  return merged;
}

function buildBrinePoolGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(18, 28);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function buildBathysphereGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pod = new THREE.SphereGeometry(2.6, 16, 12);
  pod.translate(0, 2.6, 0);
  parts.push(pod);

  const collar = new THREE.CylinderGeometry(0.95, 1.15, 0.7, 12);
  collar.rotateX(Math.PI / 2);
  collar.translate(0, 2.7, 2.4);
  parts.push(collar);

  const tether = new THREE.CylinderGeometry(0.09, 0.09, 6.2, 6);
  tether.rotateZ(0.28);
  tether.translate(0.9, 7.2, -0.3);
  parts.push(tether);

  const beacon = new THREE.SphereGeometry(0.32, 8, 6);
  beacon.translate(0, 5.45, 0);
  parts.push(beacon);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build Bathysphere geometry');

  const count = merged.attributes.position.count;
  const posAttr = merged.attributes.position as THREE.BufferAttribute;
  const beaconMask = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    beaconMask[i] = posAttr.getY(i) > 5.0 ? 1.0 : 0.0;
  }
  merged.setAttribute('aBeaconMask', new THREE.BufferAttribute(beaconMask, 1));
  merged.computeVertexNormals();
  return merged;
}

function buildMonolithGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const configs = [
    { x: -3.2, z: -1.4, h: 11.5, rz: 0.14, rx: -0.06 },
    { x: 2.8, z: -2.2, h: 9.2, rz: -0.18, rx: 0.08 },
    { x: -0.8, z: 3.1, h: 7.4, rz: 0.22, rx: 0.12 },
    { x: 3.8, z: 2.0, h: 5.8, rz: -0.32, rx: -0.1 },
  ];
  for (const c of configs) {
    const pillar = new THREE.BoxGeometry(1.65, c.h, 1.35);
    pillar.translate(0, c.h * 0.45, 0);
    pillar.rotateX(c.rx);
    pillar.rotateZ(c.rz);
    pillar.translate(c.x, 0, c.z);
    parts.push(pillar);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to build Monolith geometry');
  merged.computeVertexNormals();
  return merged;
}

export class LandmarksSystem {
  public readonly group: THREE.Group;

  private readonly archGeo: THREE.BufferGeometry;
  private readonly archMat: THREE.MeshStandardMaterial;
  private readonly archMesh: THREE.InstancedMesh;
  private readonly archPool: THREE.Group[] = [];

  private readonly shipGeo: THREE.BufferGeometry;
  private readonly shipMat: THREE.MeshStandardMaterial;
  private readonly shipMesh: THREE.InstancedMesh;
  private readonly shipPool: THREE.Group[] = [];

  private readonly brineGeo: THREE.BufferGeometry;
  private readonly brineMat: THREE.ShaderMaterial;
  private readonly brineMesh: THREE.InstancedMesh;

  private readonly bathyGeo: THREE.BufferGeometry;
  private readonly bathyMat: THREE.MeshStandardMaterial;
  private readonly bathyMesh: THREE.InstancedMesh;
  private readonly bathyPool: THREE.Group[] = [];

  private readonly monoGeo: THREE.BufferGeometry;
  private readonly monoMat: THREE.MeshStandardMaterial;
  private readonly monoMesh: THREE.InstancedMesh;
  private readonly monoPool: THREE.Group[] = [];

  private readonly brineUniforms = {
    uTime: { value: 0 },
  };

  private centerCellX = Number.NaN;
  private centerCellZ = Number.NaN;

  private readonly dummy = new THREE.Object3D();
  private readonly info: LandmarkInfo = {
    cellX: 0,
    cellZ: 0,
    kind: 'sea_arch',
    name: 'Natural Sea Arch',
    worldX: 0,
    worldY: -20,
    worldZ: 0,
    distSq: 0,
  };

  constructor(
    initialWorldX = 0,
    initialWorldZ = 0,
    sonarUniforms?: SonarPulseUniforms,
    assetLoader?: AssetLoader,
  ) {
    this.group = new THREE.Group();
    this.group.name = 'MacroGridLandmarks';

    const buildPool = (id: string, isShallow: boolean): THREE.Group[] => {
      if (!assetLoader || !assetLoader.hasAsset(id)) return [];
      const pool: THREE.Group[] = [];
      for (let i = 0; i < MAX_CELLS; i++) {
        const g = assetLoader.createLandmarkGroup(id, {
          sonarUniforms,
          causticsUniforms: this.brineUniforms,
          isShallow,
        });
        if (!g) break;
        g.visible = false;
        this.group.add(g);
        pool.push(g);
      }
      return pool;
    };

    this.archPool = buildPool('sea_arch', true);
    this.shipPool = buildPool('shipwreck', true);
    this.bathyPool = buildPool('bathysphere', false);
    this.monoPool = buildPool('monolith', false);

    this.archGeo = buildSeaArchGeometry();
    this.archMat = new THREE.MeshStandardMaterial({
      color: '#6b787a',
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    });
    if (sonarUniforms) applySonarPulse(this.archMat, sonarUniforms);
    applyUnderwaterCaustics(this.archMat, this.brineUniforms, { intensity: 0.28, scale: 1.0 });
    this.archMesh = new THREE.InstancedMesh(this.archGeo, this.archMat, MAX_CELLS);
    this.archMesh.name = 'NaturalSeaArches';
    this.archGeo.computeBoundingSphere();
    this.archGeo.computeBoundingBox();
    applyInfiniteBounds(this.archMesh);
    if (this.archPool.length === 0) this.group.add(this.archMesh);

    this.shipGeo = buildShipwreckGeometry();
    this.shipMat = new THREE.MeshStandardMaterial({
      color: '#4e4238',
      roughness: 0.86,
      metalness: 0.25,
    });
    if (sonarUniforms) applySonarPulse(this.shipMat, sonarUniforms);
    applyUnderwaterCaustics(this.shipMat, this.brineUniforms, { intensity: 0.24, scale: 1.0 });
    this.shipMesh = new THREE.InstancedMesh(this.shipGeo, this.shipMat, MAX_CELLS);
    this.shipMesh.name = 'SunkenShipwrecks';
    this.shipGeo.computeBoundingSphere();
    this.shipGeo.computeBoundingBox();
    applyInfiniteBounds(this.shipMesh);
    if (this.shipPool.length === 0) this.group.add(this.shipMesh);

    this.brineGeo = buildBrinePoolGeometry();
    this.brineMat = new THREE.ShaderMaterial({
      uniforms: this.brineUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 localPos = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            localPos = instanceMatrix * localPos;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * localPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c) * 2.0;
          float edge = 1.0 - smoothstep(0.68, 1.0, r);
          float ripple = 0.5 + 0.5 * sin(r * 18.0 - uTime * 1.4);
          vec3 col = mix(vec3(0.05, 0.28, 0.36), vec3(0.28, 0.78, 0.86), ripple * 0.45 + (1.0 - r) * 0.35);
          gl_FragColor = vec4(col, edge * 0.72);
        }
      `,
    });
    this.brineMesh = new THREE.InstancedMesh(this.brineGeo, this.brineMat, MAX_CELLS);
    this.brineMesh.name = 'AbyssalBrinePools';
    this.brineGeo.computeBoundingSphere();
    this.brineGeo.computeBoundingBox();
    applyInfiniteBounds(this.brineMesh);
    this.group.add(this.brineMesh);

    this.bathyGeo = buildBathysphereGeometry();
    this.bathyMat = new THREE.MeshStandardMaterial({
      color: '#4e585f',
      roughness: 0.72,
      metalness: 0.48,
    });
    this.bathyMat.customProgramCacheKey = () => 'bathysphere-beacon-v1';
    this.bathyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.brineUniforms.uTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        attribute float aBeaconMask;
        varying float vBeaconMask;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBeaconMask = aBeaconMask;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying float vBeaconMask;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float blink = smoothstep(0.35, 0.85, sin(uTime * 1.9) * 0.5 + 0.5);
        totalEmissiveRadiance += vec3(2.85, 0.65, 0.18) * vBeaconMask * blink;`,
      );
    };
    if (sonarUniforms) applySonarPulse(this.bathyMat, sonarUniforms);
    this.bathyMesh = new THREE.InstancedMesh(this.bathyGeo, this.bathyMat, MAX_CELLS);
    this.bathyMesh.name = 'SunkenBathyspheres';
    this.bathyGeo.computeBoundingSphere();
    this.bathyGeo.computeBoundingBox();
    applyInfiniteBounds(this.bathyMesh);
    if (this.bathyPool.length === 0) this.group.add(this.bathyMesh);

    this.monoGeo = buildMonolithGeometry();
    this.monoMat = new THREE.MeshStandardMaterial({
      color: '#344248',
      roughness: 0.88,
      metalness: 0.12,
      flatShading: true,
    });
    this.monoMat.customProgramCacheKey = () => 'monolith-runes-v1';
    this.monoMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.brineUniforms.uTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMonoLocal;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMonoLocal = transformed;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vMonoLocal;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float runeBand = smoothstep(0.84, 0.96, abs(sin(vMonoLocal.y * 2.4 + vMonoLocal.x * 0.7)));
        float pulse = 0.45 + 0.55 * sin(uTime * 1.15 + vMonoLocal.x * 0.4);
        totalEmissiveRadiance += vec3(0.12, 0.95, 1.35) * runeBand * pulse * 0.65;`,
      );
    };
    if (sonarUniforms) applySonarPulse(this.monoMat, sonarUniforms);
    this.monoMesh = new THREE.InstancedMesh(this.monoGeo, this.monoMat, MAX_CELLS);
    this.monoMesh.name = 'AncientMonoliths';
    this.monoGeo.computeBoundingSphere();
    this.monoGeo.computeBoundingBox();
    applyInfiniteBounds(this.monoMesh);
    if (this.monoPool.length === 0) this.group.add(this.monoMesh);

    this.rebuildAround(initialWorldX, initialWorldZ, 0, 0);
  }

  public getInspectableTargets(): Array<{ object: THREE.Object3D; speciesKey: string }> {
    const out: Array<{ object: THREE.Object3D; speciesKey: string }> = [
      { object: this.brineMesh, speciesKey: 'brinePool' },
    ];
    if (this.archPool.length > 0) {
      for (const g of this.archPool) out.push({ object: g, speciesKey: 'seaArch' });
    } else {
      out.push({ object: this.archMesh, speciesKey: 'seaArch' });
    }
    if (this.shipPool.length > 0) {
      for (const g of this.shipPool) out.push({ object: g, speciesKey: 'shipwreck' });
    } else {
      out.push({ object: this.shipMesh, speciesKey: 'shipwreck' });
    }
    if (this.bathyPool.length > 0) {
      for (const g of this.bathyPool) out.push({ object: g, speciesKey: 'bathysphere' });
    } else {
      out.push({ object: this.bathyMesh, speciesKey: 'bathysphere' });
    }
    if (this.monoPool.length > 0) {
      for (const g of this.monoPool) out.push({ object: g, speciesKey: 'monolith' });
    } else {
      out.push({ object: this.monoMesh, speciesKey: 'monolith' });
    }
    return out;
  }

  private rebuildAround(
    worldX: number,
    worldZ: number,
    worldOriginX: number,
    worldOriginZ: number,
  ): void {
    const cx = Math.floor((worldX + MACRO_CELL_SIZE * 0.5) / MACRO_CELL_SIZE);
    const cz = Math.floor((worldZ + MACRO_CELL_SIZE * 0.5) / MACRO_CELL_SIZE);
    this.centerCellX = cx;
    this.centerCellZ = cz;

    let archCount = 0;
    let shipCount = 0;
    let brineCount = 0;
    let bathyCount = 0;
    let monoCount = 0;

    for (let dz = -ACTIVE_RADIUS_CELLS; dz <= ACTIVE_RADIUS_CELLS; dz++) {
      for (let dx = -ACTIVE_RADIUS_CELLS; dx <= ACTIVE_RADIUS_CELLS; dx++) {
        getLandmarkInCell(cx + dx, cz + dz, this.info);
        const lx = this.info.worldX - worldOriginX;
        const lz = this.info.worldZ - worldOriginZ;
        const yaw = hash2(this.info.cellX * 11, this.info.cellZ * 13) * Math.PI * 2;
        const groundY = getTerrainHeight(this.info.worldX, this.info.worldZ);

        this.dummy.position.set(lx, groundY, lz);
        this.dummy.rotation.set(0, yaw, 0);
        this.dummy.scale.set(1, 1, 1);

        if (this.info.kind === 'sea_arch' && archCount < MAX_CELLS) {
          if (this.archPool.length > 0) {
            const g = this.archPool[archCount++];
            g.visible = true;
            g.position.set(lx, groundY, lz);
            g.rotation.set(0, yaw, 0);
          } else {
            this.dummy.updateMatrix();
            this.archMesh.setMatrixAt(archCount++, this.dummy.matrix);
          }
        } else if (this.info.kind === 'shipwreck' && shipCount < MAX_CELLS) {
          if (this.shipPool.length > 0) {
            const g = this.shipPool[shipCount++];
            g.visible = true;
            g.position.set(lx, groundY - 0.5, lz);
            g.rotation.set(0.06, yaw, -0.14);
          } else {
            this.dummy.rotation.set(0.06, yaw, -0.14);
            this.dummy.position.y = groundY - 0.5;
            this.dummy.updateMatrix();
            this.shipMesh.setMatrixAt(shipCount++, this.dummy.matrix);
          }
        } else if (this.info.kind === 'brine_pool' && brineCount < MAX_CELLS) {
          this.dummy.position.y = groundY + 0.45;
          this.dummy.updateMatrix();
          this.brineMesh.setMatrixAt(brineCount++, this.dummy.matrix);
        } else if (this.info.kind === 'bathysphere' && bathyCount < MAX_CELLS) {
          if (this.bathyPool.length > 0) {
            const g = this.bathyPool[bathyCount++];
            g.visible = true;
            g.position.set(lx, groundY - 0.3, lz);
            g.rotation.set(0.14, yaw, -0.18);
          } else {
            this.dummy.rotation.set(0.14, yaw, -0.18);
            this.dummy.position.y = groundY - 0.3;
            this.dummy.updateMatrix();
            this.bathyMesh.setMatrixAt(bathyCount++, this.dummy.matrix);
          }
        } else if (this.info.kind === 'monolith' && monoCount < MAX_CELLS) {
          if (this.monoPool.length > 0) {
            const g = this.monoPool[monoCount++];
            g.visible = true;
            g.position.set(lx, groundY - 0.4, lz);
            g.rotation.set(0, yaw, 0);
          } else {
            this.dummy.position.y = groundY - 0.4;
            this.dummy.updateMatrix();
            this.monoMesh.setMatrixAt(monoCount++, this.dummy.matrix);
          }
        }
      }
    }

    for (let i = archCount; i < this.archPool.length; i++) this.archPool[i].visible = false;
    for (let i = shipCount; i < this.shipPool.length; i++) this.shipPool[i].visible = false;
    for (let i = bathyCount; i < this.bathyPool.length; i++) this.bathyPool[i].visible = false;
    for (let i = monoCount; i < this.monoPool.length; i++) this.monoPool[i].visible = false;

    this.archMesh.count = this.archPool.length > 0 ? 0 : archCount;
    this.archMesh.instanceMatrix.needsUpdate = true;
    this.shipMesh.count = this.shipPool.length > 0 ? 0 : shipCount;
    this.shipMesh.instanceMatrix.needsUpdate = true;
    this.brineMesh.count = brineCount;
    this.brineMesh.instanceMatrix.needsUpdate = true;
    this.bathyMesh.count = this.bathyPool.length > 0 ? 0 : bathyCount;
    this.bathyMesh.instanceMatrix.needsUpdate = true;
    this.monoMesh.count = this.monoPool.length > 0 ? 0 : monoCount;
    this.monoMesh.instanceMatrix.needsUpdate = true;
  }

  public shiftOrigin(dx: number, dz: number): void {
    this.archMesh.position.x -= dx;
    this.archMesh.position.z -= dz;
    this.shipMesh.position.x -= dx;
    this.shipMesh.position.z -= dz;
    this.brineMesh.position.x -= dx;
    this.brineMesh.position.z -= dz;
    this.bathyMesh.position.x -= dx;
    this.bathyMesh.position.z -= dz;
    this.monoMesh.position.x -= dx;
    this.monoMesh.position.z -= dz;
    for (const g of this.archPool) { g.position.x -= dx; g.position.z -= dz; }
    for (const g of this.shipPool) { g.position.x -= dx; g.position.z -= dz; }
    for (const g of this.bathyPool) { g.position.x -= dx; g.position.z -= dz; }
    for (const g of this.monoPool) { g.position.x -= dx; g.position.z -= dz; }
  }

  public update(
    elapsedTime: number,
    worldX: number,
    worldZ: number,
    worldOriginX: number,
    worldOriginZ: number,
  ): void {
    this.brineUniforms.uTime.value = elapsedTime;
    const cx = Math.floor((worldX + MACRO_CELL_SIZE * 0.5) / MACRO_CELL_SIZE);
    const cz = Math.floor((worldZ + MACRO_CELL_SIZE * 0.5) / MACRO_CELL_SIZE);
    if (cx !== this.centerCellX || cz !== this.centerCellZ) {
      // Reset local mesh shift since rebuildAround places matrices directly in world-relative coords
      this.archMesh.position.set(0, 0, 0);
      this.shipMesh.position.set(0, 0, 0);
      this.brineMesh.position.set(0, 0, 0);
      this.bathyMesh.position.set(0, 0, 0);
      this.monoMesh.position.set(0, 0, 0);
      this.rebuildAround(worldX, worldZ, worldOriginX, worldOriginZ);
    }
  }

  public dispose(): void {
    this.archGeo.dispose();
    this.archMat.dispose();
    this.archMesh.dispose();
    this.shipGeo.dispose();
    this.shipMat.dispose();
    this.shipMesh.dispose();
    this.brineGeo.dispose();
    this.brineMat.dispose();
    this.brineMesh.dispose();
    this.bathyGeo.dispose();
    this.bathyMat.dispose();
    this.bathyMesh.dispose();
    this.monoGeo.dispose();
    this.monoMat.dispose();
    this.monoMesh.dispose();
    this.archPool.length = 0;
    this.shipPool.length = 0;
    this.bathyPool.length = 0;
    this.monoPool.length = 0;
    this.group.clear();
  }
}
