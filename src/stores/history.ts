import { create } from "zustand";
import { persist } from "zustand/middleware";

interface History {
  best: Record<string, number>;
  /** Saves a winning score and reports whether it beat the old best. */
  record: (key: string, score: number) => boolean;
}

export const useHistory = create<History>()(
  persist(
    (set, get) => ({
      best: {},
      record: (key, score) => {
        if (score <= (get().best[key] ?? 0)) return false;
        set((s) => ({ best: { ...s.best, [key]: score } }));
        return true;
      },
    }),
    { name: "unbind-history", version: 1, skipHydration: true },
  ),
);
