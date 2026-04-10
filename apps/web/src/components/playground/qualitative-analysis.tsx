"use client";

import { motion } from "framer-motion";
import { MessageSquareQuote, TrendingUp, Heart, Users } from "lucide-react";

interface QualitativeAnalysisProps {
  analysis?: any;
  featuredPersonas?: any[];
}

export function QualitativeAnalysis({ analysis, featuredPersonas }: QualitativeAnalysisProps) {
  if (!analysis) return null;

  const themes = analysis.themes || [];
  const consensus = analysis.consensus || [];
  const quotes = analysis.all_quotes || [];
  const emotional = analysis.emotional_summary || {};

  return (
    <div className="space-y-4">
      {/* Themes */}
      {themes.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Research Themes</h3>
            <span className="text-[10px] text-muted-foreground">Patterns across {featuredPersonas?.length || 0} persona interviews</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {themes.slice(0, 6).map((theme: any, i: number) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="p-3 rounded-xl bg-muted/30 border border-border/50"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold">{theme.theme}</span>
                  <span className="text-[9px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                    {theme.personas?.length || theme.count} personas
                  </span>
                </div>
                {theme.examples?.slice(0, 2).map((ex: string, j: number) => (
                  <p key={j} className="text-[10px] text-muted-foreground mt-1">- {ex}</p>
                ))}
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Verbatim Quotes */}
      {quotes.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <MessageSquareQuote className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Persona Quotes</h3>
          </div>
          <div className="space-y-3">
            {quotes.slice(0, 8).map((q: any, i: number) => (
              <div key={i} className="flex gap-3 items-start">
                <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${
                  q.score >= 7 ? "bg-success/10 text-success" : q.score >= 5 ? "bg-warning/10 text-warning" : "bg-destructive/10 text-destructive"
                }`}>
                  {(q.persona || "?")[0]}
                </div>
                <div>
                  <p className="text-xs text-foreground italic">&ldquo;{q.quote}&rdquo;</p>
                  <p className="text-[9px] text-muted-foreground mt-0.5">— {q.persona} ({q.score}/10)</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Return & Recommend Rates */}
      {(analysis.return_rate !== undefined || analysis.recommend_rate !== undefined) && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-card p-4 text-center">
            <Heart className="h-4 w-4 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{Math.round((analysis.return_rate || 0) * 100)}%</p>
            <p className="text-[10px] text-muted-foreground">Would return to this site</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 text-center">
            <Users className="h-4 w-4 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{Math.round((analysis.recommend_rate || 0) * 100)}%</p>
            <p className="text-[10px] text-muted-foreground">Would recommend to others</p>
          </div>
        </div>
      )}

      {/* Emotional Summary */}
      {emotional.most_common_negative && emotional.most_common_negative !== "neutral" && (
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-[10px] font-semibold text-muted-foreground mb-2">Emotional Patterns</p>
          <div className="flex gap-4">
            <div className="flex items-center gap-2">
              <span className="text-destructive text-sm">-</span>
              <span className="text-xs">Most common negative: <span className="font-medium text-destructive capitalize">{emotional.most_common_negative}</span></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-success text-sm">+</span>
              <span className="text-xs">Most common positive: <span className="font-medium text-success capitalize">{emotional.most_common_positive}</span></span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
