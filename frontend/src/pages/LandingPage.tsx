import Navbar from "../components/landing/Navbar";
import Footer from "../components/landing/Footer";
import HeroSection from "../components/landing/HeroSection";
import ExperienceSection from "../components/landing/ExperienceSection";
import DemoSection from "../components/landing/DemoSection";
import ProblemSection from "../components/landing/ProblemSection";
import SpeechSection from "../components/landing/SpeechSection";
import MusicSection from "../components/landing/MusicSection";
import FeaturesSection from "../components/landing/FeaturesSection";
import HowItWorksSection from "../components/landing/HowItWorksSection";
import UseCasesSection from "../components/landing/UseCasesSection";
import TechnologySection from "../components/landing/TechnologySection";
import TrustSection from "../components/landing/TrustSection";
import FaqSection from "../components/landing/FaqSection";
import PricingSection from "../components/landing/PricingSection";
import CtaSection from "../components/landing/CtaSection";

/** Single-page marketing site — all sections live here; nav uses anchors. */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-ink-950">
      <Navbar />
      <main>
        <HeroSection />
        <ExperienceSection />
        <MusicSection />
        <SpeechSection />
        <DemoSection />
        <ProblemSection />
        <FeaturesSection />
        <HowItWorksSection />
        <UseCasesSection />
        <TechnologySection />
        <TrustSection />
        <FaqSection />
        <PricingSection />
        <CtaSection />
      </main>
      <Footer />
    </div>
  );
}
