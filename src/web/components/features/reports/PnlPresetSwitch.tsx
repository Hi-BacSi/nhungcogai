"use client";

import type { PnlPeriodPreset } from "@/hooks/use-pnl-report";

export interface PnlPresetSwitchProps {
  preset: PnlPeriodPreset;
  onPresetChange: (preset: PnlPeriodPreset) => void;
}

const PRESETS: Array<{ value: PnlPeriodPreset; label: string }> = [
  { value: "THIS_MONTH", label: "Tháng này" },
  { value: "THIS_WEEK", label: "Tuần này" },
  { value: "CUSTOM", label: "Tùy chọn" },
];

/** Cụm nút chọn nhanh kỳ báo cáo (`Tháng này` / `Tuần này` / `Tùy chọn`). */
export function PnlPresetSwitch({ preset, onPresetChange }: PnlPresetSwitchProps) {
  return (
    <div
      className="inline-flex rounded-lg border p-1"
      style={{
        borderColor: "var(--color-border)",
        backgroundColor: "#faf7f2",
        borderRadius: "var(--radius-control)",
      }}
      role="group"
      aria-label="Chọn nhanh kỳ báo cáo"
    >
      {PRESETS.map((item) => {
        const active = preset === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onPresetChange(item.value)}
            aria-pressed={active}
            className="ncg-touch-target rounded-md px-3 py-1.5 text-sm font-medium"
            style={{
              backgroundColor: active ? "var(--color-bg)" : "transparent",
              color: active ? "var(--color-primary)" : "var(--color-text-muted)",
              border: active ? "1px solid #fdba74" : "1px solid transparent",
              borderRadius: "6px",
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export default PnlPresetSwitch;
