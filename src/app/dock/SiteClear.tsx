"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sound } from "@/audio/sound";
import { RunReport } from "@/components/RunReport";
import { SiteMap2D } from "@/components/SiteMap2D";
import { riverDock } from "@/content/maps/riverDock";
import { DEFAULT_MOVEMENT } from "@/engine/movement/config";
import { SiteRun, type RunResult } from "@/engine/siteRun";
import { WEAPONS, type WeaponId } from "@/engine/weapons/weapons";
import { RunHud } from "@/hud/RunHud";
import { usePlayerInput } from "@/input/usePlayerInput";
import { loadDock, type DockWorld } from "@/render/dock/build";
import { DockScene } from "@/render/dock/DockScene";
import { useHistory } from "@/stores/history";
import { useSettings } from "@/stores/settings";

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export default function SiteClear() {
  const [run] = useState(() => new SiteRun(riverDock));
  const area = useRef<HTMLDivElement>(null);
  const sound = useRef<Sound | null>(null);
  const [world, setWorld] = useState<DockWorld | null>(null);
  const [status, setStatus] = useState("Loading the site");
  const [failed, setFailed] = useState(false);
  const [entry, setEntry] = useState("boiler");
  const [weapon, setWeapon] = useState<WeaponId>("rook");
  const [paused, setPaused] = useState(false);
  const [report, setReport] = useState<{ result: RunResult; best: boolean } | null>(null);
  const best = useHistory((s) => s.best[`${entry}:${weapon}`]);
  const acceleration = useSettings((s) => s.acceleration);
  const friction = useSettings((s) => s.friction);
  const renderScale = useSettings((s) => s.renderScale);

  const fresh = useCallback(() => {
    run.begin(entry, weapon, newSeed());
    setReport(null);
  }, [run, entry, weapon]);
  const { running, playing, error, lock, fullscreen } = usePlayerInput(run, area, fresh);

  useEffect(() => { run.config = { ...DEFAULT_MOVEMENT, acceleration, friction }; }, [run, acceleration, friction]);
  useEffect(() => {
    let live = true;
    loadDock((t) => { if (live) setStatus(t); }).then((w) => { if (live) setWorld(w); }, (e) => { console.error(e); if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (playing) setPaused(true); }, [playing]);
  useEffect(() => {
    const s = new Sound(run, () => useSettings.getState().volume);
    sound.current = s;
    const offSound = run.on(s.handle);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const offEnd = run.on((e) => {
      if (e.type === "start") clearTimeout(timer);
      if (e.type !== "end") return;
      const isBest = e.result.won && useHistory.getState().record(`${run.entry.id}:${run.weapon.id}`, e.result.score);
      // A short pause lets the last shot land before the report opens.
      timer = setTimeout(() => {
        setReport({ result: e.result, best: isBest });
        setPaused(false);
        document.exitPointerLock();
      }, 900);
    });
    return () => { clearTimeout(timer); offSound(); offEnd(); s.stop(); };
  }, [run]);

  const begin = (full: boolean) => { fresh(); sound.current?.start(); void (full ? fullscreen() : lock()); };
  const resume = () => { sound.current?.start(); void lock(); };
  const primary = "bg-red px-6 py-3 text-lg font-semibold text-white hover:bg-[#c92f33]";
  const secondary = "border border-line px-6 py-3 text-lg hover:border-ink";

  if (!world) return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      {failed ? <p role="alert">The site could not be built. Reload the page to try again.</p>
        : <p role="status" className="text-xl">{status}</p>}
    </main>
  );

  return (
    <div ref={area} className="fixed inset-0 select-none overflow-hidden">
      <DockScene run={run} running={running} world={world} renderScale={renderScale} />
      <RunHud run={run} />
      {!playing && (
        <div className="absolute inset-0 overflow-auto bg-ground/75 p-5">
          <div className="mx-auto my-4 w-full max-w-4xl bg-panel p-7">
            {report ? (
              <>
                <RunReport result={report.result} entry={run.entry.id} best={report.best} />
                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" className={primary} onClick={() => begin(false)}>Run again</button>
                  <button type="button" className={secondary} onClick={() => setReport(null)}>Change entry or weapon</button>
                </div>
              </>
            ) : (
              <div className="grid gap-8 md:grid-cols-[1fr_15rem]">
                <div>
                  <h1 className="display text-5xl">River Dock</h1>
                  <p className="mt-2 text-dim">Clear every sentry on the site. Three to five hold different angles each run, and they shoot back.</p>
                  <fieldset className="mt-5">
                    <legend className="text-xl font-semibold">Entry</legend>
                    {riverDock.entries.map((e) => (
                      <label key={e.id} className="mt-2 flex cursor-pointer gap-3 border border-line p-3 has-checked:border-red has-checked:bg-ground">
                        <input type="radio" name="entry" checked={entry === e.id} onChange={() => { setEntry(e.id); setPaused(false); }} className="accent-red" />
                        <span><strong>{e.name}</strong><span className="block text-dim">{e.summary}</span></span>
                      </label>
                    ))}
                  </fieldset>
                  <fieldset className="mt-5">
                    <legend className="text-xl font-semibold">Weapon</legend>
                    {Object.values(WEAPONS).map((w) => (
                      <label key={w.id} className="mt-2 flex cursor-pointer gap-3 border border-line p-3 has-checked:border-red has-checked:bg-ground">
                        <input type="radio" name="weapon" checked={weapon === w.id} onChange={() => { setWeapon(w.id); setPaused(false); }} className="accent-red" />
                        <span><strong>{w.name}</strong><span className="block text-dim">{w.role}</span></span>
                      </label>
                    ))}
                  </fieldset>
                  {error && <p role="alert" className="mt-4 text-[#ff8a8d]">{error}</p>}
                  <div className="mt-6 flex flex-wrap gap-3">
                    {paused && <button type="button" className={primary} onClick={resume}>Resume</button>}
                    <button type="button" className={paused ? secondary : primary} onClick={() => begin(true)}>{paused ? "New run, full screen" : "Start full screen"}</button>
                    <button type="button" className={secondary} onClick={() => begin(false)}>{paused ? "New run in window" : "Start in window"}</button>
                  </div>
                  <p className="mt-4 text-dim">R reloads, T restarts with new positions, Esc pauses.{best !== undefined && ` Your best with this setup is ${best}.`}</p>
                  <div className="mt-3 flex gap-6">
                    <Link href="/settings" className="underline underline-offset-4">Settings</Link>
                    <Link href="/" className="underline underline-offset-4">Leave</Link>
                  </div>
                </div>
                <SiteMap2D entry={entry} className="w-full max-md:max-w-60" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
