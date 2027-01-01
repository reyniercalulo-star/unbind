import { MAX_PARTS, type ScoreParts } from "@/engine/scoring/score";
import type { RunResult } from "@/engine/siteRun";
import { SiteMap2D } from "./SiteMap2D";

const PARTS: [keyof ScoreParts, string, string][] = [
  ["placement", "Crosshair placement", "Keep your crosshair at head height on the next corner before you reach it."],
  ["timing", "Stop timing", "Tap the opposite key and fire as soon as you stop."],
  ["accuracy", "Accuracy", "Slow down your first shot and aim for the head."],
  ["isolation", "Angle isolation", "Step out in smaller slices so only one enemy can see you."],
  ["speed", "Speed", "Move between safe corners without pausing."],
];

export function RunReport({ result: r, entry, best }: { result: RunResult; entry: string; best: boolean }) {
  const weakest = PARTS.reduce((a, b) => (r.parts[a[0]] / MAX_PARTS[a[0]] <= r.parts[b[0]] / MAX_PARTS[b[0]] ? a : b));
  const percent = r.shots ? Math.round((r.hits / r.shots) * 100) : 0;
  return (
    <div className="grid gap-8 md:grid-cols-[1fr_15rem]">
      <div>
        <h1 className="display text-5xl">{r.won ? "Site cleared" : `Killed from: ${r.killedBy}`}</h1>
        <p className="mt-3 text-lg"><span className="display text-6xl tabular-nums" data-testid="score">{r.score}</span> of 1,000{best && <span className="ml-3 text-[#4df3e0]">New best</span>}</p>
        <p className="mt-1 text-dim">
          {r.kills} of {r.enemies.length} enemies, {r.seconds.toFixed(1)} s, {percent}% of shots hit, {r.headshotKills} headshot {r.headshotKills === 1 ? "kill" : "kills"}.
          {!r.won && " Dying scales your score by how much you cleared."}
        </p>
        <dl className="mt-5 space-y-2">
          {PARTS.map(([key, label]) => (
            <div key={key} className="grid grid-cols-[10rem_1fr_5rem] items-center gap-3">
              <dt>{label}</dt>
              <dd className="h-2 bg-line"><div className="h-full bg-red" style={{ width: `${(r.parts[key] / MAX_PARTS[key]) * 100}%` }} /></dd>
              <dd className="text-right tabular-nums">{r.parts[key]} / {MAX_PARTS[key]}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 border-l-4 border-red pl-3"><strong>Work on: {weakest[1].toLowerCase()}.</strong> {weakest[2]}</p>
        <table className="mt-5 w-full text-left">
          <thead className="text-sm text-dim"><tr><th className="font-normal">Enemy</th><th className="font-normal">Crosshair was off by</th><th className="font-normal">Time to kill</th></tr></thead>
          <tbody>
            {r.enemies.map((e, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1.5">{i + 1}. {e.name}</td>
                <td className="tabular-nums">{e.placement === null ? "Not seen" : `${e.placement.toFixed(0)}°`}</td>
                <td className="tabular-nums">{e.secondsToKill === null ? "Alive" : `${e.secondsToKill.toFixed(2)} s`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SiteMap2D entry={entry} result={r} className="w-full max-md:max-w-60" />
    </div>
  );
}
