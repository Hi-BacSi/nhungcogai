"use client";

import { useState } from "react";
import { VIDEO_TRIAL_DATA } from "@/lib/landing-data";
import { copyTextSafely } from "@/lib/landing-zalo";
import { ImagePlaceholder } from "./ImagePlaceholder";
import { ZaloFallbackBox } from "./ZaloFallbackBox";
import { ZaloOrderForm } from "./ZaloOrderForm";

export function VideoTrialSection() {
  const [result, setResult] = useState<{ message: string; copied: boolean } | null>(null);

  return (
    <section id="uu-dai-dung-thu" className="mx-auto max-w-[1200px] px-4 py-10 lg:py-14">
      <div className="ncg-card p-5">
        <h2 className="text-lg font-bold leading-snug text-[var(--color-primary)] sm:text-xl">{VIDEO_TRIAL_DATA.videoTitle}</h2>
        <div className="mt-4">
          <ImagePlaceholder title={VIDEO_TRIAL_DATA.videoPlaceholderTitle} caption="Khung nhúng video YouTube 16:9" ratio="16/9" isVideo />
        </div>
      </div>

      <div className="ncg-card mt-6 border-[var(--color-primary)] bg-[#f5ede0] p-5">
        <h2 className="text-lg font-bold leading-snug text-[var(--color-primary)] sm:text-xl">{VIDEO_TRIAL_DATA.trialTitle}</h2>
        <p className="mt-2 mb-4 text-sm text-[var(--color-text)]">
          Để lại tên, số Zalo và địa chỉ — bấm gửi để sao chép tin nhắn và mở Zalo 0911 682 786 nhận ưu đãi dùng thử 2 hũ.
        </p>
        <div className="max-w-[480px]">
          <ZaloOrderForm
            mode="trial"
            idPrefix="trial"
            submitLabel={VIDEO_TRIAL_DATA.trialButtonLabel}
            onSubmitted={(message, copied) => setResult({ message, copied })}
          />
          {result && (
            <ZaloFallbackBox
              message={result.message}
              copied={result.copied}
              onCopyAgain={() => copyTextSafely(result.message).then((ok) => setResult({ message: result.message, copied: ok }))}
            />
          )}
        </div>
      </div>
    </section>
  );
}
