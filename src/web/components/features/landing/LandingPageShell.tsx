"use client";

import { useState } from "react";
import { ExplanatoryFaqSection } from "./ExplanatoryFaqSection";
import { GuideSection } from "./GuideSection";
import { HeroSection } from "./HeroSection";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { MobileStickyBar } from "./MobileStickyBar";
import { PlanSection } from "./PlanSection";
import { PricingSection } from "./PricingSection";
import { QuickOrderModal } from "./QuickOrderModal";
import { StakesSection } from "./StakesSection";
import { ValuePropSection } from "./ValuePropSection";
import { VideoTrialSection } from "./VideoTrialSection";

export function LandingPageShell() {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPackageId, setSelectedPackageId] = useState("combo-10");

  const handleOrderClick = (pkgId?: string) => {
    setSelectedPackageId(pkgId ?? "combo-10");
    setModalOpen(true);
  };
  const scrollToTrial = () => {
    document.getElementById("uu-dai-dung-thu")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#faf7f2] pb-20 text-[var(--color-text)] md:pb-0">
      <LandingHeader onOrderClick={() => handleOrderClick()} />
      <main>
        <HeroSection onOrderClick={() => handleOrderClick()} onTrialClick={scrollToTrial} />
        <StakesSection />
        <ValuePropSection onOrderClick={() => handleOrderClick()} />
        <GuideSection />
        <PricingSection onOrderClick={(pkgId) => handleOrderClick(pkgId)} />
        <PlanSection onOrderClick={() => handleOrderClick()} />
        <ExplanatoryFaqSection />
        <VideoTrialSection />
      </main>
      <LandingFooter />
      <MobileStickyBar onOrderClick={() => handleOrderClick()} />
      <QuickOrderModal open={modalOpen} defaultPackageId={selectedPackageId} onClose={() => setModalOpen(false)} />
    </div>
  );
}
