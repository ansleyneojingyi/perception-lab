"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import Link from "next/link";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";

const PLANS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Try Perception Labs on any website",
    features: ["3 analyses per month", "4 persona simulations", "Attention heatmap", "Accessibility audit", "Core Web Vitals", "Basic fix suggestions"],
    cta: "Start Free",
    href: "/playground",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$29",
    period: "/month",
    description: "For designers and product teams",
    features: ["Unlimited analyses", "All 8 personas", "A/B persona voting", "Full design metrics", "CSS fix generator", "Export reports as PDF", "Priority analysis queue", "API access"],
    cta: "Start Pro Trial",
    href: "/playground",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "For agencies and large teams",
    features: ["Everything in Pro", "Custom personas", "Batch URL analysis", "White-label reports", "Dedicated support", "SSO / SAML", "Custom integrations", "SLA guarantee"],
    cta: "Contact Sales",
    href: "mailto:hello@perceptionlab.app",
    highlighted: false,
  },
];

export default function PricingPage() {
  return (
    <main className="relative min-h-screen">
      <Navbar />
      <div className="pt-28 pb-20 px-6">
        <div className="mx-auto max-w-5xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-16">
            <p className="text-sm font-medium text-primary mb-3 uppercase tracking-wide">Pricing</p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Start free. Scale when ready.</h1>
            <p className="mt-4 text-lg text-muted-foreground">No credit card required. Analyze any website in seconds.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLANS.map((plan, i) => (
              <motion.div key={plan.name} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                className={`relative rounded-2xl border p-6 ${plan.highlighted ? "border-primary/40 bg-primary/[0.04]" : "border-border bg-card"}`}>
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                    Most Popular
                  </div>
                )}
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  <span className="text-muted-foreground text-sm">{plan.period}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{plan.description}</p>
                <Link href={plan.href}
                  className={`mt-6 block w-full text-center py-2.5 rounded-lg text-sm font-semibold transition-all ${plan.highlighted ? "bg-primary text-primary-foreground hover:bg-primary/90 glow-sm" : "bg-muted text-foreground hover:bg-muted"}`}>
                  {plan.cta}
                </Link>
                <ul className="mt-6 space-y-2.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="h-4 w-4 text-success flex-shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
