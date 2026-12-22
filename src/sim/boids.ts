import { getTerrainHeight } from './terrainMath';

export interface SchoolConfig {
  readonly speciesIndex: number;
  readonly count: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly anchorZ: number;
  readonly roamRadius: number;
  readonly driftRadius: number;
  readonly driftSpeed: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minSpeed: number;
  readonly maxSpeed: number;
  readonly neighborRadius: number;
  readonly separationRadius: number;
  readonly separationWeight: number;
  readonly alignmentWeight: number;
  readonly cohesionWeight: number;
  readonly patrolWeight: number;
  readonly baseScale: number;
  readonly scaleVariance: number;
}

export interface SchoolSlice {
  readonly config: SchoolConfig;
  readonly startIndex: number;
  readonly count: number;
}

export const DEFAULT_SCHOOL_CONFIGS: readonly SchoolConfig[] = [
  // Shallow Reef Schools (Sunlight Zone, Y: -6 to -26)
  {
    speciesIndex: 0, // Reef Anthias / Chromis
    count: 68,
    anchorX: -14,
    anchorY: -12.5,
    anchorZ: 34,
    roamRadius: 15,
    driftRadius: 10,
    driftSpeed: 0.14,
    minY: -22,
    maxY: -6.5,
    minSpeed: 2.2,
    maxSpeed: 5.2,
    neighborRadius: 6.5,
    separationRadius: 1.75,
    separationWeight: 2.6,
    alignmentWeight: 1.35,
    cohesionWeight: 1.05,
    patrolWeight: 0.42,
    baseScale: 0.44,
    scaleVariance: 0.14,
  },
  {
    speciesIndex: 0, // Reef Anthias / Chromis
    count: 58,
    anchorX: 22,
    anchorY: -14.5,
    anchorZ: 28,
    roamRadius: 16,
    driftRadius: 12,
    driftSpeed: 0.11,
    minY: -24,
    maxY: -7.5,
    minSpeed: 2.0,
    maxSpeed: 4.9,
    neighborRadius: 6.5,
    separationRadius: 1.7,
    separationWeight: 2.5,
    alignmentWeight: 1.3,
    cohesionWeight: 1.0,
    patrolWeight: 0.4,
    baseScale: 0.4,
    scaleVariance: 0.12,
  },
  {
    speciesIndex: 1, // Reef Fusilier / Tang
    count: 56,
    anchorX: 6,
    anchorY: -15.5,
    anchorZ: 14,
    roamRadius: 19,
    driftRadius: 15,
    driftSpeed: 0.1,
    minY: -25.5,
    maxY: -7.0,
    minSpeed: 2.5,
    maxSpeed: 5.8,
    neighborRadius: 7.5,
    separationRadius: 2.1,
    separationWeight: 2.7,
    alignmentWeight: 1.5,
    cohesionWeight: 1.15,
    patrolWeight: 0.36,
    baseScale: 0.52,
    scaleVariance: 0.15,
  },
  {
    speciesIndex: 1, // Reef Fusilier / Tang
    count: 46,
    anchorX: -28,
    anchorY: -17.5,
    anchorZ: 18,
    roamRadius: 17,
    driftRadius: 12,
    driftSpeed: 0.12,
    minY: -26,
    maxY: -8.5,
    minSpeed: 2.4,
    maxSpeed: 5.4,
    neighborRadius: 7.2,
    separationRadius: 2.0,
    separationWeight: 2.6,
    alignmentWeight: 1.4,
    cohesionWeight: 1.1,
    patrolWeight: 0.38,
    baseScale: 0.48,
    scaleVariance: 0.14,
  },
  // Twilight Schools (Twilight Zone, Y: -34 to -72)
  {
    speciesIndex: 2, // Twilight Lanternfish
    count: 50,
    anchorX: -8,
    anchorY: -44,
    anchorZ: -18,
    roamRadius: 24,
    driftRadius: 16,
    driftSpeed: 0.065,
    minY: -62,
    maxY: -34,
    minSpeed: 1.3,
    maxSpeed: 3.1,
    neighborRadius: 8.5,
    separationRadius: 2.2,
    separationWeight: 2.3,
    alignmentWeight: 1.45,
    cohesionWeight: 1.0,
    patrolWeight: 0.32,
    baseScale: 0.46,
    scaleVariance: 0.14,
  },
  {
    speciesIndex: 2, // Twilight Lanternfish
    count: 42,
    anchorX: 26,
    anchorY: -56,
    anchorZ: -32,
    roamRadius: 26,
    driftRadius: 18,
    driftSpeed: 0.055,
    minY: -72,
    maxY: -42,
    minSpeed: 1.2,
    maxSpeed: 2.8,
    neighborRadius: 9.0,
    separationRadius: 2.3,
    separationWeight: 2.2,
    alignmentWeight: 1.4,
    cohesionWeight: 0.95,
    patrolWeight: 0.3,
    baseScale: 0.48,
    scaleVariance: 0.16,
  },
  // Ocellaris Clownfish (18 total) — tight-orbit schools around shallow coral heads (Y: -8 to -20)
  {
    speciesIndex: 3,
    count: 10,
    anchorX: -9,
    anchorY: -13.5,
    anchorZ: 40,
    roamRadius: 5.5,
    driftRadius: 2.5,
    driftSpeed: 0.22,
    minY: -19,
    maxY: -8.5,
    minSpeed: 1.4,
    maxSpeed: 3.1,
    neighborRadius: 4.5,
    separationRadius: 1.15,
    separationWeight: 2.8,
    alignmentWeight: 1.1,
    cohesionWeight: 1.6,
    patrolWeight: 0.95,
    baseScale: 0.38,
    scaleVariance: 0.09,
  },
  {
    speciesIndex: 3,
    count: 8,
    anchorX: 11,
    anchorY: -14.5,
    anchorZ: 36,
    roamRadius: 5.0,
    driftRadius: 2.2,
    driftSpeed: 0.24,
    minY: -20,
    maxY: -9.0,
    minSpeed: 1.3,
    maxSpeed: 2.9,
    neighborRadius: 4.2,
    separationRadius: 1.1,
    separationWeight: 2.8,
    alignmentWeight: 1.05,
    cohesionWeight: 1.55,
    patrolWeight: 0.95,
    baseScale: 0.36,
    scaleVariance: 0.08,
  },
  // Threadfin Butterflyfish (22 total) — loose grazing groups across Sunlight plateau (Y: -7 to -24)
  {
    speciesIndex: 4,
    count: 12,
    anchorX: -18,
    anchorY: -14.0,
    anchorZ: 24,
    roamRadius: 14,
    driftRadius: 9,
    driftSpeed: 0.09,
    minY: -23,
    maxY: -7.5,
    minSpeed: 1.6,
    maxSpeed: 3.4,
    neighborRadius: 8.0,
    separationRadius: 2.2,
    separationWeight: 2.4,
    alignmentWeight: 0.95,
    cohesionWeight: 0.72,
    patrolWeight: 0.45,
    baseScale: 0.5,
    scaleVariance: 0.1,
  },
  {
    speciesIndex: 4,
    count: 10,
    anchorX: 17,
    anchorY: -16.0,
    anchorZ: 20,
    roamRadius: 15,
    driftRadius: 10,
    driftSpeed: 0.085,
    minY: -24,
    maxY: -8.0,
    minSpeed: 1.5,
    maxSpeed: 3.3,
    neighborRadius: 8.0,
    separationRadius: 2.2,
    separationWeight: 2.4,
    alignmentWeight: 0.9,
    cohesionWeight: 0.7,
    patrolWeight: 0.44,
    baseScale: 0.52,
    scaleVariance: 0.11,
  },
] as const;

const SURFACE_CEILING_Y = -2.5;
const TERRAIN_CLEARANCE_Y = 2.0;
const DIVER_AVOID_RADIUS = 5.5;
const DIVER_AVOID_RADIUS_SQ = DIVER_AVOID_RADIUS * DIVER_AVOID_RADIUS;
const DIVER_AVOID_STRENGTH = 14.0;
const MAX_NEIGHBOR_SAMPLES = 24;
const SCHOOL_WRAP_DIST = 190;
const SCHOOL_WRAP_DIST_SQ = SCHOOL_WRAP_DIST * SCHOOL_WRAP_DIST;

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
 * Pure TypeScript schooling simulation using flat Float32Arrays.
 * Zero Three.js/DOM imports and zero per-frame heap allocations inside update().
 */
export class BoidsSimulation {
  public readonly totalCount: number;
  public readonly schools: readonly SchoolSlice[];

  public readonly positions: Float32Array;
  public readonly velocities: Float32Array;
  public readonly accelerations: Float32Array;
  public readonly phases: Float32Array;
  public readonly scales: Float32Array;
  public readonly speciesIndices: Uint8Array;

  private readonly schoolPhaseOffsets: Float32Array;
  private readonly schoolAnchorX: Float32Array;
  private readonly schoolAnchorY: Float32Array;
  private readonly schoolAnchorZ: Float32Array;
  private readonly rng: () => number;
  private elapsedTime = 0;

  constructor(configs: readonly SchoolConfig[] = DEFAULT_SCHOOL_CONFIGS, seed = 20261222) {
    const slices: SchoolSlice[] = [];
    let total = 0;
    for (let i = 0; i < configs.length; i++) {
      const cfg = configs[i];
      slices.push({ config: cfg, startIndex: total, count: cfg.count });
      total += cfg.count;
    }

    this.totalCount = total;
    this.schools = slices;

    this.positions = new Float32Array(total * 3);
    this.velocities = new Float32Array(total * 3);
    this.accelerations = new Float32Array(total * 3);
    this.phases = new Float32Array(total);
    this.scales = new Float32Array(total);
    this.speciesIndices = new Uint8Array(total);
    this.schoolPhaseOffsets = new Float32Array(slices.length);
    this.schoolAnchorX = new Float32Array(slices.length);
    this.schoolAnchorY = new Float32Array(slices.length);
    this.schoolAnchorZ = new Float32Array(slices.length);

    this.rng = createRng(seed);
    const rng = this.rng;

    for (let s = 0; s < slices.length; s++) {
      const slice = slices[s];
      const cfg = slice.config;
      this.schoolPhaseOffsets[s] = rng() * Math.PI * 2;
      this.schoolAnchorX[s] = cfg.anchorX;
      this.schoolAnchorY[s] = cfg.anchorY;
      this.schoolAnchorZ[s] = cfg.anchorZ;

      for (let local = 0; local < slice.count; local++) {
        const idx = slice.startIndex + local;
        const i3 = idx * 3;

        // Spawn clustered around the anchor, clear of seabed and surface.
        const angle = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * cfg.roamRadius * 0.65;
        const x = cfg.anchorX + Math.cos(angle) * dist;
        const z = cfg.anchorZ + Math.sin(angle) * dist;
        const terrainY = getTerrainHeight(x, z);
        const minSafeY = Math.max(cfg.minY, terrainY + TERRAIN_CLEARANCE_Y + 0.8);
        const maxSafeY = Math.min(cfg.maxY, SURFACE_CEILING_Y - 0.5);
        const y =
          minSafeY < maxSafeY
            ? minSafeY + rng() * (maxSafeY - minSafeY)
            : maxSafeY;

        this.positions[i3] = x;
        this.positions[i3 + 1] = y;
        this.positions[i3 + 2] = z;

        const heading = rng() * Math.PI * 2;
        const speed = cfg.minSpeed + rng() * (cfg.maxSpeed - cfg.minSpeed);
        this.velocities[i3] = Math.cos(heading) * speed;
        this.velocities[i3 + 1] = (rng() - 0.5) * 0.45;
        this.velocities[i3 + 2] = Math.sin(heading) * speed;

        this.phases[idx] = rng() * Math.PI * 2;
        this.scales[idx] = cfg.baseScale + (rng() * 2 - 1) * cfg.scaleVariance;
        this.speciesIndices[idx] = cfg.speciesIndex;
      }
    }
  }

  public shiftOrigin(dx: number, dz: number): void {
    for (let s = 0; s < this.schools.length; s++) {
      this.schoolAnchorX[s] -= dx;
      this.schoolAnchorZ[s] -= dz;
    }
    const pos = this.positions;
    for (let i = 0; i < this.totalCount; i++) {
      const i3 = i * 3;
      pos[i3] -= dx;
      pos[i3 + 2] -= dz;
    }
  }

  private wrapSchoolAhead(
    s: number,
    camX: number,
    camZ: number,
    fwdX: number,
    fwdZ: number,
    worldOriginX: number,
    worldOriginZ: number,
  ): void {
    const slice = this.schools[s];
    const cfg = slice.config;
    const rng = this.rng;

    const fwdLen = Math.sqrt(fwdX * fwdX + fwdZ * fwdZ);
    const baseAngle = fwdLen > 0.001 ? Math.atan2(fwdZ, fwdX) : -Math.PI * 0.5;
    const spread = (rng() - 0.5) * Math.PI * 1.15;
    const dist = 70 + rng() * 55;
    const newAnchorX = camX + Math.cos(baseAngle + spread) * dist;
    const newAnchorZ = camZ + Math.sin(baseAngle + spread) * dist;

    const terrainY = getTerrainHeight(newAnchorX + worldOriginX, newAnchorZ + worldOriginZ);
    const minSafeY = Math.max(cfg.minY, terrainY + TERRAIN_CLEARANCE_Y + 1.5);
    const maxSafeY = Math.min(cfg.maxY, SURFACE_CEILING_Y - 0.5);
    const newAnchorY =
      minSafeY < maxSafeY ? minSafeY + rng() * (maxSafeY - minSafeY) : Math.min(SURFACE_CEILING_Y - 0.5, terrainY + 4.5);

    this.schoolAnchorX[s] = newAnchorX;
    this.schoolAnchorY[s] = newAnchorY;
    this.schoolAnchorZ[s] = newAnchorZ;

    const pos = this.positions;
    const vel = this.velocities;
    const start = slice.startIndex;
    const end = start + slice.count;
    for (let i = start; i < end; i++) {
      const i3 = i * 3;
      const angle = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * cfg.roamRadius * 0.65;
      const x = newAnchorX + Math.cos(angle) * r;
      const z = newAnchorZ + Math.sin(angle) * r;
      const ty = getTerrainHeight(x + worldOriginX, z + worldOriginZ);
      const minY = Math.max(cfg.minY, ty + TERRAIN_CLEARANCE_Y + 0.8);
      const y = minY < maxSafeY ? minY + rng() * (maxSafeY - minY) : Math.min(SURFACE_CEILING_Y - 0.5, ty + 3.5);

      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;

      const heading = rng() * Math.PI * 2;
      const speed = cfg.minSpeed + rng() * (cfg.maxSpeed - cfg.minSpeed);
      vel[i3] = Math.cos(heading) * speed;
      vel[i3 + 1] = (rng() - 0.5) * 0.45;
      vel[i3 + 2] = Math.sin(heading) * speed;
    }
  }

  public update(
    dt: number,
    camX: number,
    camY: number,
    camZ: number,
    sharkPositions?: Float32Array,
    sharkCount = 0,
    fwdX = 0,
    fwdZ = -1,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    if (dt <= 0) return;
    this.elapsedTime += dt;

    const pos = this.positions;
    const vel = this.velocities;
    const acc = this.accelerations;
    const t = this.elapsedTime;

    for (let s = 0; s < this.schools.length; s++) {
      const slice = this.schools[s];
      const cfg = slice.config;
      const start = slice.startIndex;
      const count = slice.count;
      const end = start + count;

      // Wrap school anchor AND all members ahead of diver if left far behind
      const adx = this.schoolAnchorX[s] - camX;
      const adz = this.schoolAnchorZ[s] - camZ;
      if (adx * adx + adz * adz > SCHOOL_WRAP_DIST_SQ) {
        this.wrapSchoolAhead(s, camX, camZ, fwdX, fwdZ, worldOriginX, worldOriginZ);
      }

      const phaseOffset = this.schoolPhaseOffsets[s];
      const driftAngle = t * cfg.driftSpeed + phaseOffset;
      const targetX = this.schoolAnchorX[s] + Math.cos(driftAngle) * cfg.driftRadius;
      const targetY =
        this.schoolAnchorY[s] + Math.sin(driftAngle * 0.73 + 0.8) * Math.min(4.0, (cfg.maxY - cfg.minY) * 0.22);
      const targetZ = this.schoolAnchorZ[s] + Math.sin(driftAngle * 0.87) * cfg.driftRadius;

      const neighborRadSq = cfg.neighborRadius * cfg.neighborRadius;
      const sepRadSq = cfg.separationRadius * cfg.separationRadius;
      const maxSpeedSq = cfg.maxSpeed * cfg.maxSpeed;
      const minSpeedSq = cfg.minSpeed * cfg.minSpeed;
      const stepStride = count > MAX_NEIGHBOR_SAMPLES ? Math.ceil(count / MAX_NEIGHBOR_SAMPLES) : 1;

      for (let i = start; i < end; i++) {
        const i3 = i * 3;
        const px = pos[i3];
        const py = pos[i3 + 1];
        const pz = pos[i3 + 2];

        let sepX = 0;
        let sepY = 0;
        let sepZ = 0;
        let aliX = 0;
        let aliY = 0;
        let aliZ = 0;
        let cohX = 0;
        let cohY = 0;
        let cohZ = 0;
        let neighbors = 0;
        let sepCount = 0;

        // Rotating stride start prevents directional bias when capping checks.
        const offset = (i - start) % stepStride;
        for (let j = start + offset; j < end; j += stepStride) {
          if (j === i) continue;
          const j3 = j * 3;
          const dx = pos[j3] - px;
          const dy = pos[j3 + 1] - py;
          const dz = pos[j3 + 2] - pz;
          const distSq = dx * dx + dy * dy + dz * dz;

          if (distSq > neighborRadSq || distSq < 0.0001) continue;

          neighbors++;
          aliX += vel[j3];
          aliY += vel[j3 + 1];
          aliZ += vel[j3 + 2];
          cohX += pos[j3];
          cohY += pos[j3 + 1];
          cohZ += pos[j3 + 2];

          if (distSq < sepRadSq) {
            const inv = 1 / Math.sqrt(distSq);
            sepX -= dx * inv * inv;
            sepY -= dy * inv * inv;
            sepZ -= dz * inv * inv;
            sepCount++;
          }
        }

        let fx = 0;
        let fy = 0;
        let fz = 0;

        if (sepCount > 0) {
          fx += (sepX / sepCount) * cfg.separationWeight;
          fy += (sepY / sepCount) * cfg.separationWeight;
          fz += (sepZ / sepCount) * cfg.separationWeight;
        }

        if (neighbors > 0) {
          const invN = 1 / neighbors;
          fx += (aliX * invN - vel[i3]) * cfg.alignmentWeight;
          fy += (aliY * invN - vel[i3 + 1]) * cfg.alignmentWeight;
          fz += (aliZ * invN - vel[i3 + 2]) * cfg.alignmentWeight;

          fx += (cohX * invN - px) * cfg.cohesionWeight * 0.4;
          fy += (cohY * invN - py) * cfg.cohesionWeight * 0.4;
          fz += (cohZ * invN - pz) * cfg.cohesionWeight * 0.4;
        }

        // Patrol / home return force
        const tx = targetX - px;
        const ty = targetY - py;
        const tz = targetZ - pz;
        const distFromAnchor = Math.sqrt(tx * tx + ty * ty + tz * tz);
        if (distFromAnchor > cfg.roamRadius * 0.35) {
          const pull =
            cfg.patrolWeight * Math.min(2.8, (distFromAnchor - cfg.roamRadius * 0.35) / cfg.roamRadius);
          fx += tx * pull * 0.28;
          fy += ty * pull * 0.28;
          fz += tz * pull * 0.28;
        }

        // Depth-band and surface ceiling constraints
        if (py > cfg.maxY) {
          fy -= (py - cfg.maxY) * 2.2;
        } else if (py < cfg.minY) {
          fy += (cfg.minY - py) * 2.2;
        }
        if (py > SURFACE_CEILING_Y) {
          fy -= (py - SURFACE_CEILING_Y) * 6.0;
        }

        // Terrain avoidance (world coordinates)
        const terrainY = getTerrainHeight(px + worldOriginX, pz + worldOriginZ);
        const clearance = py - (terrainY + TERRAIN_CLEARANCE_Y);
        if (clearance < 3.5) {
          const urgency = clearance < 0 ? 12.0 : (3.5 - clearance) * 2.6;
          fy += urgency;
        }

        // Diver avoidance
        const dxCam = px - camX;
        const dyCam = py - camY;
        const dzCam = pz - camZ;
        const camDistSq = dxCam * dxCam + dyCam * dyCam + dzCam * dzCam;
        if (camDistSq < DIVER_AVOID_RADIUS_SQ && camDistSq > 0.001) {
          const camDist = Math.sqrt(camDistSq);
          const falloff = 1 - camDist / DIVER_AVOID_RADIUS;
          const strength = falloff * falloff * DIVER_AVOID_STRENGTH;
          fx += (dxCam / camDist) * strength;
          fy += (dyCam / camDist) * strength * 0.65;
          fz += (dzCam / camDist) * strength;
        }

        // Predator-prey bait ball scatter when sharks pass within ~15m
        if (sharkPositions && sharkCount > 0) {
          for (let sh = 0; sh < sharkCount; sh++) {
            const s3 = sh * 3;
            const dxS = px - sharkPositions[s3];
            const dyS = py - sharkPositions[s3 + 1];
            const dzS = pz - sharkPositions[s3 + 2];
            const sDistSq = dxS * dxS + dyS * dyS + dzS * dzS;
            if (sDistSq < 225.0 && sDistSq > 0.01) {
              const sDist = Math.sqrt(sDistSq);
              const sFalloff = 1 - sDist / 15.0;
              const sForce = sFalloff * sFalloff * 24.0;
              fx += (dxS / sDist) * sForce;
              fy += (dyS / sDist) * sForce * 0.7;
              fz += (dzS / sDist) * sForce;
              // Tighten cohesion toward school center to mimic defensive bait ball
              if (neighbors > 0) {
                const invN = 1 / neighbors;
                fx += (cohX * invN - px) * 1.1 * sFalloff;
                fy += (cohY * invN - py) * 1.1 * sFalloff;
                fz += (cohZ * invN - pz) * 1.1 * sFalloff;
              }
            }
          }
        }

        // Gentle vertical damping so schools look sleek and horizontal
        fy -= vel[i3 + 1] * 0.45;

        acc[i3] = fx;
        acc[i3 + 1] = fy;
        acc[i3 + 2] = fz;
      }

      // Integrate velocity and position
      for (let i = start; i < end; i++) {
        const i3 = i * 3;
        let vx = vel[i3] + acc[i3] * dt;
        let vy = vel[i3 + 1] + acc[i3 + 1] * dt;
        let vz = vel[i3 + 2] + acc[i3 + 2] * dt;

        const speedSq = vx * vx + vy * vy + vz * vz;
        if (speedSq > maxSpeedSq) {
          const scale = cfg.maxSpeed / Math.sqrt(speedSq);
          vx *= scale;
          vy *= scale;
          vz *= scale;
        } else if (speedSq < minSpeedSq) {
          const scale = speedSq > 0.0001 ? cfg.minSpeed / Math.sqrt(speedSq) : cfg.minSpeed;
          vx = speedSq > 0.0001 ? vx * scale : cfg.minSpeed;
          vy = speedSq > 0.0001 ? vy * scale : 0;
          vz = speedSq > 0.0001 ? vz * scale : 0;
        }

        vel[i3] = vx;
        vel[i3 + 1] = vy;
        vel[i3 + 2] = vz;

        let nx = pos[i3] + vx * dt;
        let ny = pos[i3 + 1] + vy * dt;
        let nz = pos[i3 + 2] + vz * dt;

        // Hard safety clamp against surface and seabed
        if (ny > SURFACE_CEILING_Y) {
          ny = SURFACE_CEILING_Y;
          if (vel[i3 + 1] > 0) vel[i3 + 1] *= -0.4;
        }
        const floorY = getTerrainHeight(nx + worldOriginX, nz + worldOriginZ) + 1.0;
        if (ny < floorY) {
          ny = floorY;
          if (vel[i3 + 1] < 0) vel[i3 + 1] *= -0.4;
        }

        pos[i3] = nx;
        pos[i3 + 1] = ny;
        pos[i3 + 2] = nz;
      }
    }
  }
}
