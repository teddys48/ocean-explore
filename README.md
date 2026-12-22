# Deep Ocean Explorer

Eksplorasi bawah laut 3D interaktif di browser yang dibangun dengan **Three.js Core**, **Svelte 5** (Runes API), **TypeScript** (`strict: true`), dan **Vite** menggunakan **Bun**.

Jelajahi dunia bawah laut dari dataran terumbu karang yang terang (**Sunlight Zone**), menuruni tebing kontinen (**Twilight Zone**), hingga ke palung laut dalam (**Midnight Zone**) dengan kamera *free-fly* berbasis inersia dan hambatan air.

## Tech Stack

- **Runtime & Package Manager:** Bun
- **Framework UI:** Svelte 5 (Runes) + TypeScript
- **Bundler:** Vite
- **3D Engine:** Three.js Core (tanpa React/Threlte)

## Status Proyek

- **Phase 1 — Core World, Terrain & Free-Fly Camera (MVP):** Selesai
  - Simulasi atmosfer & zona kedalaman (`0–30m`, `30–80m`, `80m+`)
  - Medan dasar laut prosedural `400 × 400` dengan noise FBM deterministik
  - Sistem atmosfer dinamis (`FogExp2`, warna latar, `HemisphereLight`, `DirectionalLight`)
  - Partikel *marine snow* yang mengikuti kamera (`THREE.Points`)
  - Kontrol kamera *free-fly* dengan *pointer lock* + *click-and-drag fallback*
  - HUD Svelte 5 minimal (kedalaman, badge zona, FPS, draw calls, tombol *Reset Dive*)

Detail progres dan catatan arsitektur tersedia di [`PROJECT_STATUS.md`](./PROJECT_STATUS.md).

## Struktur Direktori

```text
src/
├── main.ts
├── app.css
├── App.svelte
├── engine/
│   ├── OceanEngine.ts       # Pemilik tunggal Scene, Renderer, Camera, RAF loop & dispose()
│   └── CameraController.ts  # Fisika kamera free-fly bawah laut
├── sim/                     # Logika TypeScript murni (tanpa Three.js/DOM)
│   ├── zones.ts             # Konstanta zona kedalaman & interpolasi atmosfer
│   └── terrainMath.ts       # Noise FBM 2D, ketinggian & kemiringan medan
├── world/
│   ├── TerrainSystem.ts     # Mesh dasar laut + vertex colors
│   ├── AtmosphereSystem.ts  # FogExp2 & pencahayaan berbasis kedalaman
│   └── MarineSnow.ts        # Partikel marine snow di sekitar kamera
├── state/
│   └── diveState.svelte.ts  # State HUD reaktif (primitif saja)
└── components/
    └── DiveHud.svelte       # Overlay HUD Svelte 5
```

## Menjalankan Secara Lokal

```bash
# Install dependensi
bun install

# Jalankan dev server
bun run dev

# Cek tipe TypeScript & Svelte
bun run check

# Build produksi
bun run build
```

## Kontrol

- **Klik canvas:** Aktifkan *Pointer Lock* untuk melihat sekeliling (`ESC` untuk melepas)
- **Klik & tahan (drag):** Fallback untuk memutar kamera tanpa *pointer lock*
- **W / A / S / D** (atau tombol panah): Bergerak relatif terhadap arah pandang
- **Space / E:** Naik
- **Shift / Q:** Turun
- **Reset Dive:** Kembali ke titik awal di *Sunlight Zone*
