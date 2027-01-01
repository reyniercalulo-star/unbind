import * as THREE from "three";
import type { Box, Vec3 } from "@/engine/core/math";

export interface Lamp { at: Vec3; color: readonly [number, number, number]; power: number; reach: number }

export const SUN_DIRECTION = new THREE.Vector3(0.52, 0.62, 0.42).normalize();
const SKY = [0.62, 0.78, 1.0] as const;
const GROUND = [0.34, 0.31, 0.27] as const;

/** True when the ray meets a box within range, or starts inside one. */
function blocked(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, range: number, boxes: readonly Box[]) {
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  for (const b of boxes) {
    const x1 = (b.min.x - ox) * ix, x2 = (b.max.x - ox) * ix, y1 = (b.min.y - oy) * iy, y2 = (b.max.y - oy) * iy;
    const z1 = (b.min.z - oz) * iz, z2 = (b.max.z - oz) * iz;
    const near = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2), 0);
    if (near <= Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2), range)) return true;
  }
  return false;
}

const RAYS = 40;
const rays = Array.from({ length: RAYS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / RAYS, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r] as const;
});

/** Sky, bounce and lamp light arriving at a point facing a direction. Worked out once, at load. */
export function lightAt(p: Vec3, n: Vec3, boxes: readonly Box[], lamps: readonly Lamp[], out: [number, number, number]) {
  const RANGE = 14;
  const near = boxes.filter((b) => b.max.x > p.x - RANGE && b.min.x < p.x + RANGE && b.max.z > p.z - RANGE && b.min.z < p.z + RANGE);
  const ox = p.x + n.x * 0.04, oy = p.y + n.y * 0.04, oz = p.z + n.z * 0.04;
  let total = 0;
  out[0] = out[1] = out[2] = 0;
  for (const [x, y, z] of rays) {
    const w = x * n.x + y * n.y + z * n.z;
    if (w <= 0) continue;
    total += w;
    const shut = blocked(ox, oy, oz, x, y, z, y < 0 ? 2.5 : RANGE, near);
    const c = y < 0 ? GROUND : SKY, k = shut ? 0.17 : y < 0 ? 0.7 : 1;
    for (let i = 0; i < 3; i++) out[i]! += w * k * (shut ? 0.8 : c[i]!);
  }
  for (let i = 0; i < 3; i++) out[i]! *= 1.6 / total;
  for (const l of lamps) {
    const x = l.at.x - ox, y = l.at.y - oy, z = l.at.z - oz, d = Math.hypot(x, y, z);
    const facing = (x * n.x + y * n.y + z * n.z) / d;
    if (d > l.reach || facing <= 0 || blocked(ox, oy, oz, x / d, y / d, z / d, d - 0.05, near)) continue;
    const k = (l.power * 2.1 * facing * (1 - d / l.reach) ** 2) / (0.6 + d * d * 0.18);
    for (let i = 0; i < 3; i++) out[i]! += l.color[i]! * k;
  }
  return out;
}

/** Writes light into every vertex, reusing results where vertices share a place and direction. */
export function bake(geometry: THREE.BufferGeometry, boxes: readonly Box[], lamps: readonly Lamp[]) {
  const pos = geometry.getAttribute("position"), nor = geometry.getAttribute("normal");
  const light = new Float32Array(pos.count * 3);
  const known = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const p = { x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) }, n = { x: nor.getX(i), y: nor.getY(i), z: nor.getZ(i) };
    const key = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)},${n.x.toFixed(1)},${n.y.toFixed(1)},${n.z.toFixed(1)}`;
    let c = known.get(key);
    if (!c) known.set(key, (c = lightAt(p, n, boxes, lamps, [0, 0, 0])));
    light.set(c, i * 3);
  }
  geometry.setAttribute("bake", new THREE.BufferAttribute(light, 3));
}

/** Adds baked light to a standard material, from vertices or from one shared colour. */
export function useBakedLight(material: THREE.MeshStandardMaterial, shared?: { value: THREE.Color }) {
  material.onBeforeCompile = (s) => {
    if (shared) s.uniforms.uBake = shared;
    else s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 bake; varying vec3 vBake;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBake = bake;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${shared ? "uniform vec3 uBake;" : "varying vec3 vBake;"}`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>\nirradiance += ${shared ? "uBake" : "vBake"} * PI;`);
  };
  material.customProgramCacheKey = () => (shared ? "baked-shared" : "baked-vertex");
  return material;
}
