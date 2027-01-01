export type WeaponId = "rook" | "wisp" | "anvil";

export interface Weapon {
  id: WeaponId;
  name: string;
  role: string;
  automatic: boolean;
  shotsPerSecond: number;
  magazine: number;
  reloadSeconds: number;
  /** Damage bands by distance. The last band applies to everything beyond it. */
  damage: { upTo: number; head: number; body: number; legs: number }[];
  /** Spread in degrees: first shot, and added at full heat. */
  spread: number;
  bloom: number;
  /** Upward and sideways kick per shot, in degrees. */
  recoil: { up: number; side: number };
}

export const WEAPONS: Record<WeaponId, Weapon> = {
  rook: {
    id: "rook", name: "Rook", role: "Heavy rifle. One headshot kills at any range.", automatic: true,
    shotsPerSecond: 9.5, magazine: 25, reloadSeconds: 2.5,
    damage: [{ upTo: Infinity, head: 160, body: 40, legs: 34 }],
    spread: 0.2, bloom: 1.1, recoil: { up: 0.52, side: 0.3 },
  },
  wisp: {
    id: "wisp", name: "Wisp", role: "Fast rifle. Easier to control, weaker past 20 m.", automatic: true,
    shotsPerSecond: 11, magazine: 30, reloadSeconds: 2.5,
    damage: [{ upTo: 20, head: 155, body: 38, legs: 32 }, { upTo: Infinity, head: 140, body: 35, legs: 29 }],
    spread: 0.16, bloom: 0.8, recoil: { up: 0.4, side: 0.2 },
  },
  anvil: {
    id: "anvil", name: "Anvil", role: "Heavy pistol. Six slow, punishing shots.", automatic: false,
    shotsPerSecond: 4, magazine: 6, reloadSeconds: 2.25,
    damage: [{ upTo: 30, head: 160, body: 55, legs: 45 }, { upTo: Infinity, head: 145, body: 50, legs: 41 }],
    spread: 0.25, bloom: 1.6, recoil: { up: 1.9, side: 0.4 },
  },
};

export type HitZone = "head" | "body" | "legs";

export const damageAt = (w: Weapon, zone: HitZone, distance: number) =>
  (w.damage.find((d) => distance <= d.upTo) ?? w.damage[w.damage.length - 1]!)[zone];
