import { getTerrainHeight } from './terrainMath';

export type CruiserPathType = 'figure8' | 'ellipse' | 'lissajous';

export interface CruiserTrackConfig {
  readonly speciesIndex: number;
  readonly pathType: CruiserPathType;
  readonly centerX: number;
  readonly centerY: number;
  readonly centerZ: number;
  readonly radiusX: number;
  readonly radiusZ: number;
  readonly verticalAmp: number;
  readonly verticalFreq: number;
  readonly angularSpeed: number;
  readonly phase: number;
  readonly yawOffset: number;
  readonly scale: number;
  readonly clearanceY: number;
  readonly maxBankRad: number;
  readonly bankGain: number;
  readonly avoidRadius: number;
  readonly avoidStrength: number;
}

export const DEFAULT_CRUISER_TRACKS: readonly CruiserTrackConfig[] = [
  // 0: Giant Oceanic Manta Ray (4) — sweeping figure-8s over reef plateau & drop-off rim (Y: -6 to -24)
  {
    speciesIndex: 0,
    pathType: 'figure8',
    centerX: -12,
    centerY: -11.5,
    centerZ: 28,
    radiusX: 28,
    radiusZ: 20,
    verticalAmp: 3.2,
    verticalFreq: 1.0,
    angularSpeed: 0.14,
    phase: 0.2,
    yawOffset: 0.25,
    scale: 1.15,
    clearanceY: 4.5,
    maxBankRad: 0.42,
    bankGain: 0.9,
    avoidRadius: 8.0,
    avoidStrength: 3.2,
  },
  {
    speciesIndex: 0,
    pathType: 'figure8',
    centerX: 20,
    centerY: -14.0,
    centerZ: 18,
    radiusX: 30,
    radiusZ: 22,
    verticalAmp: 3.6,
    verticalFreq: 1.0,
    angularSpeed: 0.12,
    phase: 2.1,
    yawOffset: -0.4,
    scale: 1.05,
    clearanceY: 4.5,
    maxBankRad: 0.42,
    bankGain: 0.9,
    avoidRadius: 8.0,
    avoidStrength: 3.2,
  },
  {
    speciesIndex: 0,
    pathType: 'figure8',
    centerX: 2,
    centerY: -19.5,
    centerZ: 4,
    radiusX: 34,
    radiusZ: 18,
    verticalAmp: 3.4,
    verticalFreq: 1.0,
    angularSpeed: 0.11,
    phase: 4.3,
    yawOffset: 0.12,
    scale: 1.25,
    clearanceY: 5.0,
    maxBankRad: 0.38,
    bankGain: 0.85,
    avoidRadius: 8.0,
    avoidStrength: 3.0,
  },
  {
    speciesIndex: 0,
    pathType: 'ellipse',
    centerX: -28,
    centerY: -16.5,
    centerZ: 10,
    radiusX: 26,
    radiusZ: 16,
    verticalAmp: 2.8,
    verticalFreq: 2.0,
    angularSpeed: 0.13,
    phase: 1.4,
    yawOffset: 0.55,
    scale: 0.95,
    clearanceY: 4.5,
    maxBankRad: 0.38,
    bankGain: 0.85,
    avoidRadius: 8.0,
    avoidStrength: 3.0,
  },

  // 1: Green Sea Turtle (4) — calm loops above seagrass flats & table corals (Y: -7 to -22)
  {
    speciesIndex: 1,
    pathType: 'ellipse',
    centerX: -8,
    centerY: -13.0,
    centerZ: 38,
    radiusX: 16,
    radiusZ: 11,
    verticalAmp: 1.8,
    verticalFreq: 1.0,
    angularSpeed: 0.11,
    phase: 0.4,
    yawOffset: 0.2,
    scale: 1.0,
    clearanceY: 2.4,
    maxBankRad: 0.22,
    bankGain: 0.5,
    avoidRadius: 6.5,
    avoidStrength: 2.2,
  },
  {
    speciesIndex: 1,
    pathType: 'lissajous',
    centerX: 16,
    centerY: -14.5,
    centerZ: 30,
    radiusX: 18,
    radiusZ: 14,
    verticalAmp: 2.2,
    verticalFreq: 1.0,
    angularSpeed: 0.095,
    phase: 2.6,
    yawOffset: -0.3,
    scale: 0.92,
    clearanceY: 2.4,
    maxBankRad: 0.22,
    bankGain: 0.5,
    avoidRadius: 6.5,
    avoidStrength: 2.2,
  },
  {
    speciesIndex: 1,
    pathType: 'ellipse',
    centerX: -24,
    centerY: -15.5,
    centerZ: 24,
    radiusX: 15,
    radiusZ: 12,
    verticalAmp: 1.6,
    verticalFreq: 2.0,
    angularSpeed: 0.105,
    phase: 4.1,
    yawOffset: 0.7,
    scale: 1.08,
    clearanceY: 2.4,
    maxBankRad: 0.22,
    bankGain: 0.5,
    avoidRadius: 6.5,
    avoidStrength: 2.2,
  },
  {
    speciesIndex: 1,
    pathType: 'figure8',
    centerX: 4,
    centerY: -11.0,
    centerZ: 24,
    radiusX: 19,
    radiusZ: 12,
    verticalAmp: 2.0,
    verticalFreq: 1.0,
    angularSpeed: 0.1,
    phase: 5.2,
    yawOffset: -0.15,
    scale: 0.88,
    clearanceY: 2.4,
    maxBankRad: 0.22,
    bankGain: 0.5,
    avoidRadius: 6.5,
    avoidStrength: 2.2,
  },

  // 2: Grey Reef Shark (3) — patrolling the steep Twilight drop-off wall (Y: -28 to -66)
  {
    speciesIndex: 2,
    pathType: 'ellipse',
    centerX: -4,
    centerY: -36.0,
    centerZ: -12,
    radiusX: 34,
    radiusZ: 15,
    verticalAmp: 3.5,
    verticalFreq: 1.0,
    angularSpeed: 0.16,
    phase: 0.6,
    yawOffset: 0.15,
    scale: 1.1,
    clearanceY: 4.0,
    maxBankRad: 0.36,
    bankGain: 0.75,
    avoidRadius: 7.5,
    avoidStrength: 3.4,
  },
  {
    speciesIndex: 2,
    pathType: 'figure8',
    centerX: 18,
    centerY: -48.0,
    centerZ: -26,
    radiusX: 36,
    radiusZ: 18,
    verticalAmp: 4.5,
    verticalFreq: 1.0,
    angularSpeed: 0.145,
    phase: 2.8,
    yawOffset: -0.25,
    scale: 1.22,
    clearanceY: 4.5,
    maxBankRad: 0.38,
    bankGain: 0.78,
    avoidRadius: 7.5,
    avoidStrength: 3.4,
  },
  {
    speciesIndex: 2,
    pathType: 'ellipse',
    centerX: -20,
    centerY: -58.0,
    centerZ: -38,
    radiusX: 32,
    radiusZ: 16,
    verticalAmp: 4.0,
    verticalFreq: 2.0,
    angularSpeed: 0.15,
    phase: 4.9,
    yawOffset: 0.35,
    scale: 1.02,
    clearanceY: 4.5,
    maxBankRad: 0.35,
    bankGain: 0.75,
    avoidRadius: 7.5,
    avoidStrength: 3.4,
  },

  // 3: Firefly Squid (14) — 2 small drifting pods through Twilight Zone (Y: -36 to -76)
  // Pod A (7)
  { speciesIndex: 3, pathType: 'lissajous', centerX: -14, centerY: -43, centerZ: -18, radiusX: 11, radiusZ: 9, verticalAmp: 2.8, verticalFreq: 1.0, angularSpeed: 0.18, phase: 0.0, yawOffset: 0.1, scale: 0.92, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: -11, centerY: -45, centerZ: -16, radiusX: 10, radiusZ: 8, verticalAmp: 3.0, verticalFreq: 1.0, angularSpeed: 0.175, phase: 0.5, yawOffset: 0.12, scale: 0.85, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: -16, centerY: -41, centerZ: -20, radiusX: 12, radiusZ: 9, verticalAmp: 2.6, verticalFreq: 1.0, angularSpeed: 0.185, phase: 1.1, yawOffset: 0.08, scale: 1.05, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: -12, centerY: -48, centerZ: -15, radiusX: 11, radiusZ: 10, verticalAmp: 3.2, verticalFreq: 1.0, angularSpeed: 0.17, phase: 1.8, yawOffset: 0.15, scale: 0.88, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: -18, centerY: -44, centerZ: -19, radiusX: 10, radiusZ: 9, verticalAmp: 2.5, verticalFreq: 1.0, angularSpeed: 0.19, phase: 2.4, yawOffset: 0.06, scale: 0.96, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: -10, centerY: -42, centerZ: -21, radiusX: 12, radiusZ: 8, verticalAmp: 2.9, verticalFreq: 1.0, angularSpeed: 0.165, phase: 3.2, yawOffset: 0.18, scale: 0.82, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: -15, centerY: -47, centerZ: -17, radiusX: 11, radiusZ: 9, verticalAmp: 2.7, verticalFreq: 1.0, angularSpeed: 0.18, phase: 4.0, yawOffset: 0.1, scale: 1.0, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  // Pod B (7)
  { speciesIndex: 3, pathType: 'lissajous', centerX: 22, centerY: -60, centerZ: -38, radiusX: 12, radiusZ: 10, verticalAmp: 3.2, verticalFreq: 1.0, angularSpeed: 0.16, phase: 0.3, yawOffset: -0.2, scale: 0.98, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: 25, centerY: -63, centerZ: -35, radiusX: 11, radiusZ: 9, verticalAmp: 3.0, verticalFreq: 1.0, angularSpeed: 0.155, phase: 0.9, yawOffset: -0.18, scale: 0.9, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: 20, centerY: -66, centerZ: -40, radiusX: 13, radiusZ: 9, verticalAmp: 3.4, verticalFreq: 1.0, angularSpeed: 0.17, phase: 1.6, yawOffset: -0.24, scale: 1.06, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: 24, centerY: -58, centerZ: -36, radiusX: 10, radiusZ: 10, verticalAmp: 2.8, verticalFreq: 1.0, angularSpeed: 0.165, phase: 2.2, yawOffset: -0.15, scale: 0.86, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: 19, centerY: -62, centerZ: -34, radiusX: 11, radiusZ: 8, verticalAmp: 3.1, verticalFreq: 1.0, angularSpeed: 0.15, phase: 3.1, yawOffset: -0.22, scale: 0.94, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: 26, centerY: -65, centerZ: -41, radiusX: 12, radiusZ: 9, verticalAmp: 2.9, verticalFreq: 1.0, angularSpeed: 0.17, phase: 3.8, yawOffset: -0.16, scale: 0.84, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },
  { speciesIndex: 3, pathType: 'lissajous', centerX: 21, centerY: -69, centerZ: -37, radiusX: 11, radiusZ: 10, verticalAmp: 2.6, verticalFreq: 1.0, angularSpeed: 0.16, phase: 4.7, yawOffset: -0.2, scale: 1.02, clearanceY: 3.0, maxBankRad: 0.18, bankGain: 0.35, avoidRadius: 6.0, avoidStrength: 2.4 },

  // 4: Humpback Anglerfish (3) — lurking near Midnight trench floor & hydrothermal vents (Y: -86 to -114)
  {
    speciesIndex: 4,
    pathType: 'ellipse',
    centerX: -12,
    centerY: -96,
    centerZ: -78,
    radiusX: 10,
    radiusZ: 8,
    verticalAmp: 1.8,
    verticalFreq: 1.0,
    angularSpeed: 0.065,
    phase: 0.4,
    yawOffset: 0.3,
    scale: 1.05,
    clearanceY: 3.2,
    maxBankRad: 0.12,
    bankGain: 0.25,
    avoidRadius: 6.0,
    avoidStrength: 1.8,
  },
  {
    speciesIndex: 4,
    pathType: 'ellipse',
    centerX: 14,
    centerY: -102,
    centerZ: -88,
    radiusX: 11,
    radiusZ: 9,
    verticalAmp: 2.0,
    verticalFreq: 1.0,
    angularSpeed: 0.055,
    phase: 2.5,
    yawOffset: -0.4,
    scale: 1.15,
    clearanceY: 3.2,
    maxBankRad: 0.12,
    bankGain: 0.25,
    avoidRadius: 6.0,
    avoidStrength: 1.8,
  },
  {
    speciesIndex: 4,
    pathType: 'figure8',
    centerX: 2,
    centerY: -108,
    centerZ: -96,
    radiusX: 12,
    radiusZ: 7,
    verticalAmp: 1.6,
    verticalFreq: 1.0,
    angularSpeed: 0.06,
    phase: 4.2,
    yawOffset: 0.1,
    scale: 0.95,
    clearanceY: 3.2,
    maxBankRad: 0.12,
    bankGain: 0.25,
    avoidRadius: 6.0,
    avoidStrength: 1.8,
  },

  // 5: Giant Siphonophore (3) — long colonial chains drifting through Midnight abyss (Y: -82 to -108)
  {
    speciesIndex: 5,
    pathType: 'ellipse',
    centerX: -18,
    centerY: -88,
    centerZ: -68,
    radiusX: 22,
    radiusZ: 14,
    verticalAmp: 2.2,
    verticalFreq: 1.0,
    angularSpeed: 0.04,
    phase: 0.8,
    yawOffset: 0.2,
    scale: 1.0,
    clearanceY: 5.0,
    maxBankRad: 0.08,
    bankGain: 0.15,
    avoidRadius: 7.5,
    avoidStrength: 2.0,
  },
  {
    speciesIndex: 5,
    pathType: 'figure8',
    centerX: 18,
    centerY: -95,
    centerZ: -78,
    radiusX: 24,
    radiusZ: 15,
    verticalAmp: 2.6,
    verticalFreq: 1.0,
    angularSpeed: 0.036,
    phase: 2.9,
    yawOffset: -0.3,
    scale: 1.18,
    clearanceY: 5.0,
    maxBankRad: 0.08,
    bankGain: 0.15,
    avoidRadius: 7.5,
    avoidStrength: 2.0,
  },
  {
    speciesIndex: 5,
    pathType: 'ellipse',
    centerX: 0,
    centerY: -102,
    centerZ: -92,
    radiusX: 26,
    radiusZ: 16,
    verticalAmp: 2.0,
    verticalFreq: 1.0,
    angularSpeed: 0.034,
    phase: 4.8,
    yawOffset: 0.05,
    scale: 0.92,
    clearanceY: 5.0,
    maxBankRad: 0.08,
    bankGain: 0.15,
    avoidRadius: 7.5,
    avoidStrength: 2.0,
  },

  // 6: Humpback Whale (2) — colossal slow-gliding individuals patrolling open blue / upper Twilight waters (Y: -14 to -55)
  {
    speciesIndex: 6,
    pathType: 'ellipse',
    centerX: -36,
    centerY: -28,
    centerZ: -40,
    radiusX: 78,
    radiusZ: 56,
    verticalAmp: 12.0,
    verticalFreq: 1.0,
    angularSpeed: 0.032,
    phase: 0.4,
    yawOffset: 0.25,
    scale: 1.15,
    clearanceY: 8.5,
    maxBankRad: 0.16,
    bankGain: 0.35,
    avoidRadius: 14.0,
    avoidStrength: 3.0,
  },
  {
    speciesIndex: 6,
    pathType: 'figure8',
    centerX: 52,
    centerY: -40,
    centerZ: -72,
    radiusX: 84,
    radiusZ: 52,
    verticalAmp: 10.0,
    verticalFreq: 1.0,
    angularSpeed: 0.028,
    phase: 3.1,
    yawOffset: -0.35,
    scale: 1.0,
    clearanceY: 8.5,
    maxBankRad: 0.16,
    bankGain: 0.35,
    avoidRadius: 14.0,
    avoidStrength: 3.0,
  },

  // 7: Giant Oarfish (2) — elongated metallic-silver ribbon cruisers in the Twilight Zone (Y: -36 to -85)
  {
    speciesIndex: 7,
    pathType: 'lissajous',
    centerX: -28,
    centerY: -54,
    centerZ: -52,
    radiusX: 38,
    radiusZ: 28,
    verticalAmp: 8.0,
    verticalFreq: 1.0,
    angularSpeed: 0.065,
    phase: 0.7,
    yawOffset: 0.3,
    scale: 1.05,
    clearanceY: 5.5,
    maxBankRad: 0.14,
    bankGain: 0.25,
    avoidRadius: 9.0,
    avoidStrength: 2.6,
  },
  {
    speciesIndex: 7,
    pathType: 'ellipse',
    centerX: 32,
    centerY: -68,
    centerZ: -64,
    radiusX: 42,
    radiusZ: 26,
    verticalAmp: 9.0,
    verticalFreq: 1.0,
    angularSpeed: 0.058,
    phase: 2.9,
    yawOffset: -0.2,
    scale: 0.92,
    clearanceY: 5.5,
    maxBankRad: 0.14,
    bankGain: 0.25,
    avoidRadius: 9.0,
    avoidStrength: 2.6,
  },

  // 8: Giant Squid (2) — large Midnight/Abyssal predators (Y: -95 to -185)
  {
    speciesIndex: 8,
    pathType: 'figure8',
    centerX: -16,
    centerY: -128,
    centerZ: -120,
    radiusX: 46,
    radiusZ: 32,
    verticalAmp: 14.0,
    verticalFreq: 1.0,
    angularSpeed: 0.072,
    phase: 1.2,
    yawOffset: 0.18,
    scale: 1.1,
    clearanceY: 6.5,
    maxBankRad: 0.2,
    bankGain: 0.38,
    avoidRadius: 9.5,
    avoidStrength: 3.8,
  },
  {
    speciesIndex: 8,
    pathType: 'ellipse',
    centerX: 28,
    centerY: -158,
    centerZ: -165,
    radiusX: 52,
    radiusZ: 34,
    verticalAmp: 12.0,
    verticalFreq: 1.0,
    angularSpeed: 0.068,
    phase: 4.1,
    yawOffset: -0.28,
    scale: 0.96,
    clearanceY: 6.5,
    maxBankRad: 0.2,
    bankGain: 0.38,
    avoidRadius: 9.5,
    avoidStrength: 3.8,
  },

  // 9: Dumbo Octopus (3) — charming ear-finned abyssal/hadal cruisers (Y: -130 to -220)
  {
    speciesIndex: 9,
    pathType: 'ellipse',
    centerX: -18,
    centerY: -145,
    centerZ: -140,
    radiusX: 16,
    radiusZ: 12,
    verticalAmp: 3.2,
    verticalFreq: 1.0,
    angularSpeed: 0.055,
    phase: 0.5,
    yawOffset: 0.1,
    scale: 1.0,
    clearanceY: 2.8,
    maxBankRad: 0.12,
    bankGain: 0.2,
    avoidRadius: 6.0,
    avoidStrength: 1.8,
  },
  {
    speciesIndex: 9,
    pathType: 'lissajous',
    centerX: 14,
    centerY: -175,
    centerZ: -180,
    radiusX: 18,
    radiusZ: 14,
    verticalAmp: 3.6,
    verticalFreq: 1.0,
    angularSpeed: 0.05,
    phase: 2.4,
    yawOffset: -0.22,
    scale: 0.9,
    clearanceY: 2.8,
    maxBankRad: 0.12,
    bankGain: 0.2,
    avoidRadius: 6.0,
    avoidStrength: 1.8,
  },
  {
    speciesIndex: 9,
    pathType: 'ellipse',
    centerX: 2,
    centerY: -195,
    centerZ: -210,
    radiusX: 20,
    radiusZ: 15,
    verticalAmp: 4.0,
    verticalFreq: 1.0,
    angularSpeed: 0.048,
    phase: 4.8,
    yawOffset: 0.35,
    scale: 1.08,
    clearanceY: 2.8,
    maxBankRad: 0.12,
    bankGain: 0.2,
    avoidRadius: 6.0,
    avoidStrength: 1.8,
  },

  // 10: Scalloped Hammerhead Shark (3) — open_blue & upper twilight_canyon (Y: -18 to -62)
  {
    speciesIndex: 10,
    pathType: 'figure8',
    centerX: -32,
    centerY: -28,
    centerZ: -18,
    radiusX: 48,
    radiusZ: 28,
    verticalAmp: 7.5,
    verticalFreq: 1.0,
    angularSpeed: 0.135,
    phase: 0.5,
    yawOffset: 0.22,
    scale: 1.12,
    clearanceY: 5.0,
    maxBankRad: 0.36,
    bankGain: 0.78,
    avoidRadius: 9.0,
    avoidStrength: 3.4,
  },
  {
    speciesIndex: 10,
    pathType: 'ellipse',
    centerX: 38,
    centerY: -44,
    centerZ: -38,
    radiusX: 52,
    radiusZ: 24,
    verticalAmp: 8.5,
    verticalFreq: 1.0,
    angularSpeed: 0.125,
    phase: 2.7,
    yawOffset: -0.32,
    scale: 1.02,
    clearanceY: 5.0,
    maxBankRad: 0.38,
    bankGain: 0.8,
    avoidRadius: 9.0,
    avoidStrength: 3.4,
  },
  {
    speciesIndex: 10,
    pathType: 'ellipse',
    centerX: -6,
    centerY: -54,
    centerZ: -52,
    radiusX: 46,
    radiusZ: 26,
    verticalAmp: 6.5,
    verticalFreq: 2.0,
    angularSpeed: 0.13,
    phase: 4.8,
    yawOffset: 0.12,
    scale: 1.2,
    clearanceY: 5.0,
    maxBankRad: 0.34,
    bankGain: 0.74,
    avoidRadius: 9.0,
    avoidStrength: 3.4,
  },

  // 11: Ocean Sunfish / Mola mola (3) — slow drifters in open_blue & kelp margins (Y: -12 to -50)
  {
    speciesIndex: 11,
    pathType: 'lissajous',
    centerX: -48,
    centerY: -18,
    centerZ: 12,
    radiusX: 28,
    radiusZ: 22,
    verticalAmp: 5.5,
    verticalFreq: 1.0,
    angularSpeed: 0.045,
    phase: 0.3,
    yawOffset: 0.4,
    scale: 1.08,
    clearanceY: 4.0,
    maxBankRad: 0.12,
    bankGain: 0.22,
    avoidRadius: 7.0,
    avoidStrength: 1.9,
  },
  {
    speciesIndex: 11,
    pathType: 'ellipse',
    centerX: 42,
    centerY: -28,
    centerZ: -12,
    radiusX: 34,
    radiusZ: 24,
    verticalAmp: 6.0,
    verticalFreq: 1.0,
    angularSpeed: 0.04,
    phase: 2.2,
    yawOffset: -0.25,
    scale: 0.94,
    clearanceY: 4.0,
    maxBankRad: 0.12,
    bankGain: 0.22,
    avoidRadius: 7.0,
    avoidStrength: 1.9,
  },
  {
    speciesIndex: 11,
    pathType: 'figure8',
    centerX: -12,
    centerY: -40,
    centerZ: -34,
    radiusX: 32,
    radiusZ: 22,
    verticalAmp: 5.0,
    verticalFreq: 1.0,
    angularSpeed: 0.042,
    phase: 4.6,
    yawOffset: 0.15,
    scale: 1.18,
    clearanceY: 4.0,
    maxBankRad: 0.12,
    bankGain: 0.22,
    avoidRadius: 7.0,
    avoidStrength: 1.9,
  },

  // 12: Vampire Squid (4) — abyssal_basin & lower twilight_canyon (Y: -95 to -180)
  {
    speciesIndex: 12,
    pathType: 'lissajous',
    centerX: -22,
    centerY: -108,
    centerZ: -95,
    radiusX: 24,
    radiusZ: 18,
    verticalAmp: 6.5,
    verticalFreq: 1.0,
    angularSpeed: 0.068,
    phase: 0.2,
    yawOffset: 0.2,
    scale: 1.0,
    clearanceY: 4.0,
    maxBankRad: 0.16,
    bankGain: 0.3,
    avoidRadius: 8.5,
    avoidStrength: 3.6,
  },
  {
    speciesIndex: 12,
    pathType: 'ellipse',
    centerX: 24,
    centerY: -132,
    centerZ: -128,
    radiusX: 26,
    radiusZ: 20,
    verticalAmp: 7.5,
    verticalFreq: 1.0,
    angularSpeed: 0.062,
    phase: 1.9,
    yawOffset: -0.35,
    scale: 1.1,
    clearanceY: 4.0,
    maxBankRad: 0.16,
    bankGain: 0.3,
    avoidRadius: 8.5,
    avoidStrength: 3.6,
  },
  {
    speciesIndex: 12,
    pathType: 'figure8',
    centerX: -14,
    centerY: -156,
    centerZ: -158,
    radiusX: 28,
    radiusZ: 20,
    verticalAmp: 6.0,
    verticalFreq: 1.0,
    angularSpeed: 0.058,
    phase: 3.5,
    yawOffset: 0.18,
    scale: 0.94,
    clearanceY: 4.0,
    maxBankRad: 0.16,
    bankGain: 0.3,
    avoidRadius: 8.5,
    avoidStrength: 3.6,
  },
  {
    speciesIndex: 12,
    pathType: 'ellipse',
    centerX: 16,
    centerY: -172,
    centerZ: -182,
    radiusX: 30,
    radiusZ: 22,
    verticalAmp: 5.5,
    verticalFreq: 1.0,
    angularSpeed: 0.064,
    phase: 5.1,
    yawOffset: -0.22,
    scale: 1.05,
    clearanceY: 4.0,
    maxBankRad: 0.16,
    bankGain: 0.3,
    avoidRadius: 8.5,
    avoidStrength: 3.6,
  },
] as const;

const SURFACE_CEILING_Y = -3.0;
const TANGENT_EPS = 0.035;
const CRUISER_WRAP_DIST = 175;
const CRUISER_WRAP_DIST_SQ = CRUISER_WRAP_DIST * CRUISER_WRAP_DIST;

function createCruiserRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pure TypeScript deterministic spline/loop patrol simulator for megafauna and deep-sea cruisers.
 * Zero Three.js/DOM imports and zero per-frame heap allocations inside update().
 */
export class CruiserSimulation {
  public readonly totalCount: number;
  public readonly tracks: readonly CruiserTrackConfig[];

  public readonly positions: Float32Array;
  public readonly directions: Float32Array;
  public readonly bankAngles: Float32Array;
  public readonly scales: Float32Array;
  public readonly phases: Float32Array;
  public readonly speciesIndices: Uint8Array;

  private readonly avoidOffsets: Float32Array;
  private readonly centerOffsetsX: Float32Array;
  private readonly centerOffsetsZ: Float32Array;
  private readonly rng = createCruiserRng(55992211);

  // Scratch coordinates for zero-allocation path evaluation
  private outX = 0;
  private outY = 0;
  private outZ = 0;

  constructor(tracks: readonly CruiserTrackConfig[] = DEFAULT_CRUISER_TRACKS) {
    this.tracks = tracks;
    this.totalCount = tracks.length;

    this.positions = new Float32Array(this.totalCount * 3);
    this.directions = new Float32Array(this.totalCount * 3);
    this.bankAngles = new Float32Array(this.totalCount);
    this.scales = new Float32Array(this.totalCount);
    this.phases = new Float32Array(this.totalCount);
    this.speciesIndices = new Uint8Array(this.totalCount);
    this.avoidOffsets = new Float32Array(this.totalCount * 3);
    this.centerOffsetsX = new Float32Array(this.totalCount);
    this.centerOffsetsZ = new Float32Array(this.totalCount);

    for (let i = 0; i < this.totalCount; i++) {
      const t = tracks[i];
      this.scales[i] = t.scale;
      this.phases[i] = t.phase;
      this.speciesIndices[i] = t.speciesIndex;
      this.centerOffsetsX[i] = t.centerX;
      this.centerOffsetsZ[i] = t.centerZ;
    }

    this.update(0.016, 0, 0, 0, 0);
  }

  public shiftOrigin(dx: number, dz: number): void {
    for (let i = 0; i < this.totalCount; i++) {
      this.centerOffsetsX[i] -= dx;
      this.centerOffsetsZ[i] -= dz;
      const i3 = i * 3;
      this.positions[i3] -= dx;
      this.positions[i3 + 2] -= dz;
    }
  }

  private sampleTrack(i: number, track: CruiserTrackConfig, u: number): void {
    let lx = 0;
    let lz = 0;

    if (track.pathType === 'figure8') {
      lx = Math.sin(u) * track.radiusX;
      lz = Math.sin(u) * Math.cos(u) * track.radiusZ * 1.45;
    } else if (track.pathType === 'lissajous') {
      lx = Math.sin(u) * track.radiusX;
      lz = Math.sin(u * 1.5 + 0.7) * track.radiusZ;
    } else {
      lx = Math.cos(u) * track.radiusX;
      lz = Math.sin(u) * track.radiusZ;
    }

    const c = Math.cos(track.yawOffset);
    const s = Math.sin(track.yawOffset);

    this.outX = this.centerOffsetsX[i] + lx * c - lz * s;
    this.outZ = this.centerOffsetsZ[i] + lx * s + lz * c;
    this.outY = track.centerY + Math.sin(u * track.verticalFreq + 0.6) * track.verticalAmp;
  }

  public update(
    dt: number,
    elapsedTime: number,
    camX: number,
    camY: number,
    camZ: number,
    fwdX = 0,
    fwdZ = -1,
    worldOriginX = 0,
    worldOriginZ = 0,
  ): void {
    const smoothFactor = Math.min(1, Math.max(0, dt * 3.0));
    const count = this.totalCount;
    const fwdLen = Math.sqrt(fwdX * fwdX + fwdZ * fwdZ);
    const baseAngle = fwdLen > 0.001 ? Math.atan2(fwdZ, fwdX) : -Math.PI * 0.5;

    for (let i = 0; i < count; i++) {
      const track = this.tracks[i];
      const i3 = i * 3;
      const u = elapsedTime * track.angularSpeed + track.phase;

      // Wrap patrol center ahead of diver if left far behind
      const cdx = this.centerOffsetsX[i] - camX;
      const cdz = this.centerOffsetsZ[i] - camZ;
      if (cdx * cdx + cdz * cdz > CRUISER_WRAP_DIST_SQ) {
        const spread = (this.rng() - 0.5) * Math.PI * 1.2;
        const dist = 75 + this.rng() * 60;
        this.centerOffsetsX[i] = camX + Math.cos(baseAngle + spread) * dist;
        this.centerOffsetsZ[i] = camZ + Math.sin(baseAngle + spread) * dist;
        this.avoidOffsets[i3] = 0;
        this.avoidOffsets[i3 + 1] = 0;
        this.avoidOffsets[i3 + 2] = 0;
      }

      // Sample center, slightly ahead, and slightly behind for tangent & curvature
      this.sampleTrack(i, track, u - TANGENT_EPS);
      const bx = this.outX;
      const by = this.outY;
      const bz = this.outZ;

      this.sampleTrack(i, track, u + TANGENT_EPS);
      const ax = this.outX;
      const ay = this.outY;
      const az = this.outZ;

      this.sampleTrack(i, track, u);
      let px = this.outX;
      let py = this.outY;
      let pz = this.outZ;

      // Smooth diver-avoidance offset so megafauna glide past the camera
      let targetOffX = 0;
      let targetOffY = 0;
      let targetOffZ = 0;
      const dxCam = px + this.avoidOffsets[i3] - camX;
      const dyCam = py + this.avoidOffsets[i3 + 1] - camY;
      const dzCam = pz + this.avoidOffsets[i3 + 2] - camZ;
      const distSq = dxCam * dxCam + dyCam * dyCam + dzCam * dzCam;
      const avoidR = track.avoidRadius;
      if (distSq < avoidR * avoidR && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const falloff = 1 - dist / avoidR;
        const push = falloff * falloff * track.avoidStrength;
        targetOffX = (dxCam / dist) * push;
        targetOffY = (dyCam / dist) * push * 0.45;
        targetOffZ = (dzCam / dist) * push;
      }

      this.avoidOffsets[i3] += (targetOffX - this.avoidOffsets[i3]) * smoothFactor;
      this.avoidOffsets[i3 + 1] += (targetOffY - this.avoidOffsets[i3 + 1]) * smoothFactor;
      this.avoidOffsets[i3 + 2] += (targetOffZ - this.avoidOffsets[i3 + 2]) * smoothFactor;

      px += this.avoidOffsets[i3];
      py += this.avoidOffsets[i3 + 1];
      pz += this.avoidOffsets[i3 + 2];

      // Floor safety & surface ceiling (world coordinates)
      const minFloorY = getTerrainHeight(px + worldOriginX, pz + worldOriginZ) + track.clearanceY;
      if (py < minFloorY) {
        py = minFloorY;
      }
      if (py > SURFACE_CEILING_Y) {
        py = SURFACE_CEILING_Y;
      }

      this.positions[i3] = px;
      this.positions[i3 + 1] = py;
      this.positions[i3 + 2] = pz;

      // Normalized forward tangent
      let dx = ax - bx;
      let dy = ay - by;
      let dz = az - bz;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len > 0.0001) {
        const inv = 1 / len;
        dx *= inv;
        dy *= inv;
        dz *= inv;
      } else {
        dx = 0;
        dy = 0;
        dz = 1;
      }

      this.directions[i3] = dx;
      this.directions[i3 + 1] = dy;
      this.directions[i3 + 2] = dz;

      // Horizontal turn curvature -> smooth banking roll angle
      const vx1 = px - this.avoidOffsets[i3] - bx;
      const vz1 = pz - this.avoidOffsets[i3 + 2] - bz;
      const vx2 = ax - (px - this.avoidOffsets[i3]);
      const vz2 = az - (pz - this.avoidOffsets[i3 + 2]);
      const crossY = vx1 * vz2 - vz1 * vx2;
      const denom = Math.max(0.0001, (vx1 * vx1 + vz1 * vz1) * 0.5 + (vx2 * vx2 + vz2 * vz2) * 0.5);
      const rawCurvature = crossY / denom;
      const targetBank = Math.max(
        -track.maxBankRad,
        Math.min(track.maxBankRad, rawCurvature * track.bankGain * 20.0),
      );
      this.bankAngles[i] += (targetBank - this.bankAngles[i]) * (smoothFactor > 0 ? smoothFactor : 1);
    }
  }
}
