import { LandingPageShell } from "@/components/features/landing/LandingPageShell";

export const revalidate = 3600;

export default function PublicHomePage() {
  return <LandingPageShell />;
}
