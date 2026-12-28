"use client";

import Image from "next/image";
import { useState } from "react";
import { LANDING_IMAGES, VIDEO_LEAD_DATA } from "@/lib/landing-data";
import { copyTextSafely } from "@/lib/landing-zalo";
import { ZaloFallbackBox } from "./ZaloFallbackBox";
import { ZaloLeadForm } from "./ZaloLeadForm";

export function VideoTrialSection() {
  const [result, setResult] = useState<{ message: string; copied: boolean } | null>(null);

  return (
    <section id="uu-dai-cam-nang" className="bg-[#faf7f2] py-[68px]">
      <div className="mx-auto max-w-[1200px] px-5">
        <div className="grid items-center gap-[26px] md:grid-cols-2">
          <div className="relative aspect-[16/9] overflow-hidden rounded-[18px] bg-[#3a122a] shadow-[0_22px_40px_-10px_rgba(58,18,42,0.32)]">
            <Image src={LANDING_IMAGES.video} alt={VIDEO_LEAD_DATA.videoAlt} fill sizes="(max-width: 767px) 100vw, 50vw" className="object-cover" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-[10px] bg-gradient-to-b from-[#2a0d1e]/30 to-[#2a0d1e]/60 p-[18px] text-center text-white">
              <div className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-white text-[22px] text-[var(--color-primary)] shadow-lg" aria-hidden="true">▶</div>
              <p className="text-[14.5px] font-bold">{VIDEO_LEAD_DATA.videoCaption}</p>
            </div>
          </div>
          <div>
            <h2 className="text-[22px] font-extrabold leading-[1.25] text-[var(--color-primary)] lg:text-[28px]">{VIDEO_LEAD_DATA.videoTitle}</h2>
            <ul className="mt-[14px] flex flex-col gap-[10px]">
              {VIDEO_LEAD_DATA.videoPoints.map((pt) => (
                <li key={pt} className="flex items-start gap-[10px] text-[15px] text-[var(--color-text)]">
                  <span className="font-black text-[var(--color-success)]" aria-hidden="true">✓</span><span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-[34px] rounded-[22px] border-[1.5px] border-[var(--color-primary)] bg-gradient-to-br from-[#f5ede0] to-white p-[22px] shadow-[var(--shadow-card)] lg:px-[38px] lg:py-[36px]">
          <div className="grid items-center gap-[24px] md:grid-cols-[260px_1fr] md:gap-[34px]">
            <div className="flex justify-center">
              <div className="w-[230px] -rotate-2 rounded-r-[14px] rounded-l-[6px] border-l-[6px] border-[#2b0d1f] bg-gradient-to-br from-[#5e2346] to-[#3a122a] p-[18px] text-[#faf7f2] shadow-xl">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#f4dce8]">{VIDEO_LEAD_DATA.ebookTag}</p>
                <div className="relative my-[10px] aspect-[4/3] w-full overflow-hidden rounded-[8px]">
                  <Image src={LANDING_IMAGES.hero} alt={VIDEO_LEAD_DATA.ebookTitle} fill sizes="230px" className="object-cover" />
                </div>
                <p className="text-[14.5px] font-extrabold leading-[1.3]">{VIDEO_LEAD_DATA.ebookTitle}</p>
              </div>
            </div>
            <div>
              <h2 className="mb-[10px] text-[19px] font-extrabold leading-[1.25] text-[var(--color-primary)] lg:text-[24px]">{VIDEO_LEAD_DATA.leadTitle}</h2>
              <p className="mb-[16px] text-[14.5px] text-[var(--color-text-muted)]">{VIDEO_LEAD_DATA.leadDesc}</p>
              <ZaloLeadForm idPrefix="lead" onSubmitted={(message, copied) => setResult({ message, copied })} />
              {result && <ZaloFallbackBox title={VIDEO_LEAD_DATA.leadThanksTitle} message={result.message} copied={result.copied} onCopyAgain={() => copyTextSafely(result.message).then((ok) => setResult({ message: result.message, copied: ok }))} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
