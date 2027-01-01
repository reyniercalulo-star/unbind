import { dockPieces, riverDock } from "@/content/maps/riverDock";
import type { RunResult } from "@/engine/siteRun";

const shapes = dockPieces.filter(({ box: b }) => b.max.y > 0.3 && b.min.y < 1.5 && !(b.min.y < 0 && b.max.y <= 0));

/** Top-down plan of the site. With a result, it shows the route taken and where each enemy stood. */
export function SiteMap2D({ entry, result, className }: { entry?: string; result?: RunResult; className?: string }) {
  const label = result ? "Plan of the site with your route and each enemy" : "Plan of the site";
  return (
    <svg viewBox="-26 -38 50 75" className={className} role="img" aria-label={label}>
      <rect x="-26" y="-38" width="50" height="75" fill="#1d3a42" />
      <rect x="-26" y="-20.4" width="48.4" height="57.4" fill="#3a3f47" />
      <rect x="16" y="-37" width="6.4" height="17" fill="#4a443b" />
      <rect x="0.5" y="-10.5" width="9" height="8" fill="none" stroke="#e3ac2f" strokeWidth="0.3" />
      {shapes.map(({ box: b, look }, i) => (
        <rect key={i} x={b.min.x} y={b.min.z} width={b.max.x - b.min.x} height={b.max.z - b.min.z}
          fill={look === "box" ? "#8b929c" : "#b0905f"} />
      ))}
      {riverDock.entries.filter((e) => !entry || e.id === entry).map((e) => (
        <path key={e.id} d={`M${e.spawn.x} ${e.spawn.z - 1.5}l1.3 2.6h-2.6z`} fill="#eceef0" />
      ))}
      {result && <polyline points={result.path.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join(" ")} fill="none" stroke="#4df3e0" strokeWidth="0.5" strokeLinejoin="round" />}
      {result?.enemies.map((e, i) => (
        <g key={i}>
          <circle cx={e.at.x} cy={e.at.z} r="1.5" fill={e.secondsToKill === null ? "#e23b3f" : "#212429"} stroke="#ff5a5e" strokeWidth="0.35" />
          <text x={e.at.x} y={e.at.z + 0.75} fontSize="2.1" textAnchor="middle" fill="#fff">{i + 1}</text>
        </g>
      ))}
    </svg>
  );
}
