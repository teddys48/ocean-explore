export const WORLD_SIZE = 400;
export const WORLD_HALF_SIZE = WORLD_SIZE * 0.5;
export const PLAYABLE_BOUND = 180;

export type BiomeId =
  | 'coral_atoll'
  | 'kelp_forest'
  | 'open_blue'
  | 'twilight_canyon'
  | 'abyssal_basin';

export const BIOME_NAMES: Record<BiomeId, string> = {
  coral_atoll: 'Coral Atoll',
  kelp_forest: 'Giant Kelp Forest',
  open_blue: 'Open Blue Pelagic',
  twilight_canyon: 'Twilight Canyon',
  abyssal_basin: 'Abyssal Basin',
};

export interface BiomeWeights {
  coral_atoll: number;
  kelp_forest: number;
  open_blue: number;
  twilight_canyon: number;
  abyssal_basin: number;
}

export interface BiomeSample {
  biomeId: BiomeId;
  biomeName: string;
  weights: BiomeWeights;
  terrainY: number;
}

export function createBiomeSample(): BiomeSample {
  return {
    biomeId: 'coral_atoll',
    biomeName: BIOME_NAMES.coral_atoll,
    weights: {
      coral_atoll: 1,
      kelp_forest: 0,
      open_blue: 0,
      twilight_canyon: 0,
      abyssal_basin: 0,
    },
    terrainY: -18,
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic 2D hash returning [0, 1).
 */
function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth 2D value noise returning [-1, 1].
 */
function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  const top = a + (b - a) * ux;
  const bottom = c + (d - c) * ux;
  return (top + (bottom - top) * uz) * 2 - 1;
}

/**
 * Seeded multi-octave FBM noise returning roughly [-1, 1].
 */
function fbm(x: number, z: number, octaves: number): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise2D(x * frequency, z * frequency);
    norm += amplitude;
    frequency *= 2.02;
    amplitude *= 0.5;
  }

  return value / norm;
}

/**
 * Ridged FBM for dramatic canyon walls and abyssal trenches.
 */
function ridgedFbm(x: number, z: number, octaves: number): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise2D(x * frequency, z * frequency));
    value += amplitude * (n * n);
    norm += amplitude;
    frequency *= 2.05;
    amplitude *= 0.5;
  }

  return (value / norm) * 2 - 1;
}

/**
 * Infinite deterministic 2-axis bathymetry noise returning roughly [-1, 1].
 * Positive values produce shallow shelves; negative values carve drop-offs and trenches.
 */
function sampleBathymetryField(x: number, z: number): number {
  const macro = fbm(x * 0.0018 + 12.3, z * 0.0018 - 7.1, 4);
  const medium = fbm(x * 0.0046 - 5.4, z * 0.0046 + 9.2, 3) * 0.35;
  let field = macro + medium;

  // Smoothly anchor spawn area around (0, 54) as a scenic coral_atoll overlook
  // with kelp_forest to the west (-X) and a drop-off to the north (-Z).
  const distFromOrigin = Math.sqrt(x * x + z * z);
  const anchorMask = 1 - smoothstep(140, 340, distFromOrigin);
  if (anchorMask > 0) {
    const ridgeCurve = Math.sin(x * 0.018) * 16 + Math.cos(x * 0.036 + 0.9) * 7;
    const distFromEdge = z - ridgeCurve;
    const shelf = smoothstep(-58, 36, distFromEdge);
    const localTarget = shelf * 1.15 - 0.55; // +0.60 plateau, -0.55 drop-off
    field = field * (1 - anchorMask) + localTarget * anchorMask;
  }

  return field;
}

/**
 * Independent horizontal biome climate noise returning roughly [-1, 1].
 * Differentiates coral_atoll vs kelp_forest and open_blue vs twilight_canyon laterally.
 */
function sampleClimateField(x: number, z: number): number {
  let climate = fbm(x * 0.0024 + 41.7, z * 0.0024 + 28.3, 3);

  // Anchor kelp_forest laterally to the west (-X) of spawn and coral_atoll around (0, 54)
  const distFromOrigin = Math.sqrt(x * x + z * z);
  const anchorMask = 1 - smoothstep(130, 310, distFromOrigin);
  if (anchorMask > 0) {
    const westKelpBias = smoothstep(12, -55, x) * -0.85 + 0.38;
    climate = climate * (1 - anchorMask) + westKelpBias * anchorMask;
  }

  return climate;
}

/**
 * Infinite deterministic seabed elevation Y (meters; negative is below water surface Y=0).
 * Generates shallow shelves (Y: -8 to -38), pelagic drop-offs & canyons (Y: -35 to -140),
 * and deep Abyssal/Hadal trenches (Y: -115 to -230).
 */
export function getTerrainHeight(x: number, z: number): number {
  const bathy = sampleBathymetryField(x, z);
  const climate = sampleClimateField(x, z);

  // Smooth elevation curve from Hadal trenches (-225) to shallow coral atolls (-10)
  const shelfMask = smoothstep(-0.45, 0.55, bathy);
  const abyssMask = 1 - smoothstep(-0.68, -0.18, bathy);
  const canyonBias = smoothstep(0.05, 0.55, -climate);

  let baseY = -148 + shelfMask * 130; // -148 deep basin -> -18 shallow shelf
  baseY -= abyssMask * 72; // push deepest basins toward -220

  // Gentle sandbars & reefs on shelves
  const plateauRelief = fbm(x * 0.025 + 11.4, z * 0.025 + 7.2, 3) * 4.5 * shelfMask;

  // Dramatic ridged rock walls in mid-depth canyon zones
  const slopeMask = Math.sin(shelfMask * Math.PI);
  const canyonRelief =
    ridgedFbm(x * 0.032 - 4.3, z * 0.032 + 2.9, 3) * (6.5 + canyonBias * 14.0) * slopeMask;

  // Rolling abyssal plains and trench grooves
  const abyssRelief = fbm(x * 0.018 + 19.1, z * 0.018 - 8.7, 3) * 7.5 * (1 - shelfMask);

  // Fine seafloor micro-relief
  const microDetail = fbm(x * 0.095, z * 0.095, 2) * 1.1;

  const y = baseY + plateauRelief + canyonRelief + abyssRelief + microDetail;
  return Math.max(-230, Math.min(-8, y));
}

/**
 * Finite-difference seabed slope normalized to [0, 1].
 * 0 = completely flat, 1 = near-vertical wall.
 */
export function getTerrainSlope(x: number, z: number): number {
  const eps = 1.6;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);

  const dx = (hR - hL) / (2 * eps);
  const dz = (hU - hD) / (2 * eps);
  const gradient = Math.sqrt(dx * dx + dz * dz);

  return Math.max(0, Math.min(1, gradient / Math.sqrt(1 + gradient * gradient)));
}

/**
 * Zero-allocation 2-axis biome sampler returning smooth blended weights and dominant biomeId.
 */
export function sampleBiomeAt(worldX: number, worldZ: number, out: BiomeSample): void {
  const terrainY = getTerrainHeight(worldX, worldZ);
  const climate = sampleClimateField(worldX, worldZ);
  out.terrainY = terrainY;

  // Depth bands (smooth transitions)
  const shallowMask = 1 - smoothstep(-26, -46, terrainY);
  const abyssMask = smoothstep(-95, -135, terrainY);
  const midMask = Math.max(0, 1 - shallowMask - abyssMask);

  // Horizontal climate split: positive -> coral_atoll / open_blue, negative -> kelp_forest / twilight_canyon
  const warmOrPelagic = smoothstep(-0.22, 0.22, climate);
  const coolOrCanyon = 1 - warmOrPelagic;

  const wCoral = shallowMask * warmOrPelagic;
  const wKelp = shallowMask * coolOrCanyon;
  const wOpenBlue = midMask * warmOrPelagic;
  const wCanyon = midMask * coolOrCanyon;
  const wAbyss = abyssMask;

  const total = wCoral + wKelp + wOpenBlue + wCanyon + wAbyss;
  const inv = total > 0.0001 ? 1 / total : 1;

  const w = out.weights;
  w.coral_atoll = wCoral * inv;
  w.kelp_forest = wKelp * inv;
  w.open_blue = wOpenBlue * inv;
  w.twilight_canyon = wCanyon * inv;
  w.abyssal_basin = wAbyss * inv;

  let bestId: BiomeId = 'coral_atoll';
  let bestVal = w.coral_atoll;
  if (w.kelp_forest > bestVal) {
    bestVal = w.kelp_forest;
    bestId = 'kelp_forest';
  }
  if (w.open_blue > bestVal) {
    bestVal = w.open_blue;
    bestId = 'open_blue';
  }
  if (w.twilight_canyon > bestVal) {
    bestVal = w.twilight_canyon;
    bestId = 'twilight_canyon';
  }
  if (w.abyssal_basin > bestVal) {
    bestId = 'abyssal_basin';
  }

  out.biomeId = bestId;
  out.biomeName = BIOME_NAMES[bestId];
}
