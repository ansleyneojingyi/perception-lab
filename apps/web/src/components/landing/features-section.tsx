"use client";

import { motion } from "framer-motion";
import { Eye, Users, Shield, Zap, BarChart3, Paintbrush, Accessibility, GitCompare, Type } from "lucide-react";

const FEATURES = [
  { icon: Eye, title: "Visual Hierarchy", desc: "TranSalNet saliency model predicts where eyes go first. Trained on real eye-tracking data from 10K images.", color: "text-violet-600 bg-violet-50" },
  { icon: Users, title: "50+ Persona Society", desc: "Generate entire demographic panels — Gen Z, Seniors, Low-tech users. OCEAN scores from 1M+ real personality assessments.", color: "text-blue-600 bg-blue-50" },
  { icon: Paintbrush, title: "8 Design Dimensions", desc: "Not one score — eight: hierarchy, typography, color, layout, content, trust, accessibility, performance.", color: "text-pink-600 bg-pink-50" },
  { icon: Type, title: "Typography Analysis", desc: "Heading hierarchy, font size progression, readability grade per persona. Flesch-Kincaid validated.", color: "text-amber-600 bg-amber-50" },
  { icon: Accessibility, title: "WCAG Accessibility", desc: "axe-core catches 57% of violations automatically. Exact selectors + fix guidance included.", color: "text-emerald-600 bg-emerald-50" },
  { icon: Zap, title: "Core Web Vitals", desc: "FCP, LCP, CLS, TTFB measured live. Performance directly impacts bounce rate.", color: "text-orange-600 bg-orange-50" },
  { icon: BarChart3, title: "Cognitive Load", desc: "Hick's Law + Miller's Law + visual density. Adjusted per persona demographics.", color: "text-cyan-600 bg-cyan-50" },
  { icon: GitCompare, title: "A/B Persona Voting", desc: "Counterbalanced SimAB protocol prevents 6-17x order bias. 75% accuracy vs real A/B tests.", color: "text-rose-600 bg-rose-50" },
  { icon: Shield, title: "Trust Signal Detection", desc: "Automated detection of testimonials, security badges, privacy policies — and what's missing.", color: "text-teal-600 bg-teal-50" },
];

export function FeaturesSection() {
  return (
    <section className="py-24 px-6 bg-surface">
      <div className="mx-auto max-w-6xl">
        <motion.div initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }}
          className="text-center mb-16">
          <p className="text-xs font-semibold text-primary tracking-widest uppercase mb-3">Analysis Engine</p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">8 dimensions. 50+ personas. One analysis.</h2>
          <p className="mt-3 text-muted-foreground max-w-lg mx-auto">Every score is backed by a specific model, dataset, or peer-reviewed paper. No black boxes.</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f, i) => (
            <motion.div key={f.title} initial={{ opacity: 0, y: 15 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }} transition={{ delay: i * 0.04 }}
              className="group rounded-xl border border-border bg-card p-5 hover:shadow-md hover:shadow-primary/[0.03] hover:border-primary/20 transition-all">
              <div className={`inline-flex h-9 w-9 items-center justify-center rounded-lg mb-3 ${f.color}`}>
                <f.icon className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-sm font-semibold mb-1.5">{f.title}</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
