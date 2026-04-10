"use client";

import { ShieldCheck, Database, Brain, Eye } from "lucide-react";

export function ValidationDisplay() {
  const models = [
    {
      icon: Eye,
      name: "TranSalNet",
      desc: "Eye-tracking saliency prediction",
      training: "SALICON: 10,000 images with real human gaze data",
      accuracy: "CC 0.907 (state-of-the-art)",
    },
    {
      icon: Brain,
      name: "LAION Aesthetic Predictor V2",
      desc: "Photo aesthetic quality scoring",
      training: "AVA: 250,000 human-rated images",
      accuracy: "Pearson r ~0.7 with human raters",
    },
    {
      icon: Database,
      name: "Web Aesthetics Model",
      desc: "Calista + Reinecke-based design scoring",
      training: "Calista: 317 websites × 441K human evaluations",
      accuracy: "Research-validated metrics",
    },
    {
      icon: Brain,
      name: "Population Scorer",
      desc: "Deterministic UX evaluation",
      training: "Big Five: 1,010,690 real personality assessments",
      accuracy: "GMM clustering + 35 UX heuristics",
    },
  ];

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <ShieldCheck className="h-4 w-4 text-success" />
        <h3 className="text-sm font-semibold">Powered by Validated Models</h3>
        <span className="text-[10px] text-muted-foreground">Real datasets, not LLM guesswork</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {models.map((m) => (
          <div key={m.name} className="p-3 rounded-xl bg-muted/30 border border-border/50">
            <div className="flex items-center gap-2 mb-1.5">
              <m.icon className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-semibold">{m.name}</span>
            </div>
            <p className="text-[10px] text-muted-foreground mb-1">{m.desc}</p>
            <div className="space-y-0.5 mt-2">
              <p className="text-[9px] flex gap-1">
                <span className="text-muted-foreground uppercase">Training:</span>
                <span className="text-foreground">{m.training}</span>
              </p>
              <p className="text-[9px] flex gap-1">
                <span className="text-muted-foreground uppercase">Accuracy:</span>
                <span className="text-success">{m.accuracy}</span>
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
