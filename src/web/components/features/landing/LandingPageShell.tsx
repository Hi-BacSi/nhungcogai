"use client";

import { useState } from "react";
import { ExplanatoryFaqSection } from "./ExplanatoryFaqSection";
import { GuideSection } from "./GuideSection";
import { HeroSection } from "./HeroSection";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { LandingJsonLd } from "./LandingJsonLd";
import { LeadGuideModal } from "./LeadGuideModal";
import { MobileStickyBar } from "./MobileStickyBar";
import { PlanSection } from "./PlanSection";
import { PricingSection } from "./PricingSection";
import { QuickOrderModal } from "./QuickOrderModal";
import { StakesSection } from "./StakesSection";
import { ValuePropSection } from "./ValuePropSection";
import { VideoTrialSection } from "./VideoTrialSection";

export function LandingPageShell() {
  const [orderOpen, setOrderOpen] = useState(false);
  const [leadOpen, setLeadOpen] = useState(false);
  const [selectedPackageId, setSelectedPackageId] = useState("combo-10");

  const handleOrderClick = (pkgId?: string) => {
    setSelectedPackageId(pkgId ?? "combo-10");
    setOrderOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#faf7f2] pb-[76px] text-[var(--color-text)] md:pb-0">
      <LandingJsonLd />
      <LandingHeader onOrderClick={() => handleOrderClick()} />
      <main id="top">
        <HeroSection onOrderClick={() => handleOrderClick()} onLeadClick={() => setLeadOpen(true)} />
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
      <QuickOrderModal open={orderOpen} defaultPackageId={selectedPackageId} onClose={() => setOrderOpen(false)} />
      <LeadGuideModal open={leadOpen} onClose={() => setLeadOpen(false)} />
    </div>
  );
}
