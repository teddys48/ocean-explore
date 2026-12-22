<script lang="ts">
  import type { QualityPreset } from '../engine/quality';
  import { SPECIES_CATALOG } from '../entities/InspectRegistry';
  import { diveState } from '../state/diveState.svelte';
  import ControlsHint from './ControlsHint.svelte';
  import FieldGuide from './FieldGuide.svelte';
  import InspectCard from './InspectCard.svelte';
  import SettingsPanel from './SettingsPanel.svelte';

  interface Props {
    onResetDive: () => void;
    onToggleFlashlight: () => void;
    onCloseInspect: () => void;
    onToggleMute: () => void;
    onTriggerSonar: () => void;
    onQualityChange: (preset: QualityPreset) => void;
    onVolumeChange: (volume: number) => void;
    onToggleTelemetry: () => void;
  }

  let {
    onResetDive,
    onToggleFlashlight,
    onCloseInspect,
    onToggleMute,
    onTriggerSonar,
    onQualityChange,
    onVolumeChange,
    onToggleTelemetry,
  }: Props = $props();

  let settingsOpen = $state(false);
  let fieldGuideOpen = $state(false);
  let cleanView = $state(false);
  const totalSpeciesCount = Object.keys(SPECIES_CATALOG).length;

  function handleHudKeydown(e: KeyboardEvent): void {
    if (e.repeat) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    if (e.code === 'KeyH') {
      cleanView = !cleanView;
      if (cleanView) {
        settingsOpen = false;
        fieldGuideOpen = false;
      }
      return;
    }
    if (e.code === 'KeyJ' && !cleanView) {
      fieldGuideOpen = !fieldGuideOpen;
    }
  }

  const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

  const headingCardinal = $derived.by(() => {
    const idx = Math.round(diveState.headingDeg / 45) % 8;
    return CARDINALS[idx];
  });

  const depthRatio = $derived(Math.min(1, Math.max(0, diveState.depthMeters / 230)));

  const sonarReady = $derived(diveState.sonarCooldownSec <= 0.05);

  const showFlashlightReminder = $derived(
    diveState.diveStarted && diveState.depthMeters > 40 && !diveState.flashlightOn,
  );

  const zoneAccent = $derived.by(() => {
    switch (diveState.zoneId) {
      case 'sunlight':
        return 'zone-sunlight';
      case 'twilight':
        return 'zone-twilight';
      case 'midnight':
        return 'zone-midnight';
      case 'abyssal':
        return 'zone-midnight';
    }
  });
</script>

<svelte:window onkeydown={handleHudKeydown} />

<div class="hud-root" aria-live="polite">
  {#if cleanView}
    <button
      class="clean-view-restore"
      type="button"
      onclick={() => (cleanView = false)}
      title="Exit Clean View (H)"
    >
      [H] Show HUD
    </button>
  {:else}
  <header class="hud-top">
    <div class="hud-left">
      <div class="hud-card depth-card">
        <div class="depth-bar" aria-hidden="true">
          <div class="depth-bar-fill" style="height: {depthRatio * 100}%"></div>
          <div class="depth-tick" style="top: {(30 / 125) * 100}%"></div>
          <div class="depth-tick" style="top: {(80 / 125) * 100}%"></div>
        </div>
        <div class="depth-info">
          <div class="depth-value">{Math.round(diveState.displayDepthMeters)}<span class="depth-unit">m</span></div>
          <div class="zone-badge {zoneAccent}">{diveState.zoneName} · {diveState.biomeName}</div>
          <div class="compass-row">
            <span class="compass-dir">{headingCardinal}</span>
            <span class="compass-deg">{Math.round(diveState.headingDeg).toString().padStart(3, '0')}°</span>
            <span class="compass-deg">X:{diveState.worldX} Z:{diveState.worldZ}</span>
          </div>
        </div>
      </div>

      <div class="action-row">
        <button
          class={['action-btn', diveState.flashlightOn && 'active']}
          type="button"
          onclick={onToggleFlashlight}
        >
          <span class={['dot', diveState.flashlightOn && 'dot-on']}></span>
          <span>[F] Light: {diveState.flashlightOn ? 'ON' : 'OFF'}</span>
        </button>

        <button
          class={['action-btn', !sonarReady && 'btn-cooling']}
          type="button"
          onclick={onTriggerSonar}
          disabled={!sonarReady}
          title="Emit sonar ping (G)"
        >
          <span class={['dot', sonarReady && 'dot-sonar']}></span>
          <span>
            {#if sonarReady}
              [G] Sonar
            {:else}
              Sonar {diveState.sonarCooldownSec.toFixed(1)}s
            {/if}
          </span>
        </button>
      </div>

      {#if diveState.boostActive}
        <div class="reminder-pill">Cruise Boost Active · <strong>[V]</strong> to toggle</div>
      {/if}

      {#if diveState.nearestPoiPing}
        <div class="reminder-pill">
          Sonar: <strong>{diveState.nearestPoiPing.name}</strong> ·
          {Math.round(diveState.nearestPoiPing.bearingDeg)}° · {diveState.nearestPoiPing.distanceMeters}m
        </div>
      {/if}

      {#if showFlashlightReminder}
        <div class="reminder-pill">Deep water — press <strong>F</strong> for Flashlight</div>
      {/if}
    </div>

    <div class="hud-right">
      <div class="right-btn-row">
        <button
          class={['action-btn', diveState.audioMuted && 'btn-muted']}
          type="button"
          onclick={onToggleMute}
          aria-pressed={diveState.audioMuted}
          title="Toggle audio mute (M)"
        >
          <span aria-hidden="true">{diveState.audioMuted ? '🔇' : '🔊'}</span>
          <span>[M] {diveState.audioMuted ? 'Muted' : 'Audio'}</span>
        </button>

        <button
          class={['action-btn', fieldGuideOpen && 'active']}
          type="button"
          onclick={() => (fieldGuideOpen = !fieldGuideOpen)}
          title="Open Marine Field Guide (J)"
        >
          <span>[J] Guide: {diveState.discoveredIds.length}/{totalSpeciesCount}</span>
        </button>

        <button
          class={['action-btn', cleanView && 'active']}
          type="button"
          onclick={() => {
            cleanView = true;
            settingsOpen = false;
            fieldGuideOpen = false;
          }}
          title="Hide HUD for Clean View (H)"
        >
          <span>[H] Clean</span>
        </button>

        <button
          class={['action-btn', settingsOpen && 'active']}
          type="button"
          data-settings-toggle
          onclick={() => (settingsOpen = !settingsOpen)}
          aria-expanded={settingsOpen}
          title="Open settings"
        >
          <span aria-hidden="true">⚙</span>
          <span>Settings</span>
        </button>
      </div>

      {#if diveState.showTelemetry}
        <div class="hud-card telemetry-card">
          <div class="metric">
            <span class="metric-label">FPS</span>
            <span class="metric-value">{diveState.fps}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Draws</span>
            <span class="metric-value">{diveState.drawCalls}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Quality</span>
            <span class="metric-value quality-tag">{diveState.qualityPreset}</span>
          </div>
        </div>
      {/if}

      <button class="action-btn" type="button" onclick={onResetDive}>
        Reset Dive
      </button>
    </div>
  </header>

  <SettingsPanel
    open={settingsOpen}
    onClose={() => (settingsOpen = false)}
    onQualityChange={onQualityChange}
    onToggleMute={onToggleMute}
    onVolumeChange={onVolumeChange}
    onToggleTelemetry={onToggleTelemetry}
  />

  {#if diveState.diveStarted}
    {#if diveState.pointerLocked}
      <div class="reticle-wrap" aria-hidden="true">
        <div class={['reticle', diveState.hoveredTargetName !== null && 'reticle-target']}></div>
        {#if diveState.hoveredTargetName}
          <div class="reticle-prompt">Click to Inspect: {diveState.hoveredTargetName}</div>
        {/if}
      </div>
    {:else if diveState.hoveredTargetName}
      <div class="hover-chip" aria-hidden="true">{diveState.hoveredTargetName} · Click to inspect</div>
    {/if}
  {/if}

  <InspectCard onClose={onCloseInspect} />
  <FieldGuide open={fieldGuideOpen} onClose={() => (fieldGuideOpen = false)} />

  {#if diveState.discoveryToast}
    <div class="discovery-toast" role="status">{diveState.discoveryToast}</div>
  {/if}

  <footer class="hud-bottom">
    <ControlsHint />
  </footer>
  {/if}
</div>

<style>
  .hud-root {
    position: fixed;
    inset: 0;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 18px 20px;
    z-index: 10;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: rgba(236, 248, 255, 0.94);
    user-select: none;
  }

  .hud-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .hud-left {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .hud-right {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
  }

  .action-row,
  .right-btn-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px;
  }

  .hud-card {
    background: rgba(6, 20, 32, 0.56);
    border: 1px solid rgba(173, 226, 255, 0.22);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-radius: 12px;
    padding: 10px 14px;
    box-shadow: 0 8px 24px rgba(0, 8, 16, 0.28);
  }

  .depth-card {
    display: flex;
    align-items: stretch;
    gap: 12px;
    min-width: 162px;
  }

  .depth-bar {
    position: relative;
    width: 6px;
    border-radius: 999px;
    background: linear-gradient(
      to bottom,
      rgba(56, 212, 245, 0.32) 0%,
      rgba(64, 108, 214, 0.32) 24%,
      rgba(96, 62, 180, 0.34) 64%,
      rgba(34, 18, 66, 0.55) 100%
    );
    overflow: hidden;
  }

  .depth-bar-fill {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    background: linear-gradient(to bottom, #7ff4ff, #6ea8ff, #b388ff);
    border-radius: 999px;
    transition: height 120ms linear;
  }

  .depth-tick {
    position: absolute;
    left: 0;
    right: 0;
    height: 1px;
    background: rgba(255, 255, 255, 0.5);
  }

  .depth-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .depth-value {
    font-size: 1.75rem;
    font-weight: 600;
    line-height: 1.05;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }

  .depth-unit {
    font-size: 0.95rem;
    font-weight: 500;
    opacity: 0.72;
    margin-left: 3px;
  }

  .zone-badge {
    display: inline-flex;
    align-self: flex-start;
    font-size: 0.7rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid transparent;
  }

  .zone-sunlight {
    color: #9ff3ff;
    background: rgba(20, 148, 186, 0.28);
    border-color: rgba(125, 232, 255, 0.42);
  }

  .zone-twilight {
    color: #b4c8ff;
    background: rgba(45, 76, 158, 0.34);
    border-color: rgba(130, 164, 255, 0.4);
  }

  .zone-midnight {
    color: #c8b8ff;
    background: rgba(54, 34, 108, 0.42);
    border-color: rgba(158, 132, 255, 0.45);
  }

  .compass-row {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.74rem;
    font-variant-numeric: tabular-nums;
    opacity: 0.84;
  }

  .compass-dir {
    font-weight: 700;
    color: #9ff3ff;
    min-width: 18px;
  }

  .telemetry-card {
    display: flex;
    gap: 14px;
    padding: 8px 12px;
  }

  .metric {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    line-height: 1.15;
  }

  .metric-label {
    font-size: 0.64rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.62;
  }

  .metric-value {
    font-size: 0.9rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .quality-tag {
    text-transform: uppercase;
    font-size: 0.74rem;
    letter-spacing: 0.04em;
    color: #9ff3ff;
  }

  .action-btn {
    pointer-events: auto;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: rgba(12, 42, 64, 0.68);
    color: rgba(235, 248, 255, 0.95);
    border: 1px solid rgba(160, 224, 255, 0.34);
    border-radius: 10px;
    padding: 7px 12px;
    font-size: 0.76rem;
    font-weight: 500;
    letter-spacing: 0.02em;
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    transition: background 140ms ease, border-color 140ms ease, transform 100ms ease, opacity 140ms ease;
  }

  .action-btn:hover:not(:disabled) {
    background: rgba(24, 72, 106, 0.82);
    border-color: rgba(175, 232, 255, 0.6);
  }

  .action-btn.active {
    background: rgba(32, 92, 120, 0.82);
    border-color: rgba(255, 224, 150, 0.65);
  }

  .action-btn.btn-muted {
    border-color: rgba(255, 165, 150, 0.42);
    color: rgba(255, 220, 212, 0.88);
  }

  .action-btn.btn-cooling {
    opacity: 0.68;
    cursor: default;
  }

  .action-btn:active:not(:disabled) {
    transform: translateY(1px);
  }

  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: rgba(160, 185, 200, 0.5);
  }

  .dot-on {
    background: #ffe09a;
    box-shadow: 0 0 8px #ffe09a;
  }

  .dot-sonar {
    background: #5bf2ff;
    box-shadow: 0 0 8px #5bf2ff;
  }

  .reminder-pill {
    font-size: 0.72rem;
    padding: 5px 10px;
    border-radius: 999px;
    background: rgba(46, 34, 92, 0.68);
    border: 1px solid rgba(158, 132, 255, 0.45);
    color: #e4dbff;
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }

  .reticle-wrap {
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    pointer-events: none;
  }

  .reticle {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1.5px solid rgba(220, 244, 255, 0.72);
    transition: transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
  }

  .reticle-target {
    transform: scale(1.7);
    border-color: #5bf2ff;
    box-shadow: 0 0 12px rgba(64, 240, 255, 0.75);
  }

  .reticle-prompt,
  .hover-chip {
    font-size: 0.75rem;
    padding: 4px 11px;
    border-radius: 999px;
    background: rgba(5, 18, 30, 0.72);
    border: 1px solid rgba(98, 232, 255, 0.42);
    color: #dffaff;
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    white-space: nowrap;
  }

  .hover-chip {
    position: fixed;
    left: 50%;
    bottom: 62px;
    transform: translateX(-50%);
  }

  .discovery-toast {
    position: fixed;
    top: 22px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 35;
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(8, 32, 48, 0.88);
    border: 1px solid rgba(90, 224, 255, 0.55);
    color: #dff7ff;
    font-size: 0.82rem;
    font-weight: 600;
    backdrop-filter: blur(8px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    pointer-events: none;
  }

  .hud-bottom {
    display: flex;
    justify-content: center;
  }

  .clean-view-restore {
    position: fixed;
    top: 16px;
    right: 18px;
    pointer-events: auto;
    cursor: pointer;
    padding: 6px 12px;
    border-radius: 999px;
    background: rgba(6, 20, 32, 0.28);
    border: 1px solid rgba(173, 226, 255, 0.18);
    color: rgba(235, 248, 255, 0.45);
    font-size: 0.72rem;
    font-weight: 500;
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    transition: opacity 160ms ease, background 160ms ease, color 160ms ease, border-color 160ms ease;
  }

  .clean-view-restore:hover {
    background: rgba(12, 42, 64, 0.72);
    border-color: rgba(173, 226, 255, 0.45);
    color: rgba(235, 248, 255, 0.95);
  }
</style>
