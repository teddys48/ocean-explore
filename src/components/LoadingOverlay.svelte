<script lang="ts">
  import { diveState } from '../state/diveState.svelte';

  interface Props {
    onBeginDive: () => void;
  }

  let { onBeginDive }: Props = $props();
</script>

{#if !diveState.diveStarted}
  <div
    class={['overlay', diveState.ready && 'overlay-ready']}
    role="dialog"
    aria-modal="true"
    aria-labelledby="dive-title"
  >
    <div class="overlay-card">
      <div class="eyebrow">Interactive 3D Expedition</div>
      <h1 id="dive-title" class="title">Deep Ocean Explorer</h1>
      <p class="subtitle">
        Descend from sunlit coral reefs down the continental drop-off into the bioluminescent Midnight abyss.
      </p>

      <div class="controls-grid" aria-label="Controls overview">
        <div class="ctrl-item"><kbd>WASD</kbd><span>Swim</span></div>
        <div class="ctrl-item"><kbd>Space</kbd>/<kbd>Shift</kbd><span>Ascend / Dive</span></div>
        <div class="ctrl-item"><kbd>F</kbd><span>Flashlight</span></div>
        <div class="ctrl-item"><kbd>G</kbd><span>Sonar Ping</span></div>
        <div class="ctrl-item"><kbd>M</kbd><span>Mute Audio</span></div>
        <div class="ctrl-item"><kbd>Click</kbd><span>Inspect Life</span></div>
      </div>

      {#if !diveState.ready && diveState.assetsTotal > 0}
        <div class="progress-wrap" aria-label="Asset loading progress">
          <div class="progress-meta">
            <span>Loading {diveState.loadingLabel || '3D models'}...</span>
            <span>{diveState.assetsLoaded} / {diveState.assetsTotal}</span>
          </div>
          <div class="progress-track">
            <div
              class="progress-fill"
              style="width: {Math.round((diveState.assetsLoaded / Math.max(1, diveState.assetsTotal)) * 100)}%"
            ></div>
          </div>
        </div>
      {/if}

      <button
        class="begin-btn"
        type="button"
        disabled={!diveState.ready}
        onclick={onBeginDive}
      >
        {#if diveState.ready}
          <span>Begin Dive</span>
          <span class="arrow" aria-hidden="true">→</span>
        {:else}
          <span class="spinner" aria-hidden="true"></span>
          <span>Preparing Ocean...</span>
        {/if}
      </button>

      <div class="audio-note">Procedural underwater audio unlocks when you begin.</div>
    </div>
  </div>
{/if}

<style>
  .overlay {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: radial-gradient(
      ellipse at 50% 35%,
      rgba(6, 52, 78, 0.34) 0%,
      rgba(2, 18, 34, 0.62) 60%,
      rgba(1, 8, 18, 0.82) 100%
    );
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: rgba(236, 248, 255, 0.96);
    animation: fadeIn 240ms ease-out;
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .overlay-card {
    width: min(460px, 100%);
    padding: 32px 28px 26px;
    border-radius: 18px;
    background: rgba(4, 18, 32, 0.68);
    border: 1px solid rgba(155, 224, 255, 0.28);
    box-shadow:
      0 24px 64px rgba(0, 6, 18, 0.56),
      inset 0 1px 0 rgba(255, 255, 255, 0.1);
    text-align: center;
  }

  .eyebrow {
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #7ee8ff;
    margin-bottom: 8px;
  }

  .title {
    margin: 0 0 10px;
    font-size: clamp(1.75rem, 4vw, 2.2rem);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.1;
    background: linear-gradient(180deg, #f3fbff 0%, #98e4ff 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }

  .subtitle {
    margin: 0 0 22px;
    font-size: 0.9rem;
    line-height: 1.5;
    color: rgba(212, 236, 250, 0.84);
  }

  .controls-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 22px;
    text-align: left;
  }

  .ctrl-item {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 7px 10px;
    border-radius: 9px;
    background: rgba(12, 38, 58, 0.52);
    border: 1px solid rgba(155, 218, 250, 0.16);
    font-size: 0.76rem;
    color: rgba(224, 242, 252, 0.9);
  }

  kbd {
    font-family: inherit;
    font-size: 0.68rem;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 5px;
    background: rgba(125, 222, 255, 0.16);
    border: 1px solid rgba(125, 222, 255, 0.3);
    color: #e4f8ff;
    white-space: nowrap;
  }

  .begin-btn {
    cursor: pointer;
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 13px 20px;
    border-radius: 12px;
    border: 1px solid rgba(110, 234, 255, 0.62);
    background: linear-gradient(135deg, rgba(16, 134, 178, 0.92), rgba(22, 96, 162, 0.92));
    color: #f4fcff;
    font-size: 0.96rem;
    font-weight: 650;
    letter-spacing: 0.02em;
    box-shadow: 0 10px 28px rgba(10, 148, 198, 0.32);
    transition: transform 140ms ease, box-shadow 140ms ease, filter 140ms ease;
  }

  .begin-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 14px 34px rgba(18, 182, 224, 0.42);
    filter: brightness(1.08);
  }

  .begin-btn:active:not(:disabled) {
    transform: translateY(0);
  }

  .begin-btn:disabled {
    cursor: wait;
    opacity: 0.72;
  }

  .arrow {
    font-size: 1.05rem;
    transition: transform 140ms ease;
  }

  .begin-btn:hover:not(:disabled) .arrow {
    transform: translateX(3px);
  }

  .spinner {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: #aef2ff;
    animation: spin 750ms linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .progress-wrap {
    margin-bottom: 14px;
    text-align: left;
  }

  .progress-meta {
    display: flex;
    justify-content: space-between;
    font-size: 0.72rem;
    color: rgba(196, 232, 248, 0.86);
    margin-bottom: 6px;
  }

  .progress-track {
    width: 100%;
    height: 6px;
    border-radius: 999px;
    background: rgba(18, 56, 84, 0.65);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, #32d6f8, #7ff2ff);
    transition: width 160ms ease;
  }

  .audio-note {
    margin-top: 12px;
    font-size: 0.7rem;
    color: rgba(186, 218, 238, 0.62);
  }
</style>
