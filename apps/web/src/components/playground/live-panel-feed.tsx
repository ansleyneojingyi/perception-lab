"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, Heart, AlertTriangle, Smile, Frown, Meh, Sparkles, ThumbsUp, ThumbsDown } from "lucide-react";

interface LivePanelFeedProps {
  personas: any[];
  populationResults?: any;
}

function scoreColor(score: number) {
  if (score >= 7) return { bg: "bg-success/10", ring: "ring-success/30", text: "text-success", dot: "bg-success" };
  if (score >= 5) return { bg: "bg-warning/10", ring: "ring-warning/30", text: "text-warning", dot: "bg-warning" };
  return { bg: "bg-destructive/10", ring: "ring-destructive/30", text: "text-destructive", dot: "bg-destructive" };
}

function EmotionIcon({ emotion }: { emotion: string }) {
  const neg = ["frustrated", "anxious", "confused", "annoyed", "overwhelmed", "disappointed", "skeptical", "uncertain"];
  const pos = ["curious", "impressed", "confident", "satisfied", "delighted", "excited", "relieved", "engaged", "focused"];
  const e = (emotion || "").toLowerCase();
  if (pos.some(p => e.includes(p))) return <Smile className="h-3 w-3 text-success" />;
  if (neg.some(n => e.includes(n))) return <Frown className="h-3 w-3 text-destructive" />;
  return <Meh className="h-3 w-3 text-muted-foreground" />;
}

export function LivePanelFeed({ personas, populationResults }: LivePanelFeedProps) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [typingText, setTypingText] = useState<Record<number, string>>({});

  const validPersonas = useMemo(() => personas?.filter(p => !p.error) || [], [personas]);

  // Stream personas in one by one
  useEffect(() => {
    if (validPersonas.length === 0) return;
    setVisibleCount(0);
    setTypingText({});
    const interval = setInterval(() => {
      setVisibleCount(prev => {
        if (prev >= validPersonas.length) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 900); // Reveal one every 900ms
    return () => clearInterval(interval);
  }, [validPersonas.length]);

  // Typewriter effect for the latest persona's quote
  useEffect(() => {
    if (visibleCount === 0) return;
    const latest = validPersonas[visibleCount - 1];
    const quote = latest?.verbatim_quotes?.[0] || latest?.headline_insight || latest?.first_impression || "";
    if (!quote) return;

    let i = 0;
    const interval = setInterval(() => {
      if (i <= quote.length) {
        setTypingText(prev => ({ ...prev, [visibleCount - 1]: quote.slice(0, i) }));
        i++;
      } else {
        clearInterval(interval);
      }
    }, 20);
    return () => clearInterval(interval);
  }, [visibleCount, validPersonas]);

  if (validPersonas.length === 0) return null;

  const totalSatisfied = validPersonas.filter(p => (p.satisfaction_score || 5) >= 7).length;
  const totalFrustrated = validPersonas.filter(p => (p.satisfaction_score || 5) < 5).length;
  const avgSat = validPersonas.reduce((sum, p) => sum + (p.satisfaction_score || 5), 0) / Math.max(1, validPersonas.length);

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="relative">
            <MessageCircle className="h-4 w-4 text-primary" />
            <span className="absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
          </div>
          <h3 className="text-sm font-semibold">Live Panel Reactions</h3>
          <span className="text-[10px] text-muted-foreground">Watching {validPersonas.length} personas react in real-time</span>
        </div>
        <div className="flex items-center gap-3 text-[10px]">
          <div className="flex items-center gap-1">
            <ThumbsUp className="h-3 w-3 text-success" />
            <span className="font-mono font-bold">{totalSatisfied}</span>
          </div>
          <div className="flex items-center gap-1">
            <ThumbsDown className="h-3 w-3 text-destructive" />
            <span className="font-mono font-bold">{totalFrustrated}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground">Avg</span>
            <span className="font-mono font-bold">{avgSat.toFixed(1)}/10</span>
          </div>
        </div>
      </div>

      {/* Feed */}
      <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
        <AnimatePresence>
          {validPersonas.slice(0, visibleCount).map((p, i) => {
            const colors = scoreColor(p.satisfaction_score || 5);
            const quote = typingText[i] ?? p.verbatim_quotes?.[0] ?? p.headline_insight ?? p.first_impression ?? "";
            const isLatest = i === visibleCount - 1;
            const emotions = p.emotional_journey || [];
            const dominantEmotion = emotions[Math.floor(emotions.length / 2)]?.emotion || "neutral";

            return (
              <motion.div
                key={p.persona_id || i}
                initial={{ opacity: 0, x: -20, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className={`flex gap-3 p-3 rounded-xl border transition-all ${
                  isLatest ? "border-primary/40 bg-primary/5 shadow-sm" : "border-border/50 bg-muted/20"
                }`}
              >
                {/* Avatar */}
                <div className={`relative flex-shrink-0 w-10 h-10 rounded-full ${colors.bg} ring-2 ${colors.ring} flex items-center justify-center text-sm font-bold ${colors.text}`}>
                  {(p.persona_name || "?")[0]}
                  <span className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full ${colors.dot} ring-2 ring-card flex items-center justify-center`}>
                    <EmotionIcon emotion={dominantEmotion} />
                  </span>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs font-semibold truncate">{p.persona_name}</span>
                    <span className="text-[9px] text-muted-foreground">
                      {p.persona_age}yo {p.persona_gender} · {p.persona_occupation}
                    </span>
                    <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${colors.bg} ${colors.text}`}>
                      {p.satisfaction_score}/10
                    </span>
                    {p.has_vision && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary flex items-center gap-1">
                        <Sparkles className="h-2.5 w-2.5" />saw site
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-foreground italic">
                    &ldquo;{quote}{isLatest && quote.length < (p.verbatim_quotes?.[0]?.length || 0) && <span className="animate-pulse">▌</span>}&rdquo;
                  </p>
                  {p.pain_points && p.pain_points.length > 0 && !isLatest && (
                    <div className="mt-1.5 flex items-start gap-1 text-[10px] text-muted-foreground">
                      <AlertTriangle className="h-2.5 w-2.5 text-warning flex-shrink-0 mt-0.5" />
                      <span>{p.pain_points[0]}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Loading indicator for remaining personas */}
        {visibleCount < validPersonas.length && (
          <div className="flex items-center justify-center gap-2 py-4">
            <div className="flex gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
            <span className="text-[10px] text-muted-foreground">
              {validPersonas.length - visibleCount} more personas reacting...
            </span>
          </div>
        )}
      </div>

      {/* Footer stats */}
      {populationResults?.aggregate && visibleCount === validPersonas.length && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 pt-4 border-t border-border/50 grid grid-cols-3 gap-2 text-center"
        >
          <div>
            <p className="text-[9px] text-muted-foreground uppercase">Would Return</p>
            <p className="text-xl font-bold text-primary">
              {Math.round((validPersonas.filter((p: any) => p.would_return).length / validPersonas.length) * 100)}%
            </p>
          </div>
          <div>
            <p className="text-[9px] text-muted-foreground uppercase">Would Recommend</p>
            <p className="text-xl font-bold text-primary">
              {Math.round((validPersonas.filter((p: any) => p.would_recommend).length / validPersonas.length) * 100)}%
            </p>
          </div>
          <div>
            <p className="text-[9px] text-muted-foreground uppercase">Population Total</p>
            <p className="text-xl font-bold text-primary">
              {populationResults.metadata?.population_size || 200}
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
