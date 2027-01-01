import type { Box, Vec3 } from "../core/math";
import type { MovementConfig } from "./config";

export interface Buttons {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  walk: boolean;
  crouch: boolean;
  jump: boolean;
}

export const NO_BUTTONS: Buttons = {
  forward: false, back: false, left: false, right: false, walk: false, crouch: false, jump: false,
};

export interface PlayerState {
  /** Centre of the feet. */
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  crouched: boolean;
  eye: number;
  jumpHeld: boolean;
}

const SKIN = 1e-4;

export function createPlayer(spawn: Vec3, cfg: MovementConfig): PlayerState {
  return {
    position: { ...spawn },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    crouched: false,
    eye: cfg.standEye,
    jumpHeld: false,
  };
}

export const horizontalSpeed = (p: PlayerState) => Math.hypot(p.velocity.x, p.velocity.z);

function overlaps(pos: Vec3, height: number, r: number, b: Box) {
  return (
    pos.x + r > b.min.x && pos.x - r < b.max.x &&
    pos.z + r > b.min.z && pos.z - r < b.max.z &&
    pos.y + height > b.min.y && pos.y < b.max.y
  );
}

/**
 * Moves one axis at a time. Only the blocked axis loses its speed, which is
 * what makes the player slide along a wall instead of sticking to it.
 */
function moveAxis(p: PlayerState, axis: "x" | "y" | "z", dt: number, boxes: readonly Box[], height: number, r: number) {
  const delta = p.velocity[axis] * dt;
  if (delta === 0) return;
  p.position[axis] += delta;
  for (const b of boxes) {
    if (!overlaps(p.position, height, r, b)) continue;
    const low = axis === "y" ? 0 : r;
    const high = axis === "y" ? height : r;
    p.position[axis] = delta > 0 ? b.min[axis] - high - SKIN : b.max[axis] + low + SKIN;
    if (axis === "y" && delta < 0) p.grounded = true;
    p.velocity[axis] = 0;
  }
}

/** Advances the player by one fixed step. */
export function stepPlayer(p: PlayerState, input: Buttons, yaw: number, boxes: readonly Box[], cfg: MovementConfig, dt: number) {
  if (input.crouch) p.crouched = true;
  else if (p.crouched && !boxes.some((b) => overlaps(p.position, cfg.standHeight, cfg.radius, b))) p.crouched = false;
  const height = p.crouched ? cfg.crouchHeight : cfg.standHeight;

  // Opposite keys cancel out, so holding A and D together means "stop".
  const f = Number(input.forward) - Number(input.back);
  const s = Number(input.right) - Number(input.left);
  const length = Math.hypot(f, s);
  const wishX = length ? (-Math.sin(yaw) * f + Math.cos(yaw) * s) / length : 0;
  const wishZ = length ? (-Math.cos(yaw) * f - Math.sin(yaw) * s) / length : 0;
  const maxSpeed = p.crouched ? cfg.crouchSpeed : input.walk ? cfg.walkSpeed : cfg.runSpeed;

  const jumping = p.grounded && input.jump && !p.jumpHeld;
  p.jumpHeld = input.jump;

  if (p.grounded && !jumping) {
    const speed = horizontalSpeed(p);
    if (speed > 0) {
      const next = Math.max(0, speed - Math.max(speed, cfg.stopSpeed) * cfg.friction * dt);
      p.velocity.x *= next / speed;
      p.velocity.z *= next / speed;
    }
  }

  if (length) {
    const along = p.velocity.x * wishX + p.velocity.z * wishZ;
    const rate = p.grounded ? cfg.acceleration : cfg.airAcceleration;
    const push = Math.min(Math.max(0, maxSpeed - along), rate * cfg.runSpeed * dt);
    p.velocity.x += wishX * push;
    p.velocity.z += wishZ * push;
  }

  if (jumping) p.velocity.y = cfg.jumpVelocity;
  p.velocity.y -= cfg.gravity * dt;

  p.grounded = false;
  moveAxis(p, "x", dt, boxes, height, cfg.radius);
  moveAxis(p, "z", dt, boxes, height, cfg.radius);
  moveAxis(p, "y", dt, boxes, height, cfg.radius);

  // Ease the camera between standing and crouching.
  const targetEye = p.crouched ? cfg.crouchEye : cfg.standEye;
  p.eye += (targetEye - p.eye) * (1 - Math.exp(-18 * dt));
}
