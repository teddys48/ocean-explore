export const WORLD_SIZE = 400;
export const WORLD_HALF_SIZE = WORLD_SIZE * 0.5;
export const PLAYABLE_BOUND = 180;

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
 * Deterministic seabed elevation Y (meters; negative is below water surface Y=0).
 *
 * Topography across [-200, +200] on X/Z:
 * - Shallow sunlit reef plateau on the south/positive-Z side (Y ≈ -14 to -24)
 * - Dramatic continental drop-off / trench wall along a meandering Z contour
 * - Deep Midnight trench on the north/negative-Z side (Y ≈ -115 to -125)
 */
export function getTerrainHeight(x: number, z: number): number {
  // Meandering shelf edge near Z = +5, shifting organically with X.
  const ridgeCurve =
    Math.sin(x * 0.018) * 18 +
    Math.cos(x * 0.042 + 1.1) * 8 +
    fbm(x * 0.012 + 3.7, z * 0.012 - 2.1, 3) * 14;

  const distFromEdge = z - ridgeCurve;

  // 0 = deep trench (z < edge), 1 = shallow plateau (z > edge)
  const shelfMask = smoothstep(-58, 32, distFromEdge);

  // Subtle shelf terrace so the drop-off reads dramatically from the overlook
  const baseElevation = -114 + shelfMask * 95; // -114 in trench, -19 on plateau

  // Deeper central abyssal canyon inside the trench zone
  const canyonX = Math.exp(-Math.pow((x + Math.sin(z * 0.025) * 20) / 72, 2));
  const trenchMask = 1 - shelfMask;
  const canyonCarve = -canyonX * trenchMask * 10;

  // Rolling reef sandbars on the plateau + rugged basalt ridges on slopes
  const plateauRelief = fbm(x * 0.03 + 11.4, z * 0.03 + 7.2, 4) * 3.8 * shelfMask;
  const slopeMask = Math.sin(shelfMask * Math.PI);
  const cliffRelief = fbm(x * 0.055 - 4.3, z * 0.055 + 2.9, 4) * 6.5 * slopeMask;
  const abyssRelief = fbm(x * 0.028 + 19.1, z * 0.028 - 8.7, 3) * 4.2 * trenchMask;
  const microDetail = fbm(x * 0.11, z * 0.11, 2) * 0.9;

  // Gentle rim rise along the far outer edges to frame the world naturally
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  const rimLift = smoothstep(168, 200, edgeDist) * 18 * (0.4 + 0.6 * shelfMask);

  const y = baseElevation + canyonCarve + plateauRelief + cliffRelief + abyssRelief + microDetail + rimLift;
  return Math.max(-128, Math.min(-10, y));
}

/**
 * Finite-difference seabed slope normalized to [0, 1].
 * 0 = completely flat, 1 = near-vertical wall.
 */
export function getTerrainSlope(x: number, z: number): number {
  const eps = 1.5;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);

  const dx = (hR - hL) / (2 * eps);
  const dz = (hU - hD) / (2 * eps);
  const gradient = Math.sqrt(dx * dx + dz * dz);

  // Convert gradient to surface tilt fraction: 0 = flat, ~1 = very steep (≥65°)
  return Math.max(0, Math.min(1, gradient / Math.sqrt(1 + gradient * gradient)));
}
