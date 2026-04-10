"use client";

import { TrendingUp, Info } from "lucide-react";

interface ConversionScoreProps {
  data?: any;
}

export function ConversionScore({ data }: ConversionScoreProps) {
  if (!data) return null;

  const score = data.score || 0;
  const tier = data.tier || "Unknown";
  const range = data.estimated_conversion_range || "?";
  const signals = data.signals || {};

  const tierColor =
    score >= 85 ? "text-success bg-success/10 border-success/20" :
    score >= 70 ? "text-primary bg-primary/10 border-primary/20" :
    score >= 55 ? "text-warning bg-warning/10 border-warning/20" :
    "text-destructive bg-destructive/10 border-destructive/20";

  const signalLabels: Record<string, string> = {
    cta_strength: "CTA Strength",
    trust: "Trust Signals",
    speed: "Loading Speed",
    value_prop: "Value Proposition",
    info_scent: "Information Scent",
    readability: "Readability",
  };

  const signalMax: Record<string, number> = {
    cta_strength: 25, trust: 25, speed: 15, value_prop: 15, info_scent: 10, readability: 10,
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">Conversion Potential</h3>
        <span className="text-[10px] text-muted-foreground">Based on Baymard Institute + NN/g benchmarks</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6">
        {/* Score + Range */}
        <div className="text-center">
          <div className="text-5xl font-bold">{score}</div>
          <div className="text-xs text-muted-foreground">/ 100</div>
          <div className={`mt-2 inline-block px-3 py-1 text-[10px] font-semibold rounded-full border ${tierColor}`}>
            {tier}
          </div>
          <div className="mt-4 p-3 rounded-xl bg-muted/30">
            <p className="text-[9px] text-muted-foreground uppercase mb-1">Estimated Conv. Rate</p>
            <p className="text-2xl font-bold text-primary">{range}</p>
            <p className="text-[9px] text-muted-foreground mt-1">Industry range</p>
          </div>
        </div>

        {/* Signal Breakdown */}
        <div>
          <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-3">Signal Breakdown</p>
          <div className="space-y-2">
            {Object.entries(signals).map(([key, value]: [string, any]) => {
              const max = signalMax[key] || 10;
              const pct = (value / max) * 100;
              return (
                <div key={key}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-muted-foreground">{signalLabels[key] || key}</span>
                    <span className="text-[10px] font-mono font-bold">{value}/{max}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 75 ? "bg-success" : pct >= 50 ? "bg-warning" : "bg-destructive"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-start gap-1.5 text-[9px] text-muted-foreground">
            <Info className="h-3 w-3 flex-shrink-0 mt-0.5" />
            <p>{data.methodology || "Estimated from visual + structural signals"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
