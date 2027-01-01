import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Triple = readonly [number, number, number];

function part(g: THREE.BufferGeometry, color: string, at: Triple, turn: Triple = [0, 0, 0]) {
  const o = (g.index ? g.toNonIndexed() : g).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at);
  const c = new THREE.Color(color), n = o.getAttribute("position").count;
  o.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat()), 3));
  o.deleteAttribute("uv");
  return o;
}
const box = (c: string, at: Triple, s: Triple, turn?: Triple) => part(new THREE.BoxGeometry(...s), c, at, turn);
function limb(c: string, a: Triple, b: Triple, r: number) {
  const from = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(from), len = d.length();
  const g = new THREE.CapsuleGeometry(r, len, 4, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return part(g, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
}

const CLOTH = "#39424a", VEST = "#d8452e", SHELL = "#e4e2da", BLACK = "#1d2124", VISOR = "#ffc93c";

/** A training sentry facing -z, sized to match the engine's hit zones. */
export function createSentry(crouched: boolean) {
  const drop = crouched ? 0.52 : 0, y = (v: number) => v - drop, parts: THREE.BufferGeometry[] = [];
  // Legs
  if (crouched) parts.push(
    limb(CLOTH, [-0.11, 0.42, 0.05], [-0.13, 0.46, -0.3], 0.08), limb(CLOTH, [-0.13, 0.44, -0.3], [-0.13, 0.1, -0.24], 0.065),
    limb(CLOTH, [0.11, 0.42, 0.05], [0.13, 0.12, -0.06], 0.08), limb(CLOTH, [0.13, 0.1, -0.04], [0.13, 0.09, 0.32], 0.065),
    box(BLACK, [-0.13, 0.05, -0.28], [0.11, 0.1, 0.27]), box(BLACK, [0.13, 0.08, 0.36], [0.11, 0.16, 0.12]));
  else for (const s of [-1, 1]) parts.push(
    limb(CLOTH, [s * 0.1, 0.84, 0], [s * 0.13, 0.48, -0.03], 0.085), limb(CLOTH, [s * 0.13, 0.48, -0.03], [s * 0.14, 0.12, 0.03], 0.068),
    box(SHELL, [s * 0.13, 0.49, -0.1], [0.12, 0.14, 0.05]), box(BLACK, [s * 0.14, 0.055, -0.03], [0.11, 0.11, 0.28]));
  // Hips, torso, armour plates
  parts.push(
    box(CLOTH, [0, y(0.9), 0], [0.32, 0.16, 0.22]), limb(CLOTH, [0, y(1), 0], [0, y(1.28), 0], 0.16),
    box(VEST, [0, y(1.2), -0.13], [0.35, 0.34, 0.1]), box(VEST, [0, y(1.2), 0.13], [0.35, 0.36, 0.1]),
    box(BLACK, [0, y(0.99), -0.14], [0.36, 0.07, 0.08]), box(SHELL, [0, y(1.27), -0.19], [0.2, 0.07, 0.02]),
    ...[-0.1, 0, 0.1].map((x) => box(BLACK, [x, y(1.09), -0.2], [0.07, 0.11, 0.05])));
  for (const s of [-1, 1]) parts.push(part(new THREE.SphereGeometry(0.095, 12, 8), SHELL, [s * 0.22, y(1.39), 0]));
  // Arms hold the weapon up to the shoulder
  parts.push(
    limb(CLOTH, [0.22, y(1.37), 0], [0.27, y(1.17), -0.12], 0.055), limb(CLOTH, [0.27, y(1.17), -0.12], [0.1, y(1.27), -0.3], 0.048),
    limb(CLOTH, [-0.22, y(1.37), 0], [-0.19, y(1.18), -0.24], 0.055), limb(CLOTH, [-0.19, y(1.18), -0.24], [0.05, y(1.28), -0.52], 0.048),
    box(BLACK, [0.1, y(1.26), -0.31], [0.07, 0.08, 0.08]), box(BLACK, [0.05, y(1.28), -0.54], [0.07, 0.07, 0.09]),
    box(BLACK, [0.09, y(1.35), -0.34], [0.05, 0.09, 0.5]), box("#59636a", [0.09, y(1.35), -0.66], [0.045, 0.06, 0.2]),
    box(BLACK, [0.09, y(1.36), -0.84], [0.022, 0.022, 0.2]), box(BLACK, [0.09, y(1.23), -0.4], [0.035, 0.17, 0.07], [0.2, 0, 0]),
    box(BLACK, [0.09, y(1.33), -0.06], [0.045, 0.1, 0.14]));
  // Neck and a smooth faceless helmet with a bright visor
  parts.push(
    limb(BLACK, [0, y(1.42), 0], [0, y(1.5), 0], 0.06), part(new THREE.SphereGeometry(0.15, 20, 14).scale(0.9, 1, 0.98), SHELL, [0, y(1.62), 0]),
    box(BLACK, [0, y(1.6), -0.105], [0.2, 0.085, 0.09]), box(VISOR, [0, y(1.615), -0.152], [0.17, 0.04, 0.01]),
    box(BLACK, [0, y(1.53), -0.1], [0.1, 0.06, 0.08]), box(VEST, [0, y(1.755), 0.02], [0.05, 0.03, 0.2]));
  return mergeGeometries(parts)!;
}

/** First-person weapons, built at full size and pointing along -z. */
export function createWeaponView(id: "rook" | "wisp" | "anvil") {
  const M = "#2a3035", A = id === "rook" ? "#b8472f" : id === "wisp" ? "#2f8285" : "#d49a2c", G = "#798891", p: THREE.BufferGeometry[] = [];
  const tube = (z1: number, z2: number, y: number, r: number, c: string) => p.push(part(new THREE.CylinderGeometry(r, r, Math.abs(z2 - z1), 14).rotateX(Math.PI / 2), c, [0, y, (z1 + z2) / 2]));
  if (id === "anvil") {
    p.push(box(M, [0, 0, -0.06], [0.036, 0.06, 0.2]), box(A, [0, 0.036, -0.1], [0.022, 0.016, 0.28]), box("#6b4a35", [0, -0.085, 0.07], [0.034, 0.14, 0.055], [-0.3, 0, 0]), box(M, [0, -0.045, 0], [0.01, 0.006, 0.07]));
    p.push(part(new THREE.CylinderGeometry(0.034, 0.034, 0.075, 6).rotateX(Math.PI / 2), G, [0, -0.004, -0.015]));
    tube(-0.1, -0.3, 0.014, 0.016, G); p.push(box(M, [0, 0.05, -0.23], [0.006, 0.014, 0.014]), box(M, [0, 0.03, 0.055], [0.016, 0.035, 0.03]));
  } else {
    const long = id === "rook";
    p.push(box(M, [0, 0, -0.05], [0.048, 0.085, 0.36]), box(A, [0, 0.01, -0.33], [0.05, 0.062, 0.24]), box(M, [0, -0.1, 0.07], [0.034, 0.12, 0.05], [-0.35, 0, 0]));
    p.push(box(M, [0, -0.01, 0.2], [0.03, 0.05, 0.16]), box(long ? "#6b4a35" : M, [0, -0.025, 0.31], [0.04, 0.11, 0.12]), box(G, [0, 0.046, -0.16], [0.022, 0.012, 0.5]));
    for (let i = 0; i < 9; i++) p.push(box(M, [0, 0.055, -0.38 + i * 0.05], [0.024, 0.008, 0.02]));
    for (let i = 0; i < 4; i++) p.push(box(BLACK, [0, 0.01, -0.42 + i * 0.05], [0.053, 0.03, 0.018]));
    p.push(box(G, [0, long ? -0.115 : -0.1, -0.1], [0.028, long ? 0.16 : 0.13, 0.065], [long ? 0.28 : 0.08, 0, 0]), box(G, [0.027, 0.014, -0.02], [0.006, 0.02, 0.09]));
    tube(-0.44, long ? -0.66 : -0.5, 0.01, 0.011, G); tube(long ? -0.64 : -0.48, long ? -0.72 : -0.74, 0.01, long ? 0.018 : 0.025, M);
    p.push(box(M, [0, 0.085, -0.06], [0.034, 0.045, 0.06]), box("#8fd0cf", [0, 0.088, -0.092], [0.026, 0.03, 0.004]), box(M, [0, 0.07, -0.41], [0.008, 0.03, 0.012]));
  }
  // Gloved hands and sleeves
  p.push(box("#3d3a38", [0.005, -0.09, 0.075], [0.062, 0.085, 0.075], [-0.3, 0, 0]), limb("#4a5a63", [0.02, -0.12, 0.14], [0.1, -0.24, 0.48], 0.042));
  const z = id === "anvil" ? 0.06 : -0.32;
  p.push(box("#3d3a38", [-0.012, id === "anvil" ? -0.11 : -0.035, z], [0.07, 0.055, 0.1]), limb("#4a5a63", [-0.05, -0.08, z + 0.07], [-0.2, -0.26, z + 0.48], 0.042));
  return mergeGeometries(p)!;
}
