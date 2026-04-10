"use client";

import { motion } from "framer-motion";
import { ShieldCheck, Database, Brain, Eye, BookOpen, Users, Code, TrendingUp, ExternalLink } from "lucide-react";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import Link from "next/link";

const MODELS = [
  {
    name: "TranSalNet",
    purpose: "Eye-tracking saliency prediction",
    architecture: "Transformer-based saliency network (ResNet50 backbone + transformer encoder)",
    training: "SALICON dataset — 10,000 images with real human gaze data from mouse-tracking experiments",
    accuracy: "CC: 0.907, NSS: 2.47 (state-of-the-art on MIT1003 benchmark)",
    paper: "Lou et al. (2022), Neurocomputing",
    paperUrl: "https://arxiv.org/abs/2110.03593",
    icon: Eye,
    color: "text-primary",
  },
  {
    name: "LAION Aesthetic Predictor V2",
    purpose: "Photo aesthetic quality scoring",
    architecture: "CLIP ViT-L/14 image encoder + linear MLP regression head",
    training: "AVA dataset (250K images) + SAC (176K) + LAION-Logos (15K) — all human-rated 1-10",
    accuracy: "Pearson r ~0.71 with human raters on held-out test set",
    paper: "Schuhmann et al. (2022), LAION research",
    paperUrl: "https://laion.ai/blog/laion-aesthetics/",
    icon: Brain,
    color: "text-primary",
  },
  {
    name: "Calista Web Aesthetics Model",
    purpose: "Web-specific design quality scoring",
    architecture: "Research-informed OpenCV feature ensemble (colorfulness, complexity, symmetry, grid alignment)",
    training: "Calista dataset: 317 websites evaluated by 441,479 human assessments (pairwise comparisons + ratings)",
    accuracy: "Features selected from published Calista & Reinecke research predicting ~50% of aesthetic variance",
    paper: "Delitzas et al. (2023), International Journal of Human-Computer Studies",
    paperUrl: "https://www.sciencedirect.com/science/article/abs/pii/S1071581923000253",
    icon: TrendingUp,
    color: "text-success",
  },
  {
    name: "Big Five Persona Clustering",
    purpose: "Demographically-grounded persona generation",
    architecture: "Gaussian Mixture Model (8 clusters) on Big Five Inventory responses + age/gender norm conditioning",
    training: "Open Psychometrics IPIP-FFM: 1,010,690 real Big Five personality assessments",
    accuracy: "Demographic sampling validated against Soto & John (2011), Pew Research 2024-2025",
    paper: "IPIP-FFM (International Personality Item Pool)",
    paperUrl: "https://ipip.ori.org/",
    icon: Users,
    color: "text-primary",
  },
  {
    name: "Multimodal Vision Personas",
    purpose: "AI personas that actually SEE the website",
    architecture: "Gemini 2.5 Flash (multimodal LLM) + Groq Llama 4 Scout fallback + OpenRouter vision fallback",
    training: "Foundation model trained on billions of image-text pairs",
    accuracy: "Grounded in real Big Five data + screenshot visual features",
    paper: "Argyle et al. (2023), 'Out of One, Many' — algorithmic fidelity in LLM persona simulation",
    paperUrl: "https://arxiv.org/abs/2209.06899",
    icon: Brain,
    color: "text-primary",
  },
  {
    name: "Population Scorer",
    purpose: "Deterministic UX evaluation across 200 personas in <10ms",
    architecture: "35-issue rule library × OCEAN sensitivity weights, executed in O(n) parallel",
    training: "UX heuristics from Nielsen Norman Group, Baymard Institute, NN/g eye-tracking research",
    accuracy: "Diminishing-returns penalty curve + personality-weighted Gaussian noise",
    paper: "Argyle et al. (2023) + Synthetic Users chain-of-feeling methodology",
    paperUrl: "https://www.syntheticusers.com/science-posts/chain-of-feeling",
    icon: Database,
    color: "text-primary",
  },
];

const DATASETS = [
  { name: "SALICON", size: "10,000 images", desc: "Mouse-tracking proxy for eye-tracking", license: "Academic" },
  { name: "AVA (Aesthetic Visual Analysis)", size: "255,530 images", desc: "Human aesthetic ratings 1-10", license: "Research" },
  { name: "Calista Web Aesthetics", size: "317 sites × 441K evaluations", desc: "Web-specific design quality", license: "Research" },
  { name: "IPIP-FFM Big Five", size: "1,010,690 responses", desc: "Real personality assessments", license: "Public domain" },
  { name: "Pew Research", size: "Nationally representative", desc: "Tech usage by demographic", license: "Public" },
  { name: "CDC DHDS 2023", size: "US population", desc: "Accessibility prevalence by age", license: "Public" },
];

const PAPERS = [
  { title: "Out of One, Many: Using LLMs to Simulate Human Samples", authors: "Argyle et al. (2023)", url: "https://arxiv.org/abs/2209.06899" },
  { title: "TranSalNet: Towards perceptually relevant visual saliency prediction", authors: "Lou et al. (2022)", url: "https://arxiv.org/abs/2110.03593" },
  { title: "A deep learning-based system for understanding and evaluating website aesthetics", authors: "Delitzas et al. (2023)", url: "https://www.sciencedirect.com/science/article/abs/pii/S1071581923000253" },
  { title: "Predicting users' first impressions of website aesthetics", authors: "Reinecke et al. (CHI 2013)", url: "https://dl.acm.org/doi/10.1145/2470654.2481281" },
  { title: "Attention web designers: You have 50 ms to make a good first impression", authors: "Lindgaard et al. (2006)", url: "https://www.tandfonline.com/doi/abs/10.1080/01449290500330448" },
  { title: "PersonaLLM: Investigating LLMs' Ability to Express Personality", authors: "Jiang et al. (2024)", url: "https://arxiv.org/abs/2305.02547" },
  { title: "Artificial Intelligence Chatbots Mimic Human Collective Behaviour", authors: "He et al. (2024), British Journal of Psychology", url: "https://bpspsychub.onlinelibrary.wiley.com/doi/full/10.1111/bjop.12764" },
];

export default function SciencePage() {
  return (
    <main className="relative min-h-screen">
      <Navbar />
      <div className="pt-28 pb-20 px-6">
        <div className="mx-auto max-w-5xl">
          {/* Hero */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success/10 border border-success/20 mb-4">
              <ShieldCheck className="h-3 w-3 text-success" />
              <span className="text-[10px] font-semibold text-success uppercase">Research-Backed</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
              The Science Behind <span className="text-primary">Perception Lab</span>
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Not LLM guesswork. Real ML models trained on validated datasets,
              combined with decades of peer-reviewed UX research.
            </p>
          </motion.div>

          {/* Key Metrics Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-12">
            {[
              { label: "Real Personality Assessments", value: "1.01M", icon: Users },
              { label: "Eye-Tracking Training Images", value: "10K", icon: Eye },
              { label: "Human Aesthetic Ratings", value: "250K", icon: Brain },
              { label: "Peer-Reviewed Papers", value: "7+", icon: BookOpen },
            ].map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="p-4 rounded-2xl border border-border bg-card text-center"
              >
                <stat.icon className="h-5 w-5 text-primary mx-auto mb-2" />
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Models */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              ML Model Stack
            </h2>
            <div className="space-y-4">
              {MODELS.map((m, i) => (
                <motion.div
                  key={m.name}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="p-5 rounded-2xl border border-border bg-card"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <m.icon className={`h-5 w-5 ${m.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-2 flex-wrap">
                        <div>
                          <h3 className="text-base font-semibold">{m.name}</h3>
                          <p className="text-xs text-muted-foreground">{m.purpose}</p>
                        </div>
                        <a href={m.paperUrl} target="_blank" rel="noopener" className="text-[10px] text-primary hover:underline flex items-center gap-1">
                          {m.paper}<ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 text-[11px]">
                        <div>
                          <p className="text-muted-foreground uppercase text-[9px] mb-0.5">Architecture</p>
                          <p>{m.architecture}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground uppercase text-[9px] mb-0.5">Training Data</p>
                          <p>{m.training}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground uppercase text-[9px] mb-0.5">Accuracy</p>
                          <p className="text-success font-medium">{m.accuracy}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </section>

          {/* Datasets */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <Database className="h-5 w-5 text-primary" />
              Training & Validation Datasets
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DATASETS.map((d, i) => (
                <motion.div
                  key={d.name}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.04 }}
                  className="p-4 rounded-xl border border-border bg-card"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm font-semibold">{d.name}</p>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{d.license}</span>
                  </div>
                  <p className="text-xs text-primary font-mono">{d.size}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">{d.desc}</p>
                </motion.div>
              ))}
            </div>
          </section>

          {/* Papers */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              Peer-Reviewed Research Foundation
            </h2>
            <div className="space-y-2">
              {PAPERS.map((p, i) => (
                <motion.a
                  key={i}
                  href={p.url}
                  target="_blank"
                  rel="noopener"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:border-primary/30 transition-colors group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.title}</p>
                    <p className="text-[10px] text-muted-foreground">{p.authors}</p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary flex-shrink-0" />
                </motion.a>
              ))}
            </div>
          </section>

          {/* Architecture */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <Code className="h-5 w-5 text-primary" />
              System Architecture
            </h2>
            <div className="p-5 rounded-2xl border border-border bg-card">
              <pre className="text-[11px] font-mono text-muted-foreground overflow-x-auto">
{`┌─────────────────────────────────────────────────────────────┐
│  Frontend (Next.js 16 + Tailwind 4 + Framer Motion)         │
│  Radar charts, heatmap overlays, persona streams             │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│  API Gateway (FastAPI + Python 3.14)                        │
│  Orchestration · Persona generation · Population scoring    │
└────┬────────────┬─────────────┬──────────────┬──────────────┘
     │            │             │              │
┌────▼────────┐ ┌▼────────────┐ ┌▼─────────┐ ┌▼──────────────┐
│ Screenshot  │ │ ML Service  │ │ Supabase │ │ Gemini + Groq │
│ Playwright  │ │ TranSalNet  │ │ Postgres │ │ + OpenRouter  │
│ axe-core    │ │ LAION V2    │ │ Storage  │ │ Vision LLMs   │
└─────────────┘ │ OpenCV CV   │ └──────────┘ └───────────────┘
                │ PaddleOCR   │
                └─────────────┘

Pipeline: URL → Screenshot → ML Analysis → Population Scoring
          → Vision-Based Persona Simulation → Results`}
              </pre>
            </div>
          </section>

          {/* CTA */}
          <div className="text-center">
            <Link href="/playground" className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:bg-primary/90 transition-all glow-sm">
              Try it yourself
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
      <Footer />
    </main>
  );
}
