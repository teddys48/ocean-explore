<script lang="ts">
  import DiveHud from './components/DiveHud.svelte';
  import LoadingOverlay from './components/LoadingOverlay.svelte';
  import { OceanEngine } from './engine/OceanEngine';
  import type { QualityPreset } from './engine/quality';
  import { diveState, updateDiveState } from './state/diveState.svelte';

  let canvasEl = $state<HTMLCanvasElement | undefined>(undefined);
  let engine: OceanEngine | null = null;

  $effect(() => {
    if (!canvasEl) return;
    const instance = new OceanEngine(canvasEl, updateDiveState);
    engine = instance;

    return () => {
      instance.dispose();
      if (engine === instance) {
        engine = null;
      }
    };
  });

  function handleBeginDive(): void {
    engine?.beginDive();
  }

  function handleResetDive(): void {
    engine?.resetDive();
  }

  function handleToggleFlashlight(): void {
    engine?.toggleFlashlight();
  }

  function handleCloseInspect(): void {
    engine?.clearInspectedSpecies();
  }

  function handleToggleMute(): void {
    engine?.toggleMute();
  }

  function handleTriggerSonar(): void {
    engine?.triggerSonar();
  }

  function handleQualityChange(preset: QualityPreset): void {
    engine?.setQualityPreset(preset);
  }

  function handleVolumeChange(volume: number): void {
    engine?.setAudioVolume(volume);
  }

  function handleToggleTelemetry(): void {
    engine?.setShowTelemetry(!diveState.showTelemetry);
  }
</script>

<main class="viewport">
  <canvas bind:this={canvasEl} class="ocean-canvas"></canvas>
  <DiveHud
    onResetDive={handleResetDive}
    onToggleFlashlight={handleToggleFlashlight}
    onCloseInspect={handleCloseInspect}
    onToggleMute={handleToggleMute}
    onTriggerSonar={handleTriggerSonar}
    onQualityChange={handleQualityChange}
    onVolumeChange={handleVolumeChange}
    onToggleTelemetry={handleToggleTelemetry}
  />
  <LoadingOverlay onBeginDive={handleBeginDive} />
</main>

<style>
  .viewport {
    position: fixed;
    inset: 0;
    overflow: hidden;
    background: #031522;
  }

  .ocean-canvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: grab;
  }

  .ocean-canvas:active {
    cursor: grabbing;
  }
</style>
