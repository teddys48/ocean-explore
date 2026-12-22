<script lang="ts">
  import { diveState } from '../state/diveState.svelte';

  let expanded = $state(true);
</script>

<div class="controls-wrap">
  {#if expanded}
    <div class="hint-pill">
      <span><kbd>WASD</kbd> Move</span>
      <span class="sep">·</span>
      <span><kbd>Space</kbd>/<kbd>Shift</kbd> Up/Down</span>
      <span class="sep">·</span>
      <span><kbd>B</kbd>/<kbd>V</kbd> Boost</span>
      <span class="sep">·</span>
      <span><kbd>F</kbd> Flashlight</span>
      <span class="sep">·</span>
      <span><kbd>G</kbd> Sonar</span>
      <span class="sep">·</span>
      <span><kbd>J</kbd> Field Guide</span>
      <span class="sep">·</span>
      <span><kbd>M</kbd> Mute</span>
      <span class="sep">·</span>
      <span><kbd>H</kbd> Clean View</span>
      <span class="sep">·</span>
      <span><kbd>Click</kbd> Inspect</span>
      <span class="sep">·</span>
      <span>
        {#if diveState.pointerLocked}
          <kbd>Esc</kbd> Release Cursor
        {:else}
          Drag to Look
        {/if}
      </span>
      <button class="toggle-btn" type="button" onclick={() => (expanded = false)} aria-label="Hide controls">
        ×
      </button>
    </div>
  {:else}
    <button class="collapsed-btn" type="button" onclick={() => (expanded = true)}>
      Controls
    </button>
  {/if}
</div>

<style>
  .controls-wrap {
    display: flex;
    justify-content: center;
  }

  .hint-pill {
    pointer-events: auto;
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 7px 14px;
    border-radius: 999px;
    background: rgba(6, 20, 32, 0.52);
    border: 1px solid rgba(173, 226, 255, 0.2);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    font-size: 0.74rem;
    color: rgba(226, 242, 252, 0.88);
  }

  kbd {
    font-family: inherit;
    font-size: 0.68rem;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 4px;
    background: rgba(173, 226, 255, 0.14);
    border: 1px solid rgba(173, 226, 255, 0.26);
    color: #dff5ff;
  }

  .sep {
    opacity: 0.42;
  }

  .toggle-btn {
    cursor: pointer;
    border: none;
    background: transparent;
    color: rgba(220, 240, 252, 0.72);
    font-size: 0.95rem;
    line-height: 1;
    padding: 0 2px;
  }

  .toggle-btn:hover {
    color: #ffffff;
  }

  .collapsed-btn {
    pointer-events: auto;
    cursor: pointer;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(6, 20, 32, 0.52);
    border: 1px solid rgba(173, 226, 255, 0.22);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    font-size: 0.72rem;
    color: rgba(226, 242, 252, 0.88);
  }

  .collapsed-btn:hover {
    border-color: rgba(173, 226, 255, 0.5);
  }
</style>
