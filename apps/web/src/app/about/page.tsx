"use client";

import { motion } from "framer-motion";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { ExternalLink } from "lucide-react";

const PAPERS = [
  { title: "UEyes: Visual Saliency across UI Types", venue: "CHI 2023", url: "https://dl.acm.org/doi/10.1145/3544548.3581096" },
  { title: "TranSalNet: Perceptually Relevant Saliency", venue: "Neurocomputing 2022", url: "https://arxiv.org/abs/2110.03593" },
  { title: "SimAB: Simulated A/B Tests with Personas", venue: "arXiv 2025", url: "https://arxiv.org/html/2603.01024" },
  { title: "CLIP Knows Image Aesthetics", venue: "Frontiers in AI 2022", url: "https://www.frontiersin.org/articles/10.3389/frai.2022.976235" },
  { title: "Reinecke: Predicting Website Aesthetics", venue: "CHI 2013", url: "https://dl.acm.org/doi/10.1145/2470654.2481281" },
  { title: "MLLM as a UI Judge", venue: "arXiv 2025", url: "https://arxiv.org/html/2510.08783v1" },
  { title: "NN/g: AI-Simulated Behavior Studies", venue: "NN/g 2025", url: "https://www.nngroup.com/articles/ai-simulations-studies/" },
  { title: "SNIF-ACT: Cognitive Navigation Model", venue: "HCI Journal", url: "https://www.tandfonline.com/doi/full/10.1080/07370020701638806" },
];

const DATASETS = [
  { name: "Open Psychometrics Big Five", size: "1,015,342 responses", url: "https://openpsychometrics.org/_rawdata/" },
  { name: "SALICON Eye-Tracking", size: "10,000 images", url: "http://salicon.net/" },
  { name: "LAION Aesthetics (AVA)", size: "250,000 rated images", url: "https://github.com/christophschuhmann/improved-aesthetic-predictor" },
  { name: "Tencent PersonaHub", size: "200K personas", url: "https://huggingface.co/datasets/proj-persona/PersonaHub" },
];

export default function AboutPage() {
  return (
    <main className="relative min-h-screen">
      <Navbar />
      <div className="pt-28 pb-20 px-6">
        <div className="mx-auto max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-16">
            <p className="text-sm font-medium text-primary mb-3 uppercase tracking-wide">About</p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Built on real science</h1>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
              Perception Labs combines computer vision models trained on real eye-tracking data,
              personas derived from 1M+ real personality assessments, and design heuristics validated
              in peer-reviewed research. Every score is transparent and traceable.
            </p>
          </motion.div>

          <section className="mb-16">
            <h2 className="text-2xl font-bold mb-6">Research Papers We Build On</h2>
            <div className="space-y-3">
              {PAPERS.map((p) => (
                <a key={p.title} href={p.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-between p-4 rounded-xl border border-border bg-card hover:border-primary/20 transition-colors group">
                  <div>
                    <p className="text-sm font-medium group-hover:text-primary transition-colors">{p.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{p.venue}</p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </a>
              ))}
            </div>
          </section>

          <section className="mb-16">
            <h2 className="text-2xl font-bold mb-6">Datasets</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {DATASETS.map((d) => (
                <a key={d.name} href={d.url} target="_blank" rel="noopener noreferrer"
                  className="p-4 rounded-xl border border-border bg-card hover:border-primary/20 transition-colors">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-muted-foreground mt-1">{d.size}</p>
                </a>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold mb-6">About the Project</h2>
            <p className="text-muted-foreground">
              Built for <span className="text-foreground font-medium">Quantum Sprint 2026 — For Social Good</span>.
              Perception Labs is a fully functional product — all analysis is real, all data is real,
              no hardcoded results.
            </p>
          </section>
        </div>
      </div>
      <Footer />
    </main>
  );
}
