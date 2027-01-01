"use client";
import { useEffect, useRef } from "react";
import { Crosshair } from "@/components/Crosshair";
import type { SiteRun } from "@/engine/siteRun";
import { useSettings } from "@/stores/settings";

const TIMING = { early: "Early", window: "In the stop window", late: "Late", still: "Standing" } as const;

/** Writes straight to the page each frame, so React never re-renders during play. */
export function RunHud({ run }: { run: SiteRun }) {
  const crosshair = useSettings((s) => s.crosshair);
  const showFps = useSettings((s) => s.showFps);
  const el = useRef<Record<string, HTMLElement | null>>({});
  const ref = (name: string) => (node: HTMLElement | null) => { el.current[name] = node; };

  useEffect(() => {
    let id = 0, frames = 0, since = performance.now(), hitUntil = 0, timingUntil = 0;
    const text = (name: string, value: string) => { const n = el.current[name]; if (n && n.textContent !== value) n.textContent = value; };
    const off = run.on((e) => {
      const now = performance.now();
      if (e.type === "hit") {
        hitUntil = now + (e.killed ? 260 : 110);
        el.current.hit!.style.color = e.killed ? "#ff5a5e" : e.zone === "head" ? "#ffc93c" : "#ffffff";
      } else if (e.type === "shot" && run.lastShot) { text("timing", TIMING[run.lastShot.timing]); timingUntil = now + 1100; }
      else if (e.type === "start") timingUntil = hitUntil = 0;
    });
    const loop = (now: number) => {
      id = requestAnimationFrame(loop);
      frames++;
      if (now - since >= 500) { text("fps", `${Math.round((frames * 1000) / (now - since))} FPS`); frames = 0; since = now; }
      text("health", String(Math.ceil(run.health)));
      text("ammo", run.reloading > 0 ? "Reloading" : String(run.ammo));
      text("left", String(run.enemiesLeft));
      text("time", run.elapsed.toFixed(1));
      el.current.hit!.style.opacity = now < hitUntil ? "1" : "0";
      el.current.timing!.style.opacity = now < timingUntil ? "1" : "0";
      const hurt = run.lastHurt, age = hurt ? run.clock - hurt.at : 9;
      el.current.hurt!.style.opacity = String(Math.max(0, 1 - age / 0.7));
      if (hurt && age < 0.8) {
        const p = run.player.position, angle = Math.atan2(-(hurt.from.x - p.x), -(hurt.from.z - p.z)) - run.yaw;
        el.current.arc!.style.transform = `rotate(${-angle}rad)`;
      }
    };
    id = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(id); off(); };
  }, [run]);

  const chip = "bg-ground/80 px-4 py-2";
  return (
    <div className="pointer-events-none absolute inset-0 tabular-nums">
      <div ref={ref("hurt")} className="absolute inset-0 opacity-0" style={{ boxShadow: "inset 0 0 140px 30px rgba(190,20,24,.65)" }}>
        <div ref={ref("arc")} className="absolute left-1/2 top-1/2 size-0">
          <svg width="300" height="300" className="absolute -left-[150px] -top-[150px]" aria-hidden="true">
            <path d="M 110 42 A 115 115 0 0 1 190 42" fill="none" stroke="#ff5a5e" strokeWidth="9" />
          </svg>
        </div>
      </div>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><Crosshair {...crosshair} /></div>
      <svg ref={ref("hit") as unknown as React.Ref<SVGSVGElement>} width="44" height="44" viewBox="0 0 44 44" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0" aria-hidden="true">
        <path d="M8 8l8 8M36 8l-8 8M8 36l8-8M36 36l-8-8" stroke="currentColor" strokeWidth="3" />
      </svg>
      <p ref={ref("timing")} data-testid="timing" className="absolute left-1/2 top-[58%] -translate-x-1/2 bg-ground/70 px-3 py-0.5 text-lg opacity-0" />
      {showFps && <p ref={ref("fps")} className={`absolute right-4 top-4 ${chip}`} />}
      <div className={`absolute left-1/2 top-4 flex -translate-x-1/2 gap-6 text-lg ${chip}`}>
        <p><span ref={ref("left")} data-testid="left" className="font-semibold" /> enemies left</p>
        <p><span ref={ref("time")} className="font-semibold" /> s</p>
      </div>
      <p className={`absolute bottom-6 left-6 ${chip}`}><span className="text-dim">Health </span><span ref={ref("health")} data-testid="health" className="display text-4xl" /></p>
      <p className={`absolute bottom-6 right-6 ${chip}`}><span className="text-dim">Ammo </span><span ref={ref("ammo")} data-testid="ammo" className="display text-4xl" /></p>
    </div>
  );
}
