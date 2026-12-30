export type AssetPivotMode = 'center' | 'bottom';

export interface AssetManifestEntry {
  id: string;
  url: string | null; // e.g. '/models/humpback_whale.glb' — null keeps procedural default (zero 404 noise)
  targetLength: number; // Desired world-space size along primary axis (Z for creatures, max XZ/Y for props)
  pivot: AssetPivotMode;
  rotationOffset?: [number, number, number]; // Euler radians [rx, ry, rz] to align source models to +Z/+Y
  offsetY?: number; // Optional vertical sink/lift tweak in meters
  preferSkinnedAnimation?: boolean; // True only for low-count hero/rare creatures (1-4 instances)
  animationClip?: string; // Optional clip name substring; defaults to first clip
  animationSpeed?: number; // Optional playback rate multiplier (default 1.0)
  preserveVertexColors?: boolean;
}

/**
 * Strictly typed asset manifest for every replaceable procedural slot.
 * All entries default to `url: null` so startup makes zero 404 requests.
 */
export const ASSET_MANIFEST = {
  // --- Fish Schools ---
  reefAnthias: {
    id: 'reefAnthias',
    url: null,
    targetLength: 1.1,
    pivot: 'center',
  },
  reefFusilier: {
    id: 'reefFusilier',
    url: null,
    targetLength: 1.15,
    pivot: 'center',
  },
  twilightLanternfish: {
    id: 'twilightLanternfish',
    url: null,
    targetLength: 1.0,
    pivot: 'center',
  },
  ocellarisClownfish: {
    id: 'ocellarisClownfish',
    url: null,
    targetLength: 1.05,
    pivot: 'center',
  },
  threadfinButterflyfish: {
    id: 'threadfinButterflyfish',
    url: null,
    targetLength: 1.1,
    pivot: 'center',
  },

  // --- Jellyfish ---
  jellyfishBell: {
    id: 'jellyfishBell',
    url: null,
    targetLength: 1.4,
    pivot: 'center',
  },
  jellyfish: {
    id: 'jellyfish',
    url: null,
    targetLength: 2.8,
    pivot: 'center',
  },

  // --- Megafauna ---
  giantMantaRay: {
    id: 'giantMantaRay',
    url: null,
    targetLength: 5.8,
    pivot: 'center',
  },
  greenSeaTurtle: {
    id: 'greenSeaTurtle',
    url: null,
    targetLength: 2.1,
    pivot: 'center',
  },
  greyReefShark: {
    id: 'greyReefShark',
    url: null,
    targetLength: 4.5,
    pivot: 'center',
  },
  fireflySquid: {
    id: 'fireflySquid',
    url: null,
    targetLength: 1.35,
    pivot: 'center',
  },
  humpbackAnglerfish: {
    id: 'humpbackAnglerfish',
    url: null,
    targetLength: 2.4,
    pivot: 'center',
  },
  giantSiphonophore: {
    id: 'giantSiphonophore',
    url: null,
    targetLength: 12.0,
    pivot: 'center',
  },
  humpbackWhale: {
    id: 'humpbackWhale',
    url: '/models/humpback_whale.glb',
    targetLength: 16.5,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationSpeed: 1.0,
  },
  giantOarfish: {
    id: 'giantOarfish',
    url: null,
    targetLength: 10.2,
    pivot: 'center',
  },
  giantSquid: {
    id: 'giantSquid',
    url: null,
    targetLength: 10.2,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationSpeed: 1.0,
  },
  dumboOctopus: {
    id: 'dumboOctopus',
    url: null,
    targetLength: 1.5,
    pivot: 'center',
  },
  hammerheadShark: {
    id: 'hammerheadShark',
    url: null,
    targetLength: 4.9,
    pivot: 'center',
  },
  oceanSunfish: {
    id: 'oceanSunfish',
    url: null,
    targetLength: 3.4,
    pivot: 'center',
  },
  vampireSquid: {
    id: 'vampireSquid',
    url: null,
    targetLength: 2.4,
    pivot: 'center',
  },

  // --- Rare & Legendary Creatures ---
  whaleShark: {
    id: 'whaleShark',
    url: null,
    targetLength: 11.0,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationSpeed: 0.9,
  },
  coelacanth: {
    id: 'coelacanth',
    url: null,
    targetLength: 2.8,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationSpeed: 1.0,
  },
  giantPhantomJellyfish: {
    id: 'giantPhantomJellyfish',
    url: null,
    targetLength: 11.5,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationSpeed: 0.8,
  },
  whale52Hz: {
    id: 'whale52Hz',
    url: null,
    targetLength: 15.5,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationSpeed: 0.85,
  },

  // --- Reef & Seabed Props ---
  boulder: {
    id: 'boulder',
    url: null,
    targetLength: 2.2,
    pivot: 'bottom',
  },
  tableCoral: {
    id: 'tableCoral',
    url: null,
    targetLength: 2.5,
    pivot: 'bottom',
  },
  brainCoral: {
    id: 'brainCoral',
    url: null,
    targetLength: 1.9,
    pivot: 'bottom',
  },
  staghornCoral: {
    id: 'staghornCoral',
    url: null,
    targetLength: 1.7,
    pivot: 'bottom',
  },
  seaFan: {
    id: 'seaFan',
    url: null,
    targetLength: 1.7,
    pivot: 'bottom',
  },
  seagrass: {
    id: 'seagrass',
    url: null,
    targetLength: 1.4,
    pivot: 'bottom',
  },
  giantKelp: {
    id: 'giantKelp',
    url: null,
    targetLength: 14.0,
    pivot: 'bottom',
  },
  morayEel: {
    id: 'morayEel',
    url: null,
    targetLength: 1.9,
    pivot: 'bottom',
  },
  giantClam: {
    id: 'giantClam',
    url: null,
    targetLength: 1.6,
    pivot: 'bottom',
  },

  // --- Landmarks / POIs ---
  shipwreck: {
    id: 'shipwreck',
    url: null,
    targetLength: 28.0,
    pivot: 'bottom',
    offsetY: -0.5,
  },
  bathysphere: {
    id: 'bathysphere',
    url: null,
    targetLength: 6.5,
    pivot: 'bottom',
    offsetY: -0.3,
  },
  sea_arch: {
    id: 'sea_arch',
    url: null,
    targetLength: 26.0,
    pivot: 'bottom',
    offsetY: -1.2,
  },
  monolith: {
    id: 'monolith',
    url: null,
    targetLength: 12.0,
    pivot: 'bottom',
    offsetY: -0.4,
  },
  whale_fall: {
    id: 'whale_fall',
    url: null,
    targetLength: 16.0,
    pivot: 'bottom',
    offsetY: 0.35,
  },
  hydrothermal_vent: {
    id: 'hydrothermal_vent',
    url: null,
    targetLength: 8.5,
    pivot: 'bottom',
    offsetY: -0.65,
  },
} as const satisfies Record<string, AssetManifestEntry>;

export type AssetSlotId = keyof typeof ASSET_MANIFEST;
