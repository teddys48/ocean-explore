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
    url: '/models/lanternfish_lamp.glb',
    targetLength: 1.0,
    pivot: 'center',
  },
  ocellarisClownfish: {
    id: 'ocellarisClownfish',
    url: '/models/clownfish.glb',
    targetLength: 1.05,
    pivot: 'center',
    rotationOffset: [0, Math.PI, 0],
    preferSkinnedAnimation: false,
  },
  threadfinButterflyfish: {
    id: 'threadfinButterflyfish',
    url: '/models/lined_butterflyfish.glb',
    targetLength: 1.1,
    pivot: 'center',
    rotationOffset: [0, Math.PI / 2, 0],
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
    url: null, // Disabled: prins_jellyfish.glb is 30k tris x44 (1.32M tris) & uses unsupported KHR_materials_pbrSpecularGlossiness
    targetLength: 2.8,
    pivot: 'center',
  },

  // --- Megafauna ---
  giantMantaRay: {
    id: 'giantMantaRay',
    url: '/models/manta_ray.glb',
    targetLength: 5.8,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationClip: 'Swim',
    animationSpeed: 1.0,
  },
  greenSeaTurtle: {
    id: 'greenSeaTurtle',
    url: '/models/sea_turtle.glb',
    targetLength: 2.1,
    pivot: 'center',
    rotationOffset: [0, Math.PI, 0],
    preferSkinnedAnimation: true,
    animationClip: 'Tortue Anim',
    animationSpeed: 1.0,
  },
  greyReefShark: {
    id: 'greyReefShark',
    url: null,
    targetLength: 4.5,
    pivot: 'center',
  },
  fireflySquid: {
    id: 'fireflySquid',
    url: '/models/firefly-squid-glowing.glb',
    targetLength: 1.35,
    pivot: 'center',
    preferSkinnedAnimation: false,
  },
  humpbackAnglerfish: {
    id: 'humpbackAnglerfish',
    url: '/models/anglerfish.glb',
    targetLength: 2.4,
    pivot: 'center',
    rotationOffset: [0, Math.PI / 2, 0],
    preferSkinnedAnimation: true,
    animationClip: 'Take 001',
    animationSpeed: 1.0,
  },
  giantSiphonophore: {
    id: 'giantSiphonophore',
    url: '/models/marrusdeep-sea_jellyfish_siphonophora.glb',
    targetLength: 12.0,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationClip: '200',
    animationSpeed: 0.85,
  },
  humpbackWhale: {
    id: 'humpbackWhale',
    url: '/models/game-ready_humpback_whale.glb',
    targetLength: 16.5,
    pivot: 'center',
    preferSkinnedAnimation: false,
    animationSpeed: 1.0,
  },
  giantOarfish: {
    id: 'giantOarfish',
    url: '/models/oarfish.glb',
    targetLength: 10.2,
    pivot: 'center',
    rotationOffset: [0, Math.PI / 2, 0],
  },
  giantSquid: {
    id: 'giantSquid',
    url: '/models/giant_squid_creature.glb',
    targetLength: 10.2,
    pivot: 'center',
    rotationOffset: [Math.PI / 2, 0, 0],
    preferSkinnedAnimation: true,
    animationClip: 'Idle',
    animationSpeed: 1.0,
  },
  dumboOctopus: {
    id: 'dumboOctopus',
    url: '/models/opisthoteuthidae__dumbo_octopus.glb',
    targetLength: 1.5,
    pivot: 'center',
  },
  hammerheadShark: {
    id: 'hammerheadShark',
    url: '/models/scalloped_hammerhead_juvenile_low_poly.glb',
    targetLength: 4.9,
    pivot: 'center',
    rotationOffset: [0, Math.PI, 0],
    preferSkinnedAnimation: true,
    animationClip: 'Action',
    animationSpeed: 1.0,
  },
  oceanSunfish: {
    id: 'oceanSunfish',
    url: '/models/sunfish__poisson_lune.glb',
    targetLength: 3.4,
    pivot: 'center',
    rotationOffset: [0, Math.PI, 0],
  },
  vampireSquid: {
    id: 'vampireSquid',
    url: '/models/vampire_squid.glb',
    targetLength: 2.4,
    pivot: 'center',
    preferSkinnedAnimation: true,
    animationClip: 'Take 001',
    animationSpeed: 1.0,
  },

  // --- Rare & Legendary Creatures ---
  whaleShark: {
    id: 'whaleShark',
    url: '/models/whale_shark_game_ready.glb',
    targetLength: 11.0,
    pivot: 'center',
    rotationOffset: [0, Math.PI, 0],
    preferSkinnedAnimation: true,
    animationClip: 'Animation',
    animationSpeed: 0.9,
  },
  coelacanth: {
    id: 'coelacanth',
    url: '/models/coelacanth.glb',
    targetLength: 2.8,
    pivot: 'center',
    preferSkinnedAnimation: false,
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
    url: '/models/moray_eel_2.0.glb',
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
