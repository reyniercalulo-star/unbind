/** Units are metres and seconds. These are starting values, tuned by playing. */
export interface MovementConfig {
  runSpeed: number;
  walkSpeed: number;
  crouchSpeed: number;
  /** How hard a held key pushes. Must stay above friction or run speed is never reached. */
  acceleration: number;
  /** How quickly you slow down after releasing a key. */
  friction: number;
  /** Below this speed friction stops weakening, so you come to a clean halt. */
  stopSpeed: number;
  airAcceleration: number;
  jumpVelocity: number;
  gravity: number;
  radius: number;
  standHeight: number;
  crouchHeight: number;
  standEye: number;
  crouchEye: number;
  /** Shots are accurate below this fraction of run speed. */
  accurateFraction: number;
}

export const DEFAULT_MOVEMENT: MovementConfig = {
  runSpeed: 5.4,
  walkSpeed: 2.8,
  crouchSpeed: 2.4,
  acceleration: 9,
  friction: 6,
  stopSpeed: 2,
  airAcceleration: 1.2,
  jumpVelocity: 6.3,
  gravity: 20,
  radius: 0.35,
  standHeight: 1.8,
  crouchHeight: 1.25,
  standEye: 1.62,
  crouchEye: 1.1,
  accurateFraction: 0.3,
};
