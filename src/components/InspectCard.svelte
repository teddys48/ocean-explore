<script lang="ts">
  import { diveState } from '../state/diveState.svelte';

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();

  const species = $derived(diveState.inspectedSpecies);
  const isBioActive = $derived(
    species !== null &&
      species.bioluminescence.toLowerCase() !== 'none' &&
      !species.bioluminescence.toLowerCase().startsWith('none '),
  );
</script>

{#if species}
  <aside class="inspect-card" aria-label="Species information">
    <div class="card-header">
      <div class="badge-group">
        <span class="category-badge">{species.category}</span>
        {#if species.rarity === 'Rare'}
          <span class="rarity-badge rarity-rare">Rare</span>
        {:else if species.rarity === 'Legendary'}
          <span class="rarity-badge rarity-legendary">★ Legendary</span>
        {/if}
      </div>
      <button class="close-btn" type="button" onclick={onClose} aria-label="Close species card">×</button>
    </div>

    <h2 class="common-name">{species.commonName}</h2>
    <p class="scientific-name">{species.scientificName}</p>

    <div class="meta-row">
      <div class="meta-pill">
        <span class="meta-label">Depth</span>
        <span class="meta-value">{species.depthRange}</span>
      </div>
      <div class="meta-pill">
        <span class="meta-label">Zone</span>
        <span class="meta-value">{species.zone}</span>
      </div>
    </div>

    <div class={['bio-banner', isBioActive && 'bio-active']}>
      <span class="bio-dot"></span>
      <span class="bio-text"><strong>Bioluminescence:</strong> {species.bioluminescence}</span>
    </div>

    <p class="summary">{species.summary}</p>

    <div class="fun-fact">
      <span class="fact-label">Field Note</span>
      <p>{species.funFact}</p>
    </div>
  </aside>
{/if}

<style>
  .inspect-card {
    pointer-events: auto;
    position: fixed;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    width: min(320px, calc(100vw - 40px));
    padding: 16px 18px;
    border-radius: 14px;
    background: rgba(5, 16, 28, 0.78);
    border: 1px solid rgba(145, 224, 255, 0.3);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 14px 36px rgba(0, 6, 16, 0.45);
    color: rgba(236, 248, 255, 0.95);
    z-index: 20;
    animation: slideIn 180ms ease-out;
  }

  @keyframes slideIn {
    from {
      opacity: 0;
      transform: translate(16px, -50%);
    }
    to {
      opacity: 1;
      transform: translate(0, -50%);
    }
  }

  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .category-badge {
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 3px 9px;
    border-radius: 999px;
    color: #9ff3ff;
    background: rgba(20, 128, 168, 0.32);
    border: 1px solid rgba(125, 232, 255, 0.38);
  }

  .badge-group {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .rarity-badge {
    font-size: 0.66rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 3px 9px;
    border-radius: 999px;
  }

  .rarity-rare {
    background: linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(245, 158, 11, 0.25));
    border: 1px solid rgba(251, 191, 36, 0.55);
    color: #fde68a;
  }

  .rarity-legendary {
    background: linear-gradient(135deg, rgba(245, 158, 11, 0.32), rgba(168, 85, 247, 0.32));
    border: 1px solid rgba(250, 204, 21, 0.72);
    color: #fef08a;
  }

  .close-btn {
    cursor: pointer;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 1px solid rgba(173, 226, 255, 0.28);
    background: rgba(14, 38, 58, 0.7);
    color: rgba(236, 248, 255, 0.92);
    font-size: 1.05rem;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 120ms ease, border-color 120ms ease;
  }

  .close-btn:hover {
    background: rgba(34, 80, 112, 0.9);
    border-color: rgba(175, 232, 255, 0.6);
  }

  .common-name {
    margin: 0;
    font-size: 1.2rem;
    font-weight: 650;
    letter-spacing: -0.01em;
    line-height: 1.2;
  }

  .scientific-name {
    margin: 2px 0 12px;
    font-size: 0.82rem;
    font-style: italic;
    color: rgba(186, 224, 245, 0.78);
  }

  .meta-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 10px;
  }

  .meta-pill {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 7px 10px;
    border-radius: 9px;
    background: rgba(12, 34, 52, 0.56);
    border: 1px solid rgba(155, 218, 250, 0.16);
  }

  .meta-label {
    font-size: 0.62rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.62;
  }

  .meta-value {
    font-size: 0.78rem;
    font-weight: 600;
  }

  .bio-banner {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 9px;
    background: rgba(20, 32, 46, 0.55);
    border: 1px solid rgba(160, 190, 210, 0.18);
    font-size: 0.75rem;
    line-height: 1.35;
    margin-bottom: 10px;
  }

  .bio-banner.bio-active {
    background: rgba(14, 58, 76, 0.62);
    border-color: rgba(68, 242, 255, 0.5);
    box-shadow: 0 0 18px rgba(40, 228, 255, 0.14);
  }

  .bio-dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-top: 4px;
    background: rgba(145, 168, 184, 0.6);
  }

  .bio-active .bio-dot {
    background: #42f5ff;
    box-shadow: 0 0 8px #42f5ff;
  }

  .summary {
    margin: 0 0 10px;
    font-size: 0.82rem;
    line-height: 1.48;
    color: rgba(226, 242, 252, 0.9);
  }

  .fun-fact {
    padding: 8px 10px;
    border-radius: 9px;
    background: rgba(10, 28, 44, 0.62);
    border-left: 2px solid rgba(125, 228, 255, 0.6);
  }

  .fact-label {
    display: block;
    font-size: 0.62rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #9ff3ff;
    margin-bottom: 3px;
  }

  .fun-fact p {
    margin: 0;
    font-size: 0.76rem;
    line-height: 1.4;
    color: rgba(214, 236, 250, 0.86);
  }
</style>
