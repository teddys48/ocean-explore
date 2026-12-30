import type { QualityPreset } from '../engine/quality';
import { SPECIES_CATALOG, type SpeciesInfo } from '../entities/InspectRegistry';
import type { ZoneId } from '../sim/zones';
import type { HudSnapshot } from '../engine/OceanEngine';

const DISCOVERY_STORAGE_KEY = 'deep-ocean-explorer:discoveries:v1';

function loadDiscoveries(): string[] {
  try {
    const raw = localStorage.getItem(DISCOVERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveDiscoveries(ids: string[]): void {
  try {
    localStorage.setItem(DISCOVERY_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

let toastTimeoutId: number | null = null;

export interface PoiPingState {
  name: string;
  bearingDeg: number;
  distanceMeters: number;
  isRare?: boolean;
}

export const diveState = $state({
  ready: false,
  diveStarted: false,
  assetsLoaded: 0,
  assetsTotal: 0,
  loadingLabel: '',
  depthMeters: 0,
  displayDepthMeters: 0,
  zoneName: 'Sunlight Zone',
  zoneId: 'sunlight' as ZoneId,
  biomeName: 'Coral Atoll',
  worldX: 0,
  worldZ: 54,
  boostActive: false,
  homeBearingDeg: 0,
  homeDistanceMeters: 54,
  nearestPoiPing: null as PoiPingState | null,
  headingDeg: 0,
  flashlightOn: false,
  hoveredTargetName: null as string | null,
  inspectedSpecies: null as SpeciesInfo | null,
  fps: 60,
  drawCalls: 0,
  pointerLocked: false,
  qualityPreset: 'high' as QualityPreset,
  audioMuted: false,
  audioVolume: 0.72,
  showTelemetry: true,
  sonarCooldownSec: 0,
  discoveredIds: loadDiscoveries(),
  discoveryToast: null as string | null,
});

export function recordDiscovery(species: SpeciesInfo, totalCount: number): void {
  if (diveState.discoveredIds.includes(species.id)) return;
  const next = [...diveState.discoveredIds, species.id];
  diveState.discoveredIds = next;
  saveDiscoveries(next);
  const isRare = species.rarity === 'Rare' || species.rarity === 'Legendary';
  diveState.discoveryToast = isRare
    ? `★ Rare Encounter Logged: ${species.commonName} (${next.length} / ${totalCount})`
    : `New Species Logged: ${species.commonName} (${next.length} / ${totalCount})`;
  if (toastTimeoutId !== null) {
    window.clearTimeout(toastTimeoutId);
  }
  toastTimeoutId = window.setTimeout(() => {
    diveState.discoveryToast = null;
    toastTimeoutId = null;
  }, 4000);
}

export function resetDiscoveries(): void {
  diveState.discoveredIds = [];
  diveState.discoveryToast = null;
  saveDiscoveries([]);
}

export function updateDiveState(snapshot: HudSnapshot): void {
  diveState.ready = snapshot.ready;
  diveState.diveStarted = snapshot.diveStarted;
  diveState.assetsLoaded = snapshot.assetsLoaded;
  diveState.assetsTotal = snapshot.assetsTotal;
  diveState.loadingLabel = snapshot.loadingLabel;
  diveState.depthMeters = snapshot.depthMeters;
  diveState.displayDepthMeters = snapshot.displayDepthMeters;
  diveState.zoneName = snapshot.zoneName;
  diveState.zoneId = snapshot.zoneId;
  diveState.biomeName = snapshot.biomeName;
  diveState.worldX = snapshot.worldX;
  diveState.worldZ = snapshot.worldZ;
  diveState.boostActive = snapshot.boostActive;
  diveState.homeBearingDeg = snapshot.homeBearingDeg;
  diveState.homeDistanceMeters = snapshot.homeDistanceMeters;
  diveState.nearestPoiPing = snapshot.nearestPoiPing;
  diveState.headingDeg = snapshot.headingDeg;
  diveState.flashlightOn = snapshot.flashlightOn;
  diveState.hoveredTargetName = snapshot.hoveredTargetName;
  diveState.inspectedSpecies = snapshot.inspectedSpecies;
  if (snapshot.inspectedSpecies) {
    recordDiscovery(snapshot.inspectedSpecies, Object.keys(SPECIES_CATALOG).length);
  }
  diveState.fps = snapshot.fps;
  diveState.drawCalls = snapshot.drawCalls;
  diveState.pointerLocked = snapshot.pointerLocked;
  diveState.qualityPreset = snapshot.qualityPreset;
  diveState.audioMuted = snapshot.audioMuted;
  diveState.audioVolume = snapshot.audioVolume;
  diveState.showTelemetry = snapshot.showTelemetry;
  diveState.sonarCooldownSec = snapshot.sonarCooldownSec;
}

export function clearInspectedSpecies(): void {
  diveState.inspectedSpecies = null;
}
