interface ImagePlaceholderProps {
  title: string;
  caption?: string;
  ratio?: "4/3" | "16/9" | "square";
  isVideo?: boolean;
}

const RATIO_CLASS: Record<NonNullable<ImagePlaceholderProps["ratio"]>, string> = {
  "4/3": "aspect-[4/3]",
  "16/9": "aspect-video",
  square: "aspect-square",
};

export function ImagePlaceholder({
  title,
  caption,
  ratio = "4/3",
  isVideo = false,
}: ImagePlaceholderProps) {
  return (
    <div
      className={`ncg-card flex w-full flex-col items-center justify-center gap-2 p-4 text-center ${RATIO_CLASS[ratio]}`}
      style={{ backgroundColor: "#f5ede0", borderColor: "var(--color-border)" }}
      aria-label={title}
    >
      {isVideo ? (
        <span
          className="flex h-14 w-14 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: "var(--color-primary)" }}
          aria-hidden="true"
        >
          ▶
        </span>
      ) : (
        <span
          className="rounded-full px-3 py-1 text-xs font-medium"
          style={{ backgroundColor: "#ffffff", color: "var(--color-text-muted)" }}
        >
          Ảnh minh họa chờ thay
        </span>
      )}
      <p className="text-sm font-semibold" style={{ color: "var(--color-text)" }}>
        {title}
      </p>
      {caption && (
        <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
          {caption}
        </p>
      )}
    </div>
  );
}
