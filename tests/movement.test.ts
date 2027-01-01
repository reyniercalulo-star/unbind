import { describe, expect, it } from "vitest";
import { Simulation, STEP, type MapData } from "@/engine/simulation";
import { NO_BUTTONS, type Buttons } from "@/engine/movement/player";
import { testRoom } from "@/content/maps/testRoom";

const floor: MapData = {
  id: "floor", spawn: { x: 0, y: 0.001, z: 0 }, spawnYaw: 0,
  boxes: [{ min: { x: -500, y: -1, z: -500 }, max: { x: 500, y: 0, z: 500 } }],
};
const hold = (b: Partial<Buttons>): Buttons => ({ ...NO_BUTTONS, ...b });
function run(sim: Simulation, b: Partial<Buttons>, seconds: number, fps = 128) {
  sim.buttons = hold(b);
  for (let i = 0; i < Math.round(seconds * fps); i++) sim.advance(1 / fps);
}
function msUntilAccurate(b: Partial<Buttons>) {
  const sim = new Simulation(floor);
  run(sim, { right: true }, 1);
  sim.buttons = hold(b);
  let n = 0;
  while (!sim.accurate && n < 500) { sim.advance(STEP); n++; }
  return n * STEP * 1000;
}

describe("movement", () => {
  it("reaches run speed and does not exceed it, diagonals included", () => {
    for (const b of [{ forward: true }, { forward: true, right: true }]) {
      const sim = new Simulation(floor);
      run(sim, b, 1);
      expect(sim.speed).toBeGreaterThan(5.3);
      expect(sim.speed).toBeLessThanOrEqual(5.4001);
    }
  });
  it("moves forward along the view direction", () => {
    const sim = new Simulation(floor);
    sim.yaw = Math.PI / 2;
    run(sim, { forward: true }, 1);
    expect(sim.player.position.x).toBeLessThan(-3);
    expect(Math.abs(sim.player.position.z)).toBeLessThan(0.01);
  });
  it("counter-strafing stops much faster than releasing the key", () => {
    const release = msUntilAccurate({});
    const counter = msUntilAccurate({ left: true });
    console.log(`release ${release.toFixed(0)} ms, counter-strafe ${counter.toFixed(0)} ms`);
    expect(counter).toBeLessThan(release * 0.5);
  });
  it("gives the same result at 60, 144 and 165 FPS", () => {
    const ends = [60, 144, 165].map((fps) => {
      const sim = new Simulation(floor);
      run(sim, { forward: true, right: true }, 2, fps);
      return sim.eyePosition();
    });
    for (const e of ends) {
      expect(e.x).toBeCloseTo(ends[0]!.x, 1);
      expect(e.z).toBeCloseTo(ends[0]!.z, 1);
    }
  });
  it("draws even motion at 165 FPS", () => {
    const sim = new Simulation(floor);
    run(sim, { forward: true }, 1, 165);
    const moves: number[] = [];
    let last = sim.eyePosition().z;
    for (let i = 0; i < 165; i++) {
      sim.advance(1 / 165);
      const z = sim.eyePosition().z;
      moves.push(last - z);
      last = z;
    }
    expect(Math.max(...moves) - Math.min(...moves)).toBeLessThan(1e-4);
  });
  it("slides along a wall", () => {
    const sim = new Simulation(testRoom);
    sim.yaw = Math.PI / 4;
    run(sim, { forward: true }, 4);
    const start = { ...sim.player.position };
    sim.yaw = -Math.PI * 0.75 - 0.6;
    run(sim, { forward: true }, 0.6);
    expect(Math.hypot(sim.player.position.x - start.x, sim.player.position.z - start.z)).toBeGreaterThan(1);
  });
  it("never leaves the room under random input", () => {
    const sim = new Simulation(testRoom, undefined, 7);
    let n = 12345;
    const bit = () => ((n = (n * 1103515245 + 12345) & 0x7fffffff) >> 16) % 2 === 1;
    for (let i = 0; i < 600; i++) {
      sim.yaw += (bit() ? 1 : -1) * 0.7;
      run(sim, { forward: bit(), left: bit(), right: bit(), jump: bit(), crouch: bit() }, 0.2, 60);
      const p = sim.player.position;
      expect(Math.abs(p.x)).toBeLessThan(15.5);
      expect(Math.abs(p.z)).toBeLessThan(15.5);
      expect(p.y).toBeGreaterThanOrEqual(0);
    }
  });
  it("jumps once per press and can clear a low crate", () => {
    const sim = new Simulation(floor);
    let top = 0, jumps = 0, was = true;
    sim.buttons = hold({ jump: true });
    for (let i = 0; i < 256; i++) {
      sim.advance(STEP);
      top = Math.max(top, sim.player.position.y);
      if (was && !sim.player.grounded) jumps++;
      was = sim.player.grounded;
    }
    expect(top).toBeGreaterThan(0.85);
    expect(jumps).toBe(1);
  });
});

describe("aiming and shooting", () => {
  it("turns 360 degrees for the expected mouse distance", () => {
    const sim = new Simulation(floor);
    sim.look(360 / (0.07 * 0.4), 0, 0.4);
    expect(Math.abs(sim.yaw)).toBeCloseTo(Math.PI * 2, 6);
  });
  it("labels early, in-window, late and standing shots", () => {
    const sim = new Simulation(floor);
    expect(sim.shoot().timing).toBe("still");
    run(sim, { right: true }, 1);
    expect(sim.shoot().timing).toBe("early");
    sim.buttons = hold({ left: true });
    while (!sim.accurate) sim.advance(STEP);
    sim.buttons = hold({});
    expect(sim.shoot().timing).toBe("window");
    run(sim, {}, 0.5);
    expect(sim.shoot().timing).toBe("late");
  });
  it("sends an accurate shot exactly to the crosshair", () => {
    const sim = new Simulation(testRoom);
    const shot = sim.shoot();
    expect(shot.impact!.x).toBeCloseTo(0, 6);
    expect(shot.impact!.z).toBeCloseTo(3.25, 6);
  });
  it("keeps shot ids unique after a restart, so every impact is drawn", () => {
    const sim = new Simulation(testRoom);
    const first = sim.shoot().id;
    sim.reset();
    expect(sim.lastShot).toBeNull();
    expect(sim.shoot().id).not.toBe(first);
  });
  it("treats a jumping shot as early", () => {
    const sim = new Simulation(floor);
    run(sim, { jump: true }, 0.1);
    expect(sim.shoot().timing).toBe("early");
  });
});
