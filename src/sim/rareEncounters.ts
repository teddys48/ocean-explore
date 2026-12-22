import { getTerrainHeight, type BiomeId } from './terrainMath';

export type RareSpeciesId =
  | 'whaleShark'
  | 'coelacanth'
  | 'giantPhantomJellyfish'
  | 'whale52Hz';

export interface ActiveRareState {
  active: boolean;
  speciesId: RareSpeciesId | null;
  localX: number;
  localY: number;
  localZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  distance: number;
  presencePlayed: boolean;
}

const INITIAL_GRACE_SEC = 45;
const EVAL_INTERVAL_SEC = 20;
const MIN_TRAVEL_DIST = 120;
const MAX_ACTIVE_DURATION_SEC = 110;

/**
 * Pure TypeScript cooldown/distance-gated Rare & Legendary Encounter Director.
 * Zero Three.js/DOM imports and zero per-frame heap allocations.
 */
export class RareEncounterDirector {
  public readonly state: ActiveRareState = {
    active: false,
    speciesId: null,
    localX: 0,
    localY: -20,
    localZ: 0,
    dirX: 1,
    dirY: 0,
    dirZ: 0,
    distance: Infinity,
    presencePlayed: false,
  };

  private elapsedTotal = 0;
  private evalTimer = 0;
  private activeTimer = 0;
  private lastSpawnWorldX = 0;
  private lastSpawnWorldZ = 0;
  private seed = 918273645;
  private hasSpawnedOnce = false;

  // Sweep trajectory params
  private startX = 0;
  private startY = -20;
  private startZ = 0;
  private velX = 0;
  private velY = 0;
  private velZ = 0;

  private rand(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t ^ (t + Math.imul(t ^ (t >>> 7), 61 | t))) | 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public shiftOrigin(dx: number, dz: number): void {
    this.startX -= dx;
    this.startZ -= dz;
    this.state.localX -= dx;
    this.state.localZ -= dz;
  }

  private pickSpecies(biomeId: BiomeId, depthY: number): RareSpeciesId {
    if (depthY < -88 || biomeId === 'abyssal_basin') {
      return this.rand() < 0.35 ? 'whale52Hz' : 'giantPhantomJellyfish';
    }
    if (biomeId === 'twilight_canyon' || (depthY <= -38 && depthY >= -88)) {
      return this.rand() < 0.25 ? 'whale52Hz' : 'coelacanth';
    }
    if (biomeId === 'open_blue') {
      return this.rand() < 0.3 ? 'whale52Hz' : 'whaleShark';
    }
    return 'whaleShark';
  }

  public update(
    dt: number,
    camX: number,
    camY: number,
    camZ: number,
    fwdX: number,
    fwdZ: number,
    worldOriginX: number,
    worldOriginZ: number,
    biomeId: BiomeId,
  ): void {
    this.elapsedTotal += dt;

    if (this.state.active) {
      this.activeTimer += dt;
      this.state.localX = this.startX + this.velX * this.activeTimer;
      this.state.localY = this.startY + this.velY * this.activeTimer + Math.sin(this.activeTimer * 0.22) * 2.2;
      this.state.localZ = this.startZ + this.velZ * this.activeTimer;

      // Maintain safe seabed & ceiling clearance
      const floorY = getTerrainHeight(
        this.state.localX + worldOriginX,
        this.state.localZ + worldOriginZ,
      ) + 6.5;
      if (this.state.localY < floorY) this.state.localY = floorY;
      if (this.state.localY > -6.0) this.state.localY = -6.0;

      const dx = this.state.localX - camX;
      const dy = this.state.localY - camY;
      const dz = this.state.localZ - camZ;
      this.state.distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (this.activeTimer > MAX_ACTIVE_DURATION_SEC || this.state.distance > 210) {
        this.state.active = false;
        this.state.speciesId = null;
        this.state.distance = Infinity;
        this.evalTimer = 0;
      }
      return;
    }

    if (this.elapsedTotal < INITIAL_GRACE_SEC) return;

    this.evalTimer += dt;
    if (this.evalTimer < EVAL_INTERVAL_SEC) return;
    this.evalTimer = 0;

    const worldX = camX + worldOriginX;
    const worldZ = camZ + worldOriginZ;
    if (this.hasSpawnedOnce) {
      const tdx = worldX - this.lastSpawnWorldX;
      const tdz = worldZ - this.lastSpawnWorldZ;
      if (tdx * tdx + tdz * tdz < MIN_TRAVEL_DIST * MIN_TRAVEL_DIST) return;
    }

    // 65% chance on eligible evaluation window
    if (this.rand() > 0.65) return;

    const species = this.pickSpecies(biomeId, camY);
    const fwdLen = Math.sqrt(fwdX * fwdX + fwdZ * fwdZ);
    const baseAngle = fwdLen > 0.001 ? Math.atan2(fwdZ, fwdX) : -Math.PI * 0.5;
    const flank = (this.rand() < 0.5 ? -1 : 1) * (0.45 + this.rand() * 0.45);
    const spawnAngle = baseAngle + flank;
    const spawnDist = 85 + this.rand() * 40;

    this.startX = camX + Math.cos(spawnAngle) * spawnDist;
    this.startZ = camZ + Math.sin(spawnAngle) * spawnDist;

    const targetDepth =
      species === 'whaleShark'
        ? -12 - this.rand() * 24
        : species === 'coelacanth'
          ? -42 - this.rand() * 42
          : species === 'giantPhantomJellyfish'
            ? -92 - this.rand() * 88
            : -42 - this.rand() * 96;

    const minFloorY = getTerrainHeight(this.startX + worldOriginX, this.startZ + worldOriginZ) + 8;
    this.startY = Math.max(minFloorY, Math.min(-8, targetDepth));

    // Grand flyby trajectory crossing ahead of the diver
    const crossAngle = spawnAngle + Math.PI + (this.rand() < 0.5 ? -0.55 : 0.55);
    const speed =
      species === 'giantPhantomJellyfish'
        ? 1.1
        : species === 'coelacanth'
          ? 1.5
          : species === 'whaleShark'
            ? 2.2
            : 2.6;

    this.velX = Math.cos(crossAngle) * speed;
    this.velY = 0;
    this.velZ = Math.sin(crossAngle) * speed;

    this.state.active = true;
    this.state.speciesId = species;
    this.state.localX = this.startX;
    this.state.localY = this.startY;
    this.state.localZ = this.startZ;
    this.state.dirX = this.velX / speed;
    this.state.dirY = 0;
    this.state.dirZ = this.velZ / speed;
    this.state.distance = spawnDist;
    this.state.presencePlayed = false;

    this.activeTimer = 0;
    this.lastSpawnWorldX = worldX;
    this.lastSpawnWorldZ = worldZ;
    this.hasSpawnedOnce = true;
  }
}
