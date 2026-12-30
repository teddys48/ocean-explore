import * as THREE from 'three';
import { getTerrainHeight } from '../sim/terrainMath';
import { applyInfiniteBounds } from './InspectRegistry';
import {
  createJellyfishBellMaterial,
  createJellyfishTentacleMaterial,
  type JellyfishUniforms,
} from '../shaders/jellyfish.glsl';
import type { AssetLoader } from '../engine/AssetLoader';

const JELLYFISH_COUNT = 44;
const JELLY_WRAP_DIST = 190;
const JELLY_WRAP_DIST_SQ = JELLY_WRAP_DIST * JELLY_WRAP_DIST;

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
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
 * Procedural dome bell geometry with a gently scalloped/flared lower rim.
 * Apex near y = +0.55, lower rim near y = -0.25.
 */
function buildBellGeometry(): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = apex, 1 = rim
    const angle = t * Math.PI * 0.54;
    const radius = Math.sin(angle) * 0.72 + Math.pow(t, 4) * 0.08;
    const y = Math.cos(angle) * 0.58 - 0.03;
    points.push(new THREE.Vector2(radius, y));
  }

  const geo = new THREE.LatheGeometry(points, 22);
  // Subtle organic ruffle around the lower rim
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    if (y < 0.02) {
      const ang = Math.atan2(z, x);
      const rimMask = Math.min(1, (0.02 - y) / 0.25);
      const ruffle = Math.sin(ang * 8) * 0.045 * rimMask;
      posAttr.setY(i, y + ruffle);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural cluster of 8 tapered tentacle ribbons hanging beneath the bell.
 * Extends from y = -0.15 down to y = -2.35.
 */
function buildTentacleClusterGeometry(): THREE.BufferGeometry {
  const tentacleCount = 8;
  const segsY = 10;
  const positions: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  for (let t = 0; t < tentacleCount; t++) {
    const baseAngle = (t / tentacleCount) * Math.PI * 2;
    const isInner = t % 2 === 0;
    const radius = isInner ? 0.22 : 0.44;
    const length = isInner ? 2.15 : 1.75;
    const baseWidth = isInner ? 0.065 : 0.045;

    const dirX = Math.cos(baseAngle);
    const dirZ = Math.sin(baseAngle);
    // Tangent direction perpendicular to radial vector
    const tanX = -dirZ;
    const tanZ = dirX;

    for (let s = 0; s <= segsY; s++) {
      const u = s / segsY;
      const y = -0.15 - u * length;
      const w = baseWidth * (1 - u * 0.88);
      const cx = dirX * radius * (1 - u * 0.15);
      const cz = dirZ * radius * (1 - u * 0.15);

      positions.push(cx - tanX * w, y, cz - tanZ * w);
      positions.push(cx + tanX * w, y, cz + tanZ * w);

      if (s < segsY) {
        const a = vertexOffset + s * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    vertexOffset += (segsY + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class JellyfishSystem {
  public readonly group = new THREE.Group();
  private readonly uniforms: JellyfishUniforms = { uTime: { value: 0 } };

  private readonly bellGeometry: THREE.BufferGeometry;
  private readonly bellUsesExternalGeo: boolean;
  private readonly tentacleGeometry: THREE.BufferGeometry;
  private readonly bellMaterial: THREE.ShaderMaterial;
  private readonly tentacleMaterial: THREE.ShaderMaterial;
  private readonly bellMesh: THREE.InstancedMesh;
  private readonly tentacleMesh: THREE.InstancedMesh;
  private readonly hasFullModelOverride: boolean;

  private readonly anchorX = new Float32Array(JELLYFISH_COUNT);
  private readonly anchorY = new Float32Array(JELLYFISH_COUNT);
  private readonly anchorZ = new Float32Array(JELLYFISH_COUNT);
  private readonly curX = new Float32Array(JELLYFISH_COUNT);
  private readonly curY = new Float32Array(JELLYFISH_COUNT);
  private readonly curZ = new Float32Array(JELLYFISH_COUNT);
  private readonly scales = new Float32Array(JELLYFISH_COUNT);
  private readonly pulsePhase = new Float32Array(JELLYFISH_COUNT);
  private readonly pulseSpeed = new Float32Array(JELLYFISH_COUNT);
  private readonly driftPhase = new Float32Array(JELLYFISH_COUNT);
  private readonly driftAmp = new Float32Array(JELLYFISH_COUNT);
  private readonly bandHalfY = new Float32Array(JELLYFISH_COUNT);
  private readonly rng = createRng(44112233);

  constructor(assetLoader?: AssetLoader) {
    this.group.name = 'JellyfishSystem';

    const fullOverride = assetLoader?.getInstancedAsset('jellyfish') ?? null;
    const bellOverride = fullOverride ?? assetLoader?.getInstancedAsset('jellyfishBell') ?? null;
    this.hasFullModelOverride = fullOverride !== null;
    this.bellUsesExternalGeo = bellOverride !== null;

    this.bellGeometry = bellOverride ? bellOverride.geometry : buildBellGeometry();
    this.tentacleGeometry = buildTentacleClusterGeometry();
    this.bellMaterial = createJellyfishBellMaterial(this.uniforms);
    this.tentacleMaterial = createJellyfishTentacleMaterial(this.uniforms);

    const pulseParams = new Float32Array(JELLYFISH_COUNT * 2);
    const rng = this.rng;

    const palette = [
      0x29e6ff, // electric cyan
      0x7c5cff, // abyssal violet
      0xff5ec4, // soft magenta-pink
      0x6ed4ff, // pale glacier blue
      0x3cf0c5, // bioluminescent aqua
    ];

    this.bellMesh = new THREE.InstancedMesh(this.bellGeometry, this.bellMaterial, JELLYFISH_COUNT);
    this.bellMesh.name = 'JellyfishBells';
    applyInfiniteBounds(this.bellMesh);

    this.tentacleMesh = new THREE.InstancedMesh(
      this.tentacleGeometry,
      this.tentacleMaterial,
      JELLYFISH_COUNT,
    );
    this.tentacleMesh.name = 'JellyfishTentacles';
    applyInfiniteBounds(this.tentacleMesh);

    for (let i = 0; i < JELLYFISH_COUNT; i++) {
      // Distribute across Twilight (Y: -30 to -78) and Midnight (Y: -78 to -112)
      const isMidnight = i >= 22;
      let x = 0;
      let z = 0;
      let y = -50;

      for (let attempt = 0; attempt < 20; attempt++) {
        x = (rng() * 2 - 1) * 115;
        z = isMidnight ? -25 - rng() * 110 : -5 - rng() * 95;
        const targetY = isMidnight ? -78 - rng() * 34 : -30 - rng() * 48;
        const terrainY = getTerrainHeight(x, z);
        if (targetY > terrainY + 4.5) {
          y = targetY;
          break;
        }
        y = Math.min(-30, terrainY + 6.5);
      }

      this.anchorX[i] = x;
      this.anchorY[i] = y;
      this.anchorZ[i] = z;
      this.curX[i] = x;
      this.curY[i] = y;
      this.curZ[i] = z;

      const s = isMidnight ? 0.95 + rng() * 1.15 : 0.72 + rng() * 0.85;
      this.scales[i] = s;

      const phase = rng() * Math.PI * 2;
      const speed = 1.15 + rng() * 0.85;
      this.pulsePhase[i] = phase;
      this.pulseSpeed[i] = speed;
      this.driftPhase[i] = rng() * Math.PI * 2;
      this.driftAmp[i] = 2.2 + rng() * 3.8;
      this.bandHalfY[i] = 3.5 + rng() * 4.5;

      pulseParams[i * 2] = phase;
      pulseParams[i * 2 + 1] = speed;

      const hex = palette[Math.floor(rng() * palette.length)];
      _color.setHex(hex);
      this.bellMesh.setColorAt(i, _color);
      this.tentacleMesh.setColorAt(i, _color);
    }

    const bellPulseAttr = new THREE.InstancedBufferAttribute(pulseParams, 2);
    const tentaclePulseAttr = new THREE.InstancedBufferAttribute(pulseParams.slice(), 2);
    this.bellGeometry.setAttribute('aPulseParams', bellPulseAttr);
    this.tentacleGeometry.setAttribute('aPulseParams', tentaclePulseAttr);

    if (this.bellMesh.instanceColor) this.bellMesh.instanceColor.needsUpdate = true;
    if (this.tentacleMesh.instanceColor) this.tentacleMesh.instanceColor.needsUpdate = true;

    this.group.add(this.bellMesh);
    if (!this.hasFullModelOverride) {
      this.group.add(this.tentacleMesh);
    }

    this.syncTransforms(0);
  }

  public shiftOrigin(dx: number, dz: number): void {
    for (let i = 0; i < JELLYFISH_COUNT; i++) {
      this.anchorX[i] -= dx;
      this.anchorZ[i] -= dz;
      this.curX[i] -= dx;
      this.curZ[i] -= dz;
    }
  }

  public setDensityScale(scale: number): void {
    const clamped = Math.max(0.1, Math.min(1, scale));
    const count = Math.max(1, Math.round(JELLYFISH_COUNT * clamped));
    this.bellMesh.count = count;
    this.tentacleMesh.count = count;
  }

  public update(
    _dt: number,
    elapsedTime: number,
    camX = 0,
    camZ = 0,
    fwdX = 0,
    fwdZ = -1,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    this.uniforms.uTime.value = elapsedTime;

    const fwdLen = Math.sqrt(fwdX * fwdX + fwdZ * fwdZ);
    const baseAngle = fwdLen > 0.001 ? Math.atan2(fwdZ, fwdX) : -Math.PI * 0.5;
    const rng = this.rng;

    for (let i = 0; i < JELLYFISH_COUNT; i++) {
      const dx = this.anchorX[i] - camX;
      const dz = this.anchorZ[i] - camZ;
      if (dx * dx + dz * dz > JELLY_WRAP_DIST_SQ) {
        const isMidnight = i >= 22;
        const spread = (rng() - 0.5) * Math.PI * 1.25;
        const dist = 68 + rng() * 60;
        const nx = camX + Math.cos(baseAngle + spread) * dist;
        const nz = camZ + Math.sin(baseAngle + spread) * dist;
        const terrainY = getTerrainHeight(nx + worldOriginX, nz + worldOriginZ);
        const targetY = isMidnight ? -78 - rng() * 34 : -30 - rng() * 48;
        const ny = targetY > terrainY + 4.5 ? targetY : Math.min(-18, terrainY + 6.5);

        this.anchorX[i] = nx;
        this.anchorY[i] = ny;
        this.anchorZ[i] = nz;
        this.curX[i] = nx;
        this.curY[i] = ny;
        this.curZ[i] = nz;
      }
    }

    this.syncTransforms(elapsedTime, worldOriginX, worldOriginZ);
  }

  private syncTransforms(t: number, worldOriginX = 0, worldOriginZ = 0): void {
    for (let i = 0; i < JELLYFISH_COUNT; i++) {
      const phase = t * this.pulseSpeed[i] + this.pulsePhase[i];
      const driftT = t * 0.14 + this.driftPhase[i];

      const x = this.anchorX[i] + Math.sin(driftT) * this.driftAmp[i];
      const z = this.anchorZ[i] + Math.cos(driftT * 0.83) * this.driftAmp[i];

      // Gentle upward surge synced to bell contraction
      const bob =
        Math.sin(t * 0.22 + this.driftPhase[i]) * this.bandHalfY[i] * 0.55 +
        Math.sin(phase - 0.5) * 0.32;
      let y = this.anchorY[i] + bob;
      const minY = getTerrainHeight(x + worldOriginX, z + worldOriginZ) + 4.0;
      if (y < minY) y = minY;

      this.curX[i] = x;
      this.curY[i] = y;
      this.curZ[i] = z;

      const tiltX = Math.sin(driftT * 0.7) * 0.18;
      const tiltZ = Math.cos(driftT * 0.9) * 0.18;
      const yaw = driftT * 0.3;

      _pos.set(x, y, z);
      _euler.set(tiltX, yaw, tiltZ);
      _quat.setFromEuler(_euler);
      const s = this.scales[i];
      _scale.set(s, s, s);

      _mat4.compose(_pos, _quat, _scale);
      this.bellMesh.setMatrixAt(i, _mat4);
      this.tentacleMesh.setMatrixAt(i, _mat4);
    }

    this.bellMesh.instanceMatrix.needsUpdate = true;
    this.tentacleMesh.instanceMatrix.needsUpdate = true;
  }

  public getInspectableTargets(): THREE.Object3D[] {
    return [this.bellMesh];
  }

  public dispose(): void {
    if (!this.bellUsesExternalGeo) this.bellGeometry.dispose();
    this.tentacleGeometry.dispose();
    this.bellMaterial.dispose();
    this.tentacleMaterial.dispose();
    this.bellMesh.dispose();
    this.tentacleMesh.dispose();
    this.group.clear();
  }
}
