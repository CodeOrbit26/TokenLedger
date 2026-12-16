import { IllustrativeSavingsSection } from "@/components/landing/illustrative-chart";
import {
  CapabilitiesSection,
  FaqSection,
  FinalCtaBand,
  HeroSection,
  SupportedProvidersSection,
  ValuePropositionAndHowItWorks,
} from "@/components/landing/landing-sections";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ValuePropositionAndHowItWorks />
      <SupportedProvidersSection />
      <CapabilitiesSection />
      <IllustrativeSavingsSection />
      <FaqSection />
      <FinalCtaBand />
    </>
  );
}
