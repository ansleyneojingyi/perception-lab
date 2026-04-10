"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, X, ChevronRight } from "lucide-react";
import { CursorReplay } from "./cursor-replay";

interface FeaturedPersonasProps {
  personas: any[];
  screenshotBase64?: string;
}

function scoreColor(score: number) {
  if (score >= 7) return { bg: "bg-success/10", text: "text-success", ring: "ring-success/30" };
  if (score >= 5) return { bg: "bg-warning/10", text: "text-warning", ring: "ring-warning/30" };
  return { bg: "bg-destructive/10", text: "text-destructive", ring: "ring-destructive/30" };
}

export function FeaturedPersonas({ personas, screenshotBase64 }: FeaturedPersonasProps) {
  const [expanded, setExpanded] = useState<any>(null);

  if (!personas || personas.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <Eye className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">Featured Persona Deep-Dives</h3>
        <span className="text-[10px] text-muted-foreground">{personas.length} AI-simulated walkthroughs</span>
      </div>

      {/* Horizontal scroll cards */}
      <div className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1 snap-x">
        {personas.map((p: any, i: number) => {
          const score = p.satisfaction_score || 5;
          const colors = scoreColor(score);
          const topPain = p.pain_points?.[0] || "";
          return (
            <motion.button
              key={i}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => setExpanded(expanded?.persona_id === p.persona_id ? null : p)}
              className={`flex-shrink-0 w-56 text-left p-4 rounded-xl border transition-all snap-start ${
                expanded?.persona_id === p.persona_id
                  ? "border-primary/40 bg-primary/[0.06]"
                  : "border-border/50 bg-muted/20 hover:border-border hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center gap-2.5 mb-3">
                <div className={`w-9 h-9 rounded-full ${colors.bg} ring-1 ${colors.ring} flex items-center justify-center text-sm font-bold ${colors.text}`}>
                  {(p.persona_name || "?")[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate">{p.persona_name}</p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {p.persona_age}yo {p.persona_gender} {p.persona_occupation}
                  </p>
                </div>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <span className={`text-2xl font-bold ${colors.text}`}>{score}</span>
                  <span className="text-xs text-muted-foreground">/10</span>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
              {topPain && (
                <p className="text-[10px] text-muted-foreground mt-2 line-clamp-2">{topPain}</p>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Expanded detail */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 rounded-xl border border-primary/20 bg-card p-5 relative overflow-hidden"
          >
            <button onClick={() => setExpanded(null)} className="absolute top-3 right-3 p-1 rounded-md hover:bg-muted text-muted-foreground">
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className={`w-12 h-12 rounded-full ${scoreColor(expanded.satisfaction_score || 5).bg} flex items-center justify-center text-lg font-bold ${scoreColor(expanded.satisfaction_score || 5).text}`}>
                {(expanded.persona_name || "?")[0]}
              </div>
              <div>
                <p className="font-semibold text-sm">{expanded.persona_name}</p>
                <p className="text-[11px] text-muted-foreground">
                  {expanded.persona_age}yo {expanded.persona_gender} {expanded.persona_occupation} | Tech: {expanded.persona_tech}
                </p>
              </div>
              <div className="ml-auto text-right">
                <span className="text-3xl font-bold text-primary">{expanded.satisfaction_score}</span>
                <span className="text-sm text-muted-foreground">/10</span>
              </div>
            </div>

            {/* OCEAN mini bars */}
            {expanded.ocean_scores && (
              <div className="flex gap-3 mb-4">
                {Object.entries(expanded.ocean_scores).map(([k, v]: [string, any]) => (
                  <div key={k} className="flex-1">
                    <div className="flex justify-between text-[9px] text-muted-foreground mb-0.5">
                      <span>{k[0].toUpperCase()}</span><span>{v?.toFixed(2)}</span>
                    </div>
                    <div className="h-1 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary/40" style={{ width: `${(v || 0.5) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Emotional Journey Timeline */}
            {expanded.emotional_journey && expanded.emotional_journey.length > 0 && (
              <div className="mb-4">
                <p className="text-[9px] font-semibold text-muted-foreground mb-2">Emotional Journey</p>
                <div className="flex items-center gap-1">
                  {expanded.emotional_journey.map((step: any, i: number) => {
                    const isNeg = ["frustrated", "anxious", "confused", "annoyed", "overwhelmed", "disappointed", "skeptical"].includes(step.emotion?.toLowerCase());
                    const isPos = ["curious", "impressed", "confident", "satisfied", "delighted", "excited", "relieved"].includes(step.emotion?.toLowerCase());
                    return (
                      <div key={i} className="flex-1 text-center group relative">
                        <div className={`h-2 rounded-full ${isNeg ? "bg-destructive/40" : isPos ? "bg-success/40" : "bg-muted"}`}
                          style={{ opacity: 0.4 + step.intensity * 0.15 }} />
                        <p className="text-[7px] text-muted-foreground mt-0.5 capitalize truncate">{step.emotion}</p>
                        <div className="hidden group-hover:block absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-card border border-border rounded-lg p-2 z-10 w-40 shadow-lg">
                          <p className="text-[9px] font-medium capitalize">{step.step}: {step.emotion} ({step.intensity}/5)</p>
                          <p className="text-[8px] text-muted-foreground mt-0.5">{step.thought}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Headline Insight */}
            {expanded.headline_insight && (
              <div className="mb-4 p-3 rounded-lg bg-primary/5 border border-primary/10">
                <p className="text-xs italic text-foreground">&ldquo;{expanded.headline_insight}&rdquo;</p>
              </div>
            )}

            {expanded.error ? (
              <p className="text-xs text-destructive">{String(expanded.error).slice(0, 200)}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  {expanded.first_impression && (
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] font-semibold text-muted-foreground mb-1">First Impression</p>
                      <p className="text-muted-foreground">{expanded.first_impression}</p>
                    </div>
                  )}
                  {expanded.trust_assessment && (
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] font-semibold text-muted-foreground mb-1">Trust Assessment</p>
                      <p className="text-muted-foreground">{expanded.trust_assessment}</p>
                    </div>
                  )}
                  {expanded.cta_interaction && (
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] font-semibold text-muted-foreground mb-1">CTA Interaction</p>
                      <p className="text-muted-foreground">{expanded.cta_interaction}</p>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  {expanded.pain_points?.length > 0 && (
                    <div className="p-3 rounded-lg bg-destructive/5 border border-destructive/10">
                      <p className="text-[10px] font-semibold text-destructive mb-1">Pain Points</p>
                      <ul className="space-y-1">
                        {expanded.pain_points.map((p: string, j: number) => (
                          <li key={j} className="text-muted-foreground flex items-start gap-1.5">
                            <span className="text-destructive mt-0.5">-</span>{p}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {expanded.key_recommendation && (
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/10">
                      <p className="text-[10px] font-semibold text-primary mb-1">Recommendation</p>
                      <p className="text-muted-foreground">{expanded.key_recommendation}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Cursor Replay */}
            {expanded.scanpath && expanded.scanpath.length > 0 && screenshotBase64 && (
              <div className="mt-4">
                <CursorReplay
                  screenshotBase64={screenshotBase64}
                  scanpath={expanded.scanpath}
                  personaName={expanded.persona_name || "User"}
                />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
