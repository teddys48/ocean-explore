import * as THREE from 'three';

export interface SpeciesInfo {
  id: string;
  commonName: string;
  scientificName: string;
  category: 'Fish' | 'Cnidaria' | 'Coral' | 'Geological' | 'Reptile' | 'Cephalopod' | 'Cartilaginous';
  depthRange: string;
  zone: string;
  bioluminescence: string;
  summary: string;
  funFact: string;
}

export const SPECIES_CATALOG: Record<string, SpeciesInfo> = {
  tableCoral: {
    id: 'table-coral',
    commonName: 'Table Coral',
    scientificName: 'Acropora hyacinthus',
    category: 'Coral',
    depthRange: '5m – 25m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None (fluorescent pigments under UV)',
    summary:
      'Flat, tiered plates that maximize sunlight capture for symbiotic zooxanthellae algae, forming sheltered ledges for reef fish.',
    funFact: 'A single healthy table coral colony can shelter dozens of juvenile fish from predators above.',
  },
  brainCoral: {
    id: 'brain-coral',
    commonName: 'Grooved Brain Coral',
    scientificName: 'Diploria labyrinthiformis',
    category: 'Coral',
    depthRange: '6m – 28m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Dense, dome-shaped hard coral covered in winding ridges and valleys that channel sediment away and resist heavy ocean surge.',
    funFact: 'Some large brain coral colonies are over 900 years old and grow only a few millimeters each year.',
  },
  staghornCoral: {
    id: 'staghorn-coral',
    commonName: 'Staghorn Coral',
    scientificName: 'Acropora cervicornis',
    category: 'Coral',
    depthRange: '4m – 22m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Fast-growing branching coral whose antler-like arms create complex three-dimensional reef habitats across shallow sunlit plateaus.',
    funFact: 'Staghorn coral can grow up to 10–20 cm per year, making it one of the fastest-growing reef builders.',
  },
  seaFan: {
    id: 'sea-fan',
    commonName: 'Reef Sea Fan',
    scientificName: 'Gorgonia ventalina',
    category: 'Coral',
    depthRange: '8m – 35m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Flexible soft coral that orients perpendicular to prevailing currents so its lacy polyps can filter plankton efficiently.',
    funFact: 'Unlike stony corals, sea fans sway gracefully with the surge thanks to a flexible protein skeleton called gorgonin.',
  },
  reefAnthias: {
    id: 'reef-anthias',
    commonName: 'Lyretail Anthias',
    scientificName: 'Pseudanthias squamipinnis',
    category: 'Fish',
    depthRange: '5m – 28m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Vibrant orange-gold schooling fish that hover just above branching corals, darting out to snatch drifting zooplankton.',
    funFact: 'All anthias are born female; if the dominant male disappears, the largest female transforms into a male.',
  },
  reefFusilier: {
    id: 'reef-fusilier',
    commonName: 'Blue-Streak Fusilier',
    scientificName: 'Pterocaesio tile',
    category: 'Fish',
    depthRange: '6m – 30m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Streamlined reef swimmers traveling in cohesive shimmering schools along the upper drop-off where currents concentrate food.',
    funFact: 'At night, fusiliers tuck into reef crevices and shift their bright blue hues to mottled reddish camouflage.',
  },
  twilightLanternfish: {
    id: 'twilight-lanternfish',
    commonName: 'Twilight Lanternfish',
    scientificName: 'Myctophum punctatum',
    category: 'Fish',
    depthRange: '30m – 80m',
    zone: 'Twilight Zone',
    bioluminescence: 'Active — cyan photophores along flanks',
    summary:
      'Mesopelagic schooling fish equipped with glowing blue-cyan photophores used for counter-illumination and school signaling.',
    funFact: 'Lanternfish perform the largest daily animal migration on Earth, rising toward the surface every night to feed.',
  },
  bioluminescentJellyfish: {
    id: 'bioluminescent-jellyfish',
    commonName: 'Abyssal Crystal Jelly',
    scientificName: 'Aequorea victoria',
    category: 'Cnidaria',
    depthRange: '30m – 120m',
    zone: 'Twilight & Midnight',
    bioluminescence: 'Active — pulsing cyan, violet & magenta rim glow',
    summary:
      'Gelatinous drifter whose pulsing translucent bell and trailing tentacles emit waves of bioluminescent light in the dark water column.',
    funFact: 'The green fluorescent protein (GFP) discovered in crystal jellyfish revolutionized modern cellular biology.',
  },
  hydrothermalVent: {
    id: 'hydrothermal-vent',
    commonName: 'Black Smoker & Giant Tube Worms',
    scientificName: 'Riftia pachyptila',
    category: 'Geological',
    depthRange: '85m – 125m',
    zone: 'Midnight Zone',
    bioluminescence: 'Thermal & mineral vent glow',
    summary:
      'Volcanic seafloor chimneys venting superheated mineral-rich fluid that sustains thriving colonies of giant tube worms without sunlight.',
    funFact: 'Giant tube worms have no mouth or gut; they rely on chemosynthetic bacteria inside their bodies to turn sulfur into energy.',
  },
  ocellarisClownfish: {
    id: 'ocellaris-clownfish',
    commonName: 'Ocellaris Clownfish',
    scientificName: 'Amphiprion ocellaris',
    category: 'Fish',
    depthRange: '8m – 20m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Bright orange reef fish marked with three crisp white bars that dart tightly around shallow coral heads and host anemones.',
    funFact: 'A special mucus coating lets clownfish live unharmed among stinging sea anemone tentacles.',
  },
  threadfinButterflyfish: {
    id: 'threadfin-butterflyfish',
    commonName: 'Threadfin Butterflyfish',
    scientificName: 'Chaetodon auriga',
    category: 'Fish',
    depthRange: '7m – 24m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'High disc-shaped coral grazer with white and saffron-yellow flanks, a dark eye bar, and a delicate dorsal filament.',
    funFact: 'Butterflyfish often swim in lifelong bonded pairs across shallow sunlit coral plateaus.',
  },
  giantMantaRay: {
    id: 'giant-manta-ray',
    commonName: 'Giant Oceanic Manta Ray',
    scientificName: 'Mobula birostris',
    category: 'Cartilaginous',
    depthRange: '6m – 24m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Graceful filter-feeding ray gliding over the reef rim with wide triangular wings and forward cephalic lobes.',
    funFact: 'Manta rays have the largest brain-to-body ratio of any fish and can recognize themselves in a mirror.',
  },
  greenSeaTurtle: {
    id: 'green-sea-turtle',
    commonName: 'Green Sea Turtle',
    scientificName: 'Chelonia mydas',
    category: 'Reptile',
    depthRange: '7m – 22m',
    zone: 'Sunlight Zone',
    bioluminescence: 'None',
    summary:
      'Calm marine reptile cruising above seagrass flats and table corals using rhythmic, wing-like strokes of its front flippers.',
    funFact: 'Named not for its shell, the green sea turtle gets its name from the greenish tint of its fat caused by its seagrass diet.',
  },
  greyReefShark: {
    id: 'grey-reef-shark',
    commonName: 'Grey Reef Shark',
    scientificName: 'Carcharhinus amblyrhynchos',
    category: 'Cartilaginous',
    depthRange: '28m – 66m',
    zone: 'Twilight Zone',
    bioluminescence: 'None',
    summary:
      'Streamlined apex predator patrolling the steep continental drop-off wall with smooth, sweeping S-curve tail strokes.',
    funFact: 'Grey reef sharks can swim against strong wall currents effortlessly, banking gracefully into turns along the drop-off.',
  },
  fireflySquid: {
    id: 'firefly-squid',
    commonName: 'Firefly Squid',
    scientificName: 'Watasenia scintillans',
    category: 'Cephalopod',
    depthRange: '36m – 76m',
    zone: 'Twilight Zone',
    bioluminescence: 'Active — blinking cyan photophores on mantle & arm tips',
    summary:
      'Small mesopelagic squid drifting in coordinated pods, pulsing with hundreds of electric-blue photophores in the dim Twilight Zone.',
    funFact: 'Firefly squid are the only known squid with full color vision, helping them read their own bioluminescent signals.',
  },
  humpbackAnglerfish: {
    id: 'humpback-anglerfish',
    commonName: 'Humpback Anglerfish',
    scientificName: 'Melanocetus johnsonii',
    category: 'Fish',
    depthRange: '86m – 114m',
    zone: 'Midnight Zone',
    bioluminescence: 'Active — glowing cyan-gold esca lure',
    summary:
      'Deep-sea ambush predator lurking near the trench floor and hydrothermal vents, dangling a radiant bacterial lure from its dorsal spine.',
    funFact: 'Its glowing lure, called an esca, is lit by symbiotic bioluminescent bacteria that thrive in pitch-black abyssal water.',
  },
  giantSiphonophore: {
    id: 'giant-siphonophore',
    commonName: 'Giant Siphonophore',
    scientificName: 'Praya dubia',
    category: 'Cnidaria',
    depthRange: '82m – 108m',
    zone: 'Midnight Zone',
    bioluminescence: 'Active — traveling cyan & magenta colonial waves',
    summary:
      'Ethereal deep-sea colonial ribbon composed of specialized zooids drifting serenely through the open Midnight abyss.',
    funFact: 'A single giant siphonophore can grow longer than a blue whale while remaining thinner than a human wrist.',
  },
};

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

export class InspectRegistry {
  private readonly infoByObject = new Map<THREE.Object3D, SpeciesInfo>();
  private readonly targets: THREE.Object3D[] = [];

  constructor() {
    _raycaster.far = 50;
  }

  public register(object: THREE.Object3D, info: SpeciesInfo): void {
    if (object instanceof THREE.InstancedMesh) {
      object.geometry.computeBoundingSphere();
      // Disable stale mesh-level boundingSphere culling for moving instanced batches
      object.boundingSphere = null;
    } else if (object instanceof THREE.Mesh) {
      object.geometry.computeBoundingSphere();
    }

    if (!this.infoByObject.has(object)) {
      this.targets.push(object);
    }
    this.infoByObject.set(object, info);
  }

  public getInfo(object: THREE.Object3D): SpeciesInfo | null {
    return this.infoByObject.get(object) ?? null;
  }

  public raycast(camera: THREE.PerspectiveCamera, ndcX: number, ndcY: number): SpeciesInfo | null {
    if (this.targets.length === 0) return null;
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);
    const hits = _raycaster.intersectObjects(this.targets, false);
    if (hits.length === 0) return null;
    return this.infoByObject.get(hits[0].object) ?? null;
  }

  public clear(): void {
    this.infoByObject.clear();
    this.targets.length = 0;
  }
}
