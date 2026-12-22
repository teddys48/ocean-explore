<script lang="ts">
  import type { QualityPreset } from '../engine/quality';
  import { diveState } from '../state/diveState.svelte';

  interface Props {
    open: boolean;
    onClose: () => void;
    onQualityChange: (preset: QualityPreset) => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onToggleTelemetry: () => void;
  }

  let {
    open,
    onClose,
    onQualityChange,
    onToggleMute,
    onVolumeChange,
    onToggleTelemetry,
  }: Props = $props();

  const PRESETS: ReadonlyArray<{ id: QualityPreset; label: string; note: string }> = [
    { id: 'low', label: 'Low', note: '1.0× DPR · Bloom off · ~40% reef & particles' },
    { id: 'medium', label: 'Medium', note: '1.5× DPR · Bloom on · ~75% reef & particles' },
    { id: 'high', label: 'High', note: '2.0× DPR · Bloom on · 100% density & god rays' },
  ];

  const activeNote = $derived(
    PRESETS.find((p) => p.id === diveState.qualityPreset)?.note ?? PRESETS[2].note,
  );

  let panelEl = $state<HTMLDivElement | undefined>(undefined);

  $effect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    const handlePointerDown = (e: PointerEvent): void => {
      const target = e.target as Node | null;
      if (panelEl && target && !panelEl.contains(target)) {
        // Ignore clicks on the settings toggle button itself
        const el = target instanceof Element ? target.closest('[data-settings-toggle]') : null;
        if (!el) {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('pointerdown', handlePointerDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerDown, true);
    };
  });

  function handleVolumeInput(e: Event): void {
    const input = e.currentTarget as HTMLInputElement;
    const value = Number(input.value) / 100;
    onVolumeChange(value);
  }
</script>

{#if open}
  <div
    bind:this={panelEl}
    class="settings-panel"
    role="dialog"
    aria-label="Settings"
  >
    <div class="panel-header">
      <span class="panel-title">Settings</span>
      <button class="close-btn" type="button" onclick={onClose} aria-label="Close settings">×</button>
    </div>

    <div class="section">
      <div class="section-label">Graphics Quality</div>
      <div class="segmented" role="group" aria-label="Graphics quality">
        {#each PRESETS as preset (preset.id)}
          <button
            type="button"
            class={['seg-btn', diveState.qualityPreset === preset.id && 'seg-active']}
            aria-pressed={diveState.qualityPreset === preset.id}
            onclick={() => onQualityChange(preset.id)}
          >
            {preset.label}
          </button>
        {/each}
      </div>
      <div class="section-note">{activeNote}</div>
    </div>

    <div class="divider"></div>

    <div class="section">
      <div class="row-between">
        <span class="section-label">Audio</span>
        <button
          type="button"
          class={['pill-toggle', !diveState.audioMuted && 'pill-on']}
          onclick={onToggleMute}
        >
          {diveState.audioMuted ? 'Muted (M)' : 'On (M)'}
        </button>
      </div>
      <label class="slider-row">
        <span class="slider-label">Volume</span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(diveState.audioVolume * 100)}
          oninput={handleVolumeInput}
          disabled={diveState.audioMuted}
        />
        <span class="slider-value">{Math.round(diveState.audioVolume * 100)}%</span>
      </label>
    </div>

    <div class="divider"></div>

    <div class="section">
      <div class="row-between">
        <span class="section-label">Dev Telemetry</span>
        <button
          type="button"
          class={['pill-toggle', diveState.showTelemetry && 'pill-on']}
          onclick={onToggleTelemetry}
        >
          {diveState.showTelemetry ? 'Visible' : 'Hidden'}
        </button>
      </div>
      <div class="section-note">FPS & draw call counter in the top-right corner.</div>
    </div>
  </div>
{/if}

<style>
  .settings-panel {
    pointer-events: auto;
    position: fixed;
    top: 62px;
    right: 20px;
    width: min(286px, calc(100vw - 40px));
    padding: 14px 15px;
    border-radius: 14px;
    background: rgba(5, 18, 30, 0.84);
    border: 1px solid rgba(155, 224, 255, 0.28);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 16px 40px rgba(0, 6, 18, 0.5);
    color: rgba(236, 248, 255, 0.95);
    z-index: 30;
    animation: popIn 140ms ease-out;
  }

  @keyframes popIn {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  .panel-title {
    font-size: 0.84rem;
    font-weight: 650;
    letter-spacing: 0.03em;
  }

  .close-btn {
    cursor: pointer;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid rgba(173, 226, 255, 0.24);
    background: rgba(14, 38, 58, 0.65);
    color: rgba(236, 248, 255, 0.9);
    font-size: 1rem;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .close-btn:hover {
    background: rgba(30, 74, 106, 0.9);
    border-color: rgba(175, 232, 255, 0.55);
  }

  .section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .section-label {
    font-size: 0.7rem;
    font-weight: 650;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: rgba(186, 226, 248, 0.8);
  }

  .section-note {
    font-size: 0.7rem;
    line-height: 1.35;
    color: rgba(196, 226, 244, 0.64);
  }

  .divider {
    height: 1px;
    background: rgba(160, 220, 255, 0.14);
    margin: 12px 0;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
    padding: 3px;
    border-radius: 9px;
    background: rgba(10, 30, 48, 0.75);
    border: 1px solid rgba(155, 218, 250, 0.16);
  }

  .seg-btn {
    cursor: pointer;
    border: none;
    background: transparent;
    color: rgba(214, 236, 250, 0.76);
    font-size: 0.75rem;
    font-weight: 600;
    padding: 6px 4px;
    border-radius: 6px;
    transition: background 120ms ease, color 120ms ease;
  }

  .seg-btn:hover {
    color: #ffffff;
  }

  .seg-active {
    background: rgba(28, 122, 166, 0.82);
    color: #ffffff;
    box-shadow: 0 2px 8px rgba(16, 130, 178, 0.35);
  }

  .row-between {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .pill-toggle {
    cursor: pointer;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid rgba(160, 215, 245, 0.25);
    background: rgba(14, 34, 52, 0.72);
    color: rgba(210, 232, 246, 0.78);
    font-size: 0.7rem;
    font-weight: 600;
    transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
  }

  .pill-on {
    background: rgba(20, 118, 152, 0.68);
    border-color: rgba(105, 228, 255, 0.55);
    color: #eafbff;
  }

  .slider-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.74rem;
  }

  .slider-label {
    color: rgba(212, 236, 250, 0.76);
    min-width: 44px;
  }

  .slider-row input[type='range'] {
    flex: 1;
    accent-color: #54e0ff;
    cursor: pointer;
  }

  .slider-row input[type='range']:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .slider-value {
    min-width: 34px;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: rgba(226, 244, 255, 0.9);
  }
</style>
