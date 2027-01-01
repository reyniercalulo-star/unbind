export type ShotTiming = "early" | "window" | "late" | "still";

export const LATE_AFTER = 0.25;
/** After this long, you were simply standing still, not stopping to shoot. */
export const STILL_AFTER = 1;

export function classifyShot(accurate: boolean, secondsSinceStop: number): ShotTiming {
  if (!accurate) return "early";
  if (secondsSinceStop <= LATE_AFTER) return "window";
  return secondsSinceStop <= STILL_AFTER ? "late" : "still";
}
