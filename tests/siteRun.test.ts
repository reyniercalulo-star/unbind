import { describe, expect, it } from "vitest";
import { riverDock } from "@/content/maps/riverDock";
import { canSee, headOf } from "@/engine/enemies/enemy";
import { NO_BUTTONS, stepPlayer, createPlayer } from "@/engine/movement/player";
import { DEFAULT_MOVEMENT } from "@/engine/movement/config";
import { scoreRun } from "@/engine/scoring/score";
import { SiteRun } from "@/engine/siteRun";
import { STEP } from "@/engine/simulation";
import { damageAt, WEAPONS } from "@/engine/weapons/weapons";

const walls = [...riverDock.boxes, ...riverDock.clips!];
const G = 0.5;
/** Flood fill of every ground spot a standing player can reach. */
function reachable(spawn: { x: number; z: number }) {
  const r = DEFAULT_MOVEMENT.radius;
  const free = (x: number, z: number) => !walls.some((b) =>
    x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z && b.max.y > 0.01 && b.min.y < 1.8);
  const seen = new Map<string, { x: number; z: number }>();
  const todo = [{ x: Math.round(spawn.x / G) * G, z: Math.round(spawn.z / G) * G }];
  while (todo.length) {
    const c = todo.pop()!;
    const k = `${c.x},${c.z}`;
    if (seen.has(k) || !free(c.x, c.z)) continue;
    seen.set(k, c);
    for (const [dx, dz] of [[G, 0], [-G, 0], [0, G], [0, -G]] as const) todo.push({ x: c.x + dx, z: c.z + dz });
  }
  return [...seen.values()];
}
const aimAt = (run: SiteRun, t: { x: number; y: number; z: number }) => {
  const e = run.eyePosition();
  run.yaw = Math.atan2(-(t.x - e.x), -(t.z - e.z));
  run.pitch = Math.atan2(t.y - e.y, Math.hypot(t.x - e.x, t.z - e.z));
};

describe("river dock layout", () => {
  for (const entry of riverDock.entries) {
    const cells = reachable(entry.spawn);
    const spots = riverDock.positions.filter((p) => p.entries.includes(entry.id))
      .flatMap((p) => p.spots.map((s, i) => ({ id: p.id, name: `${p.id}#${i}`, head: { ...s.at, y: s.at.y + (s.crouched ? 1.1 : 1.62) } })));
    it(`${entry.name}: the spawn is safe, and the whole site is reachable and enclosed`, () => {
      for (const s of spots) expect(canSee({ ...entry.spawn, y: 1.62 }, s.head, riverDock.boxes), s.name).toBe(false);
      for (const t of [[0, -5], [18, -25], [8.5, -16], [-14, 0]] as const)
        expect(cells.some((c) => Math.hypot(c.x - t[0], c.z - t[1]) < 1), t.join()).toBe(true);
      for (const c of cells) expect(Math.abs(c.x) < 23 && c.z > -37 && c.z < 37).toBe(true);
    });
    it(`${entry.name}: every position can be seen, and can be fought alone`, () => {
      for (const s of spots) {
        const views = cells.filter((c) => canSee({ x: c.x, y: 1.62, z: c.z }, s.head, riverDock.boxes));
        const alone = views.filter((c) => !spots.some((o) => o.id !== s.id && canSee({ x: c.x, y: 1.62, z: c.z }, o.head, riverDock.boxes)));
        console.log(entry.id, s.name, "views", views.length, "alone", alone.length,
          "range", Math.max(...views.map((c) => Math.hypot(c.x - s.head.x, c.z - s.head.z))).toFixed(0));
        expect(views.length, s.name).toBeGreaterThan(5);
        expect(alone.length, s.name).toBeGreaterThan(3);
      }
    });
  }
  it("no enemy stands inside a solid object", () => {
    for (const p of riverDock.positions) for (const s of p.spots)
      for (const b of riverDock.boxes) {
        const inside = s.at.x + 0.2 > b.min.x && s.at.x - 0.2 < b.max.x && s.at.z + 0.2 > b.min.z && s.at.z - 0.2 < b.max.z
          && s.at.y + 1.7 > b.min.y && s.at.y + 0.01 < b.max.y;
        expect(inside, p.id).toBe(false);
      }
  });
  it("both spawns rest on the floor", () => {
    for (const e of riverDock.entries) {
      const p = createPlayer(e.spawn, DEFAULT_MOVEMENT);
      for (let i = 0; i < 128; i++) stepPlayer(p, NO_BUTTONS, 0, walls, DEFAULT_MOVEMENT, STEP);
      expect(p.grounded).toBe(true);
      expect(p.position.y).toBeCloseTo(0, 2);
    }
  });
});

describe("site clear run", () => {
  const setup = (weapon: "rook" | "wisp" | "anvil" = "rook") => {
    const run = new SiteRun(riverDock);
    run.begin("dock", weapon, 5);
    const enemy = run.enemies[0]!;
    // Put one enemy 8 m in front of a player in open ground.
    run.enemies = [enemy];
    enemy.feet = { x: 13.5, y: 0, z: 25 };
    enemy.crouched = false;
    return { run, enemy };
  };
  const wait = (run: SiteRun, seconds: number) => { for (let i = 0; i < seconds * 128; i++) run.advance(STEP); };

  it("repeats the same enemies for a seed, and draws 3 to 5", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 60; seed++) for (const entry of ["boiler", "dock"]) {
      const a = new SiteRun(riverDock), b = new SiteRun(riverDock);
      a.begin(entry, "rook", seed); b.begin(entry, "rook", seed);
      expect(a.enemies).toEqual(b.enemies);
      expect(a.enemies.length).toBeGreaterThanOrEqual(3);
      expect(a.enemies.length).toBeLessThanOrEqual(5);
      expect(new Set(a.enemies.map((e) => e.position.id)).size).toBe(a.enemies.length);
      for (const e of a.enemies) { expect(e.position.entries).toContain(entry); seen.add(e.position.id); }
    }
    expect(seen.size).toBe(riverDock.positions.length);
  });
  it("kills with one Rook headshot and ends the run with a score", () => {
    const { run, enemy } = setup();
    aimAt(run, headOf(enemy));
    run.advance(STEP);
    run.press(); run.release();
    expect(enemy.phase).toBe("dead");
    expect(run.result?.won).toBe(true);
    expect(run.result!.score).toBeGreaterThan(600);
    expect(run.result!.score).toBeLessThanOrEqual(1000);
  });
  it("needs four body shots, and enforces fire rate", () => {
    const { run, enemy } = setup();
    run.health = 1e9;
    aimAt(run, { ...enemy.feet, y: 1.1 });
    run.press();
    wait(run, 0.25);
    expect(run.ammo).toBe(22);
    expect(enemy.phase).not.toBe("dead");
  });
  it("applies damage falloff", () => {
    expect(damageAt(WEAPONS.wisp, "head", 19)).toBe(155);
    expect(damageAt(WEAPONS.wisp, "head", 21)).toBe(140);
    expect(damageAt(WEAPONS.rook, "head", 60)).toBe(160);
    expect(damageAt(WEAPONS.anvil, "head", 31)).toBe(145);
  });
  it("the pistol fires once per click, and weapons reload", () => {
    const { run } = setup("anvil");
    run.health = 1e9;
    run.pitch = 1;
    run.press();
    wait(run, 1);
    expect(run.ammo).toBe(5);
    run.release(); run.reload();
    run.press(); run.release();
    expect(run.ammo).toBe(5);
    wait(run, 2.4);
    expect(run.ammo).toBe(6);
  });
  it("enemies react after a delay, then kill a player who stands still", () => {
    const times: number[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const { run } = setup();
      const e = run.enemies[0]!;
      run.begin("dock", "rook", seed);
      run.enemies = [{ ...e, position: run.enemies[0]!.position }];
      let first: number | null = null, t = 0;
      run.on((ev) => { if (ev.type === "enemyShot") first ??= t; });
      while (!run.result && t < 20) { run.advance(STEP); t += STEP; }
      expect(first!).toBeGreaterThan(0.35);
      expect(run.result?.won).toBe(false);
      times.push(t);
    }
    times.sort((a, b) => a - b);
    console.log("time to die standing still: median", times[20]!.toFixed(2), "range", times[0]!.toFixed(2), times[39]!.toFixed(2));
    expect(times[20]!).toBeGreaterThan(0.8);
    expect(times[20]!).toBeLessThan(2.5);
  });
  it("walls stop bullets and sight", () => {
    const { run, enemy } = setup();
    enemy.feet = { x: 18.5, y: 0, z: 14 };
    wait(run, 2);
    expect(enemy.phase).toBe("holding");
    aimAt(run, headOf(enemy));
    run.press(); run.release();
    expect(enemy.health).toBe(150);
  });
  it("restarting clears everything", () => {
    const { run } = setup();
    wait(run, 12);
    expect(run.result).not.toBeNull();
    run.reset();
    expect([run.result, run.health, run.ammo, run.elapsed]).toEqual([null, 150, 25, 0]);
  });
});

it("scores stay within limits and never divide by zero", () => {
  const none = scoreRun({ won: false, seconds: 0, targetSeconds: 28, enemies: 3, kills: 0, headshotKills: 0, shots: 0, hits: 0, bursts: { early: 0, window: 0, late: 0, still: 0 }, placements: [], exposedSeconds: 0, isolatedSeconds: 0 });
  expect(none.total).toBe(0);
  const best = scoreRun({ won: true, seconds: 20, targetSeconds: 28, enemies: 3, kills: 3, headshotKills: 3, shots: 3, hits: 3, bursts: { early: 0, window: 3, late: 0, still: 0 }, placements: [1, 1, 1], exposedSeconds: 2, isolatedSeconds: 2 });
  expect(best.total).toBe(1000);
});
