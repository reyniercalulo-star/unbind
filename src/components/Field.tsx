"use client";

interface RangeProps {
  label: string; hint?: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void;
}

export function Range({ label, hint, value, min, max, step, onChange }: RangeProps) {
  return (
    <label className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3">
      <span>{label}{hint && <span className="block text-sm text-dim">{hint}</span>}</span>
      <input type="number" aria-label={`${label} value`} value={value} min={min} max={max} step={step}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          if (Number.isFinite(v) && v >= min && v <= max) onChange(v);
        }}
        className="w-24 border border-line bg-ground px-2 py-1 text-right tabular-nums" />
      <input type="range" aria-label={label} value={value} min={min} max={max} step={step}
        onChange={(e) => onChange(e.target.valueAsNumber)} className="col-span-2 w-full" />
    </label>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between py-3">
      {label}
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-red" />
    </label>
  );
}
