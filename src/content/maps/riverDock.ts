import type { Box } from "@/engine/core/math";
import type { SiteMap } from "@/engine/siteRun";

/**
 * River Dock: an original bombsite. Units are metres, north is -z.
 * The layout is designed from training goals, not from another game's map.
 */
export type Surface = "asphalt" | "concrete" | "brick" | "sheet" | "plank" | "paint" | "plaster" | "wood";
export type Look = "box" | "crate" | "container" | "hidden";
export interface Piece { box: Box; surface: Surface; tint: string; look: Look }

const pieces: Piece[] = [];
type Span = readonly [number, number];
const add = (x: Span, y: Span, z: Span, surface: Surface, tint = "#ffffff", look: Look = "box") => {
  pieces.push({ box: { min: { x: x[0], y: y[0], z: z[0] }, max: { x: x[1], y: y[1], z: z[1] } }, surface, tint, look });
};

const BRICK = "#b5675a", PLASTER = "#c9d0c4", STEEL = "#5c6a74", TEAL = "#2f8285", MUSTARD = "#d49a2c", RUST = "#b2523a", NAVY = "#3b5878";

// Ground, quay and pier
add([-26, 21], [-1, 0], [-20.4, 37], "asphalt", "#9ea3a6");
add([21, 22.4], [-3, 0], [-20.4, 37], "concrete", "#c3c5c0");
add([16, 22.4], [-0.5, 0], [-37, -20.4], "plank", "#a99b87");

// Boiler house shell
const H = 5;
add([-22.4, -22], [0, H], [-6.4, 16.4], "brick", BRICK);
add([-22, -8], [0, H], [-6.4, -6], "brick", BRICK);
add([-22, -19.2], [0, H], [16, 16.4], "brick", BRICK);
add([-17.6, -8], [0, H], [16, 16.4], "brick", BRICK);
add([-19.2, -17.6], [2.4, H], [16, 16.4], "brick", BRICK);
add([-8, -7.6], [0, H], [-6.4, -2.9], "brick", BRICK);
add([-8, -7.6], [0, H], [-1.1, 16.4], "brick", BRICK);
add([-8, -7.6], [2.4, H], [-2.9, -1.1], "brick", BRICK);
// Roof with a skylight over the boiler room
add([-22.4, -7.6], [H, 5.3], [2, 16.4], "sheet", STEEL);
add([-22.4, -7.6], [H, 5.3], [-6.4, -3], "sheet", STEEL);
add([-22.4, -16.2], [H, 5.3], [-3, 2], "sheet", STEEL);
add([-12.2, -7.6], [H, 5.3], [-3, 2], "sheet", STEEL);
// Inside: corridor wall, boiler room wall, pipe alcove
add([-15.4, -15], [0, H], [5, 16], "plaster", PLASTER);
add([-15, -8], [0, H], [5, 5.4], "plaster", PLASTER);
add([-12.4, -10.4], [0, 3], [-3.9, -3.6], "plaster", PLASTER);
add([-12.4, -12.1], [0, 3], [-6, -3.9], "plaster", PLASTER);
// Machinery, drawn in detail by the renderer
add([-21.7, -19.9], [0, 2.3], [7.5, 13], "paint", "#4d7a63", "hidden");
add([-19.1, -16.5], [0, 4.2], [-2.9, -0.3], "paint", "#4d7a63", "hidden");
add([-14.6, -12.6], [0, 1.1], [1.6, 2.6], "paint", "#4d7a63", "hidden");

// Boiler alley, warehouse, outer walls
add([-26, -22], [0, 6], [16.4, 37], "sheet", "#8b9a98");
add([-7.6, 10], [0, 7], [8, 37], "sheet", "#a7b6b4");
add([-22, -7.6], [0, 4.5], [36.4, 37], "concrete", "#b9bcb6");
add([10, 22.4], [0, 4.5], [36.4, 37], "concrete", "#b9bcb6");
add([-21.9, -20.5], [0, 1.4], [20.5, 21.9], "wood", "#c9a877", "crate");
add([-9.1, -7.7], [0, 1.4], [24, 25.4], "wood", "#b99a6b", "crate");
add([-9.1, -7.7], [1.4, 2.8], [24, 25.4], "wood", "#c9a877", "crate");

// Dock lane
add([15.9, 22], [0, 2.59], [16, 18.44], "sheet", MUSTARD, "container");
add([16.3, 22.4], [2.59, 5.18], [16, 18.44], "sheet", NAVY, "container");
add([10, 14], [0, 3.2], [8, 8.4], "concrete", "#c6c9c3");
add([21.2, 22], [0, 3.2], [8, 8.4], "concrete", "#c6c9c3");
add([10.05, 11.45], [0, 1.4], [20.6, 22], "wood", "#c9a877", "crate");
add([10.05, 11.45], [0, 1.4], [22.1, 23.5], "wood", "#b99a6b", "crate");
add([10.05, 11.45], [1.4, 2.8], [21.4, 22.8], "wood", "#c9a877", "crate");
add([18.6, 21], [0, 2.7], [26, 28.6], "paint", "#c8ccc6");

// Yard boundary
add([-8, -7.6], [0, 4], [-20, -6.4], "concrete", "#b9bcb6");
add([-8, 4], [0, 7], [-26, -20], "brick", "#a8604f");
add([13, 16], [0, 3.5], [-20.4, -20], "concrete", "#b9bcb6");

// Yard containers: a bridged gap just wide enough to hold
add([-3, 3.1], [0, 2.59], [0.5, 2.94], "sheet", TEAL, "container");
add([4.3, 10.4], [0, 2.59], [0.5, 2.94], "sheet", RUST, "container");
add([0.5, 6.6], [2.59, 5.18], [0.5, 2.94], "sheet", MUSTARD, "container");

// Site cover
add([3.2, 4.6], [0, 1.4], [-7.7, -6.3], "wood", "#c9a877", "crate");
add([3.2, 4.6], [1.4, 2.8], [-7.7, -6.3], "wood", "#b99a6b", "crate");
add([4.7, 6.1], [0, 1.4], [-7.7, -6.3], "wood", "#b99a6b", "crate");
add([6.2, 7.2], [0, 1], [-7.5, -6.5], "wood", "#c9a877", "crate");
add([-2.2, -0.8], [0, 1.2], [-10.4, -9], "wood", "#b99a6b", "crate");
add([10.3, 11.7], [0, 0.95], [-3.5, -2.9], "paint", "#3f6d8c", "hidden");
add([13.2, 14.6], [0, 1.15], [-10, -7.8], "paint", MUSTARD, "hidden");

// Office: ground-floor room with one doorway
add([4, 8], [0, 3.1], [-14.3, -14], "plaster", "#d8d3c2");
add([9.5, 13], [0, 3.1], [-14.3, -14], "plaster", "#d8d3c2");
add([8, 9.5], [2.3, 3.1], [-14.3, -14], "plaster", "#d8d3c2");
add([4, 4.3], [0, 3.1], [-17.5, -14.3], "plaster", "#d8d3c2");
add([12.7, 13], [0, 3.1], [-17.5, -14.3], "plaster", "#d8d3c2");
add([4, 13], [0, 3.1], [-20, -17.5], "plaster", "#d8d3c2");
add([4, 13], [3.1, 6.2], [-20, -14], "brick", "#a8604f");

// Crane platform and legs
add([-6.5, -2.5], [3, 3.2], [-19, -15], "paint", MUSTARD);
for (const x of [-6.4, -2.9]) for (const z of [-18.9, -15.4]) add([x, x + 0.3], [0, 3], [z, z + 0.3], "paint", MUSTARD);

// Pier cover
add([17, 18.2], [0, 1.05], [-30, -28.8], "wood", "#c9a877", "crate");
add([16.2, 22.2], [0, 3], [-37, -35], "sheet", "#8b9a98");

const clip = (x: Span, z: Span): Box => ({ min: { x: x[0], y: 0, z: z[0] }, max: { x: x[1], y: 12, z: z[1] } });

export const dockPieces: readonly Piece[] = pieces;

const both = ["boiler", "dock"];
export const riverDock: SiteMap = {
  id: "river-dock",
  spawn: { x: -14.5, y: 0.001, z: 31 },
  spawnYaw: 0,
  boxes: pieces.map((p) => p.box),
  clips: [clip([22, 23], [-37, 37]), clip([15, 16], [-37, -20.4])],
  entries: [
    { id: "boiler", name: "Boiler", summary: "Tight indoor route. Close corners, then a doorway onto the site.", spawn: { x: -14.5, y: 0.001, z: 31 }, yaw: 0.2, targetSeconds: 28 },
    { id: "dock", name: "Dock", summary: "Open waterfront. Long sightlines with cover to work around.", spawn: { x: 19.8, y: 0.001, z: 33.5 }, yaw: 0.9, targetSeconds: 28 },
  ],
  positions: [
    { id: "pump", name: "Behind the pump", skill: "Close corner clearing", entries: ["boiler"],
      spots: [{ at: { x: -13.4, y: 0, z: 3.8 } }, { at: { x: -12.3, y: 0, z: 4.1 } }, { at: { x: -13.8, y: 0, z: 3.6 }, crouched: true }] },
    { id: "alcove", name: "Pipe alcove", skill: "Checking behind cover", entries: ["boiler"],
      spots: [{ at: { x: -10.6, y: 0, z: -5.2 } }, { at: { x: -9.3, y: 0, z: -5.3 } }, { at: { x: -10.2, y: 0, z: -5.1 }, crouched: true }] },
    { id: "crane", name: "Crane platform", skill: "Raised head height", entries: both,
      spots: [{ at: { x: -4.3, y: 3.2, z: -15.9 } }, { at: { x: -3.2, y: 3.2, z: -16.4 } }, { at: { x: -5.4, y: 3.2, z: -15.7 } }] },
    { id: "gap", name: "Container gap", skill: "Narrow angle isolation", entries: both,
      spots: [{ at: { x: 3.7, y: 0, z: 1.9 } }, { at: { x: 3.7, y: 0, z: 1.2 } }] },
    { id: "forklift", name: "Forklift", skill: "Partly covered target", entries: both,
      spots: [{ at: { x: 13.9, y: 0, z: -11 } }, { at: { x: 13.5, y: 0, z: -10.7 } }, { at: { x: 12.6, y: 0, z: -10.3 }, crouched: true }] },
    { id: "office", name: "Office doorway", skill: "Medium-range pre-aim", entries: both,
      spots: [{ at: { x: 8.7, y: 0, z: -15.5 } }, { at: { x: 9.9, y: 0, z: -15.4 } }, { at: { x: 7.5, y: 0, z: -15.4 } }] },
    { id: "pier", name: "End of the pier", skill: "Long-range head height", entries: ["dock"],
      spots: [{ at: { x: 19.2, y: 0, z: -31 } }, { at: { x: 17.6, y: 0, z: -31 } }, { at: { x: 20.6, y: 0, z: -28.5 } }] },
  ],
};
