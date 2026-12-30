# Drop-In `.glb` Models

Deep Ocean Explorer supports optional local `.glb` overrides for fish, jellyfish, megafauna, rare creatures, reef/seabed props, and landmarks. All slots default to `url: null` so the app boots instantly with **zero 404 requests** and uses procedural geometry until you drop in files.

## 1. Orientation & Pivot Conventions
- **Forward Axis:** `+Z` (nose / snout / head points toward `+Z`, tail toward `-Z`).
- **Up Axis:** `+Y` (dorsal / top faces `+Y`).
- **Pivot (`pivot` in `assetManifest.ts`):**
  - `'center'`: Swimming creatures, jellyfish, drifting fauna (centered at origin).
  - `'bottom'`: Grounded props, corals, seagrass, kelp, vents, and landmarks (`minY = 0` anchored to seafloor).
- If a downloaded model faces another direction (e.g. `-Z` or `+X`), adjust `rotationOffset: [rx, ry, rz]` (Euler radians) in `src/engine/assetManifest.ts` rather than re-exporting.

## 2. Compressing Raw Models (Draco + WebP)
Run the included helper script to convert materials to PBR metal-rough and compress geometry + textures:

```bash
bun run optimize:model path/to/raw_model.glb public/models/humpback_whale.glb
```

This keeps `.glb` payloads small while using the **local** Draco decoders served from `public/draco/` (zero external CDN requests). If you upgrade Three.js later, re-sync the decoders with:

```bash
bun run sync:draco
```

## 3. Enabling a Model
1. Place the optimized `.glb` file in `public/models/<name>.glb`.
2. Open `src/engine/assetManifest.ts` and set `url: '/models/<name>.glb'` on the matching slot.
3. Tune `targetLength`, `pivot`, `rotationOffset`, and `offsetY` if needed.
   - In dev mode (`bun run dev`), the loader logs a compact one-line summary per `.glb` (id, triangle count, material count, animation clip names).
4. For hero/rare creatures with skeletal swim animations, set `preferSkinnedAnimation: true` (and optional `animationClip` / `animationSpeed`). If no animations exist in the `.glb`, the system automatically falls back to `InstancedMesh` + GPU vertex swim shader.
5. Record attribution in `public/models/LICENSES.md`.

## 4. Fallback Behavior
If a configured `.glb` is missing, corrupt, or times out, `AssetLoader` logs a single concise `console.warn` and seamlessly keeps the procedural geometry without blocking startup.
