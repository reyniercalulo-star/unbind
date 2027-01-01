import type { Box } from "@/engine/core/math";
import type { MapData } from "@/engine/simulation";

/** Centre x/z, size x/z, height, and optional base height. */
const block = (x: number, z: number, w: number, d: number, h: number, y = 0): Box => ({
  min: { x: x - w / 2, y, z: z - d / 2 },
  max: { x: x + w / 2, y: y + h, z: z + d / 2 },
});

/** A plain room for tuning movement. It is not a playable map. */
export const testRoom: MapData = {
  id: "test-room",
  spawn: { x: 0, y: 0.001, z: 13 },
  spawnYaw: 0,
  boxes: [
    block(0, 0, 32, 32, 1, -1),
    block(0, -16, 33, 1, 4), block(0, 16, 33, 1, 4),
    block(-16, 0, 1, 33, 4), block(16, 0, 1, 33, 4),
    // Doorway wall: peek left and right through the gaps
    block(-10, 3, 9, 0.5, 3.2), block(0, 3, 7, 0.5, 3.2), block(10, 3, 9, 0.5, 3.2),
    // Corridor with two tight corners
    block(-7, -3, 0.5, 8, 3.2), block(-11.5, -7, 4, 0.5, 3.2),
    // Cover: two jumpable crates and one tall one
    block(5, -3, 1.4, 1.4, 0.8), block(6.4, -3, 1.4, 1.4, 1.6), block(1, -8, 1.6, 1.6, 2.2),
    // Low beam: crouch to pass
    block(11, -8, 6, 0.6, 1.9, 1.35),
  ],
};
