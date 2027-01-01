import * as THREE from "three";
import { createRandom } from "@/engine/core/math";
import type { Surface } from "@/content/maps/riverDock";

/** Every texture is drawn here from noise and simple patterns, so there are no image files or licences. */
const N = 512;
type Sample = { shade: number; height: number; rough?: number; warm?: number };

/** Repeating noise built from several sizes of soft grid. */
function noiseField(seed: number, base: number, octaves: number) {
  const random = createRandom(seed);
  const out = new Float32Array(N * N);
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = base << o, weight = 0.5 ** o;
    total += weight;
    const grid = Float32Array.from({ length: cells * cells }, random);
    for (let y = 0; y < N; y++) {
      const v = (y / N) * cells, y0 = v | 0, ty = v - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % cells;
      for (let x = 0; x < N; x++) {
        const u = (x / N) * cells, x0 = u | 0, tx = u - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
        const a = grid[y0 * cells + x0]!, b = grid[y0 * cells + x1]!, c = grid[y1 * cells + x0]!, d = grid[y1 * cells + x1]!;
        out[y * N + x]! += weight * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

/** Metres covered by one repeat of each texture. */
export const TILE: Record<Surface, number> = { asphalt: 5, concrete: 4, brick: 2.08, sheet: 2, plank: 2.4, paint: 2, plaster: 4, wood: 1.4 };
const BUMP: Record<Surface, number> = { asphalt: 2.2, concrete: 1.6, brick: 4, sheet: 7, plank: 4, paint: 1, plaster: 1.4, wood: 3 };

export interface SurfaceMaps { map: THREE.DataTexture; normalMap: THREE.DataTexture }

export function createTextures(): Record<Surface, SurfaceMaps> {
  const cloud = noiseField(11, 4, 5), fine = noiseField(23, 64, 3), blotch = noiseField(37, 8, 4);
  const at = (f: Float32Array, x: number, y: number) => f[(y & (N - 1)) * N + (x & (N - 1))]!;
  const crack = (x: number, y: number) => Math.max(0, 1 - Math.abs(at(cloud, x, y) - 0.5) * 90);
  const tone = (n: number) => ((Math.sin(n * 127.1) * 43758.5) % 1 + 1) % 1;

  const paint: Record<Surface, (x: number, y: number) => Sample> = {
    asphalt: (x, y) => {
      const grit = at(fine, x, y), patch = at(cloud, x, y), c = crack(x, y) * (at(blotch, x + 90, y) > 0.62 ? 0.7 : 0);
      return { shade: 0.34 + grit * 0.28 + (patch - 0.5) * 0.35 - c * 0.2, height: grit * 0.6 - c };
    },
    concrete: (x, y) => {
      const seam = x % 256 < 3 || y % 256 < 3 ? 1 : 0;
      const tie = Math.hypot((x % 128) - 64, (y % 128) - 64) < 4 ? 1 : 0;
      const stain = Math.max(0, at(blotch, x, y >> 2) - 0.55);
      return { shade: 0.66 + (at(cloud, x, y) - 0.5) * 0.35 + (at(fine, x, y) - 0.5) * 0.12 - seam * 0.2 - tie * 0.25 - stain * 0.5, height: at(fine, x, y) * 0.3 - seam - tie };
    },
    brick: (x, y) => {
      const row = (y / 32) | 0, shift = row % 2 ? 32 : 0, bx = (x + shift) % 64, by = y % 32;
      const edge = Math.min(bx, 64 - bx, by, 32 - by), mortar = edge < 2 + at(fine, x, y) * 1.4;
      const id = row * 17 + (((x + shift) % N) >> 6);
      return mortar ? { shade: 0.62 + (at(fine, x, y) - 0.5) * 0.2, height: 0, warm: -0.5 }
        : { shade: 0.5 + tone(id) * 0.3 + (at(fine, x, y) - 0.5) * 0.22 + (at(cloud, x, y) - 0.5) * 0.25, height: 0.7 + at(fine, x, y) * 0.3 };
    },
    sheet: (x, y) => {
      const wave = Math.cos((x / 64) * Math.PI * 2), h = Math.max(-0.6, Math.min(0.6, wave * 1.3));
      const rust = Math.max(0, at(blotch, x, y >> 1) - 0.62) * 3;
      return { shade: 0.74 + h * 0.06 + (at(cloud, x, y) - 0.5) * 0.25 - rust * 0.4, height: h, warm: rust };
    },
    plank: (x, y) => {
      const px = x % 64, id = x >> 6, gap = px < 3 ? 1 : 0, cut = (y + tone(id) * N) % N < 3 ? 1 : 0;
      const grain = at(fine, x * 3, y >> 3);
      return { shade: 0.5 + tone(id) * 0.18 + (grain - 0.5) * 0.4 - Math.max(gap, cut) * 0.4, height: grain * 0.4 - Math.max(gap, cut) };
    },
    paint: (x, y) => {
      const chip = at(blotch, x, y) > 0.765 ? 0.7 : 0;
      return { shade: 0.78 + (at(cloud, x, y) - 0.5) * 0.25 + (at(fine, x, y) - 0.5) * 0.06 - chip * 0.35, height: -chip * 0.8, warm: chip * 0.7 };
    },
    plaster: (x, y) => {
      const c = crack(x + 40, y + 200) * 0.8, lost = at(blotch, x, y) > 0.75 ? 1 : 0;
      return { shade: 0.78 + (at(cloud, x, y) - 0.5) * 0.3 + (at(fine, x, y) - 0.5) * 0.08 - c * 0.16 - lost * 0.18, height: at(fine, x, y) * 0.2 - c - lost * 0.8 };
    },
    wood: (x, y) => {
      const py = y % 102, id = (y / 102) | 0, gap = py < 4 ? 1 : 0, grain = at(fine, x >> 3, y * 3);
      const knot = Math.hypot((x - tone(id) * 400 - 50) / 1.8, py - 50) < 7 ? 1 : 0;
      return { shade: 0.64 + tone(id + 3) * 0.16 + (grain - 0.5) * 0.35 - gap * 0.45 - knot * 0.2, height: grain * 0.4 - gap };
    },
  };

  const result = {} as Record<Surface, SurfaceMaps>;
  for (const kind of Object.keys(paint) as Surface[]) {
    const colour = new Uint8Array(N * N * 4), normal = new Uint8Array(N * N * 4), height = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const s = paint[kind](x, y), i = y * N + x, warm = s.warm ?? 0;
      height[i] = s.height;
      colour[i * 4] = Math.max(0, Math.min(255, 255 * s.shade * (1 + 0.1 * warm)));
      colour[i * 4 + 1] = Math.max(0, Math.min(255, 255 * s.shade * (1 - 0.16 * Math.max(0, warm))));
      colour[i * 4 + 2] = Math.max(0, Math.min(255, 255 * s.shade * (1 - 0.34 * Math.max(0, warm))));
      colour[i * 4 + 3] = 255;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (at(height, x - 1, y) - at(height, x + 1, y)) * BUMP[kind] * 0.5;
      const dy = (at(height, x, y - 1) - at(height, x, y + 1)) * BUMP[kind] * 0.5;
      const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
      normal[i] = (dx / l) * 127 + 128; normal[i + 1] = (dy / l) * 127 + 128; normal[i + 2] = (1 / l) * 127 + 128; normal[i + 3] = 255;
    }
    const wrap = (data: Uint8Array<ArrayBuffer>, srgb: boolean) => {
      const t = new THREE.DataTexture(data, N, N);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    };
    result[kind] = { map: wrap(colour, true), normalMap: wrap(normal, false) };
  }
  return result;
}

/** Painted lettering for walls, floors and containers. */
export function textTexture(text: string, color: string, background?: string) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 256;
  const g = c.getContext("2d")!;
  if (background) { g.fillStyle = background; g.fillRect(0, 0, 1024, 256); g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(14, 14, 996, 228); }
  g.fillStyle = color;
  g.font = "700 170px 'Saira Variable', 'Arial Narrow', sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 512, 138, 940);
  // Scuffs, so the lettering looks painted rather than printed
  g.globalCompositeOperation = "destination-out";
  const random = createRandom(text.length * 97);
  if (!background) for (let i = 0; i < 500; i++) { g.globalAlpha = random() * 0.5; g.fillRect(random() * 1024, random() * 256, random() * 26, random() * 3); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
