import * as THREE from 'three';
import {
  createBiomeSample,
  getTerrainHeight,
  getTerrainSlope,
  sampleBiomeAt,
} from '../sim/terrainMath';
import { applyUnderwaterCaustics } from '../shaders/caustics.glsl';
import { applySonarPulse, type SonarPulseUniforms } from '../shaders/sonar.glsl';

export const CHUNK_SIZE = 96;
export const CHUNK_SEGMENTS = 48;
export const CHUNK_GRID_RADIUS = 2; // 5x5 = 25 chunks
const CHUNK_COUNT = (CHUNK_GRID_RADIUS * 2 + 1) * (CHUNK_GRID_RADIUS * 2 + 1);
const MAX_REBUILDS_PER_FRAME = 2;

interface TerrainChunk {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  geometry: THREE.PlaneGeometry;
  cx: number;
  cz: number;
  dirty: boolean;
}

export class TerrainSystem {
  public readonly group: THREE.Group;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly causticUniforms = { uTime: { value: 0 } };
  private readonly chunks: TerrainChunk[] = [];
  private readonly rebuildQueue: TerrainChunk[] = [];

  private centerCx = Number.NaN;
  private centerCz = Number.NaN;

  // Zero-allocation scratch objects
  private readonly biomeSample = createBiomeSample();
  private readonly colorSand = new THREE.Color('#c9b388');
  private readonly colorKelpFloor = new THREE.Color('#3b5b49');
  private readonly colorOpenBlue = new THREE.Color('#2c4d66');
  private readonly colorCanyonRock = new THREE.Color('#2d3948');
  private readonly colorAbyssBasalt = new THREE.Color('#101620');
  private readonly colorSlopeSlate = new THREE.Color('#3e4d59');
  private readonly tmpColor = new THREE.Color();

  constructor(initialWorldX = 0, initialWorldZ = 0, sonarUniforms?: SonarPulseUniforms) {
    this.group = new THREE.Group();
    this.group.name = 'InfiniteTerrainChunks';

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
    });
    applyUnderwaterCaustics(this.material, this.causticUniforms, {
      intensity: 0.34,
      scale: 1.0,
    });
    if (sonarUniforms) {
      applySonarPulse(this.material, sonarUniforms);
    }

    const vertexCount = (CHUNK_SEGMENTS + 1) * (CHUNK_SEGMENTS + 1);
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const geometry = new THREE.PlaneGeometry(
        CHUNK_SIZE,
        CHUNK_SIZE,
        CHUNK_SEGMENTS,
        CHUNK_SEGMENTS,
      );
      geometry.rotateX(-Math.PI / 2);
      const colors = new Float32Array(vertexCount * 3);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mesh = new THREE.Mesh(geometry, this.material);
      mesh.name = `TerrainChunk_${i}`;
      mesh.receiveShadow = false;
      mesh.castShadow = false;
      this.group.add(mesh);

      this.chunks.push({
        mesh,
        geometry,
        cx: 0,
        cz: 0,
        dirty: false,
      });
    }

    // Build initial 5x5 grid immediately so frame 0 has complete terrain around spawn.
    this.centerCx = Math.floor((initialWorldX + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    this.centerCz = Math.floor((initialWorldZ + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    let idx = 0;
    for (let dz = -CHUNK_GRID_RADIUS; dz <= CHUNK_GRID_RADIUS; dz++) {
      for (let dx = -CHUNK_GRID_RADIUS; dx <= CHUNK_GRID_RADIUS; dx++) {
        const chunk = this.chunks[idx++];
        chunk.cx = this.centerCx + dx;
        chunk.cz = this.centerCz + dz;
        chunk.dirty = false;
        this.rebuildChunkGeometry(chunk, 0, 0);
      }
    }
  }

  private rebuildChunkGeometry(
    chunk: TerrainChunk,
    worldOriginX: number,
    worldOriginZ: number,
  ): void {
    const chunkWorldX = chunk.cx * CHUNK_SIZE;
    const chunkWorldZ = chunk.cz * CHUNK_SIZE;
    chunk.mesh.position.set(chunkWorldX - worldOriginX, 0, chunkWorldZ - worldOriginZ);

    const posAttr = chunk.geometry.attributes.position as THREE.BufferAttribute;
    const normAttr = chunk.geometry.attributes.normal as THREE.BufferAttribute;
    const colAttr = chunk.geometry.attributes.color as THREE.BufferAttribute;

    const eps = 1.5;
    const invTwoEps = 1 / (2 * eps);

    for (let i = 0; i < posAttr.count; i++) {
      const localX = posAttr.getX(i);
      const localZ = posAttr.getZ(i);
      const wx = chunkWorldX + localX;
      const wz = chunkWorldZ + localZ;

      const y = getTerrainHeight(wx, wz);
      posAttr.setY(i, y);

      // Analytical finite-difference normal for seamless edges across chunks
      const hL = getTerrainHeight(wx - eps, wz);
      const hR = getTerrainHeight(wx + eps, wz);
      const hD = getTerrainHeight(wx, wz - eps);
      const hU = getTerrainHeight(wx, wz + eps);
      let nx = (hL - hR) * invTwoEps;
      let ny = 1.0;
      let nz = (hD - hU) * invTwoEps;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      normAttr.setXYZ(i, nx, ny, nz);

      // Biome-blended vertex color
      sampleBiomeAt(wx, wz, this.biomeSample);
      const w = this.biomeSample.weights;
      const slope = getTerrainSlope(wx, wz);

      this.tmpColor.setRGB(
        this.colorSand.r * w.coral_atoll +
          this.colorKelpFloor.r * w.kelp_forest +
          this.colorOpenBlue.r * w.open_blue +
          this.colorCanyonRock.r * w.twilight_canyon +
          this.colorAbyssBasalt.r * w.abyssal_basin,
        this.colorSand.g * w.coral_atoll +
          this.colorKelpFloor.g * w.kelp_forest +
          this.colorOpenBlue.g * w.open_blue +
          this.colorCanyonRock.g * w.twilight_canyon +
          this.colorAbyssBasalt.g * w.abyssal_basin,
        this.colorSand.b * w.coral_atoll +
          this.colorKelpFloor.b * w.kelp_forest +
          this.colorOpenBlue.b * w.open_blue +
          this.colorCanyonRock.b * w.twilight_canyon +
          this.colorAbyssBasalt.b * w.abyssal_basin,
      );

      const rockT = Math.max(0, Math.min(1, (slope - 0.16) / 0.44));
      this.tmpColor.lerp(this.colorSlopeSlate, rockT * 0.62);

      colAttr.setXYZ(i, this.tmpColor.r, this.tmpColor.g, this.tmpColor.b);
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    chunk.geometry.computeBoundingSphere();
  }

  public shiftOrigin(dx: number, dz: number): void {
    for (let i = 0; i < this.chunks.length; i++) {
      const m = this.chunks[i].mesh;
      m.position.x -= dx;
      m.position.z -= dz;
    }
  }

  public update(
    elapsedTime: number,
    worldX: number,
    worldZ: number,
    worldOriginX: number,
    worldOriginZ: number,
  ): void {
    this.causticUniforms.uTime.value = elapsedTime;

    const targetCx = Math.floor((worldX + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const targetCz = Math.floor((worldZ + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    if (targetCx !== this.centerCx || targetCz !== this.centerCz) {
      this.centerCx = targetCx;
      this.centerCz = targetCz;

      // Identify chunks that are now outside the 5x5 window
      const reusable: TerrainChunk[] = [];
      for (let i = 0; i < this.chunks.length; i++) {
        const c = this.chunks[i];
        if (
          Math.abs(c.cx - targetCx) > CHUNK_GRID_RADIUS ||
          Math.abs(c.cz - targetCz) > CHUNK_GRID_RADIUS
        ) {
          reusable.push(c);
        }
      }

      if (reusable.length > 0) {
        let reuseIdx = 0;
        for (let dz = -CHUNK_GRID_RADIUS; dz <= CHUNK_GRID_RADIUS; dz++) {
          for (let dx = -CHUNK_GRID_RADIUS; dx <= CHUNK_GRID_RADIUS; dx++) {
            const cx = targetCx + dx;
            const cz = targetCz + dz;
            let exists = false;
            for (let i = 0; i < this.chunks.length; i++) {
              const c = this.chunks[i];
              if (c.cx === cx && c.cz === cz) {
                exists = true;
                break;
              }
            }
            if (!exists && reuseIdx < reusable.length) {
              const c = reusable[reuseIdx++];
              c.cx = cx;
              c.cz = cz;
              c.dirty = true;
              if (!this.rebuildQueue.includes(c)) {
                this.rebuildQueue.push(c);
              }
            }
          }
        }
      }
    }

    // Throttled rebuild queue: max 2 chunks per frame
    let rebuilt = 0;
    while (rebuilt < MAX_REBUILDS_PER_FRAME && this.rebuildQueue.length > 0) {
      const chunk = this.rebuildQueue.shift();
      if (chunk && chunk.dirty) {
        chunk.dirty = false;
        this.rebuildChunkGeometry(chunk, worldOriginX, worldOriginZ);
        rebuilt++;
      }
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.chunks.length; i++) {
      this.chunks[i].geometry.dispose();
    }
    this.material.dispose();
    this.group.clear();
  }
}
