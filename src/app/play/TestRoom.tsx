"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FeelControls } from "@/components/FeelControls";
import { testRoom } from "@/content/maps/testRoom";
import { DEFAULT_MOVEMENT } from "@/engine/movement/config";
import { Simulation } from "@/engine/simulation";
import { Hud } from "@/hud/Hud";
import { usePlayerInput } from "@/input/usePlayerInput";
import { TestRoomScene } from "@/render/TestRoomScene";
import { useSettings } from "@/stores/settings";

export default function TestRoom() {
  const [sim] = useState(() => new Simulation(testRoom));
  const area = useRef<HTMLDivElement>(null);
  const { running, playing, error, lock, fullscreen } = usePlayerInput(sim, area, () => sim.reset());
  const acceleration = useSettings((s) => s.acceleration);
  const friction = useSettings((s) => s.friction);
  const renderScale = useSettings((s) => s.renderScale);

  useEffect(() => { sim.config = { ...DEFAULT_MOVEMENT, acceleration, friction }; }, [sim, acceleration, friction]);

  return (
    <div ref={area} className="fixed inset-0 select-none overflow-hidden">
      <TestRoomScene sim={sim} running={running} renderScale={renderScale} />
      <Hud sim={sim} />
      {!playing && (
        <div className="absolute inset-0 grid place-items-center overflow-auto bg-ground/80 p-5">
          <div className="w-full max-w-lg bg-panel p-7">
            <h1 className="display text-5xl">Test room</h1>
            <p className="mt-3 text-dim">
              Strafe, tap the opposite key to stop, then shoot. The red line on the walls is head height.
              Press T to restart and Esc to pause. You need a mouse and keyboard.
            </p>
            {error && <p role="alert" className="mt-3 text-[#ff8a8d]">{error}</p>}
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={fullscreen} className="bg-red px-6 py-3 text-lg font-semibold text-white hover:bg-[#c92f33]">Play full screen</button>
              <button type="button" onClick={lock} className="border border-line px-6 py-3 text-lg hover:border-ink">Play in window</button>
            </div>
            <h2 className="mt-7 border-t border-line pt-4 text-xl font-semibold">Movement feel</h2>
            <FeelControls />
            <div className="mt-3 flex gap-6">
              <Link href="/settings" className="underline underline-offset-4">All settings</Link>
              <Link href="/" className="underline underline-offset-4">Leave</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
