import * as THREE from 'three';

export type SpeciesRarity = 'Common' | 'Uncommon' | 'Rare' | 'Legendary';

export interface SpeciesInfo {
  id: string;
  commonName: string;
  scientificName: string;
  category: 'Fish' | 'Cnidaria' | 'Coral' | 'Geological' | 'Reptile' | 'Cephalopod' | 'Cartilaginous' | 'Bivalve';
  rarity?: SpeciesRarity;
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
  seaArch: {
    id: 'natural-sea-arch',
    commonName: 'Natural Sea Arch',
    scientificName: 'Limestone Karst Formation',
    category: 'Geological',
    depthRange: '10m – 85m',
    zone: 'Coral Atoll & Twilight Canyon',
    bioluminescence: 'None',
    summary:
      'A sculpted underwater stone archway eroded by ancient currents and wave action, providing a dramatic swim-through shelter.',
    funFact: 'Sea arches often serve as current funnels that concentrate plankton and attract grazing fish and sea turtles.',
  },
  shipwreck: {
    id: 'sunken-shipwreck',
    commonName: 'Sunken Shipwreck',
    scientificName: 'Artificial Reef Structure',
    category: 'Geological',
    depthRange: '12m – 42m',
    zone: 'Kelp Forest & Shelf Drop-off',
    bioluminescence: 'None',
    summary:
      'Weathered steel hull ribs, deck plating, and a broken mast colonized by encrusting algae, soft corals, and swaying kelp.',
    funFact: 'Within months of sinking, shipwrecks transform into thriving artificial reefs that boost local biodiversity.',
  },
  brinePool: {
    id: 'abyssal-brine-pool',
    commonName: 'Abyssal Brine Pool',
    scientificName: 'Hyper-Saline Benthic Lake',
    category: 'Geological',
    depthRange: '120m – 230m',
    zone: 'Abyssal Basin',
    bioluminescence: 'Shimmering halocline sheen',
    summary:
      'A dense, shimmering underwater lake of super-salty water pooled inside a deep trench depression with distinct rippling shorelines.',
    funFact: 'Because brine is up to five times saltier than surrounding seawater, it forms a distinct lake bed with its own waves.',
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
  humpbackWhale: {
    id: 'humpback-whale',
    commonName: 'Humpback Whale',
    scientificName: 'Megaptera novaeangliae',
    category: 'Cartilaginous',
    depthRange: '14m – 55m',
    zone: 'Twilight Zone',
    bioluminescence: 'None',
    summary:
      'Colossal baleen giant gliding effortlessly through open blue and upper Twilight waters, recognizable by its remarkably long pectoral fins.',
    funFact: 'Male humpback whales compose haunting songs that travel hundreds of kilometers underwater and evolve each season.',
  },
  giantOarfish: {
    id: 'giant-oarfish',
    commonName: 'Giant Oarfish',
    scientificName: 'Regalecus glesne',
    category: 'Fish',
    depthRange: '36m – 85m',
    zone: 'Twilight Zone',
    bioluminescence: 'None (highly reflective silver flanks)',
    summary:
      'The longest bony fish on Earth, undulating through mesopelagic waters like a metallic-silver ribbon crowned with a crimson dorsal crest.',
    funFact: 'Rare surface sightings of giant oarfish likely inspired centuries of sea-serpent legends.',
  },
  giantSquid: {
    id: 'giant-squid',
    commonName: 'Giant Squid',
    scientificName: 'Architeuthis dux',
    category: 'Cephalopod',
    depthRange: '95m – 185m',
    zone: 'Midnight Zone',
    bioluminescence: 'Subtle mantle shimmer',
    summary:
      'Elusive deep-sea predator patrolling the dark Midnight and Abyssal waters with elongated mantle and sweeping tentacles.',
    funFact: 'Giant squid possess eyes the size of dinner plates — the largest in the animal kingdom — to detect faint bioluminescence.',
  },
  dumboOctopus: {
    id: 'dumbo-octopus',
    commonName: 'Dumbo Octopus',
    scientificName: 'Grimpoteuthis',
    category: 'Cephalopod',
    depthRange: '130m – 220m',
    zone: 'Abyssal Basin',
    bioluminescence: 'None',
    summary:
      'The deepest-living known octopus, hovering serenely above the trench floor by gently flapping its ear-like lateral fins.',
    funFact: 'Unlike shallow octopuses, dumbo octopuses swallow their prey whole and have no ink sac.',
  },
  whaleFall: {
    id: 'whale-fall',
    commonName: 'Whale Fall Ecosystem',
    scientificName: 'Osedax & Benthic Scavengers',
    category: 'Geological',
    rarity: 'Uncommon',
    depthRange: '130m – 230m',
    zone: 'Abyssal Basin',
    bioluminescence: 'Subtle crimson worm cluster sheen',
    summary:
      'The bleached articulated skeleton of a sunken great whale resting in the abyss, creating a decades-long oasis of deep-sea life.',
    funFact: 'A single whale fall can sustain specialized bone-eating worms and scavengers for over 50 years.',
  },
  hammerheadShark: {
    id: 'hammerhead-shark',
    commonName: 'Scalloped Hammerhead Shark',
    scientificName: 'Sphyrna lewini',
    category: 'Cartilaginous',
    rarity: 'Uncommon',
    depthRange: '18m – 62m',
    zone: 'Open Blue & Twilight Canyon',
    bioluminescence: 'None',
    summary:
      'Distinctive pelagic shark whose wide T-shaped cephalofoil head gives it 360-degree binocular vision and enhanced electroreception.',
    funFact: 'Hammerhead sharks scan the ocean floor like metal detectors using sensors across the underside of their hammer.',
  },
  oceanSunfish: {
    id: 'ocean-sunfish',
    commonName: 'Ocean Sunfish',
    scientificName: 'Mola mola',
    category: 'Fish',
    rarity: 'Uncommon',
    depthRange: '12m – 50m',
    zone: 'Open Blue & Kelp Margins',
    bioluminescence: 'None',
    summary:
      'The heaviest known bony fish, drifting serenely with a tall compressed disc body propelled by sculling dorsal and anal fins.',
    funFact: 'Female ocean sunfish can produce up to 300 million eggs at a time — more than any other vertebrate.',
  },
  vampireSquid: {
    id: 'vampire-squid',
    commonName: 'Vampire Squid',
    scientificName: 'Vampyroteuthis infernalis',
    category: 'Cephalopod',
    rarity: 'Uncommon',
    depthRange: '95m – 180m',
    zone: 'Abyssal Basin & Deep Twilight',
    bioluminescence: 'Active — defensive cyan arm-tip photophore flare',
    summary:
      'Ancient deep-sea cephalopod draped in a velvety crimson webbed cloak that flares bright cyan photophores when startled.',
    funFact: 'Despite its name, the vampire squid is not a predator — it peacefully feeds on falling marine snow.',
  },
  morayEel: {
    id: 'giant-moray-eel',
    commonName: 'Giant Moray Eel',
    scientificName: 'Gymnothorax javanicus',
    category: 'Fish',
    rarity: 'Common',
    depthRange: '10m – 34m',
    zone: 'Coral Atoll & Kelp Forest',
    bioluminescence: 'None',
    summary:
      'Elongated crevice-dwelling eel that sways from rocky shelters, lunging forward in surprise if approached before retreating deep inside.',
    funFact: 'Moray eels have a second set of pharyngeal jaws in their throat that shoot forward to pull prey down.',
  },
  giantClam: {
    id: 'giant-clam',
    commonName: 'Giant Clam',
    scientificName: 'Tridacna gigas',
    category: 'Bivalve',
    rarity: 'Common',
    depthRange: '8m – 24m',
    zone: 'Coral Atoll',
    bioluminescence: 'None (iridescent turquoise mantle)',
    summary:
      'The largest living bivalve mollusk, anchoring on sunlit reef flats with fluted shells that slowly snap shut when disturbed.',
    funFact: 'Giant clams farm symbiotic algae inside their glowing mantle lips, harvesting energy directly from sunlight.',
  },
  bathysphere: {
    id: 'sunken-bathysphere',
    commonName: 'Sunken Research Bathysphere',
    scientificName: 'Lost Deep-Sea Observation Pod',
    category: 'Geological',
    rarity: 'Uncommon',
    depthRange: '110m – 225m',
    zone: 'Abyssal Basin',
    bioluminescence: 'Blinking HDR red-amber emergency beacon',
    summary:
      'A weathered spherical deep-sea observation pod tethered to a snapped cable, its emergency beacon still pulsing faintly in the abyss.',
    funFact: 'The original 1930s Bathysphere was cast from thick steel with fused quartz windows to withstand crushing ocean pressure.',
  },
  monolith: {
    id: 'ancient-monolith',
    commonName: 'Submerged Ancient Monolith Ruins',
    scientificName: 'Unidentified Megalithic Cluster',
    category: 'Geological',
    rarity: 'Uncommon',
    depthRange: '16m – 78m',
    zone: 'Kelp Forest & Twilight Canyon',
    bioluminescence: 'Faint cyan geometric moss & sonar resonance',
    summary:
      'Tilted weathered stone pillars etched with faint glowing geometric carvings that resonate brightly under active sonar pings.',
    funFact: 'Sea levels have risen over 120 meters since the last Ice Age, submerging countless ancient coastal sites.',
  },
  whaleShark: {
    id: 'whale-shark',
    commonName: 'Whale Shark',
    scientificName: 'Rhincodon typus',
    category: 'Cartilaginous',
    rarity: 'Rare',
    depthRange: '8m – 38m',
    zone: 'Coral Atoll & Open Blue',
    bioluminescence: 'None',
    summary:
      'The largest fish on Earth — a gentle 11-meter filter feeder adorned with a constellation of white spots across its broad back.',
    funFact: 'Every whale shark has a completely unique spot pattern around its gills, used like a fingerprint by researchers.',
  },
  coelacanth: {
    id: 'coelacanth',
    commonName: 'West Indian Ocean Coelacanth',
    scientificName: 'Latimeria chalumnae',
    category: 'Fish',
    rarity: 'Rare',
    depthRange: '38m – 92m',
    zone: 'Twilight Canyon',
    bioluminescence: 'None (reflective dappled scales)',
    summary:
      'A prehistoric "living fossil" thought extinct for 66 million years, drifting calmly along steep canyon walls on fleshy lobed fins.',
    funFact: 'Coelacanths move their paired lobed fins in an alternating pattern similar to the gait of four-legged land vertebrates.',
  },
  giantPhantomJellyfish: {
    id: 'giant-phantom-jellyfish',
    commonName: 'Giant Phantom Jellyfish',
    scientificName: 'Stygiomedusa gigantea',
    category: 'Cnidaria',
    rarity: 'Rare',
    depthRange: '88m – 195m',
    zone: 'Abyssal Basin & Deep Twilight',
    bioluminescence: 'Soft HDR magenta-amber oral arm edges',
    summary:
      'An enigmatic deep-sea giant with a pulsing dark-crimson umbrella bell and four sweeping 10-meter ribbon-like oral arms.',
    funFact: 'Sighted barely a hundred times since its discovery in 1899, its ribbon arms act like drifting curtains to trap prey.',
  },
  whale52Hz: {
    id: 'whale-52hz',
    commonName: 'The 52-Hertz Solitary Whale',
    scientificName: 'Balaenoptera "52 Hz"',
    category: 'Cartilaginous',
    rarity: 'Legendary',
    depthRange: '35m – 150m',
    zone: 'Open Blue & Abyssal Basin',
    bioluminescence: 'Ethereal glowing scars & markings',
    summary:
      'A legendary solitary whale singing at a unique 52-hertz pitch too high for other great whales to answer, gliding serenely through the deep.',
    funFact: 'Hydrophones first detected the mysterious 52-Hz call in 1989 and have tracked its solitary migration for decades.',
  },
};

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();

export function applyInfiniteBounds(mesh: THREE.InstancedMesh): void {
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e7);
  mesh.boundingBox = new THREE.Box3(
    new THREE.Vector3(-1e7, -1e7, -1e7),
    new THREE.Vector3(1e7, 1e7, 1e7),
  );
  mesh.frustumCulled = false;
}

export class InspectRegistry {
  private readonly infoByObject = new Map<THREE.Object3D, SpeciesInfo>();
  private readonly targets: THREE.Object3D[] = [];

  constructor() {
    _raycaster.far = 80;
  }

  public register(object: THREE.Object3D, info: SpeciesInfo): void {
    if (object instanceof THREE.InstancedMesh) {
      object.geometry.computeBoundingSphere();
      object.geometry.computeBoundingBox();
      applyInfiniteBounds(object);
    } else if (object instanceof THREE.Mesh) {
      object.geometry.computeBoundingSphere();
      object.geometry.computeBoundingBox();
    }

    if (!this.infoByObject.has(object)) {
      this.targets.push(object);
    }
    this.infoByObject.set(object, info);
  }

  public getInfo(object: THREE.Object3D): SpeciesInfo | null {
    let curr: THREE.Object3D | null = object;
    while (curr !== null) {
      const info = this.infoByObject.get(curr);
      if (info) return info;
      curr = curr.parent;
    }
    return null;
  }

  public raycast(camera: THREE.PerspectiveCamera, ndcX: number, ndcY: number): SpeciesInfo | null {
    if (this.targets.length === 0) return null;
    camera.updateMatrixWorld();
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);
    const hits = _raycaster.intersectObjects(this.targets, true);
    if (hits.length === 0) return null;
    return this.getInfo(hits[0].object);
  }

  public clear(): void {
    this.infoByObject.clear();
    this.targets.length = 0;
  }
}
