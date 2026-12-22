import type { QualityPreset } from '../engine/quality';
import type { SpeciesInfo } from '../entities/InspectRegistry';
import type { ZoneId } from '../sim/zones';
import type { HudSnapshot } from '../engine/OceanEngine';

export const diveState = $state({
  ready: false,
  diveStarted: false,
  depthMeters: 0,
  zoneName: 'Sunlight Zone',
  zoneId: 'sunlight' as ZoneId,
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
});

export function updateDiveState(snapshot: HudSnapshot): void {
  diveState.ready = snapshot.ready;
  diveState.diveStarted = snapshot.diveStarted;
  diveState.depthMeters = snapshot.depthMeters;
  diveState.zoneName = snapshot.zoneName;
  diveState.zoneId = snapshot.zoneId;
  diveState.headingDeg = snapshot.headingDeg;
  diveState.flashlightOn = snapshot.flashlightOn;
  diveState.hoveredTargetName = snapshot.hoveredTargetName;
  diveState.inspectedSpecies = snapshot.inspectedSpecies;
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
