"use client";

import { motion } from "framer-motion";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { Eye, Brain, Shield, Zap, BarChart3, Users, Wrench, GitCompare, FileText, Gauge, Search, Palette } from "lucide-react";

const FEATURES = [
  { icon: Eye, title: "Saliency Heatmaps", desc: "TranSalNet model trained on SALICON eye-tracking data predicts where users look within 3 seconds. Heatmap overlay shows hot/cold attention zones.", tech: "TranSalNet (ResNet-50 backbone), trained on 10K images with eye-tracking data" },
  { icon: Palette, title: "Aesthetics Scoring", desc: "CLIP ViT-L/14 + LAION Aesthetic Predictor V2 scores visual quality across layout, color harmony, and modernity.", tech: "CLIP ViT-L/14 (OpenAI), LAION V2 MLP trained on AVA dataset (250K rated images)" },
  { icon: BarChart3, title: "Design Metrics", desc: "OpenCV extracts colorfulness (Hasler-Susstrunk), visual complexity (edge density + compression), whitespace ratio, symmetry, and color harmony.", tech: "Reinecke et al. (CHI 2013) validated metrics, pure computer vision" },
  { icon: Shield, title: "Accessibility Audit", desc: "axe-core scans for WCAG 2.1 AA/AAA violations with exact selectors and fix guidance. Catches 57% of issues automatically.", tech: "axe-core by Deque Systems, industry standard" },
  { icon: Zap, title: "Core Web Vitals", desc: "Real FCP, LCP, CLS, TTFB measured via Playwright. Performance directly impacts bounce rate and conversions.", tech: "Playwright Performance API, Google Web Vitals standards" },
  { icon: Users, title: "Persona Simulation", desc: "8 personas derived from GMM clustering on 1,010,690 real Big Five personality assessments. Gemini 2.5 Flash generates grounded walkthroughs.", tech: "GMM (k=8) on Open Psychometrics IPIP-FFM dataset, Gemini 2.5 Flash (free)" },
  { icon: Brain, title: "Cognitive Load", desc: "Hick's Law (navigation choices) + Miller's Law (working memory) + visual density combined into a cognitive load score, adjusted per persona.", tech: "Validated cognitive science models, computed from DOM analysis" },
  { icon: Search, title: "Information Scent", desc: "SNIF-ACT model using sentence embeddings computes semantic similarity between persona goals and link text. Predicts where users click and when they leave.", tech: "SentenceTransformers (all-MiniLM-L6-v2), validated at 81% accuracy" },
  { icon: FileText, title: "Readability Analysis", desc: "Flesch-Kincaid grade level mapped to each persona's reading ability. Flags content that's too complex for specific user groups.", tech: "textstat library, Flesch-Kincaid psychometric instrument" },
  { icon: GitCompare, title: "A/B Persona Voting", desc: "Upload two designs. Personas evaluate both with counterbalanced presentation order (SimAB protocol). Statistical significance via confidence sequences.", tech: "SimAB (2025), 75% accuracy on historical A/B tests, counterbalanced to prevent 6-17x bias" },
  { icon: Wrench, title: "CSS Fix Generator", desc: "For every issue, generates exact CSS selectors + property values. Contrast fixes, font size corrections, spacing improvements — all copy-paste ready.", tech: "Playwright computed CSS extraction + WCAG contrast computation" },
  { icon: Gauge, title: "Trust Signal Detection", desc: "Automated detection of testimonials, social proof, security badges, guarantees, contact info, and privacy policies — plus what's missing.", tech: "DOM pattern matching, regex-based signal detection" },
];

export default function FeaturesPage() {
  return (
    <main className="relative min-h-screen">
      <Navbar />
      <div className="pt-28 pb-20 px-6">
        <div className="mx-auto max-w-5xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-16">
            <p className="text-sm font-medium text-primary mb-3 uppercase tracking-wide">Features</p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Every analysis is backed by science</h1>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              No black boxes. Every score links to a specific model, dataset, or peer-reviewed paper.
            </p>
          </motion.div>
          <div className="space-y-6">
            {FEATURES.map((f, i) => (
              <motion.div key={f.title} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                className="rounded-2xl border border-border bg-card p-6 hover:border-primary/20 transition-colors">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <f.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold mb-1">{f.title}</h3>
                    <p className="text-sm text-muted-foreground mb-2">{f.desc}</p>
                    <p className="text-xs text-muted-foreground/60 font-mono">{f.tech}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
