import type { Metadata } from "next";

import { LANDING_SEO_METADATA } from "@/lib/landing-data";

export const metadata: Metadata = LANDING_SEO_METADATA;

export default function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-[#faf7f2] text-[var(--color-text)]">
      {children}
    </div>
  );
}
