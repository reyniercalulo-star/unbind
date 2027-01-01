"use client";
import { useSettings } from "@/stores/settings";
import { Range } from "./Field";

export function FeelControls() {
  const s = useSettings();
  return (
    <>
      <Range label="Acceleration" hint="Higher starts and counter-strafes faster" value={s.acceleration}
        min={7} max={14} step={0.5} onChange={(acceleration) => s.update({ acceleration })} />
      <Range label="Friction" hint="Higher stops faster when you let go" value={s.friction}
        min={3} max={6.5} step={0.25} onChange={(friction) => s.update({ friction })} />
    </>
  );
}
