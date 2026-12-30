import * as THREE from 'three';
import { createBiomeSample, sampleBiomeAt } from '../sim/terrainMath';
import { mapYToDisplayDepth, type ZoneId } from '../sim/zones';
import { FishSystem } from '../entities/FishSystem';
import { InkCloudSystem } from '../entities/InkCloudSystem';
import { InspectRegistry, SPECIES_CATALOG, type SpeciesInfo } from '../entities/InspectRegistry';
import { JellyfishSystem } from '../entities/JellyfishSystem';
import { MegafaunaSystem } from '../entities/MegafaunaSystem';
import { RareCreaturesSystem } from '../entities/RareCreaturesSystem';
import { RareEncounterDirector } from '../sim/rareEncounters';
import { createSonarPulseUniforms, type SonarPulseUniforms } from '../shaders/sonar.glsl';
import { AtmosphereSystem } from '../world/AtmosphereSystem';
import { BioluminescenceSystem } from '../world/BioluminescenceSystem';
import { HydrothermalVents } from '../world/HydrothermalVents';
import {
  LandmarksSystem,
  getNearestLandmark,
  type LandmarkInfo,
} from '../world/LandmarksSystem';
import { MarineSnow } from '../world/MarineSnow';
import { PointsOfInterest } from '../world/PointsOfInterest';
import { ReefSystem } from '../world/ReefSystem';
import { SeabedLifeSystem } from '../world/SeabedLifeSystem';
import { TerrainSystem } from '../world/TerrainSystem';
import { WaterSurface } from '../world/WaterSurface';
import { AssetLoader } from './AssetLoader';
import { AudioEngine } from './AudioEngine';
import { CameraController } from './CameraController';
import { PostProcessing } from './PostProcessing';
import {
  QUALITY_CONFIGS,
  loadPreferences,
  savePreferences,
  type QualityPreset,
  type UserPreferences,
} from './quality';

export interface HudSnapshot {
  ready: boolean;
  diveStarted: boolean;
  assetsLoaded: number;
  assetsTotal: number;
  loadingLabel: string;
  depthMeters: number;
  displayDepthMeters: number;
  zoneName: string;
  zoneId: ZoneId;
  biomeName: string;
  worldX: number;
  worldZ: number;
  boostActive: boolean;
  homeBearingDeg: number;
  homeDistanceMeters: number;
  nearestPoiPing: { name: string; bearingDeg: number; distanceMeters: number; isRare?: boolean } | null;
  headingDeg: number;
  flashlightOn: boolean;
  hoveredTargetName: string | null;
  inspectedSpecies: SpeciesInfo | null;
  fps: number;
  drawCalls: number;
  pointerLocked: boolean;
  qualityPreset: QualityPreset;
  audioMuted: boolean;
  audioVolume: number;
  showTelemetry: boolean;
  sonarCooldownSec: number;
}

const HUD_INTERVAL_SEC = 1 / 12;
const HOVER_INTERVAL_SEC = 0.1;
const CLICK_MOVE_THRESHOLD_PX = 5;
const FLOATING_ORIGIN_THRESHOLD = 1500;
const POI_PING_DURATION_SEC = 5.0;

export class OceanEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly timer: THREE.Timer;
  private readonly assetLoader: AssetLoader;
  private readonly postProcessing: PostProcessing;
  private readonly audio: AudioEngine;

  private readonly terrain: TerrainSystem;
  private reef!: ReefSystem;
  private landmarks!: LandmarksSystem;
  private pointsOfInterest!: PointsOfInterest;
  private fish!: FishSystem;
  private jellyfish!: JellyfishSystem;
  private megafauna!: MegafaunaSystem;
  private readonly rareDirector: RareEncounterDirector;
  private rareCreatures!: RareCreaturesSystem;
  private seabedLife!: SeabedLifeSystem;
  private readonly inkClouds: InkCloudSystem;
  private readonly bioluminescence: BioluminescenceSystem;
  private vents!: HydrothermalVents;
  private readonly waterSurface: WaterSurface;
  private readonly atmosphere: AtmosphereSystem;
  private readonly marineSnow: MarineSnow;
  private readonly cameraController: CameraController;
  private readonly inspectRegistry: InspectRegistry;
  private readonly sonarUniforms: SonarPulseUniforms;
  private sonarWaveActive = false;
  private sonarWaveAge = 0;
  private systemsInitialized = false;
  private assetsLoaded = 0;
  private assetsTotal = 0;
  private loadingLabel = '';

  private readonly biomeSample = createBiomeSample();
  private readonly camForward = new THREE.Vector3(0, 0, -1);
  private readonly poiInfo: LandmarkInfo = {
    cellX: 0,
    cellZ: 0,
    kind: 'sea_arch',
    name: 'Natural Sea Arch',
    worldX: 0,
    worldY: -20,
    worldZ: 0,
    distSq: 0,
  };
  private worldOriginX = 0;
  private worldOriginZ = 0;
  private poiPingTimer = 0;
  private activePoiPing: { name: string; bearingDeg: number; distanceMeters: number; isRare?: boolean } | null = null;

  private readonly prefs: UserPreferences;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly hudSnapshot: HudSnapshot;

  private rafId: number | null = null;
  private disposed = false;
  private ready = false;
  private diveStarted = false;
  private bloomEnabled = true;

  private elapsedTime = 0;
  private hudTimer = 0;
  private hoverTimer = 0;
  private fpsAccumTime = 0;
  private fpsFrameCount = 0;
  private currentFps = 60;

  private hoveredTarget: SpeciesInfo | null = null;
  private inspectedSpecies: SpeciesInfo | null = null;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerMoved = false;
  private freeCursorNdcX = 0;
  private freeCursorNdcY = 0;
  private hasFreeCursorPos = false;

  private readonly handleResizeBound: () => void;
  private readonly handleKeyDownBound: (e: KeyboardEvent) => void;
  private readonly handlePointerDownBound: (e: PointerEvent) => void;
  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
  private readonly handlePointerUpBound: (e: PointerEvent) => void;
  private readonly handleVisibilityChangeBound: () => void;
  private readonly animateBound: () => void;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;
    this.prefs = loadPreferences();

    this.hudSnapshot = {
      ready: false,
      diveStarted: false,
      assetsLoaded: 0,
      assetsTotal: 0,
      loadingLabel: '',
      depthMeters: 0,
      displayDepthMeters: 0,
      zoneName: 'Sunlight Zone',
      zoneId: 'sunlight',
      biomeName: 'Coral Atoll',
      worldX: 0,
      worldZ: 54,
      boostActive: false,
      homeBearingDeg: 0,
      homeDistanceMeters: 54,
      nearestPoiPing: null,
      headingDeg: 0,
      flashlightOn: false,
      hoveredTargetName: null,
      inspectedSpecies: null,
      fps: 60,
      drawCalls: 0,
      pointerLocked: false,
      qualityPreset: this.prefs.qualityPreset,
      audioMuted: this.prefs.audioMuted,
      audioVolume: this.prefs.audioVolume,
      showTelemetry: this.prefs.showTelemetry,
      sonarCooldownSec: 0,
    };

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.25, 360);
    this.timer = new THREE.Timer();

    this.audio = new AudioEngine();
    this.audio.setMuted(this.prefs.audioMuted);
    this.audio.setVolume(this.prefs.audioVolume);

    this.sonarUniforms = createSonarPulseUniforms();
    this.assetLoader = new AssetLoader(this.renderer.capabilities.getMaxAnisotropy());

    this.terrain = new TerrainSystem(0, 54, this.sonarUniforms);
    this.scene.add(this.terrain.group);

    this.rareDirector = new RareEncounterDirector();

    this.inkClouds = new InkCloudSystem();
    this.scene.add(this.inkClouds.points);

    this.waterSurface = new WaterSurface();
    this.scene.add(this.waterSurface.group);

    this.atmosphere = new AtmosphereSystem(this.scene);

    this.cameraController = new CameraController(this.camera, canvas, (locked) => {
      this.hudSnapshot.pointerLocked = locked;
      this.onHudUpdate(this.hudSnapshot);
    });
    this.cameraController.attachFlashlight(this.scene);
    this.cameraController.setInputEnabled(false);

    this.marineSnow = new MarineSnow(this.camera.position);
    this.scene.add(this.marineSnow.points);

    this.bioluminescence = new BioluminescenceSystem(this.camera.position);
    this.scene.add(this.bioluminescence.points);

    this.inspectRegistry = new InspectRegistry();

    this.postProcessing = new PostProcessing(
      this.renderer,
      this.scene,
      this.camera,
      width,
      height,
      { bloomThreshold: 0.98, bloomStrength: 0.62, bloomRadius: 0.45 },
    );

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);
    this.handleVisibilityChangeBound = this.handleVisibilityChange.bind(this);
    this.animateBound = this.animate.bind(this);

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    canvas.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    canvas.addEventListener('pointerup', this.handlePointerUpBound);
    document.addEventListener('visibilitychange', this.handleVisibilityChangeBound);

    void this.bootstrapAsync();
  }

  private async bootstrapAsync(): Promise<void> {
    await this.assetLoader.preloadManifest((loaded, total, currentId) => {
      if (this.disposed) return;
      this.assetsLoaded = loaded;
      this.assetsTotal = total;
      this.loadingLabel = currentId;
      const depthMeters = Math.max(0, -this.camera.position.y);
      this.pushHudSnapshot(depthMeters);
    });

    if (this.disposed) return;

    this.reef = new ReefSystem(this.assetLoader, this.sonarUniforms);
    this.scene.add(this.reef.group);

    this.landmarks = new LandmarksSystem(0, 54, this.sonarUniforms, this.assetLoader);
    this.scene.add(this.landmarks.group);

    this.pointsOfInterest = new PointsOfInterest(this.sonarUniforms, this.assetLoader);
    this.scene.add(this.pointsOfInterest.group);

    this.seabedLife = new SeabedLifeSystem(this.sonarUniforms, this.assetLoader);
    this.scene.add(this.seabedLife.group);

    this.fish = new FishSystem(this.assetLoader);
    this.scene.add(this.fish.group);

    this.jellyfish = new JellyfishSystem(this.assetLoader);
    this.scene.add(this.jellyfish.group);

    this.megafauna = new MegafaunaSystem(this.sonarUniforms, this.assetLoader);
    this.scene.add(this.megafauna.group);

    this.rareCreatures = new RareCreaturesSystem(this.sonarUniforms, this.assetLoader);
    this.scene.add(this.rareCreatures.group);

    this.vents = new HydrothermalVents(this.assetLoader, this.sonarUniforms);
    this.scene.add(this.vents.group);

    for (const target of this.reef.getInspectableTargets()) {
      this.inspectRegistry.register(target.object, SPECIES_CATALOG[target.speciesKey]);
    }
    for (const target of this.fish.getInspectableTargets()) {
      this.inspectRegistry.register(target.object, SPECIES_CATALOG[target.speciesKey]);
    }
    for (const target of this.jellyfish.getInspectableTargets()) {
      this.inspectRegistry.register(target, SPECIES_CATALOG.bioluminescentJellyfish);
    }
    for (const target of this.megafauna.getInspectableTargets()) {
      this.inspectRegistry.register(target.object, SPECIES_CATALOG[target.speciesKey]);
    }
    for (const target of this.vents.getInspectableTargets()) {
      this.inspectRegistry.register(target, SPECIES_CATALOG.hydrothermalVent);
    }
    for (const target of this.landmarks.getInspectableTargets()) {
      this.inspectRegistry.register(target.object, SPECIES_CATALOG[target.speciesKey]);
    }
    for (const target of this.pointsOfInterest.getInspectableTargets()) {
      this.inspectRegistry.register(target.object, SPECIES_CATALOG[target.speciesKey]);
    }
    this.inspectRegistry.register(this.seabedLife.morayMesh, SPECIES_CATALOG.morayEel);
    this.inspectRegistry.register(this.seabedLife.clamMesh, SPECIES_CATALOG.giantClam);
    for (const target of this.rareCreatures.getInspectableTargets()) {
      this.inspectRegistry.register(target.object, SPECIES_CATALOG[target.speciesKey]);
    }

    this.systemsInitialized = true;

    // Apply persisted quality preset immediately before first render
    this.applyQualityPreset(this.prefs.qualityPreset, false);

    const initialDepth = Math.max(0, -this.camera.position.y);
    this.atmosphere.update(initialDepth);
    this.waterSurface.update(0, initialDepth, this.atmosphere.fog.color, this.atmosphere.fog.density);

    // Render initial live frame so LoadingOverlay can transition cleanly with zero fake delays
    this.renderFrame();
    this.ready = true;
    this.pushHudSnapshot(initialDepth);

    this.rafId = requestAnimationFrame(this.animateBound);
  }

  public beginDive(): void {
    if (this.disposed || this.diveStarted) return;
    this.diveStarted = true;
    this.cameraController.setInputEnabled(true);
    this.audio.unlock();
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  public setQualityPreset(preset: QualityPreset): void {
    if (this.disposed) return;
    this.applyQualityPreset(preset, true);
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  private applyQualityPreset(preset: QualityPreset, persist: boolean): void {
    const config = QUALITY_CONFIGS[preset];
    this.prefs.qualityPreset = preset;
    this.bloomEnabled = config.bloomEnabled;

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, config.maxDpr);

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.postProcessing.setSize(width, height, pixelRatio);

    if (this.systemsInitialized) {
      this.reef.setDensityScale(config.reefDensity);
      this.fish.setDensityScale(config.fishDensity);
      this.jellyfish.setDensityScale(config.jellyfishDensity);
      this.megafauna.setDensityScale(config.megafaunaDensity);
    }
    this.marineSnow.setDensityScale(config.particleDensity);
    this.bioluminescence.setDensityScale(config.particleDensity);
    this.waterSurface.setGodRaysEnabled(config.godRaysEnabled);

    if (persist) {
      savePreferences(this.prefs);
    }
  }

  public setAudioMuted(muted: boolean): void {
    if (this.disposed) return;
    this.prefs.audioMuted = muted;
    if (!muted && !this.audio.isUnlocked) {
      this.audio.unlock();
    }
    this.audio.setMuted(muted);
    savePreferences(this.prefs);
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  public toggleMute(): void {
    this.setAudioMuted(!this.prefs.audioMuted);
  }

  public setAudioVolume(volume: number): void {
    if (this.disposed) return;
    const clamped = Math.max(0, Math.min(1, volume));
    this.prefs.audioVolume = clamped;
    this.audio.setVolume(clamped);
    savePreferences(this.prefs);
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  public setShowTelemetry(show: boolean): void {
    if (this.disposed) return;
    this.prefs.showTelemetry = show;
    savePreferences(this.prefs);
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  public triggerSonar(): void {
    if (this.disposed) return;
    if (this.audio.triggerSonar()) {
      const worldX = this.camera.position.x + this.worldOriginX;
      const worldZ = this.camera.position.z + this.worldOriginZ;
      const rState = this.rareDirector.state;
      if (rState.active && rState.speciesId && rState.distance <= 160) {
        const rdx = rState.localX - this.camera.position.x;
        const rdz = rState.localZ - this.camera.position.z;
        let rDeg = THREE.MathUtils.radToDeg(Math.atan2(rdx, -rdz));
        if (rDeg < 0) rDeg += 360;
        this.activePoiPing = {
          name: 'Rare Signal',
          bearingDeg: rDeg,
          distanceMeters: Math.round(rState.distance),
          isRare: true,
        };
      } else {
        getNearestLandmark(worldX, worldZ, this.poiInfo);
        const dx = this.poiInfo.worldX - worldX;
        const dz = this.poiInfo.worldZ - worldZ;
        const dist = Math.sqrt(dx * dx + dz * dz);
        // Bearing: 0 = North (-Z), 90 = East (+X)
        let deg = THREE.MathUtils.radToDeg(Math.atan2(dx, -dz));
        if (deg < 0) deg += 360;
        this.activePoiPing = {
          name: this.poiInfo.name,
          bearingDeg: deg,
          distanceMeters: Math.round(dist),
          isRare: false,
        };
      }
      this.poiPingTimer = POI_PING_DURATION_SEC;

      // Trigger synchronized 3D cyan sonar pulse
      this.sonarUniforms.uSonarOrigin.value.copy(this.camera.position);
      this.sonarUniforms.uSonarRadius.value = 0;
      this.sonarUniforms.uSonarStrength.value = 1.0;
      this.sonarWaveActive = true;
      this.sonarWaveAge = 0;

      const depthMeters = Math.max(0, -this.camera.position.y);
      this.pushHudSnapshot(depthMeters);
    }
  }

  public resetDive(): void {
    if (this.disposed) return;
    this.cameraController.reset();
    this.inspectedSpecies = null;
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.atmosphere.update(depthMeters);
    this.pushHudSnapshot(depthMeters);
  }

  public toggleFlashlight(): void {
    if (this.disposed) return;
    const isOn = this.cameraController.toggleFlashlight();
    this.audio.playUiCue(isOn ? 'flashlightOn' : 'flashlightOff');
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  public clearInspectedSpecies(): void {
    if (this.disposed) return;
    if (this.inspectedSpecies !== null) {
      this.audio.playUiCue('inspectClose');
    }
    this.inspectedSpecies = null;
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  private renderFrame(): void {
    if (this.bloomEnabled) {
      this.postProcessing.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private handleVisibilityChange(): void {
    const hidden = document.hidden;
    this.audio.setHidden(hidden);
    if (!hidden) {
      // Flush accumulated timer delta so returning from background causes zero physics jump.
      this.timer.update();
      this.timer.getDelta();
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.repeat) return;
    // Ignore hotkeys while typing in form controls
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (!this.diveStarted) return;

    if (e.code === 'KeyF') {
      this.toggleFlashlight();
    } else if (e.code === 'KeyG') {
      this.triggerSonar();
    } else if (e.code === 'KeyV') {
      this.cameraController.toggleCruiseBoost();
      const depthMeters = Math.max(0, -this.camera.position.y);
      this.pushHudSnapshot(depthMeters);
    } else if (e.code === 'KeyI' && this.cameraController.isPointerLocked) {
      this.inspectAt(0, 0);
    } else if (e.code === 'KeyX' || e.code === 'Backspace') {
      if (this.inspectedSpecies !== null) {
        this.clearInspectedSpecies();
      }
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.diveStarted || e.button !== 0) return;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.pointerMoved = false;

    if (this.cameraController.isPointerLocked) {
      this.inspectAt(0, 0);
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.diveStarted || this.cameraController.isPointerLocked) return;
    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    if (dx * dx + dy * dy > CLICK_MOVE_THRESHOLD_PX * CLICK_MOVE_THRESHOLD_PX) {
      this.pointerMoved = true;
    }
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.freeCursorNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.freeCursorNdcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.hasFreeCursorPos = true;
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.diveStarted || e.button !== 0 || this.cameraController.isPointerLocked) return;
    if (!this.pointerMoved) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.inspectAt(ndcX, ndcY);
      }
    }
  }

  private inspectAt(ndcX: number, ndcY: number): void {
    const prev = this.inspectedSpecies;
    const hit = this.inspectRegistry.raycast(this.camera, ndcX, ndcY);
    this.inspectedSpecies = hit;
    if (hit !== null && hit !== prev) {
      this.audio.playUiCue('inspectOpen');
    } else if (hit === null && prev !== null) {
      this.audio.playUiCue('inspectClose');
    }
    const depthMeters = Math.max(0, -this.camera.position.y);
    this.pushHudSnapshot(depthMeters);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const maxDpr = QUALITY_CONFIGS[this.prefs.qualityPreset].maxDpr;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.postProcessing.setSize(width, height, pixelRatio);
  }

  private pushHudSnapshot(depthMeters: number): void {
    const worldX = this.camera.position.x + this.worldOriginX;
    const worldZ = this.camera.position.z + this.worldOriginZ;
    const homeDx = -worldX;
    const homeDz = -worldZ;
    const homeDist = Math.sqrt(homeDx * homeDx + homeDz * homeDz);
    let homeBearing = THREE.MathUtils.radToDeg(Math.atan2(homeDx, -homeDz));
    if (homeBearing < 0) homeBearing += 360;

    this.hudSnapshot.ready = this.ready;
    this.hudSnapshot.diveStarted = this.diveStarted;
    this.hudSnapshot.assetsLoaded = this.assetsLoaded;
    this.hudSnapshot.assetsTotal = this.assetsTotal;
    this.hudSnapshot.loadingLabel = this.loadingLabel;
    this.hudSnapshot.depthMeters = depthMeters;
    this.hudSnapshot.displayDepthMeters = mapYToDisplayDepth(this.camera.position.y);
    this.hudSnapshot.zoneName = this.atmosphere.zoneName;
    this.hudSnapshot.zoneId = this.atmosphere.zoneId;
    this.hudSnapshot.biomeName = this.biomeSample.biomeName;
    this.hudSnapshot.worldX = Math.round(worldX);
    this.hudSnapshot.worldZ = Math.round(worldZ);
    this.hudSnapshot.boostActive = this.cameraController.isBoostActive;
    this.hudSnapshot.homeBearingDeg = homeBearing;
    this.hudSnapshot.homeDistanceMeters = Math.round(homeDist);
    this.hudSnapshot.nearestPoiPing = this.activePoiPing;
    this.hudSnapshot.headingDeg = this.cameraController.headingDeg;
    this.hudSnapshot.flashlightOn = this.cameraController.isFlashlightOn;
    this.hudSnapshot.hoveredTargetName = this.hoveredTarget ? this.hoveredTarget.commonName : null;
    this.hudSnapshot.inspectedSpecies = this.inspectedSpecies;
    this.hudSnapshot.fps = this.currentFps;
    this.hudSnapshot.drawCalls = this.renderer.info.render.calls;
    this.hudSnapshot.pointerLocked = this.cameraController.isPointerLocked;
    this.hudSnapshot.qualityPreset = this.prefs.qualityPreset;
    this.hudSnapshot.audioMuted = this.prefs.audioMuted;
    this.hudSnapshot.audioVolume = this.prefs.audioVolume;
    this.hudSnapshot.showTelemetry = this.prefs.showTelemetry;
    this.hudSnapshot.sonarCooldownSec = this.audio.sonarCooldownRemaining;
    this.onHudUpdate(this.hudSnapshot);
  }

  private animate(): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animateBound);

    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    if (document.hidden) return;

    this.elapsedTime += dt;
    this.cameraController.update(dt, this.worldOriginX, this.worldOriginZ);

    // Floating-origin rebasing for zero Float32 jitter at any horizontal distance
    if (
      Math.abs(this.camera.position.x) > FLOATING_ORIGIN_THRESHOLD ||
      Math.abs(this.camera.position.z) > FLOATING_ORIGIN_THRESHOLD
    ) {
      const dx = this.camera.position.x;
      const dz = this.camera.position.z;
      this.worldOriginX += dx;
      this.worldOriginZ += dz;
      this.camera.position.x = 0;
      this.camera.position.z = 0;
      this.terrain.shiftOrigin(dx, dz);
      this.reef.shiftOrigin(dx, dz);
      this.landmarks.shiftOrigin(dx, dz);
      this.pointsOfInterest.shiftOrigin(dx, dz);
      this.seabedLife.shiftOrigin(dx, dz);
      this.inkClouds.shiftOrigin(dx, dz);
      this.vents.shiftOrigin(dx, dz);
      this.fish.shiftOrigin(dx, dz);
      this.jellyfish.shiftOrigin(dx, dz);
      this.megafauna.shiftOrigin(dx, dz);
      this.rareDirector.shiftOrigin(dx, dz);
      this.sonarUniforms.uSonarOrigin.value.x -= dx;
      this.sonarUniforms.uSonarOrigin.value.z -= dz;
    }

    if (this.sonarWaveActive) {
      this.sonarWaveAge += dt;
      const t = this.sonarWaveAge / 3.5;
      if (t >= 1.0) {
        this.sonarWaveActive = false;
        this.sonarUniforms.uSonarStrength.value = 0;
      } else {
        this.sonarUniforms.uSonarRadius.value = t * 145.0;
        this.sonarUniforms.uSonarStrength.value = 1.0 - t;
      }
    }

    if (this.poiPingTimer > 0) {
      this.poiPingTimer -= dt;
      if (this.poiPingTimer <= 0) {
        this.poiPingTimer = 0;
        this.activePoiPing = null;
      }
    }

    const worldX = this.camera.position.x + this.worldOriginX;
    const worldZ = this.camera.position.z + this.worldOriginZ;
    const depthMeters = Math.max(0, -this.camera.position.y);

    this.camera.getWorldDirection(this.camForward);
    const fwdX = this.camForward.x;
    const fwdZ = this.camForward.z;

    sampleBiomeAt(worldX, worldZ, this.biomeSample);
    this.atmosphere.update(depthMeters, this.biomeSample.weights);
    this.terrain.update(this.elapsedTime, worldX, worldZ, this.worldOriginX, this.worldOriginZ);
    this.landmarks.update(this.elapsedTime, worldX, worldZ, this.worldOriginX, this.worldOriginZ);
    this.reef.update(this.elapsedTime, worldX, worldZ, this.worldOriginX, this.worldOriginZ);
    this.megafauna.update(
      dt,
      this.elapsedTime,
      this.camera.position,
      this.cameraController.isFlashlightOn,
      this.inkClouds,
      fwdX,
      fwdZ,
      this.worldOriginX,
      this.worldOriginZ,
    );
    this.inkClouds.update(dt);
    this.fish.update(
      dt,
      this.elapsedTime,
      this.camera.position,
      this.megafauna.sharkPositions,
      this.megafauna.sharkCount,
      fwdX,
      fwdZ,
      this.worldOriginX,
      this.worldOriginZ,
    );
    this.jellyfish.update(
      dt,
      this.elapsedTime,
      this.camera.position.x,
      this.camera.position.z,
      fwdX,
      fwdZ,
      this.worldOriginX,
      this.worldOriginZ,
    );
    this.vents.update(this.elapsedTime);
    this.audio.maybePlayWhaleSong(this.megafauna.getClosestWhaleDistance(this.camera.position));
    this.waterSurface.update(
      this.elapsedTime,
      depthMeters,
      this.atmosphere.fog.color,
      this.atmosphere.fog.density,
      this.camera.position.x,
      this.camera.position.z,
      this.worldOriginX,
      this.worldOriginZ,
    );
    this.marineSnow.update(dt, this.camera.position, this.atmosphere.marineSnowOpacity);
    this.bioluminescence.update(this.elapsedTime, this.camera.position, this.cameraController.speed);
    this.audio.update(depthMeters, this.cameraController.speed);

    // Throttled hover raycast (~10 Hz)
    if (this.diveStarted) {
      this.hoverTimer += dt;
      if (this.hoverTimer >= HOVER_INTERVAL_SEC) {
        this.hoverTimer = 0;
        if (this.cameraController.isPointerLocked) {
          this.hoveredTarget = this.inspectRegistry.raycast(this.camera, 0, 0);
        } else if (this.hasFreeCursorPos) {
          this.hoveredTarget = this.inspectRegistry.raycast(
            this.camera,
            this.freeCursorNdcX,
            this.freeCursorNdcY,
          );
        }
      }
    }

    this.renderFrame();

    this.seabedLife.update(
      dt,
      this.elapsedTime,
      this.camera.position,
      this.worldOriginX,
      this.worldOriginZ,
    );
    this.rareDirector.update(
      dt,
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      this.camForward.x,
      this.camForward.z,
      this.worldOriginX,
      this.worldOriginZ,
      this.biomeSample.biomeId,
    );
    const rState = this.rareDirector.state;
    this.rareCreatures.update(this.elapsedTime, rState, dt);
    if (rState.active && !rState.presencePlayed && rState.distance <= 95) {
      rState.presencePlayed = true;
      this.audio.triggerRarePresence();
    }
    if (rState.active && rState.speciesId === 'whale52Hz' && rState.distance <= 170) {
      this.audio.trigger52HzWhaleCall(rState.distance);
    }

    this.fpsAccumTime += dt;
    this.fpsFrameCount += 1;
    if (this.fpsAccumTime >= 0.4) {
      this.currentFps = Math.round(this.fpsFrameCount / this.fpsAccumTime);
      this.fpsAccumTime = 0;
      this.fpsFrameCount = 0;
    }

    this.hudTimer += dt;
    if (this.hudTimer >= HUD_INTERVAL_SEC) {
      this.hudTimer = 0;
      this.pushHudSnapshot(depthMeters);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    this.canvas.removeEventListener('pointerup', this.handlePointerUpBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityChangeBound);

    this.audio.dispose();
    this.inspectRegistry.clear();
    this.cameraController.dispose();
    this.bioluminescence.dispose();
    this.marineSnow.dispose();
    this.waterSurface.dispose();
    this.inkClouds.dispose();
    if (this.systemsInitialized) {
      this.vents.dispose();
      this.rareCreatures.dispose();
      this.megafauna.dispose();
      this.jellyfish.dispose();
      this.fish.dispose();
      this.seabedLife.dispose();
      this.reef.dispose();
      this.pointsOfInterest.dispose();
      this.landmarks.dispose();
    }
    this.assetLoader.dispose();
    this.terrain.dispose();
    this.atmosphere.dispose();
    this.postProcessing.dispose();
    this.scene.clear();
    this.renderer.dispose();
  }
}
