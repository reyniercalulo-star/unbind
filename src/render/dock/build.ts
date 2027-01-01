import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { dockPieces, riverDock, type Surface } from "@/content/maps/riverDock";
import { createRandom } from "@/engine/core/math";
import { bake, useBakedLight, type Lamp } from "./bake";
import { createTextures, textTexture, TILE } from "./textures";

type Triple = readonly [number, number, number];
const STEEL = "#5f6b73", DARK = "#33393e", GREEN = "#4d7a63", MUSTARD = "#d49a2c", RED = "#a83a30", PALE = "#d5d6cf";

const WARM = [1, 0.72, 0.42] as const, COOL = [0.75, 0.9, 1] as const;
const lamps: Lamp[] = [
  { at: { x: -18.4, y: 3.9, z: 14 }, color: WARM, power: 2.6, reach: 10 },
  { at: { x: -17.5, y: 3.9, z: 6.6 }, color: WARM, power: 2.4, reach: 10 },
  { at: { x: -13.4, y: 3.7, z: 3.9 }, color: WARM, power: 2.6, reach: 9 },
  { at: { x: -20.3, y: 3.7, z: -4.5 }, color: WARM, power: 2.2, reach: 9 },
  { at: { x: -9.8, y: 3.7, z: -3 }, color: WARM, power: 2.2, reach: 8 },
  { at: { x: 6.4, y: 2.7, z: -15.9 }, color: COOL, power: 2, reach: 9 },
  { at: { x: 11, y: 2.7, z: -15.9 }, color: COOL, power: 2, reach: 9 },
  { at: { x: 3.7, y: 2.4, z: 1.7 }, color: WARM, power: 0.8, reach: 4 },
];

class Batches {
  private parts = new Map<Surface, THREE.BufferGeometry[]>();
  glow: THREE.BufferGeometry[] = [];
  private tint = new THREE.Color();
  private random = createRandom(5);

  /** Colours, scales and stores one shape. Texture coordinates are laid out in metres. */
  put(surface: Surface, g: THREE.BufferGeometry, tint: string, boxUv = true) {
    const geometry = g.index ? g.toNonIndexed() : g;
    const pos = geometry.getAttribute("position"), nor = geometry.getAttribute("normal"), uv = geometry.getAttribute("uv");
    const colors = new Float32Array(pos.count * 3), scale = 1 / TILE[surface];
    const c = this.tint.set(tint), vary = 0.96 + this.random() * 0.08;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (boxUv) {
        const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
        if (ny > nx && ny > nz) uv.setXY(i, x * scale, z * scale);
        else if (nx > nz) uv.setXY(i, z * scale, y * scale);
        else uv.setXY(i, x * scale, y * scale);
      }
      // Splash-back dirt near the ground and broad colour variation hide the repeat.
      const dirt = Math.abs(nor.getY(i)) < 0.5 ? 0.78 + 0.22 * Math.min(1, Math.max(0, y) / 1.1) : 1;
      const broad = 1 + 0.07 * Math.sin(x * 0.43 + z * 0.31) + 0.05 * Math.sin(x * 0.17 - z * 0.71 + y);
      const k = vary * dirt * broad;
      colors.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const list = this.parts.get(surface) ?? [];
    list.push(geometry);
    this.parts.set(surface, list);
  }

  box(surface: Surface, center: Triple, size: Triple, tint: string, rotation: Triple = [0, 0, 0], detail = 0.8) {
    const seg = (n: number) => (detail ? Math.min(60, Math.max(1, Math.round(n / detail))) : 1);
    const g = new THREE.BoxGeometry(size[0], size[1], size[2], seg(size[0]), seg(size[1]), seg(size[2]));
    g.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...center);
    this.put(surface, g, tint);
  }

  /** A round bar between two points: pipes, rails, cables and drums. */
  bar(surface: Surface, a: Triple, b: Triple, radius: number, tint: string, sides = 8, rings = 1) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from);
    const g = new THREE.CylinderGeometry(radius, radius, d.length(), sides, rings);
    const uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * radius * 6.28) / TILE[surface], (uv.getY(i) * d.length()) / TILE[surface]);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    this.put(surface, g, tint, false);
  }

  light(center: Triple, size: Triple, color: readonly number[], power = 1) {
    const g = new THREE.BoxGeometry(...size).toNonIndexed().translate(...center);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.getAttribute("position").count }, () => color.map((c) => c * power)).flat()), 3));
    this.glow.push(g);
  }

  finish() {
    return [...this.parts].map(([surface, list]) => ({ surface, geometry: mergeGeometries(list)! }));
  }
}

function drawPieces(b: Batches) {
  for (const { box: { min, max }, surface, tint, look } of dockPieces) {
    if (look === "hidden") continue;
    const s: Triple = [max.x - min.x, max.y - min.y, max.z - min.z];
    const c: Triple = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2];
    if (look === "box") { b.box(surface, c, s, tint); continue; }
    const inset = look === "crate" ? 0.05 : 0.07;
    b.box(surface, c, [s[0] - inset * 2, s[1] - inset, s[2] - inset * 2], tint, [0, 0, 0], 0.6);
    const t = look === "crate" ? 0.12 : 0.14, frame: Surface = look === "crate" ? "wood" : "paint";
    const edge = "#" + new THREE.Color(tint).multiplyScalar(look === "crate" ? 0.8 : 0.72).getHexString();
    for (const x of [min.x + t / 2, max.x - t / 2]) for (const z of [min.z + t / 2, max.z - t / 2]) b.box(frame, [x, c[1], z], [t, s[1], t], edge);
    for (const y of [min.y + t / 2, max.y - t / 2]) {
      for (const z of [min.z + t / 2, max.z - t / 2]) b.box(frame, [c[0], y, z], [s[0] - t * 2, t, t], edge);
      for (const x of [min.x + t / 2, max.x - t / 2]) b.box(frame, [x, y, c[2]], [t, t, s[2] - t * 2], edge);
    }
    if (look === "crate") {
      const len = Math.hypot(s[0], s[1]) - 0.3, a = Math.atan2(s[1], s[0]);
      for (const z of [min.z + 0.045, max.z - 0.045]) b.box("wood", [c[0], c[1], z], [len, 0.11, 0.05], edge, [0, 0, a]);
      const len2 = Math.hypot(s[2], s[1]) - 0.3, a2 = Math.atan2(s[1], s[2]);
      for (const x of [min.x + 0.045, max.x - 0.045]) b.box("wood", [x, c[1], c[2]], [0.05, 0.11, len2], edge, [-a2, 0, 0]);
    } else {
      for (const end of [min.x, max.x]) {
        const out = end === min.x ? -1 : 1;
        b.box("paint", [end + out * -0.04, c[1], c[2]], [0.06, s[1] - 0.3, s[2] - 0.3], tint);
        b.box("paint", [end, c[1], c[2]], [0.03, s[1] - 0.3, 0.03], DARK);
        for (const z of [-0.75, -0.35, 0.35, 0.75]) {
          b.bar("paint", [end + out * 0.02, min.y + 0.1, c[2] + z], [end + out * 0.02, max.y - 0.1, c[2] + z], 0.022, PALE, 6);
          b.box("paint", [end + out * 0.03, min.y + 1.1, c[2] + z + 0.09], [0.04, 0.05, 0.22], STEEL);
        }
      }
    }
  }
}

function drawBoilerHouse(b: Batches) {
  b.box("concrete", [-15, 0.01, 5], [14, 0.02, 21.9], "#a9a79c");
  // Main boiler: a riveted drum with a firebox door, gauges and a flue through the roof
  b.bar("paint", [-17.8, 0.25, -1.6], [-17.8, 4, -1.6], 1.42, GREEN, 28, 5);
  b.bar("concrete", [-17.8, 0, -1.6], [-17.8, 0.25, -1.6], 1.6, "#b9b6aa", 28);
  for (const y of [0.55, 1.5, 2.5, 3.5]) {
    b.bar("paint", [-17.8, y, -1.6], [-17.8, y + 0.1, -1.6], 1.47, "#3e6351", 28);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; b.box("paint", [-17.8 + Math.cos(a) * 1.48, y + 0.05, -1.6 + Math.sin(a) * 1.48], [0.05, 0.05, 0.05], STEEL, [0, -a, 0], 0); }
  }
  b.bar("paint", [-17.8, 4, -1.6], [-17.8, 5.2, -1.6], 0.45, STEEL, 16);
  b.bar("paint", [-17.8, 1, -0.24], [-17.8, 1, -0.1], 0.42, DARK, 20);
  b.light([-17.8, 0.98, -0.085], [0.42, 0.1, 0.02], [1, 0.38, 0.08], 4);
  for (const x of [-18.25, -17.35]) b.bar("paint", [x, 2, -0.3], [x, 2, -0.12], 0.13, PALE, 14);
  // Condenser tank beside the corridor
  b.bar("paint", [-20.8, 1.25, 7.5], [-20.8, 1.25, 13], 0.88, "#6a7f86", 24, 6);
  for (const z of [7.9, 9.5, 11.1, 12.6]) b.bar("paint", [-20.8, 1.25, z], [-20.8, 1.25, z + 0.12], 0.93, STEEL, 24);
  for (const z of [8.6, 11.9]) b.box("concrete", [-20.8, 0.22, z], [1.7, 0.45, 0.5], "#b9b6aa");
  b.bar("paint", [-20.8, 2.1, 10.3], [-20.8, 4.6, 10.3], 0.14, RED, 12, 3);
  // Feed pump: motor, housing, flywheel
  b.box("concrete", [-13.6, 0.12, 2.1], [2, 0.24, 1], "#b9b6aa");
  b.bar("paint", [-14.4, 0.62, 2.1], [-13.4, 0.62, 2.1], 0.36, GREEN, 18, 2);
  b.bar("paint", [-13.4, 0.66, 2.1], [-13, 0.66, 2.1], 0.44, RED, 18);
  b.box("paint", [-12.85, 0.5, 2.1], [0.35, 0.6, 0.6], STEEL);
  b.bar("paint", [-13.2, 1, 2.1], [-13.2, 1.1, 2.1], 0.16, DARK, 12);
  // Overhead and wall pipes, with flanges and brackets
  const run = (pts: Triple[], r: number, tint: string) => pts.slice(1).forEach((p, i) => {
    b.bar("paint", pts[i]!, p, r, tint, 12, 4);
    const g = new THREE.SphereGeometry(r * 1.25, 10, 8).translate(...p);
    b.put("paint", g, tint);
  });
  run([[-21.6, 4.3, 15.8], [-21.6, 4.3, -5.6], [-12.8, 4.3, -5.6]], 0.16, RED);
  run([[-21.6, 3.8, 15.8], [-21.6, 3.8, -5.6]], 0.1, PALE);
  run([[-15.7, 4.4, 15.6], [-15.7, 4.4, 4.6], [-8.5, 4.4, 4.6]], 0.12, GREEN);
  run([[-13.2, 1.1, 2.1], [-13.2, 4.4, 2.1], [-13.2, 4.4, 4.6]], 0.1, GREEN);
  for (const [i, x] of [-12, -11.7, -11.4, -11.1].entries()) b.bar("paint", [x, 0, -5.8], [x, 5, -5.8], 0.09, [RED, PALE, GREEN, MUSTARD][i]!, 10, 4);
  for (const z of [13, 9, 5, 1, -3]) b.box("paint", [-21.8, 4.05, z], [0.4, 0.06, 0.12], DARK);
  // Roof trusses, lamps and skylight frame
  for (const z of [14.5, 11, 7.5, 3.6, -4.5]) b.box("paint", [-15, 4.88, z], [13.9, 0.18, 0.14], STEEL);
  for (const x of [-15.2, -14.2, -13.2]) b.box("paint", [x, 5.2, -0.5], [0.07, 0.12, 5], DARK);
  for (const l of lamps.slice(0, 5)) {
    b.bar("paint", [l.at.x, l.at.y + 0.1, l.at.z], [l.at.x, 5, l.at.z], 0.02, DARK, 6);
    b.bar("paint", [l.at.x, l.at.y + 0.04, l.at.z], [l.at.x, l.at.y + 0.18, l.at.z], 0.24, DARK, 16);
    b.light([l.at.x, l.at.y + 0.02, l.at.z], [0.22, 0.04, 0.22], WARM, 5);
  }
  // Switch cabinet, door frames, drain
  b.box("paint", [-21.75, 1.3, 3.5], [0.45, 1.9, 1.1], "#7d8a8f");
  for (const z of [3.2, 3.8]) b.light([-21.51, 1.9, z], [0.02, 0.05, 0.05], [0.2, 1, 0.45], 3);
  for (const [x, w] of [[-19.25, 0.1], [-17.55, 0.1]] as const) b.box("paint", [x, 1.2, 16.2], [w, 2.4, 0.5], MUSTARD);
  b.box("paint", [-18.4, 2.45, 16.2], [1.8, 0.1, 0.5], MUSTARD);
  for (const z of [-2.95, -1.05]) b.box("paint", [-7.8, 1.2, z], [0.5, 2.4, 0.1], MUSTARD);
  b.box("paint", [-7.8, 2.45, -2], [0.5, 0.1, 2], MUSTARD);
  b.box("paint", [-17.4, 0.03, 10.5], [0.3, 0.02, 10], DARK);
}

function drawYard(b: Batches) {
  // Tower crane on the platform: lattice mast, cab, jib and hook
  const [cx, cz] = [-5.9, -18.3];
  for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) b.bar("paint", [cx + dx, 3.2, cz + dz], [cx + dx, 12, cz + dz], 0.07, MUSTARD, 6, 6);
  for (let y = 3.2; y < 11.5; y += 1.1) {
    const flip = Math.round(y / 1.1) % 2 ? 1 : -1;
    for (const d of [-0.5, 0.5]) {
      b.bar("paint", [cx - 0.5 * flip, y, cz + d], [cx + 0.5 * flip, y + 1.1, cz + d], 0.035, MUSTARD, 5);
      b.bar("paint", [cx + d, y, cz - 0.5 * flip], [cx + d, y + 1.1, cz + 0.5 * flip], 0.035, MUSTARD, 5);
    }
  }
  b.box("paint", [cx + 0.9, 11.2, cz + 0.2], [1.2, 1.5, 1.3], PALE);
  const tip: Triple = [13, 13.4, -4];
  const along = (t: number, lift: number): Triple => [cx + (tip[0] - cx) * t, 12 + (tip[1] - 12) * t + lift, cz + (tip[2] - cz) * t];
  b.bar("paint", along(-0.25, 0), along(1, 0), 0.1, MUSTARD, 6, 12);
  b.bar("paint", along(-0.25, 1), along(0.96, 0.5), 0.06, MUSTARD, 6, 12);
  for (let t = -0.2; t < 0.95; t += 0.05) b.bar("paint", along(t, 0), along(t + 0.025, 0.85 - t * 0.35), 0.03, MUSTARD, 5);
  b.box("concrete", along(-0.24, -0.5), [1.4, 1.4, 1.2], "#a7a9a3");
  const hook = along(0.62, 0);
  b.bar("paint", hook, [hook[0], 7.2, hook[2]], 0.025, DARK, 5);
  b.box("paint", [hook[0], 6.9, hook[2]], [0.35, 0.6, 0.35], RED);
  // Platform railings, ladder and cross-bracing
  const rail = (a: Triple, c: Triple) => {
    for (const h of [0.55, 1.05]) b.bar("paint", [a[0], a[1] + h, a[2]], [c[0], c[1] + h, c[2]], 0.025, PALE, 6, 3);
    for (let i = 0; i <= 3; i++) { const x = a[0] + ((c[0] - a[0]) * i) / 3, z = a[2] + ((c[2] - a[2]) * i) / 3; b.bar("paint", [x, a[1], z], [x, a[1] + 1.05, z], 0.025, PALE, 6); }
  };
  rail([-6.45, 3.2, -15.05], [-2.55, 3.2, -15.05]);
  rail([-2.55, 3.2, -15.05], [-2.55, 3.2, -18.95]);
  for (const x of [-3.5, -3.1]) b.bar("paint", [x, 0, -14.85], [x, 4.2, -14.85], 0.03, STEEL, 6, 4);
  for (let y = 0.3; y < 4; y += 0.3) b.bar("paint", [-3.5, y, -14.85], [-3.1, y, -14.85], 0.018, STEEL, 5);
  b.bar("paint", [-6.25, 0.2, -15.25], [-6.25, 2.9, -18.75], 0.05, MUSTARD, 6, 3);
  b.bar("paint", [-2.75, 2.9, -15.25], [-2.75, 0.2, -18.75], 0.05, MUSTARD, 6, 3);

  // Forklift
  b.box("paint", [13.9, 0.62, -9.1], [1.15, 0.6, 1.75], MUSTARD, [0, 0, 0], 0.4);
  b.box("paint", [13.9, 1, -9.65], [1.1, 0.3, 0.65], DARK);
  b.box("paint", [13.9, 1, -8.95], [0.5, 0.12, 0.5], DARK);
  for (const x of [13.38, 14.42]) {
    for (const z of [-9.75, -8.5]) b.bar("paint", [x, 0.9, z], [x, 2.15, z], 0.035, DARK, 6, 2);
    b.bar("paint", [x, 2.15, -9.75], [x, 2.15, -8.5], 0.035, DARK, 6);
    for (const z of [-9.65, -8.45]) b.bar("paint", [x - 0.1, 0.32, z], [x + 0.1, 0.32, z], 0.32, "#25282a", 16);
  }
  for (const x of [13.55, 14.25]) {
    b.box("paint", [x, 1.1, -7.95], [0.09, 2.1, 0.12], STEEL);
    b.box("paint", [x, 0.1, -7.3], [0.12, 0.05, 1.2], STEEL);
  }
  b.box("paint", [13.9, 0.45, -7.87], [1, 0.08, 0.06], STEEL);

  // Drums
  const drum = (x: number, z: number, tint: string, y = 0) => {
    b.bar("paint", [x, y, z], [x, y + 0.92, z], 0.29, tint, 16, 2);
    for (const h of [0.02, 0.32, 0.62, 0.9]) b.bar("paint", [x, y + h, z], [x, y + h + 0.03, z], 0.305, tint, 16);
  };
  drum(10.6, -3.2, "#3f6d8c"); drum(11.2, -3.2, RED); drum(11.72 - 0.3, -3.2, "#3f6d8c");

  // Painted ground: target zone, lanes and hazard stripes
  const mark = (x: number, z: number, w: number, d: number, tint: string, turn = 0) => b.box("concrete", [x, 0.006, z], [w, 0.012, d], tint, [0, turn, 0]);
  const W = "#f0ece0", Y = "#e3ac2f";
  for (const z of [-10.5, -2.5]) mark(5, z, 9, 0.16, W);
  for (const x of [0.5, 9.5]) mark(x, -6.5, 0.16, 8, W);
  for (let i = 0; i < 8; i++) { mark(0.9 + i * 1.17, -10.9, 0.5, 0.14, Y, 0.8); mark(0.9 + i * 1.17, -2.1, 0.5, 0.14, Y, 0.8); }
  for (let z = -18; z < 34; z += 3) mark(20.7, z, 0.14, 1.6, Y);
  for (let z = 10; z < 34; z += 2.4) mark(14, z, 0.12, 1.2, W);

  // Quayside: bollards, rope, edge rail, tyres
  for (let z = -33; z < 36; z += 5.5) {
    if (z > 15 && z < 19) continue;
    b.bar("paint", [21.95, 0, z], [21.95, 0.45, z], 0.16, DARK, 12);
    b.bar("paint", [21.95, 0.45, z], [21.95, 0.56, z], 0.24, DARK, 12);
    b.bar("paint", [22.45, -0.5, z + 2], [22.62, -0.5, z + 2], 0.42, "#25282a", 16);
  }
  b.box("concrete", [22.3, 0.08, 0], [0.2, 0.16, 74], Y);
  // Pier edge and piles
  for (let z = -36; z < -21; z += 2.4) { b.bar("wood", [16.1, -3, z], [16.1, 0.7, z], 0.13, "#7d6a52", 8, 3); b.bar("wood", [22.5, -3, z + 1], [22.5, 0.5, z + 1], 0.15, "#7d6a52", 8, 3); }
  b.bar("wood", [16.1, 0.6, -36], [16.1, 0.6, -21], 0.045, "#c8b48e", 6, 12);

  // Gate gantry over the dock entry
  for (const x of [14.1, 21.1]) b.box("paint", [x, 2.5, 8.2], [0.25, 5, 0.25], MUSTARD);
  b.box("paint", [17.6, 4.8, 8.2], [7.3, 0.5, 0.25], MUSTARD);
  b.box("paint", [17.6, 4.5, 8.2], [7.3, 0.08, 0.5], DARK);

  // Warehouse faces: shutters, trims, gutters, downpipes, vents
  const shutter = (x: number, z: number, out: 1 | -1, axis: "x" | "z", tint: string) => {
    const w = 3.6, h = 3.4;
    for (let y = 0.1; y < h; y += 0.22) {
      if (axis === "z") b.box("paint", [x, y + 0.1, z + out * 0.05], [w, 0.19, 0.08], tint, [0, 0, 0], 1.2);
      else b.box("paint", [x + out * 0.05, y + 0.1, z], [0.08, 0.19, w], tint, [0, 0, 0], 1.2);
    }
    if (axis === "z") b.box("paint", [x, h + 0.15, z + out * 0.08], [w + 0.4, 0.3, 0.2], DARK);
    else b.box("paint", [x + out * 0.08, h + 0.15, z], [0.2, 0.3, w + 0.4], DARK);
  };
  shutter(-3.6, 8, -1, "z", "#8d5b45"); shutter(6.2, 8, -1, "z", "#8d5b45");
  shutter(10, 29, 1, "x", "#3f6b78"); shutter(-7.6, 30, -1, "x", "#3f6b78"); shutter(-22, 28, 1, "x", "#6c5a4e");
  for (const z of [8, 37]) b.box("paint", [1.2, 7.05, z], [17.9, 0.25, 0.3], STEEL);
  b.box("paint", [10, 7.05, 22.5], [0.3, 0.25, 29], STEEL);
  b.box("paint", [-7.6, 7.05, 22.5], [0.3, 0.25, 29], STEEL);
  for (const p of [[10.1, 12], [10.1, 18.8], [10.1, 33], [-7.72, 18], [-7.72, 34]] as const) b.bar("paint", [p[0], 0, p[1]], [p[0], 7, p[1]], 0.07, STEEL, 8, 6);
  for (const z of [14.5, 25.5]) { b.box("paint", [10.15, 5.4, z], [0.3, 1, 1.4], "#7d8a8f"); for (let i = 0; i < 5; i++) b.box("paint", [10.32, 5.05 + i * 0.17, z], [0.06, 0.05, 1.2], DARK); }

  // Brick buildings: windows, sills, cornice
  const window = (x: number, y: number, z: number, w = 1.3, h = 1.5) => {
    b.light([x, y, z + 0.02], [w, h, 0.03], [0.035, 0.06, 0.08]);
    b.box("paint", [x, y, z + 0.05], [0.06, h, 0.05], PALE); b.box("paint", [x, y, z + 0.05], [w, 0.06, 0.05], PALE);
    b.box("concrete", [x, y - h / 2 - 0.07, z + 0.08], [w + 0.24, 0.13, 0.22], PALE); b.box("concrete", [x, y + h / 2 + 0.09, z + 0.05], [w + 0.24, 0.18, 0.14], PALE);
  };
  for (const x of [5.6, 8.5, 11.4]) window(x, 4.7, -14);
  for (const x of [-6.6, -3.6, -0.6, 2.2]) window(x, 5, -20);
  for (const x of [-0.6, 2.2]) window(x, 1.9, -20);
  window(5.9, 1.55, -14, 1.9, 1.1);
  b.box("concrete", [8.5, 6.3, -14.05], [9.3, 0.25, 0.4], PALE); b.box("concrete", [-2, 7.1, -20.05], [12.2, 0.25, 0.4], PALE);
  b.box("concrete", [8.5, 3.12, -13.95], [9.1, 0.14, 0.25], PALE);
  for (const x of [7.95, 9.55]) b.box("paint", [x, 1.15, -14.15], [0.1, 2.3, 0.4], "#3f6b78");
  b.box("paint", [8.75, 2.35, -14.15], [1.7, 0.1, 0.4], "#3f6b78");
  // Air conditioner, sign light, cable run
  b.box("paint", [12.2, 2.5, -13.8], [0.9, 0.6, 0.4], PALE); b.bar("paint", [12.2, 2.5, -13.58], [12.2, 2.5, -13.6], 0.22, DARK, 14);
  b.bar("paint", [4.2, 2.95, -13.95], [12.9, 2.95, -13.95], 0.025, DARK, 5, 6);

  // Office interior: desk, monitor, shelves, strip lights
  b.box("plank", [8.5, 0.01, -15.9], [8.4, 0.02, 3.2], "#b08f68");
  b.box("wood", [5.6, 0.74, -16.9], [1.9, 0.06, 0.8], "#a57f52"); for (const x of [4.75, 6.45]) b.box("wood", [x, 0.36, -16.9], [0.06, 0.72, 0.7], "#a57f52");
  b.box("paint", [5.6, 1.06, -17.1], [0.7, 0.42, 0.05], DARK); b.light([5.6, 1.06, -17.07], [0.64, 0.36, 0.01], [0.15, 0.55, 0.6], 1.3);
  for (const y of [0.4, 1, 1.6, 2.2]) { b.box("wood", [11.6, y, -17.25], [1.8, 0.04, 0.4], "#a57f52"); for (let i = 0; i < 8; i++) b.box("paint", [10.9 + i * 0.2, y + 0.17, -17.25], [0.09 + (i % 3) * 0.03, 0.3, 0.26], [RED, "#3f6b78", PALE, MUSTARD][(i + Math.round(y * 5)) % 4]!); }
  for (const x of [6.4, 11]) b.light([x, 3.04, -15.9], [1.2, 0.05, 0.14], COOL, 3);

  // Guard booth windows, street lamps, pallets, rubble, cable reel
  for (const [x, z, w, d] of [[18.58, 27.3, 0.04, 1.6], [19.8, 25.98, 1.5, 0.04], [19.8, 28.62, 1.5, 0.04]] as const) b.light([x, 1.7, z], [w, 0.9, d], [0.035, 0.06, 0.08]);
  b.box("paint", [19.8, 2.75, 27.3], [2.8, 0.14, 3], RED);
  for (const [x, z, dx] of [[10.3, 10, 1.4], [21.6, 23, -1.4], [-7.9, 20, -1.4], [-7.4, -12, 1.4]] as const) {
    b.bar("paint", [x, 0, z], [x, 6, z], 0.06, DARK, 8, 5); b.bar("paint", [x, 6, z], [x + dx, 6.2, z], 0.04, DARK, 6);
    b.box("paint", [x + dx, 6.17, z], [0.6, 0.1, 0.22], DARK); b.light([x + dx, 6.1, z], [0.5, 0.03, 0.16], WARM, 2);
  }
  const pallet = (x: number, z: number, turn: number, y = 0) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    for (let i = 0; i < 6; i++) { const o = -0.5 + i * 0.2; b.box("wood", [x + o * c, y + 0.13, z - o * s], [0.13, 0.03, 1], "#b99a6b", [0, turn, 0]); }
    for (const o of [-0.45, 0, 0.45]) b.box("wood", [x + o * s, y + 0.06, z + o * c], [1.1, 0.1, 0.09], "#9a7d54", [0, turn, 0]);
  };
  pallet(-6.6, 3.2, 0.2); pallet(-6.6, 3.2, 0.35, 0.16); pallet(-6.55, 3.25, 0.1, 0.32); pallet(12.3, 5.8, 0.5); pallet(-10.5, 33, 0.3); pallet(13.9, -6.6, 0);
  const random = createRandom(3);
  for (let i = 0; i < 160; i++) {
    const [x, z] = [[-7.3, -19 + random() * 26], [-6 + random() * 14, 7.7], [10.3, 10 + random() * 25], [-21.7, 17 + random() * 18], [-7 + random() * 10, -19.7]][i % 5]!;
    const r = 0.03 + random() * 0.07;
    b.box("concrete", [x! + random() * 0.4, r / 2, z! - random() * 0.4], [r * 1.5, r, r], "#a9a79c", [random(), random() * 3, 0], 0);
  }
}

/** Painted words on the world, each its own small plane. */
const SIGNS: [string, string, string | undefined, Triple, number, number, number, number][] = [
  // text, colour, background, centre, width, height, turn, tilt
  ["PIER 6", "#2b2f33", undefined, [17.6, 4.8, 8.34], 2, 0.5, 0, 0],
  ["BOILER HOUSE", "#f0ece0", "#2f5f62", [-18.4, 3.2, 16.43], 3, 0.75, 0, 0],
  ["SITE", "#e3ac2f", undefined, [7.8, 0.02, -4], 3, 0.9, 0, -Math.PI / 2],
  ["HARBOUR OFFICE", "#f0ece0", "#3f6b78", [8.75, 2.72, -13.98], 2.4, 0.5, 0, 0],
  ["UNBIND 0417", "#f0ece0", undefined, [0, 1.9, 2.96], 2.6, 0.65, 0, 0],
  ["UNBIND 0417", "#f0ece0", undefined, [0, 1.9, 0.48], 2.6, 0.65, Math.PI, 0],
  ["RIVER FREIGHT", "#f0ece0", undefined, [7.4, 1.5, 0.48], 4.4, 1.1, Math.PI, 0],
  ["RIVER FREIGHT", "#2b2f33", undefined, [3.6, 4, 2.96], 4.4, 1.1, 0, 0],
  ["RIVER FREIGHT", "#2b2f33", undefined, [18.9, 1.4, 18.46], 4.4, 1.1, 0, 0],
  ["KEEP CLEAR", "#f0ece0", undefined, [-3.6, 3.9, 7.97], 2.4, 0.6, Math.PI, 0],
  ["DOCK 6", "#f0ece0", undefined, [10.02, 5, 21], 5, 1.25, Math.PI / 2, 0],
  ["SITE", "#e3ac2f", "#2b2f33", [-8.05, 2.75, -2], 1.3, 0.4, -Math.PI / 2, 0],
];

export interface DockWorld { group: THREE.Group; lamps: readonly Lamp[]; triangles: number; buildMs: number }

const nextFrame = () => new Promise((r) => setTimeout(r, 0));
let cached: Promise<DockWorld> | null = null;

/** Builds the whole site once and keeps it for later visits. */
export function loadDock(progress: (text: string) => void): Promise<DockWorld> {
  return (cached ??= (async () => {
    const start = performance.now();
    progress("Painting surfaces");
    await nextFrame();
    const textures = createTextures();
    progress("Placing buildings and cover");
    await nextFrame();
    const b = new Batches();
    drawPieces(b); drawBoilerHouse(b); drawYard(b);
    const group = new THREE.Group();
    let triangles = 0;
    const solids = dockPieces.map((p) => p.box);
    const done = b.finish();
    for (const [i, { surface, geometry }] of done.entries()) {
      progress(`Lighting the site (${i + 1} of ${done.length})`);
      await nextFrame();
      bake(geometry, solids, lamps);
      triangles += geometry.getAttribute("position").count / 3;
      const rough = surface === "paint" ? 0.55 : surface === "sheet" ? 0.6 : 0.92;
      const mesh = new THREE.Mesh(geometry, useBakedLight(new THREE.MeshStandardMaterial({ ...textures[surface], vertexColors: true, roughness: rough, metalness: 0.05 })));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    const glow = new THREE.Mesh(mergeGeometries(b.glow)!, new THREE.MeshBasicMaterial({ vertexColors: true }));
    group.add(glow);
    await document.fonts?.load("700 170px 'Saira Variable'").catch(() => undefined);
    for (const [text, color, background, at, w, h, turn, tilt] of SIGNS) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({
        map: textTexture(text, color, background), transparent: !background, emissive: "#ffffff", emissiveIntensity: 0.18, polygonOffset: true, polygonOffsetFactor: -2,
      }));
      (sign.material as THREE.MeshLambertMaterial).emissiveMap = (sign.material as THREE.MeshLambertMaterial).map;
      sign.position.set(...at);
      sign.rotation.set(tilt, turn, 0);
      sign.receiveShadow = true;
      group.add(sign);
    }
    return { group, lamps, triangles, buildMs: Math.round(performance.now() - start) };
  })().catch((e) => { cached = null; throw e; }));
}

export const dockBoxes = riverDock.boxes;
