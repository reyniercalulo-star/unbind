"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { NO_BUTTONS } from "@/engine/movement/player";
import type { Simulation } from "@/engine/simulation";
import { useSettings, type Action } from "@/stores/settings";

/** Captures the mouse and feeds keyboard and mouse input to a simulation. */
export function usePlayerInput(sim: Simulation, area: RefObject<HTMLDivElement | null>, onRestart: () => void) {
  const running = useRef(false);
  const restart = useRef(onRestart);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { restart.current = onRestart; }, [onRestart]);

  const lock = useCallback(async () => {
    setError("");
    const el = area.current!;
    try {
      // Raw input skips the operating system's mouse acceleration.
      await el.requestPointerLock({ unadjustedMovement: true });
    } catch (e) {
      try {
        if (!(e instanceof DOMException) || e.name !== "NotSupportedError") throw e;
        await el.requestPointerLock();
      } catch {
        setError("The browser did not capture the mouse. Wait a second, then try again.");
      }
    }
  }, [area]);

  const fullscreen = useCallback(async () => {
    try { await area.current!.requestFullscreen(); } catch { /* still playable in a window */ }
    await lock();
  }, [area, lock]);

  useEffect(() => {
    const release = () => { sim.buttons = { ...NO_BUTTONS }; sim.release(); };
    const onLock = () => {
      running.current = document.pointerLockElement === area.current;
      setPlaying(running.current);
      if (!running.current) release();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!running.current) return;
      const { keys } = useSettings.getState();
      const down = e.type === "keydown";
      for (const action of Object.keys(keys) as Action[]) {
        if (keys[action] !== e.code) continue;
        e.preventDefault();
        if (action === "reload") { if (down) sim.reload(); }
        else if (action === "restart") { if (down && !e.repeat) restart.current(); }
        else sim.buttons[action] = down;
      }
    };
    const onMove = (e: MouseEvent) => { if (running.current) sim.look(e.movementX, e.movementY, useSettings.getState().sensitivity); };
    const onDown = (e: MouseEvent) => { if (running.current && e.button === 0) sim.press(); };
    const onUp = (e: MouseEvent) => { if (e.button === 0) sim.release(); };
    document.addEventListener("pointerlockchange", onLock);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", release);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("pointerlockchange", onLock);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", release);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("mouseup", onUp);
    };
  }, [sim, area]);

  return { running, playing, error, lock, fullscreen };
}
