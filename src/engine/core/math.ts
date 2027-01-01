export interface Vec3 { x: number; y: number; z: number }

/** Axis-aligned box. Every wall and crate in a greybox is one of these. */
export interface Box { min: Vec3; max: Vec3 }

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Seeded random numbers: the same seed always gives the same sequence. */
export function createRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distance along a ray to the nearest box, or null when nothing is hit. */
export function raycast(origin: Vec3, dir: Vec3, boxes: readonly Box[], maxDistance = 200): number | null {
  let nearest: number | null = null;
  for (const box of boxes) {
    let enter = 0;
    let exit = nearest ?? maxDistance;
    for (const axis of ["x", "y", "z"] as const) {
      if (Math.abs(dir[axis]) < 1e-9) {
        if (origin[axis] < box.min[axis] || origin[axis] > box.max[axis]) exit = -1;
        continue;
      }
      const a = (box.min[axis] - origin[axis]) / dir[axis];
      const b = (box.max[axis] - origin[axis]) / dir[axis];
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
    }
    if (enter <= exit && enter > 0) nearest = enter;
  }
  return nearest;
}
