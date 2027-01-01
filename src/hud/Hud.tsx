"use client";
import { useEffect, useRef } from "react";
import { Crosshair } from "@/components/Crosshair";
import type { Simulation } from "@/engine/simulation";
import { useSettings } from "@/stores/settings";

const LABEL = {
  early: "Early: still moving", window: "In the stop window", late: "Late: stopped too long", still: "Standing shot",
} as const;

/** Writes straight to the page each frame, so React never re-renders during play. */
export function Hud({ sim }: { sim: Simulation }) {
  const crosshair = useSettings((s) => s.crosshair);
  const showFps = useSettings((s) => s.showFps);
  const speed = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const shot = useRef<HTMLParagraphElement>(null);
  const counts = useRef<HTMLParagraphElement>(null);
  const fps = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let id = 0, frames = 0, since = performance.now(), seen = -1;
    const loop = (now: number) => {
      id = requestAnimationFrame(loop);
      frames++;
      if (now - since >= 500) {
        if (fps.current) fps.current.textContent = `${Math.round((frames * 1000) / (now - since))} FPS`;
        frames = 0;
        since = now;
      }
      speed.current!.textContent = sim.speed.toFixed(1);
      bar.current!.style.transform = `scaleX(${Math.min(1, sim.speed / sim.config.runSpeed)})`;
      bar.current!.style.backgroundColor = sim.accurate ? "#4df3e0" : "#e23b3f";
      const latest = sim.lastShot?.id ?? 0;
      if (latest !== seen) {
        seen = latest;
        shot.current!.textContent = sim.lastShot ? LABEL[sim.lastShot.timing] : "";
        const c = sim.shots;
        counts.current!.textContent = `Early ${c.early}, in window ${c.window}, late ${c.late}`;
      }
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [sim]);

  const chip = "bg-ground/85 px-3 py-1.5";
  return (
    <div className="pointer-events-none absolute inset-0 tabular-nums">
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><Crosshair {...crosshair} /></div>
      {showFps && <p ref={fps} className={`absolute right-4 top-4 ${chip}`} />}
      <div className="absolute bottom-6 left-1/2 w-80 -translate-x-1/2 bg-ground/85 p-3 text-center">
        <p ref={shot} data-testid="shot" className="min-h-7 text-lg font-semibold" />
        <div className="relative mt-1 h-2 bg-line">
          <div ref={bar} className="h-full origin-left" />
          <div className="absolute -inset-y-1 w-0.5 bg-ink" style={{ left: `${sim.config.accurateFraction * 100}%` }} />
        </div>
        <p className="mt-2 text-sm">Speed <span ref={speed} data-testid="speed">0.0</span> m/s. Accurate left of the line.</p>
        <p ref={counts} className="text-sm text-dim" />
      </div>
    </div>
  );
}
