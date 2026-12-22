export type ZoneId = 'sunlight' | 'twilight' | 'midnight';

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
  { id: 'midnight', name: 'Midnight Zone', minDepth: 80, maxDepth: Infinity },
] as const;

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
    fogDensity: 0.014,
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
    fogDensity: 0.0185,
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
    fogDensity: 0.0235,
    sunIntensity: 0.12,
    hemiSkyColor: { r: 0.05, g: 0.10, b: 0.20 },
    hemiGroundColor: { r: 0.01, g: 0.02, b: 0.045 },
    hemiIntensity: 0.2,
    marineSnowOpacity: 0.32,
  },
  {
    depth: 120,
    fogColor: { r: 0.004, g: 0.012, b: 0.032 },
    backgroundColor: { r: 0.004, g: 0.012, b: 0.032 },
    fogDensity: 0.028,
    sunIntensity: 0.03,
    hemiSkyColor: { r: 0.025, g: 0.05, b: 0.11 },
    hemiGroundColor: { r: 0.006, g: 0.012, b: 0.028 },
    hemiIntensity: 0.12,
    marineSnowOpacity: 0.26,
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
  return DEPTH_ZONES[2];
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
  // Smoothstep for natural transitions across zone boundaries.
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
