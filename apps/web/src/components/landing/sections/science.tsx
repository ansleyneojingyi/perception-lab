"use client";

import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { ExternalLink } from "lucide-react";

const PAPERS = [
  { title: "TranSalNet: Saliency Prediction", venue: "Neurocomputing 2022", what: "Our attention heatmap model" },
  { title: "CLIP Knows Image Aesthetics", venue: "Frontiers in AI 2022", what: "Our design quality scorer" },
  { title: "SimAB: A/B Testing with Personas", venue: "arXiv 2025", what: "Our counterbalanced protocol" },
  { title: "UEyes: Visual Saliency in UIs", venue: "CHI 2023", what: "Our UI-specific training data" },
  { title: "Reinecke: Website Aesthetics", venue: "CHI 2013", what: "Our complexity/colorfulness metrics" },
  { title: "SNIF-ACT: Navigation Modeling", venue: "HCI Journal", what: "Our information scent engine" },
];

const DATA_SOURCES = [
  { name: "Big Five Personality", count: "1,010,690", type: "responses" },
  { name: "SALICON Eye-Tracking", count: "600,000+", type: "observations" },
  { name: "UEyes UI Screenshots", count: "1,980", type: "UIs with gaze data" },
  { name: "Attentive Cursor", count: "3,000", type: "subjects with demographics" },
];

export function ScienceSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section ref={ref} className="py-28 px-6 bg-surface">
      <div className="mx-auto max-w-6xl">
        <motion.div initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}}
          className="text-center mb-16">
          <p className="text-xs font-semibold text-primary tracking-widest uppercase mb-3">The Science</p>
          <h2 className="text-3xl sm:text-4xl font-heading tracking-tight">
            Built on{" "}
            <span className="font-sketch text-primary text-[1.15em]">real research</span>,
            not vibes.
          </h2>
          <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
            Every score traces back to a peer-reviewed paper, a public dataset, or a validated instrument.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Papers */}
          <div>
            <h3 className="text-sm font-semibold mb-4">Papers We Build On</h3>
            <div className="space-y-2">
              {PAPERS.map((paper, i) => (
                <motion.div key={paper.title}
                  initial={{ opacity: 0, x: -20 }}
                  animate={inView ? { opacity: 1, x: 0 } : {}}
                  transition={{ delay: 0.05 * i }}
                  className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card group hover:border-primary/20 transition-all"
                >
                  <div className="flex-1">
                    <p className="text-xs font-medium">{paper.title}</p>
                    <p className="text-[10px] text-muted-foreground">{paper.venue} · {paper.what}</p>
                  </div>
                  <ExternalLink className="h-3 w-3 text-muted-foreground/30 group-hover:text-primary transition-colors" />
                </motion.div>
              ))}
            </div>
          </div>

          {/* Data */}
          <div>
            <h3 className="text-sm font-semibold mb-4">Training Data</h3>
            <div className="grid grid-cols-2 gap-3">
              {DATA_SOURCES.map((ds, i) => (
                <motion.div key={ds.name}
                  initial={{ opacity: 0, y: 15 }}
                  animate={inView ? { opacity: 1, y: 0 } : {}}
                  transition={{ delay: 0.1 * i }}
                  className="rounded-xl border border-border bg-card p-4 text-center"
                >
                  <p className="text-2xl font-bold text-primary" style={{ fontFamily: "Caveat, cursive" }}>{ds.count}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">{ds.type}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-0.5">{ds.name}</p>
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={inView ? { opacity: 1 } : {}}
              transition={{ delay: 0.5 }}
              className="mt-4 p-4 rounded-xl border border-primary/20 bg-primary/5"
            >
              <p className="text-xs text-muted-foreground leading-relaxed">
                <span className="font-semibold text-foreground">Total training foundation:</span>{" "}
                600K+ eye-tracking observations across 25K+ images from 3,200+ participants.
                Persona engine trained on 1M+ real personality assessments via GMM clustering.
              </p>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
