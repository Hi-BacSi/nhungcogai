import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { LandingPageShell } from "@/components/features/landing/LandingPageShell";
import { LANDING_SEO_METADATA } from "@/lib/landing-data";

const ADMIN_METADATA: Metadata = {
  title: "Những Cô Gái",
  description: "Hệ thống quản lý vận hành sữa chua nếp cẩm — Sài Gòn & Bảo Lộc",
  robots: { index: false, follow: false },
};

function isAdminHost(rawHost: string): boolean {
  const hostname = rawHost.split(",")[0].trim().toLowerCase().split(":")[0];
  return hostname.startsWith("app.");
}

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = await headers();
  const rawHost = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "";
  return isAdminHost(rawHost) ? ADMIN_METADATA : LANDING_SEO_METADATA;
}

export default async function HomePage() {
  const headerStore = await headers();
  const rawHost = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "";

  if (isAdminHost(rawHost)) {
    redirect("/login");
  }

  return <LandingPageShell />;
}
