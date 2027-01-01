import { clamp, createRandom, lerp, raycast, type Box, type Vec3 } from "./core/math";
import { DEFAULT_MOVEMENT, type MovementConfig } from "./movement/config";
import { createPlayer, horizontalSpeed, NO_BUTTONS, stepPlayer, type Buttons, type PlayerState } from "./movement/player";
import { classifyShot, STILL_AFTER, type ShotTiming } from "./weapons/stopWindow";

export const STEP = 1 / 128;
const MAX_FRAME = 0.1;
const MAX_PITCH = (89 * Math.PI) / 180;
const DEGREES_PER_COUNT = 0.07;
const MAX_MOVING_SPREAD = (5 * Math.PI) / 180;

export interface MapData {
  id: string;
  spawn: Vec3;
  spawnYaw: number;
  /** Block both players and bullets. */
  boxes: readonly Box[];
  /** Invisible edges that stop the player only, such as the quayside. */
  clips?: readonly Box[];
}

export interface Shot {
  id: number;
  timing: ShotTiming;
  speed: number;
  impact: Vec3 | null;
}

export class Simulation {
  buttons: Buttons = { ...NO_BUTTONS };
  yaw: number;
  pitch = 0;
  player: PlayerState;
  lastShot: Shot | null = null;
  shots: Record<ShotTiming, number> = { early: 0, window: 0, late: 0, still: 0 };

  private previous: Vec3;
  private previousEye: number;
  private leftover = 0;
  protected time = 0;
  private accurateSince = -STILL_AFTER - 1;
  protected random: () => number;
  private landing = 0;
  protected shotCount = 0;
  /** View kick from firing, in radians. Zero unless a weapon adds it. */
  kick = { pitch: 0, yaw: 0 };
  private walls: readonly Box[];

  constructor(readonly map: MapData, public config: MovementConfig = DEFAULT_MOVEMENT, seed = 1) {
    this.player = createPlayer(map.spawn, config);
    this.previous = { ...map.spawn };
    this.previousEye = this.player.eye;
    this.yaw = map.spawnYaw;
    this.random = createRandom(seed);
    this.walls = [...map.boxes, ...(map.clips ?? [])];
  }

  /** Trigger pulled and released. */
  press() { this.shoot(); }
  release() {}
  reload() {}

  get speed() { return horizontalSpeed(this.player); }
  get accurateSpeed() { return this.config.runSpeed * this.config.accurateFraction; }
  get accurate() { return this.player.grounded && this.speed <= this.accurateSpeed; }

  /** Applied the moment the mouse moves, never smoothed. */
  look(dx: number, dy: number, sensitivity: number) {
    const scale = (DEGREES_PER_COUNT * sensitivity * Math.PI) / 180;
    this.yaw -= dx * scale;
    this.pitch = clamp(this.pitch - dy * scale, -MAX_PITCH, MAX_PITCH);
  }

  /** Runs as many fixed steps as the frame needs and keeps the remainder. */
  advance(frameSeconds: number) {
    this.leftover += Math.min(frameSeconds, MAX_FRAME);
    while (this.leftover >= STEP) {
      this.step();
      this.leftover -= STEP;
    }
  }

  /** Shot timing if the trigger were pulled right now. */
  protected timing(): ShotTiming { return classifyShot(this.accurate, this.time - this.accurateSince); }

  protected eyeNow(): Vec3 {
    const p = this.player.position;
    return { x: p.x, y: p.y + this.player.eye, z: p.z };
  }

  protected step() {
    this.previous = { ...this.player.position };
    this.previousEye = this.player.eye - this.landing;
    const wasAccurate = this.accurate;
    const wasGrounded = this.player.grounded;
    const fall = this.player.velocity.y;
    stepPlayer(this.player, this.buttons, this.yaw, this.walls, this.config, STEP);
    this.time += STEP;
    if (!wasGrounded && this.player.grounded) this.landing = Math.min(0.12, -fall * 0.015);
    this.landing *= Math.exp(-14 * STEP);
    if (this.accurate && !wasAccurate) this.accurateSince = this.time;
  }

  /** Camera position blended between the last two steps, so motion is even at any frame rate. */
  eyePosition(): Vec3 {
    const t = this.leftover / STEP;
    const now = this.player.position;
    return {
      x: lerp(this.previous.x, now.x, t),
      y: lerp(this.previous.y + this.previousEye, now.y + this.player.eye - this.landing, t),
      z: lerp(this.previous.z, now.z, t),
    };
  }

  shoot(): Shot {
    const timing = classifyShot(this.accurate, this.time - this.accurateSince);
    let yaw = this.yaw;
    let pitch = this.pitch;
    if (timing === "early") {
      const excess = this.player.grounded
        ? clamp((this.speed - this.accurateSpeed) / (this.config.runSpeed - this.accurateSpeed), 0, 1)
        : 1;
      const radius = Math.sqrt(this.random()) * MAX_MOVING_SPREAD * (0.25 + 0.75 * excess);
      const angle = this.random() * Math.PI * 2;
      yaw += Math.cos(angle) * radius;
      pitch += Math.sin(angle) * radius;
    }
    const dir = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    const from = this.eyePosition();
    const d = raycast(from, dir, this.map.boxes);
    this.shots[timing] += 1;
    this.lastShot = {
      id: ++this.shotCount,
      timing,
      speed: this.speed,
      impact: d === null ? null : { x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d },
    };
    return this.lastShot;
  }

  protected teleport(to: Vec3, yaw: number) {
    this.player.position = { ...to };
    this.previous = { ...to };
    this.yaw = yaw;
  }

  reset() {
    this.kick = { pitch: 0, yaw: 0 };
    this.player = createPlayer(this.map.spawn, this.config);
    this.previous = { ...this.map.spawn };
    this.previousEye = this.player.eye;
    this.yaw = this.map.spawnYaw;
    this.pitch = 0;
    this.landing = 0;
    this.accurateSince = this.time - STILL_AFTER - 1;
    this.lastShot = null;
    this.shots = { early: 0, window: 0, late: 0, still: 0 };
  }
}
