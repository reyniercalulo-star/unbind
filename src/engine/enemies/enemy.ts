import { raycast, type Box, type Vec3 } from "../core/math";
import type { HitZone } from "../weapons/weapons";

export interface Spot { at: Vec3; crouched?: boolean }

/** A named place an enemy can hold, with a few variations to stop memorising. */
export interface EnemyPosition {
  id: string;
  name: string;
  skill: string;
  entries: readonly string[];
  spots: readonly Spot[];
}

export type EnemyPhase = "holding" | "reacting" | "firing" | "dead";

export interface Enemy {
  id: number;
  position: EnemyPosition;
  feet: Vec3;
  crouched: boolean;
  yaw: number;
  health: number;
  phase: EnemyPhase;
  /** Seconds until the current reaction finishes or the next shot is fired. */
  timer: number;
  /** How long it has been able to see the player without a break. */
  visibleFor: number;
  hiddenFor: number;
  spottedBefore: boolean;
  firstSeenAt: number | null;
  /** Angle from crosshair to head, in degrees, when it first came into view. */
  placement: number | null;
  diedAt: number | null;
  headshot: boolean;
}

export const ENEMY_HEALTH = 150;
export const HEAD_RADIUS = 0.15;

export const headOf = (e: Enemy): Vec3 => ({ x: e.feet.x, y: e.feet.y + (e.crouched ? 1.1 : 1.62), z: e.feet.z });
export const chestOf = (e: Enemy): Vec3 => ({ x: e.feet.x, y: e.feet.y + (e.crouched ? 0.75 : 1.2), z: e.feet.z });

function zoneBox(e: Enemy, zone: "body" | "legs"): Box {
  const hip = e.crouched ? 0.42 : 0.82;
  const neck = e.crouched ? 0.95 : 1.47;
  const [lo, hi, r] = zone === "legs" ? [0, hip, 0.18] : [hip, neck, 0.25];
  return {
    min: { x: e.feet.x - r, y: e.feet.y + lo, z: e.feet.z - r },
    max: { x: e.feet.x + r, y: e.feet.y + hi, z: e.feet.z + r },
  };
}

function raySphere(o: Vec3, d: Vec3, c: Vec3, r: number): number | null {
  const x = c.x - o.x, y = c.y - o.y, z = c.z - o.z;
  const along = x * d.x + y * d.y + z * d.z;
  const miss = x * x + y * y + z * z - along * along;
  if (along < 0 || miss > r * r) return null;
  return along - Math.sqrt(r * r - miss);
}

/** Nearest part of this enemy that a bullet hits, if any. */
export function hitEnemy(origin: Vec3, dir: Vec3, e: Enemy): { zone: HitZone; distance: number } | null {
  let best: { zone: HitZone; distance: number } | null = null;
  const consider = (zone: HitZone, distance: number | null) => {
    if (distance !== null && (!best || distance < best.distance)) best = { zone, distance };
  };
  consider("head", raySphere(origin, dir, headOf(e), HEAD_RADIUS));
  consider("body", raycast(origin, dir, [zoneBox(e, "body")]));
  consider("legs", raycast(origin, dir, [zoneBox(e, "legs")]));
  return best;
}

export function canSee(from: Vec3, to: Vec3, boxes: readonly Box[]): boolean {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const length = Math.hypot(d.x, d.y, d.z);
  if (length < 1e-6) return true;
  return raycast(from, { x: d.x / length, y: d.y / length, z: d.z / length }, boxes, length) === null;
}
