import type { BiomeWeights } from './terrainMath';

export type ZoneId = 'sunlight' | 'twilight' | 'midnight' | 'abyssal';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface DepthZoneDefinition {
  readonly id: ZoneId;
  readonly name: string;
  readonly minDepth: number;
  readonly maxDepth: number;
}

export interface AtmosphereStop {
  readonly depth: number;
  readonly fogColor: RgbColor;
  readonly backgroundColor: RgbColor;
  readonly fogDensity: number;
  readonly sunIntensity: number;
  readonly hemiSkyColor: RgbColor;
  readonly hemiGroundColor: RgbColor;
  readonly hemiIntensity: number;
  readonly marineSnowOpacity: number;
}

export interface AtmosphereSample {
  zoneId: ZoneId;
  zoneName: string;
  fogColor: RgbColor;
  backgroundColor: RgbColor;
  fogDensity: number;
  sunIntensity: number;
  hemiSkyColor: RgbColor;
  hemiGroundColor: RgbColor;
  hemiIntensity: number;
  marineSnowOpacity: number;
}

export const DEPTH_ZONES: readonly DepthZoneDefinition[] = [
  { id: 'sunlight', name: 'Sunlight Zone', minDepth: 0, maxDepth: 30 },
  { id: 'twilight', name: 'Twilight Zone', minDepth: 30, maxDepth: 80 },
  { id: 'midnight', name: 'Midnight Zone', minDepth: 80, maxDepth: 150 },
  { id: 'abyssal', name: 'Abyssal Zone', minDepth: 150, maxDepth: Infinity },
] as const;

/**
 * Smooth non-linear mapping from world Y (meters below surface) to HUD display depth (m).
 * - Y:   0 to  -30 ->     0 –   200m (Sunlight)
 * - Y: -30 to  -80 ->   200 – 1,000m (Twilight)
 * - Y: -80 to -150 -> 1,000 – 4,000m (Midnight)
 * - Y: < -150      -> 4,000 – 6,000m+ (Abyssal / Hadal)
 */
export function mapYToDisplayDepth(y: number): number {
  const d = Math.max(0, -y);
  if (d <= 30) {
    return (d / 30) * 200;
  }
  if (d <= 80) {
    return 200 + ((d - 30) / 50) * 800;
  }
  if (d <= 150) {
    return 1000 + ((d - 80) / 70) * 3000;
  }
  return 4000 + ((d - 150) / 80) * 2000;
}

const ATMOSPHERE_STOPS: readonly AtmosphereStop[] = [
  {
    depth: 0,
    fogColor: { r: 0.09, g: 0.56, b: 0.72 },
    backgroundColor: { r: 0.11, g: 0.62, b: 0.78 },
    fogDensity: 0.011,
    sunIntensity: 2.35,
    hemiSkyColor: { r: 0.56, g: 0.88, b: 0.98 },
    hemiGroundColor: { r: 0.12, g: 0.30, b: 0.36 },
    hemiIntensity: 1.05,
    marineSnowOpacity: 0.52,
  },
  {
    depth: 28,
    fogColor: { r: 0.05, g: 0.34, b: 0.52 },
    backgroundColor: { r: 0.06, g: 0.37, b: 0.56 },
    fogDensity: 0.0135,
    sunIntensity: 1.55,
    hemiSkyColor: { r: 0.34, g: 0.64, b: 0.84 },
    hemiGroundColor: { r: 0.07, g: 0.18, b: 0.26 },
    hemiIntensity: 0.78,
    marineSnowOpacity: 0.48,
  },
  {
    depth: 55,
    fogColor: { r: 0.02, g: 0.11, b: 0.24 },
    backgroundColor: { r: 0.02, g: 0.12, b: 0.26 },
    fogDensity: 0.018,
    sunIntensity: 0.52,
    hemiSkyColor: { r: 0.13, g: 0.28, b: 0.48 },
    hemiGroundColor: { r: 0.03, g: 0.07, b: 0.13 },
    hemiIntensity: 0.42,
    marineSnowOpacity: 0.40,
  },
  {
    depth: 82,
    fogColor: { r: 0.008, g: 0.028, b: 0.075 },
    backgroundColor: { r: 0.008, g: 0.03, b: 0.08 },
    fogDensity: 0.0225,
    sunIntensity: 0.12,
    hemiSkyColor: { r: 0.05, g: 0.10, b: 0.20 },
    hemiGroundColor: { r: 0.01, g: 0.02, b: 0.045 },
    hemiIntensity: 0.2,
    marineSnowOpacity: 0.32,
  },
  {
    depth: 150,
    fogColor: { r: 0.004, g: 0.012, b: 0.032 },
    backgroundColor: { r: 0.004, g: 0.012, b: 0.032 },
    fogDensity: 0.027,
    sunIntensity: 0.03,
    hemiSkyColor: { r: 0.022, g: 0.045, b: 0.095 },
    hemiGroundColor: { r: 0.005, g: 0.01, b: 0.022 },
    hemiIntensity: 0.11,
    marineSnowOpacity: 0.26,
  },
  {
    depth: 230,
    fogColor: { r: 0.002, g: 0.006, b: 0.018 },
    backgroundColor: { r: 0.002, g: 0.006, b: 0.018 },
    fogDensity: 0.031,
    sunIntensity: 0.01,
    hemiSkyColor: { r: 0.012, g: 0.024, b: 0.055 },
    hemiGroundColor: { r: 0.003, g: 0.006, b: 0.014 },
    hemiIntensity: 0.07,
    marineSnowOpacity: 0.22,
  },
] as const;

export function createAtmosphereSample(): AtmosphereSample {
  return {
    zoneId: 'sunlight',
    zoneName: 'Sunlight Zone',
    fogColor: { r: 0, g: 0, b: 0 },
    backgroundColor: { r: 0, g: 0, b: 0 },
    fogDensity: 0.012,
    sunIntensity: 2.0,
    hemiSkyColor: { r: 0, g: 0, b: 0 },
    hemiGroundColor: { r: 0, g: 0, b: 0 },
    hemiIntensity: 1.0,
    marineSnowOpacity: 0.5,
  };
}

export function getZoneForDepth(depthMeters: number): DepthZoneDefinition {
  if (depthMeters < 30) return DEPTH_ZONES[0];
  if (depthMeters < 80) return DEPTH_ZONES[1];
  if (depthMeters < 150) return DEPTH_ZONES[2];
  return DEPTH_ZONES[3];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RgbColor, b: RgbColor, t: number, out: RgbColor): void {
  out.r = lerp(a.r, b.r, t);
  out.g = lerp(a.g, b.g, t);
  out.b = lerp(a.b, b.b, t);
}

/**
 * Smoothly interpolates atmosphere parameters at a given depth in meters.
 * Writes directly into `out` to avoid per-frame allocations.
 */
export function sampleAtmosphereAtDepth(depthMeters: number, out: AtmosphereSample): void {
  const depth = Math.max(0, depthMeters);
  const zone = getZoneForDepth(depth);
  out.zoneId = zone.id;
  out.zoneName = zone.name;

  const lastIndex = ATMOSPHERE_STOPS.length - 1;
  if (depth <= ATMOSPHERE_STOPS[0].depth) {
    const s = ATMOSPHERE_STOPS[0];
    lerpRgb(s.fogColor, s.fogColor, 0, out.fogColor);
    lerpRgb(s.backgroundColor, s.backgroundColor, 0, out.backgroundColor);
    lerpRgb(s.hemiSkyColor, s.hemiSkyColor, 0, out.hemiSkyColor);
    lerpRgb(s.hemiGroundColor, s.hemiGroundColor, 0, out.hemiGroundColor);
    out.fogDensity = s.fogDensity;
    out.sunIntensity = s.sunIntensity;
    out.hemiIntensity = s.hemiIntensity;
    out.marineSnowOpacity = s.marineSnowOpacity;
    return;
  }

  if (depth >= ATMOSPHERE_STOPS[lastIndex].depth) {
    const s = ATMOSPHERE_STOPS[lastIndex];
    lerpRgb(s.fogColor, s.fogColor, 0, out.fogColor);
    lerpRgb(s.backgroundColor, s.backgroundColor, 0, out.backgroundColor);
    lerpRgb(s.hemiSkyColor, s.hemiSkyColor, 0, out.hemiSkyColor);
    lerpRgb(s.hemiGroundColor, s.hemiGroundColor, 0, out.hemiGroundColor);
    out.fogDensity = s.fogDensity;
    out.sunIntensity = s.sunIntensity;
    out.hemiIntensity = s.hemiIntensity;
    out.marineSnowOpacity = s.marineSnowOpacity;
    return;
  }

  let low = ATMOSPHERE_STOPS[0];
  let high = ATMOSPHERE_STOPS[1];
  for (let i = 0; i < lastIndex; i++) {
    if (depth >= ATMOSPHERE_STOPS[i].depth && depth <= ATMOSPHERE_STOPS[i + 1].depth) {
      low = ATMOSPHERE_STOPS[i];
      high = ATMOSPHERE_STOPS[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, high.depth - low.depth);
  const rawT = (depth - low.depth) / span;
  const t = rawT * rawT * (3 - 2 * rawT);

  lerpRgb(low.fogColor, high.fogColor, t, out.fogColor);
  lerpRgb(low.backgroundColor, high.backgroundColor, t, out.backgroundColor);
  lerpRgb(low.hemiSkyColor, high.hemiSkyColor, t, out.hemiSkyColor);
  lerpRgb(low.hemiGroundColor, high.hemiGroundColor, t, out.hemiGroundColor);
  out.fogDensity = lerp(low.fogDensity, high.fogDensity, t);
  out.sunIntensity = lerp(low.sunIntensity, high.sunIntensity, t);
  out.hemiIntensity = lerp(low.hemiIntensity, high.hemiIntensity, t);
  out.marineSnowOpacity = lerp(low.marineSnowOpacity, high.marineSnowOpacity, t);
}

/**
 * 2D Atmosphere sampler blending both vertically by depth and horizontally across biomes.
 * Zero allocations — writes directly into `out`.
 */
export function sampleAtmosphere(
  depthMeters: number,
  biomeWeights: BiomeWeights,
  out: AtmosphereSample,
): void {
  sampleAtmosphereAtDepth(depthMeters, out);

  // Subtle horizontal color tinting per biome:
  // - coral_atoll: warm turquoise boost
  // - kelp_forest: emerald-teal shift & slightly thicker fog
  // - open_blue: crisp sapphire clarity
  // - twilight_canyon: moody navy-indigo
  // - abyssal_basin: near-black crush
  const rMul =
    biomeWeights.coral_atoll * 0.96 +
    biomeWeights.kelp_forest * 0.72 +
    biomeWeights.open_blue * 0.85 +
    biomeWeights.twilight_canyon * 0.78 +
    biomeWeights.abyssal_basin * 0.65;

  const gMul =
    biomeWeights.coral_atoll * 1.08 +
    biomeWeights.kelp_forest * 1.12 +
    biomeWeights.open_blue * 0.98 +
    biomeWeights.twilight_canyon * 0.84 +
    biomeWeights.abyssal_basin * 0.72;

  const bMul =
    biomeWeights.coral_atoll * 1.02 +
    biomeWeights.kelp_forest * 0.82 +
    biomeWeights.open_blue * 1.18 +
    biomeWeights.twilight_canyon * 1.08 +
    biomeWeights.abyssal_basin * 0.85;

  const densityMul =
    biomeWeights.coral_atoll * 0.96 +
    biomeWeights.kelp_forest * 1.18 +
    biomeWeights.open_blue * 0.84 +
    biomeWeights.twilight_canyon * 1.08 +
    biomeWeights.abyssal_basin * 1.12;

  out.fogColor.r = Math.min(1, out.fogColor.r * rMul);
  out.fogColor.g = Math.min(1, out.fogColor.g * gMul);
  out.fogColor.b = Math.min(1, out.fogColor.b * bMul);

  out.backgroundColor.r = Math.min(1, out.backgroundColor.r * rMul);
  out.backgroundColor.g = Math.min(1, out.backgroundColor.g * gMul);
  out.backgroundColor.b = Math.min(1, out.backgroundColor.b * bMul);

  out.fogDensity *= densityMul;
}
