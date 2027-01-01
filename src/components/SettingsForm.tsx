"use client";
import { useEffect, useState } from "react";
import { cmPer360, useSettings, type Action } from "@/stores/settings";
import { Crosshair } from "./Crosshair";
import { FeelControls } from "./FeelControls";
import { Range, Toggle } from "./Field";

const ACTIONS: [Action, string][] = [
  ["forward", "Move forward"], ["back", "Move back"], ["left", "Strafe left"], ["right", "Strafe right"],
  ["walk", "Walk"], ["crouch", "Crouch"], ["jump", "Jump"],
  ["reload", "Reload"], ["restart", "Restart run"],
];
const keyName = (code: string) =>
  code.replace(/^Key|^Digit/, "").replace(/([a-z])([A-Z])/g, "$1 $2");

export function SettingsForm() {
  const s = useSettings();
  const [waiting, setWaiting] = useState<Action | null>(null);

  useEffect(() => {
    if (!waiting) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.code !== "Escape") useSettings.getState().bind(waiting, e.code);
      setWaiting(null);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [waiting]);

  const section = "border-t border-line pt-5";
  return (
    <div className="mt-8 grid gap-x-14 gap-y-10 md:grid-cols-2">
      <section className={section}>
        <h2 className="text-2xl font-semibold">Aim</h2>
        <Range label="Sensitivity" value={s.sensitivity} min={0.05} max={3} step={0.001} onChange={(sensitivity) => s.update({ sensitivity })} />
        <Range label="Mouse DPI" hint="Used only to work out the distance below" value={s.dpi} min={200} max={6400} step={50} onChange={(dpi) => s.update({ dpi })} />
        <p className="text-dim">A full turn takes {cmPer360(s.sensitivity, s.dpi).toFixed(1)} cm of mouse movement.</p>
      </section>

      <section className={section}>
        <h2 className="text-2xl font-semibold">Crosshair</h2>
        <div className="mt-3 grid h-28 place-items-center bg-[#7d848e]"><Crosshair {...s.crosshair} /></div>
        <label className="flex items-center justify-between py-3">Color
          <input type="color" value={s.crosshair.color} onChange={(e) => s.setCrosshair({ color: e.target.value })} className="h-8 w-14 bg-transparent" />
        </label>
        <Range label="Length" value={s.crosshair.length} min={0} max={20} step={1} onChange={(length) => s.setCrosshair({ length })} />
        <Range label="Gap" value={s.crosshair.gap} min={0} max={20} step={1} onChange={(gap) => s.setCrosshair({ gap })} />
        <Range label="Thickness" value={s.crosshair.thickness} min={1} max={8} step={1} onChange={(thickness) => s.setCrosshair({ thickness })} />
        <Toggle label="Center dot" checked={s.crosshair.dot} onChange={(dot) => s.setCrosshair({ dot })} />
      </section>

      <section className={section}>
        <h2 className="text-2xl font-semibold">Keys</h2>
        {ACTIONS.map(([action, label]) => (
          <div key={action} className="flex items-center justify-between py-2">
            {label}
            <button type="button" onClick={() => setWaiting(action)} aria-label={`Change key for ${label}`}
              className="min-w-36 border border-line bg-panel px-3 py-1.5 hover:border-ink">
              {waiting === action ? "Press a key" : keyName(s.keys[action])}
            </button>
          </div>
        ))}
        <p className="mt-2 text-sm text-dim">
          Browsers close the tab on Ctrl+W. If you crouch with Ctrl, play in full screen or choose another crouch key.
        </p>
      </section>

      <section className={section}>
        <h2 className="text-2xl font-semibold">Movement feel</h2>
        <FeelControls />
        <h2 className="mt-8 border-t border-line pt-5 text-2xl font-semibold">Graphics and sound</h2>
        <Range label="Volume" value={s.volume} min={0} max={1} step={0.05} onChange={(volume) => s.update({ volume })} />
        <Range label="Render scale" hint="Lower this if your frame rate drops" value={s.renderScale} min={0.5} max={1} step={0.05} onChange={(renderScale) => s.update({ renderScale })} />
        <Toggle label="Show frame rate" checked={s.showFps} onChange={(showFps) => s.update({ showFps })} />
      </section>

      <div className="border-t border-line pt-5 md:col-span-2">
        <button type="button" onClick={s.reset} className="border border-line px-5 py-2.5 hover:border-ink">Reset all settings</button>
        <p className="mt-3 text-dim">Changes save automatically in this browser.</p>
      </div>
    </div>
  );
}
