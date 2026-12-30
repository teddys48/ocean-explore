#!/usr/bin/env bun
/**
 * Compresses a raw .glb / .gltf model into a web-ready Draco + WebP .glb using
 * @gltf-transform/cli (invoked on demand via `bunx` so the main project has zero extra deps).
 *
 * Usage:
 *   bun run optimize:model <input.glb> [output.glb]
 *   bun run optimize:model raw/whale.glb public/models/humpback_whale.glb
 */
import { existsSync, mkdirSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { rmSync } from 'node:fs';

const args = process.argv.slice(2);
if (args.length < 1 || args[0] === '--help' || args[0] === '-h') {
  console.log('Usage: bun run optimize:model <input.glb> [output.glb]');
  console.log('Example: bun run optimize:model ~/Downloads/whale.glb public/models/humpback_whale.glb');
  process.exit(args.length < 1 ? 1 : 0);
}

const inputPath = resolve(args[0]);
if (!existsSync(inputPath)) {
  console.error(`Input file not found: ${inputPath}`);
  process.exit(1);
}

const ext = extname(inputPath);
const stem = basename(inputPath, ext);
const defaultOut = resolve('public/models', `${stem}.glb`);
const outputPath = args[1] ? resolve(args[1]) : defaultOut;
mkdirSync(dirname(outputPath), { recursive: true });

const tempMetalRough = join(tmpdir(), `oe-metalrough-${Date.now()}-${stem}.glb`);

async function runStep(label: string, cmd: string[]): Promise<void> {
  console.log(`[optimize:model] ${label}...`);
  const proc = Bun.spawn(cmd, { stdout: 'inherit', stderr: 'inherit' });
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    throw new Error(`${label} failed with exit code ${exitCode}`);
  }
}

try {
  await runStep('Converting materials to PBR metal-rough', [
    'bunx',
    '--yes',
    '@gltf-transform/cli',
    'metalrough',
    inputPath,
    tempMetalRough,
  ]);

  await runStep('Optimizing geometry (Draco) & textures (WebP)', [
    'bunx',
    '--yes',
    '@gltf-transform/cli',
    'optimize',
    tempMetalRough,
    outputPath,
    '--compress',
    'draco',
    '--texture-compress',
    'webp',
  ]);

  console.log(`[optimize:model] Done -> ${outputPath}`);
  console.log('[optimize:model] Add an entry or set `url` in src/engine/assetManifest.ts and log attribution in public/models/LICENSES.md.');
} finally {
  if (existsSync(tempMetalRough)) {
    rmSync(tempMetalRough, { force: true });
  }
}
