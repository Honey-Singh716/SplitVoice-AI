import Navbar from "../components/landing/Navbar";
import HeroRef from "../components/landing/HeroRef";
import DemoStudio from "../components/landing/DemoStudio";
import {
  FeaturesRef, HowRef, UsesRef, TrustRef, CtaRef,
} from "../components/landing/SectionsRef";
import { PricingFaqRef, FooterRef } from "../components/landing/EndRef";

/** Landing page — faithful port of the approved VoiceSplit-Landing.html
 *  reference, wired to real routes (/login, /register) and honest product
 *  copy. Section order mirrors the reference exactly. */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#050c09] font-sans text-[#f5f9f7] antialiased">
      <Navbar />
      <main>
        <HeroRef />
        <DemoStudio />
        <FeaturesRef />
        <HowRef />
        <UsesRef />
        <TrustRef />
        <PricingFaqRef />
        <CtaRef />
      </main>
      <FooterRef />
    </div>
  );
}
