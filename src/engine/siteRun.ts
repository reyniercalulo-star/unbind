import { clamp, createRandom, raycast, type Vec3 } from "./core/math";
import { DEFAULT_MOVEMENT, type MovementConfig } from "./movement/config";
import { canSee, chestOf, ENEMY_HEALTH, headOf, hitEnemy, type Enemy, type EnemyPosition } from "./enemies/enemy";
import { scoreRun, type ScoreParts } from "./scoring/score";
import { Simulation, STEP, type MapData, type Shot } from "./simulation";
import { damageAt, WEAPONS, type HitZone, type Weapon, type WeaponId } from "./weapons/weapons";

export interface Entry { id: string; name: string; summary: string; spawn: Vec3; yaw: number; targetSeconds: number }
export interface SiteMap extends MapData { entries: readonly Entry[]; positions: readonly EnemyPosition[] }

export type RunEvent =
  | { type: "shot"; from: Vec3; to: Vec3; wall: boolean }
  | { type: "hit"; zone: HitZone; killed: boolean; enemy: Enemy }
  | { type: "enemyShot"; enemy: Enemy; to: Vec3; hit: boolean }
  | { type: "reload" } | { type: "ready" } | { type: "empty" } | { type: "step" } | { type: "start" }
  | { type: "end"; result: RunResult };

export interface RunResult {
  won: boolean;
  score: number;
  parts: ScoreParts;
  seconds: number;
  shots: number;
  hits: number;
  kills: number;
  headshotKills: number;
  bursts: Record<"early" | "window" | "late" | "still", number>;
  killedBy: string | null;
  enemies: { name: string; skill: string; at: Vec3; placement: number | null; secondsToKill: number | null }[];
  path: { x: number; z: number }[];
}

const DEG = Math.PI / 180;
const PLAYER_HEALTH = 150;
const MAX_MOVING_SPREAD = 5;
const ENEMY_SHOT_GAP = 0.15;

export class SiteRun extends Simulation {
  weapon: Weapon = WEAPONS.rook;
  entry: Entry;
  enemies: Enemy[] = [];
  health = PLAYER_HEALTH;
  ammo = 0;
  reloading = 0;
  /** The clock starts when the player first moves or shoots. */
  started = false;
  result: RunResult | null = null;
  lastHurt: { at: number; from: Vec3 } | null = null;

  private seed = 1;
  private heat = 0;
  private trigger = false;
  private cooldown = 0;
  private burst = 0;
  private seconds = 0;
  private stride = 0;
  private nextPathPoint = 0;
  private facts = { shots: 0, hits: 0, kills: 0, headshotKills: 0, exposed: 0, isolated: 0 };
  private bursts = { early: 0, window: 0, late: 0, still: 0 };
  private path: { x: number; z: number }[] = [];
  private listeners = new Set<(e: RunEvent) => void>();

  constructor(readonly site: SiteMap, config: MovementConfig = DEFAULT_MOVEMENT) {
    super(site, config);
    this.entry = site.entries[0]!;
    this.begin(this.entry.id, "rook", 1);
  }

  get elapsed() { return this.seconds; }
  get enemiesLeft() { return this.enemies.filter((e) => e.phase !== "dead").length; }
  get clock() { return this.time; }

  on(listener: (e: RunEvent) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  private emit(e: RunEvent) { for (const l of this.listeners) l(e); }

  /** The same entry and seed always produce the same enemies. */
  begin(entryId: string, weapon: WeaponId, seed: number) {
    this.entry = this.site.entries.find((e) => e.id === entryId) ?? this.site.entries[0]!;
    this.weapon = WEAPONS[weapon];
    this.seed = seed;
    this.reset();
  }

  override reset() {
    super.reset();
    if (!this.site || !this.listeners) return;
    this.random = createRandom(this.seed);
    this.teleport(this.entry.spawn, this.entry.yaw);
    this.health = PLAYER_HEALTH;
    this.ammo = this.weapon.magazine;
    this.reloading = this.heat = this.cooldown = this.burst = this.seconds = this.stride = this.nextPathPoint = 0;
    this.trigger = this.started = false;
    this.result = this.lastHurt = null;
    this.facts = { shots: 0, hits: 0, kills: 0, headshotKills: 0, exposed: 0, isolated: 0 };
    this.bursts = { early: 0, window: 0, late: 0, still: 0 };
    this.path = [];
    this.enemies = this.drawEnemies();
    this.emit({ type: "start" });
  }

  private drawEnemies(): Enemy[] {
    const shuffle = <T,>(list: readonly T[]) => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a;
    };
    const open = this.site.positions.filter((p) => p.entries.includes(this.entry.id));
    // Always include one position that only this entry has to deal with.
    const own = shuffle(open.filter((p) => p.entries.length === 1)).slice(0, 1);
    const rest = shuffle(open.filter((p) => !own.includes(p)));
    const count = 3 + Math.floor(this.random() * 3);
    return [...own, ...rest].slice(0, count).map((position, id) => {
      const spot = position.spots[Math.floor(this.random() * position.spots.length)]!;
      const s = this.entry.spawn;
      return {
        id, position, feet: { ...spot.at }, crouched: !!spot.crouched,
        yaw: Math.atan2(-(s.x - spot.at.x), -(s.z - spot.at.z)),
        health: ENEMY_HEALTH, phase: "holding", timer: 0, visibleFor: 0, hiddenFor: 1, spottedBefore: false,
        firstSeenAt: null, placement: null, diedAt: null, headshot: false,
      };
    });
  }

  override press() { this.trigger = true; this.burst = 0; if (!this.result) this.tryFire(); }
  override release() { this.trigger = false; }
  override reload() {
    if (this.result || this.reloading > 0 || this.ammo === this.weapon.magazine) return;
    this.reloading = this.weapon.reloadSeconds;
    this.emit({ type: "reload" });
  }

  protected override step() {
    if (this.result) return;
    super.step();
    const b = this.buttons;
    if (b.forward || b.back || b.left || b.right) this.started = true;
    if (this.started) this.seconds += STEP;

    this.cooldown = Math.max(0, this.cooldown - STEP);
    if (this.reloading > 0) {
      this.reloading -= STEP;
      if (this.reloading <= 0) {
        this.reloading = 0;
        this.ammo = this.weapon.magazine;
        this.emit({ type: "ready" });
      }
    }
    if (this.trigger && this.weapon.automatic) this.tryFire();
    if (this.cooldown === 0) this.heat = Math.max(0, this.heat - 5 * STEP);
    const settle = Math.exp(-(this.cooldown > 0 ? 1.5 : 9) * STEP);
    this.kick.pitch *= settle;
    this.kick.yaw *= settle;

    if (this.player.grounded && this.speed > 3.2) {
      this.stride += this.speed * STEP;
      if (this.stride > 2.1) { this.stride = 0; this.emit({ type: "step" }); }
    }
    if (this.seconds >= this.nextPathPoint) {
      this.path.push({ x: this.player.position.x, z: this.player.position.z });
      this.nextPathPoint += 0.25;
    }
    this.updateEnemies();
  }

  private tryFire() {
    if (this.cooldown > 0 || this.reloading > 0) return;
    if (this.ammo === 0) { this.emit({ type: "empty" }); this.reload(); return; }
    this.shoot();
  }

  override shoot(): Shot {
    const w = this.weapon;
    const timing = this.timing();
    this.started = true;
    this.ammo -= 1;
    this.cooldown = 1 / w.shotsPerSecond;
    this.facts.shots += 1;
    if (this.burst === 0) this.bursts[timing] += 1;
    this.burst += 1;

    let spread = (w.spread + w.bloom * Math.min(1, this.heat / 6)) * (this.player.crouched ? 0.8 : 1);
    if (timing === "early") {
      const excess = clamp((this.speed - this.accurateSpeed) / (this.config.runSpeed - this.accurateSpeed), 0, 1);
      spread += MAX_MOVING_SPREAD * (this.player.grounded ? 0.25 + 0.75 * excess : 1);
    }
    const radius = Math.sqrt(this.random()) * spread * DEG;
    const angle = this.random() * Math.PI * 2;
    const yaw = this.yaw + this.kick.yaw + Math.cos(angle) * radius;
    const pitch = this.pitch + this.kick.pitch + Math.sin(angle) * radius;
    const dir = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    const from = this.eyeNow();

    const wall = raycast(from, dir, this.map.boxes);
    let distance = wall ?? 200;
    let struck: { enemy: Enemy; zone: HitZone } | null = null;
    for (const enemy of this.enemies) {
      if (enemy.phase === "dead") continue;
      const h = hitEnemy(from, dir, enemy);
      if (h && h.distance < distance) { distance = h.distance; struck = { enemy, zone: h.zone }; }
    }
    const to = { x: from.x + dir.x * distance, y: from.y + dir.y * distance, z: from.z + dir.z * distance };
    this.emit({ type: "shot", from, to, wall: !struck && wall !== null });

    // The first shots climb, then the pattern drifts from side to side.
    this.kick.pitch += w.recoil.up * DEG * (this.heat < 8 ? 1 : 0.25);
    this.kick.yaw += Math.sin(this.heat * 0.7) * w.recoil.side * DEG * Math.min(1, this.heat / 4);
    this.heat = Math.min(20, this.heat + 1);

    this.shots[timing] += 1;
    this.lastShot = { id: ++this.shotCount, timing, speed: this.speed, impact: wall === null ? null : to };
    if (struck) this.damageEnemy(struck.enemy, struck.zone, distance);
    return this.lastShot;
  }

  private damageEnemy(enemy: Enemy, zone: HitZone, distance: number) {
    this.facts.hits += 1;
    enemy.health -= damageAt(this.weapon, zone, distance);
    const killed = enemy.health <= 0;
    if (killed) {
      enemy.phase = "dead";
      enemy.diedAt = this.time;
      enemy.headshot = zone === "head";
      this.facts.kills += 1;
      if (zone === "head") this.facts.headshotKills += 1;
    } else if (enemy.phase === "holding") {
      enemy.phase = "reacting";
      enemy.timer = 0.2;
    }
    this.emit({ type: "hit", zone, killed, enemy });
    if (this.enemiesLeft === 0) this.finish(true, null);
  }

  private updateEnemies() {
    const eye = this.eyeNow();
    const chest = { ...eye, y: eye.y - 0.45 };
    let visible = 0;
    for (const e of this.enemies) {
      if (e.phase === "dead") continue;
      const head = headOf(e);
      const seen = canSee(eye, head, this.map.boxes) || canSee(chest, head, this.map.boxes);
      if (!seen) {
        e.hiddenFor += STEP;
        e.visibleFor = 0;
        if (e.hiddenFor > 0.4) e.phase = "holding";
        continue;
      }
      visible += 1;
      e.visibleFor += STEP;
      e.hiddenFor = 0;
      const want = Math.atan2(-(eye.x - e.feet.x), -(eye.z - e.feet.z));
      const turn = Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw));
      e.yaw += turn * (1 - Math.exp(-14 * STEP));

      if (e.placement === null) {
        e.firstSeenAt = this.time;
        e.placement = this.angleTo(head, eye);
      }
      if (e.phase === "holding") {
        e.phase = "reacting";
        // Peeking the same enemy again meets a faster response.
        e.timer = (0.38 + this.random() * 0.16) * (e.spottedBefore ? 0.7 : 1);
        e.spottedBefore = true;
      }
      e.timer -= STEP;
      if (e.timer <= 0) {
        e.phase = "firing";
        e.timer += ENEMY_SHOT_GAP;
        this.enemyFires(e, eye);
        if (this.result) return;
      }
    }
    if (visible > 0) {
      this.facts.exposed += STEP;
      if (visible === 1) this.facts.isolated += STEP;
    }
  }

  private angleTo(target: Vec3, eye: Vec3) {
    const d = { x: target.x - eye.x, y: target.y - eye.y, z: target.z - eye.z };
    const pitch = this.pitch + this.kick.pitch, yaw = this.yaw + this.kick.yaw;
    const dot = (-Math.sin(yaw) * Math.cos(pitch) * d.x + Math.sin(pitch) * d.y - Math.cos(yaw) * Math.cos(pitch) * d.z)
      / Math.hypot(d.x, d.y, d.z);
    return Math.acos(clamp(dot, -1, 1)) / DEG;
  }

  private enemyFires(e: Enemy, eye: Vec3) {
    const distance = Math.hypot(eye.x - e.feet.x, eye.z - e.feet.z);
    // Aim settles the longer you stay in view, and moving targets are harder to hit.
    const chance = clamp(0.2 + e.visibleFor * 0.3, 0, 0.75) * clamp(1.15 - distance / 90, 0.6, 1)
      * (this.speed > 3.5 ? 0.7 : 1);
    const hit = this.random() < chance;
    const head = hit && this.random() < 0.1;
    const miss = () => (this.random() - 0.5) * 1.6;
    const to = hit ? { ...eye, y: eye.y - (head ? 0 : 0.4) } : { x: eye.x + miss(), y: eye.y + miss() * 0.6, z: eye.z + miss() };
    this.emit({ type: "enemyShot", enemy: e, to, hit });
    if (!hit) return;
    this.health -= head ? 110 : 34;
    this.lastHurt = { at: this.time, from: chestOf(e) };
    if (this.health <= 0) { this.health = 0; this.finish(false, e.position.name); }
  }

  private finish(won: boolean, killedBy: string | null) {
    const f = this.facts;
    const { total, parts } = scoreRun({
      won, seconds: this.seconds, targetSeconds: this.entry.targetSeconds, enemies: this.enemies.length,
      kills: f.kills, headshotKills: f.headshotKills, shots: f.shots, hits: f.hits, bursts: this.bursts,
      placements: this.enemies.flatMap((e) => (e.placement === null ? [] : [e.placement])),
      exposedSeconds: f.exposed, isolatedSeconds: f.isolated,
    });
    this.path.push({ x: this.player.position.x, z: this.player.position.z });
    this.result = {
      won, score: total, parts, seconds: this.seconds, shots: f.shots, hits: f.hits, kills: f.kills,
      headshotKills: f.headshotKills, bursts: { ...this.bursts }, killedBy, path: this.path,
      enemies: this.enemies.map((e) => ({
        name: e.position.name, skill: e.position.skill, at: e.feet, placement: e.placement,
        secondsToKill: e.diedAt !== null && e.firstSeenAt !== null ? Math.max(0, e.diedAt - e.firstSeenAt) : null,
      })),
    };
    this.emit({ type: "end", result: this.result });
  }
}
