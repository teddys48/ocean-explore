# AGENTS.md — Deep Ocean Explorer

## 1. Project Overview
**Deep Ocean Explorer** is an interactive 3D browser-based underwater exploration experience built with **Three.js Core** and **Svelte 5**. Users dive seamlessly from bright shallow coral reefs (`Sunlight Zone`), down steep trench walls (`Twilight Zone`), into a bioluminescent abyss (`Midnight Zone`) using a physics-damped free-fly underwater camera.

## 2. Tech Stack & Tooling
- **Runtime & Package Manager:** Bun (`bun install`, `bun run dev`, `bun run build`, `bun run check`)
- **Framework:** Svelte 5 (Runes API) + TypeScript (`strict: true`)
- **Bundler:** Vite
- **3D Engine:** Three.js (Core — do NOT introduce React, Threlte, or heavy wrapper abstractions)
- **Audio:** Native Web Audio API (procedural underwater ambience, bubbles, sonar — no heavy audio frameworks)

## 3. Directory Structure
Keep rendering, simulation, shaders, and UI strictly separated:

```text
src/
├── main.ts
├── App.svelte
├── engine/                 # Three.js lifecycle, renderer, camera, post-processing, audio
│   ├── OceanEngine.ts      # Single owner of Scene, Renderer, Camera, RAF loop & dispose()
│   ├── CameraController.ts # Free-fly underwater physics (inertia, drag, clamping)
│   ├── PostProcessing.ts   # EffectComposer + selective UnrealBloom
│   └── AudioEngine.ts      # Procedural Web Audio API soundscape
├── sim/                    # Pure TypeScript logic (NO Three.js Mesh/DOM dependencies)
│   ├── zones.ts            # Depth zone constants, color/fog interpolation math
│   ├── terrainMath.ts      # Deterministic 2D noise & height/slope sampling
│   └── boids.ts            # Lightweight schooling/flocking simulation
├── world/                  # Static & environmental 3D systems
│   ├── TerrainSystem.ts
│   ├── AtmosphereSystem.ts # Depth-driven FogExp2 & lighting
│   ├── MarineSnow.ts       # Camera-wrapped GPU/Points particles
│   ├── WaterSurface.ts     # Underside water plane + god rays
│   ├── ReefSystem.ts       # Instanced corals, rocks, seagrass
│   └── HydrothermalVents.ts
├── entities/               # Dynamic marine life & inspectable targets
│   ├── FishSystem.ts       # InstancedMesh + vertex swim shader driven by sim/boids
│   ├── JellyfishSystem.ts  # Procedural/GLB jellyfish + pulsing bioluminescent shader
│   └── InspectRegistry.ts  # Raycastable entity metadata for HUD inspection
├── shaders/                # Modular GLSL chunks / ShaderMaterial factories
│   ├── caustics.glsl.ts
│   ├── sway.glsl.ts
│   ├── fishSwim.glsl.ts
│   └── jellyfish.glsl.ts
├── state/                  # Thin reactive bridge for Svelte 5 UI
│   └── diveState.svelte.ts
└── components/             # Svelte 5 HUD & overlays (pure UI, zero 3D math)
    ├── DiveHud.svelte
    ├── InspectCard.svelte
    ├── ControlsHint.svelte
    ├── SettingsPanel.svelte
    └── LoadingOverlay.svelte
```

## 4. Coordinate System & Depth Zones
- **Water Surface:** `Y = 0`
- **Depth Calculation:** `depthMeters = Math.max(0, -camera.position.y)`
- **Zones (`src/sim/zones.ts`):**
  - **Sunlight Zone:** `0m` to `30m` (`Y: 0` to `-30`) — cyan-blue fog, strong directional sunlight, caustics, god rays, dense coral reef.
  - **Twilight Zone:** `30m` to `80m` (`Y: -30` to `-80`) — deep navy fog, steep terrain drop-off, dimming sunlight, early bioluminescent jellyfish.
  - **Midnight Zone:** `80m+` (`Y < -80`) — near-pitch black, dive flashlight required, strong selective bloom on bioluminescence, hydrothermal vents.

## 5. Non-Negotiable Engineering Rules

### A. Svelte & Three.js Boundary
- **NEVER** store Three.js objects (`Scene`, `Camera`, `Mesh`, `Vector3`, `InstancedMesh`, `WebGLRenderer`) inside Svelte `$state()` or reactive proxies.
- Mount `OceanEngine` inside a single `<canvas>` wrapper (`App.svelte`) and pass a lightweight callback or push throttled state snapshots (~10–15 Hz) into `diveState.svelte.ts` for HUD updates (depth, zone, flashlight state, FPS, inspected entity).

### B. Render Loop & Zero-Allocation Policy
- Maintain **one** `requestAnimationFrame` loop inside `OceanEngine.ts`.
- Always clamp frame delta: `const dt = Math.min(clock.getDelta(), 0.05);` to prevent physics/boids explosions on tab switch.
- Pause or skip simulation updates when `document.hidden === true`.
- **Zero per-frame GC allocations** inside `update(dt)`: pre-allocate reusable scratch objects (`_vec3A`, `_mat4`, `_quat`, `_dummy`) at module or class scope.

### C. Performance & Rendering Discipline
- **Draw Call Budget:** Keep total draw calls `< 100` on High preset (`< 60` on Low).
- **Mandatory Instancing:** Corals, rocks, seagrass, and schooling fish MUST use `THREE.InstancedMesh` (or merged geometries). Never spawn hundreds of individual `THREE.Mesh` objects.
- **GPU-First Animation:** Fish tail wiggle, seagrass/coral sway, caustics projection, and jellyfish bell pulsing MUST run in vertex/fragment shaders driven by `uTime` and per-instance attributes—never update vertices on the CPU per frame.
- **Pixel Ratio Cap:** Cap renderer pixel ratio to `Math.min(window.devicePixelRatio, qualityPreset.maxDpr)` (max `2` on High, `1.5` Medium, `1` Low).

### D. Procedural-First & Asset Hygiene
- Every world feature and creature must render cleanly with **procedural geometry/shaders by default** (no broken external CDN URLs or missing files).
- If `.glb` models are added later, require Draco/Meshopt compression and retain procedural fallback paths.

### E. Memory & Cleanup Discipline
- Every module that creates `BufferGeometry`, `Material`, `Texture`, `RenderTarget`, `AudioContext`, or DOM event listeners MUST expose a `dispose()` method called cleanly from `OceanEngine.dispose()` on unmount/HMR.
- Avoid `any` types and silent catch blocks.

## 6. Agent Execution Protocol
1. **Read First:** Always read `PROJECT_STATUS.md` before modifying code to understand the active phase and completed modules.
2. **Phase Scope:** Implement ONLY the requested phase/tasks. Do not jump ahead into later phases or add unrequested libraries.
3. **Verification Gate:** Before reporting a task complete, run:
   - `bun run check` (Svelte/TypeScript type check — must pass with 0 errors)
   - `bun run build` (Vite production build — must succeed cleanly)
4. **Update Status:** Update `PROJECT_STATUS.md` with completed items, key architectural notes, and any known issues before ending the session.
