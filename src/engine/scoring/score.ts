import { clamp } from "../core/math";

export interface RunFacts {
  won: boolean;
  seconds: number;
  targetSeconds: number;
  enemies: number;
  kills: number;
  headshotKills: number;
  shots: number;
  hits: number;
  /** Timing of the first shot of each burst. */
  bursts: { early: number; window: number; late: number; still: number };
  placements: number[];
  exposedSeconds: number;
  isolatedSeconds: number;
}

export interface ScoreParts {
  placement: number;
  timing: number;
  accuracy: number;
  isolation: number;
  speed: number;
}

export const MAX_PARTS: ScoreParts = { placement: 300, timing: 200, accuracy: 200, isolation: 150, speed: 150 };

/** Full marks within 2 degrees of the head, none at 25 or more. */
export const placementShare = (degrees: number) => clamp(1 - (degrees - 2) / 23, 0, 1);

export function scoreRun(f: RunFacts): { total: number; parts: ScoreParts } {
  const ratio = (a: number, b: number) => (b > 0 ? a / b : 0);
  const b = f.bursts;
  // An unfinished run earns only the share of the site that was cleared.
  const cleared = ratio(f.kills, f.enemies);
  const share: ScoreParts = {
    placement: ratio(f.placements.reduce((sum, d) => sum + placementShare(d), 0), f.placements.length),
    timing: ratio(b.window + 0.5 * (b.late + b.still), b.early + b.window + b.late + b.still),
    accuracy: 0.6 * Math.min(1, ratio(f.hits, f.shots) / 0.6) + 0.4 * ratio(f.headshotKills, f.kills),
    isolation: ratio(f.isolatedSeconds, f.exposedSeconds),
    speed: f.won ? clamp(1 - (f.seconds - f.targetSeconds) / (f.targetSeconds * 1.5), 0, 1) : 0,
  };
  const parts = Object.fromEntries(
    (Object.keys(MAX_PARTS) as (keyof ScoreParts)[]).map((k) => [k, Math.round(share[k] * MAX_PARTS[k] * cleared)]),
  ) as unknown as ScoreParts;
  return { total: Object.values(parts).reduce((a, c) => a + c, 0), parts };
}
