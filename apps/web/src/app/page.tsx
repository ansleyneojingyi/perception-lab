// @ts-ignore
import "@fontsource/dm-serif-display";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { HeroSection } from "@/components/landing/sections/hero";
import { ProblemSection } from "@/components/landing/sections/problem";
import { HowItWorksSection } from "@/components/landing/sections/how-it-works";
import { DimensionsSection } from "@/components/landing/sections/dimensions";
import { PersonasSection } from "@/components/landing/sections/personas";
import { ScienceSection } from "@/components/landing/sections/science";
import { CTASection } from "@/components/landing/sections/cta";

export default function HomePage() {
  return (
    <main className="relative overflow-x-hidden">
      <Navbar />
      <HeroSection />
      <ProblemSection />
      <HowItWorksSection />
      <DimensionsSection />
      <PersonasSection />
      <ScienceSection />
      <CTASection />
      <Footer />
    </main>
  );
}
