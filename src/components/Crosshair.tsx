import type { Settings } from "@/stores/settings";

export function Crosshair({ color, length, gap, thickness, dot }: Settings["crosshair"]) {
  const size = (length + gap + thickness) * 2 + 4;
  const c = size / 2, t = thickness;
  const bars = [
    [c - t / 2, c - gap - length, t, length], [c - t / 2, c + gap, t, length],
    [c - gap - length, c - t / 2, length, t], [c + gap, c - t / 2, length, t],
    ...(dot ? [[c - t / 2, c - t / 2, t, t]] : []),
  ];
  return (
    <svg width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      {bars.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={color} />)}
    </svg>
  );
}
