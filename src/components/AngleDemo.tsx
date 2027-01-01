"use client";
import { useEffect, useRef } from "react";

type P = [number, number];
const W = 900, H = 420;
/** Solid blocks seen from above: x, y, width, height. */
const WALLS = [[0, 0, W, 14], [0, H - 14, W, 14], [0, 0, 14, H], [W - 14, 0, 14, H],
  [250, 0, 40, 240], [470, 200, 40, 220], [620, 90, 90, 60]] as const;
const ENEMIES: P[] = [[330, 50], [560, 375], [760, 75]];

function cast(x: number, y: number, a: number) {
  const dx = Math.cos(a), dy = Math.sin(a);
  let best = 2000;
  for (const [wx, wy, ww, wh] of WALLS) {
    const tx = [(wx - x) / dx, (wx + ww - x) / dx], ty = [(wy - y) / dy, (wy + wh - y) / dy];
    const near = Math.max(Math.min(...tx), Math.min(...ty)), far = Math.min(Math.max(...tx), Math.max(...ty));
    if (near <= far && near > 0 && near < best) best = near;
  }
  return best;
}

/** Top-down view: move along the lane and watch which angles open up. */
export function AngleDemo() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext("2d")!;
    const draw = (px: number) => {
      const x = Math.min(440, Math.max(40, px)), y = 330;
      g.fillStyle = "#212429";
      g.fillRect(0, 0, W, H);
      g.beginPath();
      for (let i = 0; i <= 1440; i++) {
        const a = (i / 1440) * Math.PI * 2 + 1e-4, d = cast(x, y, a);
        g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      g.fillStyle = "#4a2629";
      g.fill();
      g.fillStyle = "#6b727d";
      for (const [wx, wy, ww, wh] of WALLS) g.fillRect(wx, wy, ww, wh);
      for (const [ex, ey] of ENEMIES) {
        const seen = cast(x, y, Math.atan2(ey - y, ex - x)) > Math.hypot(ex - x, ey - y);
        g.beginPath();
        g.arc(ex, ey, 11, 0, 7);
        g.lineWidth = 3;
        g.strokeStyle = g.fillStyle = seen ? "#ff5a5e" : "#6b727d";
        if (seen) {
          g.fill();
          g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
        } else g.stroke();
      }
      g.fillStyle = "#eceef0";
      g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill();
    };
    draw(300);
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      draw(((e.clientX - r.left) / r.width) * W);
    };
    canvas.addEventListener("pointermove", move);
    return () => canvas.removeEventListener("pointermove", move);
  }, []);
  return (
    <canvas ref={ref} width={W} height={H} className="w-full touch-pan-y"
      aria-label="Top-down diagram. Moving past a corner reveals one enemy position at a time." role="img" />
  );
}
