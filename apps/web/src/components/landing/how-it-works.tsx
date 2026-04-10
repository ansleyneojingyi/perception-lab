"use client";

import { motion } from "framer-motion";

const STEPS = [
  { n: "01", title: "Paste your URL", desc: "We capture screenshots, DOM structure, accessibility data, and performance metrics in one Playwright sweep.", time: "~5s" },
  { n: "02", title: "ML models analyze everything", desc: "TranSalNet saliency, LAION aesthetics, OpenCV design metrics, axe-core WCAG, and 4 more engines run in parallel.", time: "~3s" },
  { n: "03", title: "Persona society reacts", desc: "50+ data-backed personas — each with real OCEAN scores from published Big Five norms — simulate visiting your site.", time: "~4s" },
  { n: "04", title: "Get scores + fixes", desc: "8 dimension scores, persona satisfaction distribution, prioritized CSS fix snippets, and GitHub PR integration.", time: "Instant" },
];

export function HowItWorks() {
  return (
    <section className="py-24 px-6">
      <div className="mx-auto max-w-4xl">
        <motion.div initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="text-center mb-16">
          <p className="text-xs font-semibold text-primary tracking-widest uppercase mb-3">How It Works</p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Full analysis in ~13 seconds</h2>
        </motion.div>

        <div className="space-y-4">
          {STEPS.map((s, i) => (
            <motion.div key={s.n} initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }} whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-40px" }} transition={{ delay: i * 0.08 }}
              className="flex items-start gap-5 p-5 rounded-xl border border-border bg-card hover:shadow-sm transition-all">
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-mono text-sm font-bold">
                {s.n}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-sm font-semibold">{s.title}</h3>
                  <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{s.time}</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{s.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
