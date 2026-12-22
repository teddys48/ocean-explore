<script lang="ts">
  import { SPECIES_CATALOG, type SpeciesInfo } from '../entities/InspectRegistry';
  import { diveState, resetDiscoveries } from '../state/diveState.svelte';

  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();
  let confirmReset = $state(false);

  const allEntries = Object.values(SPECIES_CATALOG);
  const totalCount = allEntries.length;

  const rareEntries = allEntries.filter((e) => e.rarity === 'Rare' || e.rarity === 'Legendary');

  const GROUPS: Array<{ label: string; match: (zone: string) => boolean }> = [
    { label: 'Sunlight Zone', match: (z) => z.includes('Sunlight') || z.includes('Coral') || z.includes('Kelp') },
    { label: 'Twilight Zone', match: (z) => z.includes('Twilight') },
    { label: 'Midnight Zone', match: (z) => z.includes('Midnight') },
    { label: 'Abyssal / Hadal', match: (z) => z.includes('Abyssal') },
  ];

  const groupedEntries = $derived.by(() => {
    const used = new Set<string>(rareEntries.map((e) => e.id));
    return GROUPS.map((group) => {
      const items: SpeciesInfo[] = [];
      for (const entry of allEntries) {
        if (!used.has(entry.id) && group.match(entry.zone)) {
          items.push(entry);
          used.add(entry.id);
        }
      }
      return { label: group.label, items };
    }).filter((g) => g.items.length > 0);
  });

  function handleKeydown(e: KeyboardEvent): void {
    if (open && e.code === 'Escape') {
      onClose();
    }
  }

  function handleReset(): void {
    if (!confirmReset) {
      confirmReset = true;
      return;
    }
    resetDiscoveries();
    confirmReset = false;
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div
    class="guide-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="Marine Field Guide"
    tabindex="-1"
    onclick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
    onkeydown={(e) => {
      if (e.key === 'Escape') onClose();
    }}
  >
    <div class="guide-panel">
      <header class="guide-header">
        <div>
          <h2>Marine Field Guide</h2>
          <p class="guide-sub">
            Discovered: <strong>{diveState.discoveredIds.length}</strong> / {totalCount} species &amp; POIs
          </p>
        </div>
        <button class="close-btn" type="button" onclick={onClose} aria-label="Close Field Guide">×</button>
      </header>

      <div class="guide-body">
        {#if rareEntries.length > 0}
          <section class="zone-section rare-section">
            <h3>★ Rare &amp; Legendary Encounters</h3>
            <div class="entry-grid">
              {#each rareEntries as entry (entry.id)}
                <article class={['entry-card', !diveState.discoveredIds.includes(entry.id) && 'entry-locked']}>
                  {#if diveState.discoveredIds.includes(entry.id)}
                    <div class="entry-top">
                      <span class="entry-name">{entry.commonName}</span>
                      <span class="entry-cat">{entry.rarity}</span>
                    </div>
                    <div class="entry-sci">{entry.scientificName} · {entry.depthRange}</div>
                    <p class="entry-summary">{entry.summary}</p>
                    <p class="entry-fact">{entry.funFact}</p>
                  {:else}
                    <div class="entry-top">
                      <span class="entry-name">???</span>
                      <span class="entry-cat">{entry.rarity}</span>
                    </div>
                    <p class="entry-summary">Rumored in {entry.zone} ({entry.depthRange}). Watch for a golden sonar signal.</p>
                  {/if}
                </article>
              {/each}
            </div>
          </section>
        {/if}

        {#each groupedEntries as group (group.label)}
          <section class="zone-section">
            <h3>{group.label}</h3>
            <div class="entry-grid">
              {#each group.items as entry (entry.id)}
                <article class={['entry-card', !diveState.discoveredIds.includes(entry.id) && 'entry-locked']}>
                  {#if diveState.discoveredIds.includes(entry.id)}
                    <div class="entry-top">
                      <span class="entry-name">{entry.commonName}</span>
                      <span class="entry-cat">{entry.category}</span>
                    </div>
                    <div class="entry-sci">{entry.scientificName} · {entry.depthRange}</div>
                    <p class="entry-summary">{entry.summary}</p>
                    <p class="entry-bio"><strong>Bioluminescence:</strong> {entry.bioluminescence}</p>
                    <p class="entry-fact">{entry.funFact}</p>
                  {:else}
                    <div class="entry-top">
                      <span class="entry-name">???</span>
                      <span class="entry-cat">{entry.category}</span>
                    </div>
                    <div class="entry-sci">Undiscovered {entry.category} in {group.label}</div>
                    <p class="entry-locked-hint">Explore this depth zone and click to inspect.</p>
                  {/if}
                </article>
              {/each}
            </div>
          </section>
        {/each}
      </div>

      <footer class="guide-footer">
        <span class="footer-hint">Press <kbd>J</kbd> or <kbd>Esc</kbd> to close</span>
        <button class={['reset-btn', confirmReset && 'reset-confirm']} type="button" onclick={handleReset}>
          {confirmReset ? 'Confirm Reset Log?' : 'Reset Discovery Log'}
        </button>
      </footer>
    </div>
  </div>
{/if}

<style>
  .guide-backdrop {
    pointer-events: auto;
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(3, 10, 18, 0.72);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    padding: 20px;
  }

  .guide-panel {
    width: min(860px, 100%);
    max-height: 84vh;
    display: flex;
    flex-direction: column;
    border-radius: 16px;
    background: rgba(8, 22, 36, 0.88);
    border: 1px solid rgba(130, 210, 255, 0.25);
    color: #e6f4ff;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    overflow: hidden;
  }

  .guide-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid rgba(130, 210, 255, 0.16);
  }

  .guide-header h2 {
    margin: 0;
    font-size: 1.15rem;
    letter-spacing: 0.02em;
  }

  .guide-sub {
    margin: 4px 0 0;
    font-size: 0.8rem;
    color: rgba(190, 228, 250, 0.78);
  }

  .close-btn {
    cursor: pointer;
    border: none;
    background: rgba(140, 210, 255, 0.12);
    color: #e6f4ff;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    font-size: 1.2rem;
    line-height: 1;
  }

  .guide-body {
    overflow-y: auto;
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .zone-section h3 {
    margin: 0 0 10px;
    font-size: 0.82rem;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: #7ee2ff;
  }

  .entry-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 10px;
  }

  .entry-card {
    padding: 12px;
    border-radius: 10px;
    background: rgba(16, 40, 62, 0.56);
    border: 1px solid rgba(130, 210, 255, 0.2);
  }

  .entry-locked {
    opacity: 0.62;
    border-style: dashed;
  }

  .entry-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .entry-name {
    font-weight: 600;
    font-size: 0.9rem;
  }

  .entry-cat {
    font-size: 0.66rem;
    padding: 2px 6px;
    border-radius: 999px;
    background: rgba(126, 226, 255, 0.16);
    color: #9ce8ff;
  }

  .entry-sci {
    font-size: 0.72rem;
    font-style: italic;
    color: rgba(190, 225, 245, 0.72);
    margin: 3px 0 6px;
  }

  .entry-summary,
  .entry-bio,
  .entry-fact,
  .entry-locked-hint {
    margin: 4px 0 0;
    font-size: 0.74rem;
    line-height: 1.38;
    color: rgba(226, 242, 252, 0.88);
  }

  .entry-fact {
    color: rgba(140, 232, 255, 0.82);
  }

  .guide-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 20px;
    border-top: 1px solid rgba(130, 210, 255, 0.16);
    font-size: 0.75rem;
    color: rgba(190, 225, 245, 0.74);
  }

  .reset-btn {
    cursor: pointer;
    padding: 5px 10px;
    border-radius: 6px;
    border: 1px solid rgba(255, 140, 140, 0.32);
    background: rgba(255, 90, 90, 0.12);
    color: #ffb4b4;
    font-size: 0.72rem;
  }

  .reset-confirm {
    background: rgba(255, 90, 90, 0.28);
    border-color: rgba(255, 140, 140, 0.7);
    color: #fff;
  }
</style>
