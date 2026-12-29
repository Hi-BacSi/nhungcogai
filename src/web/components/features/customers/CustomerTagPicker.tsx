"use client";

import type { CustomerTagItem } from "@/api/customer-tags";
import { MAX_CUSTOMER_TAGS } from "@/components/features/customers/customer-utils";

export interface CustomerTagPickerProps {
  tags: CustomerTagItem[];
  selected: string[];
  onChange: (next: string[]) => void;
}

export function CustomerTagPicker({ tags, selected, onChange }: CustomerTagPickerProps) {
  const activeNames = tags.filter((t) => t.is_active).map((t) => t.name);
  const inactiveSelected = selected.filter((name) => !activeNames.includes(name));
  function toggle(name: string) {
    if (selected.includes(name)) return onChange(selected.filter((item) => item !== name));
    if (selected.length < MAX_CUSTOMER_TAGS) onChange([...selected, name]);
  }
  return (
    <fieldset className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
      <legend className="font-medium" style={{ fontSize: "var(--text-body)" }}>
        Nhãn khách (tối đa {MAX_CUSTOMER_TAGS})
      </legend>
      <div className="flex flex-wrap gap-2">
        {tags.filter((t) => t.is_active).map((tag) => {
          const on = selected.includes(tag.name);
          return (
            <button key={tag.id} type="button" aria-pressed={on} onClick={() => toggle(tag.name)}
              className="rounded-full font-medium"
              style={{
                paddingInline: "12px", paddingBlock: "6px", minHeight: "44px",
                border: `1px solid ${on ? "var(--color-primary)" : "var(--color-border)"}`,
                backgroundColor: on ? "var(--color-primary)" : "var(--color-bg)",
                color: on ? "var(--color-bg)" : "var(--color-text)", fontSize: "var(--text-caption)",
              }}>
              {tag.name}
            </button>
          );
        })}
        {inactiveSelected.map((name) => (
          <span key={name} className="flex items-center gap-2 rounded-full px-3 py-1"
            style={{ border: "1px dashed var(--color-border)", backgroundColor: "#f5f5f5", fontSize: "var(--text-caption)" }}>
            {name} (Ngưng dùng)
            <button type="button" aria-label={`Gỡ nhãn ${name}`} onClick={() => toggle(name)} className="underline font-medium">Gỡ</button>
          </span>
        ))}
      </div>
    </fieldset>
  );
}

export default CustomerTagPicker;
