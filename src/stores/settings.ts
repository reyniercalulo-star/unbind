import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_MOVEMENT } from "@/engine/movement/config";
import type { Buttons } from "@/engine/movement/player";

export type Action = keyof Buttons | "reload" | "restart";

export interface Settings {
  sensitivity: number;
  dpi: number;
  crosshair: { color: string; length: number; gap: number; thickness: number; dot: boolean };
  keys: Record<Action, string>;
  renderScale: number;
  showFps: boolean;
  volume: number;
  acceleration: number;
  friction: number;
}

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 0.4,
  dpi: 800,
  crosshair: { color: "#4DF3E0", length: 6, gap: 3, thickness: 2, dot: false },
  keys: {
    forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD",
    walk: "ShiftLeft", crouch: "ControlLeft", jump: "Space", reload: "KeyR", restart: "KeyT",
  },
  renderScale: 1,
  showFps: true,
  volume: 0.6,
  acceleration: DEFAULT_MOVEMENT.acceleration,
  friction: DEFAULT_MOVEMENT.friction,
};

interface SettingsStore extends Settings {
  update: (patch: Partial<Settings>) => void;
  setCrosshair: (patch: Partial<Settings["crosshair"]>) => void;
  /** Binds a key. If another action used it, the two actions swap keys. */
  bind: (action: Action, code: string) => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
      setCrosshair: (patch) => set((s) => ({ crosshair: { ...s.crosshair, ...patch } })),
      bind: (action, code) =>
        set((s) => {
          const keys = { ...s.keys };
          const other = (Object.keys(keys) as Action[]).find((a) => keys[a] === code);
          if (other) keys[other] = keys[action];
          keys[action] = code;
          return { keys };
        }),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: "unbind-settings",
      version: 1,
      skipHydration: true,
      // Settings saved by an older build may lack newer keys, so fill them in.
      merge: (saved, current) => {
        const old = (saved ?? {}) as Partial<Settings>;
        return {
          ...current, ...old,
          keys: { ...current.keys, ...old.keys },
          crosshair: { ...current.crosshair, ...old.crosshair },
        };
      },
    },
  ),
);

/** Mouse travel for a full turn, in centimetres. */
export const cmPer360 = (sensitivity: number, dpi: number) => (360 / (0.07 * sensitivity * dpi)) * 2.54;
