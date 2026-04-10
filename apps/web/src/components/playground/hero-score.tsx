"use client";

import { motion } from "framer-motion";
import { Clock, Users, AlertTriangle, Sparkles } from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, PolarRadiusAxis,
} from "recharts";

interface HeroScoreProps {
  overall: { score: number; grade: string; benchmarks?: Record<string, any> };
  dimensions: Record<string, { score: number; grade: string; description?: string }>;
  metadata: { elapsed_seconds: number; population_size: number; featured_count: number };
  populationResults?: any;
  fixCount: number;
}

const GRADE_COLORS: Record<string, string> = {
  "A+": "text-success", A: "text-success", "A-": "text-success",
  "B+": "text-primary", B: "text-primary", "B-": "text-primary",
  "C+": "text-warning", C: "text-warning", "C-": "text-warning",
  D: "text-destructive", F: "text-destructive",
};

export function HeroScore({ overall, dimensions, metadata, populationResults, fixCount }: HeroScoreProps) {
  const radarData = Object.entries(dimensions).map(([key, dim]) => ({
    dimension: key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()).replace("And", "&"),
    score: dim.score,
    fullMark: 100,
  }));

  const pop = populationResults?.aggregate;
  const gradeColor = GRADE_COLORS[overall.grade] || "text-foreground";

  // Generate AI summary from data
  const summary = generateSummary(overall, dimensions, pop, fixCount);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-border bg-card p-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
        {/* Left: Score + Summary */}
        <div>
          <div className="flex items-start gap-6 mb-5">
            {/* Big score */}
            <div className="text-center">
              <div className="relative">
                <span className="text-7xl font-bold tracking-tight">{overall.score}</span>
                <span className={`text-3xl font-bold ml-1 ${gradeColor}`}>{overall.grade}</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">Overall UX Score</p>
            </div>

            {/* AI Summary */}
            <div className="flex-1 pt-2">
              <div className="flex items-center gap-1.5 mb-2">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">AI Analysis Summary</span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{summary}</p>
            </div>
          </div>

          {/* Key stats row */}
          <div className="flex gap-4 flex-wrap">
            <StatPill icon={<Clock className="h-3 w-3" />} label="Analysis Time" value={`${metadata.elapsed_seconds}s`} />
            <StatPill icon={<Users className="h-3 w-3" />} label="Personas Evaluated" value={metadata.population_size.toLocaleString()} />
            {pop && <StatPill icon={<Users className="h-3 w-3" />} label="Satisfaction" value={`${pop.mean?.toFixed(1)}/10`}
              color={pop.mean >= 7 ? "text-success" : pop.mean >= 5 ? "text-warning" : "text-destructive"} />}
            <StatPill icon={<AlertTriangle className="h-3 w-3" />} label="Issues Found" value={String(fixCount)} color="text-warning" />
          </div>
        </div>

        {/* Right: Radar chart */}
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
              <PolarGrid stroke="hsl(var(--border))" />
              <PolarAngleAxis
                dataKey="dimension"
                tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
              />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              <Radar
                dataKey="score"
                stroke="hsl(var(--primary))"
                fill="hsl(var(--primary))"
                fillOpacity={0.15}
                strokeWidth={2}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Industry benchmark comparison */}
      {overall.benchmarks && (
        <div className="mt-4 p-3 rounded-xl bg-muted/30 border border-border/50">
          <p className="text-[9px] font-semibold text-muted-foreground mb-2">Industry Benchmarks</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(overall.benchmarks as Record<string, any>).map(([key, bench]: [string, any]) => (
              <div key={key} className="flex items-center gap-1.5 text-[10px]">
                <span className="text-muted-foreground">{bench.label}:</span>
                <span className={`font-bold ${overall.score >= bench.avg ? "text-success" : "text-destructive"}`}>
                  {overall.score >= bench.top ? "Top tier" : overall.score >= bench.avg ? "Above avg" : "Below avg"}
                </span>
                <span className="text-muted-foreground/50">({bench.avg} avg)</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dimension chips */}
      <div className="mt-3 flex flex-wrap gap-2">
        {Object.entries(dimensions).map(([key, dim]) => {
          const color = dim.score >= 78 ? "bg-success/10 text-success border-success/20"
            : dim.score >= 50 ? "bg-warning/10 text-warning border-warning/20"
            : "bg-destructive/10 text-destructive border-destructive/20";
          return (
            <div key={key} className={`px-3 py-1.5 rounded-lg border text-[10px] font-medium ${color}`}>
              {key.replace(/_/g, " ")} <span className="font-bold ml-1">{dim.score}</span>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

function StatPill({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted/50 border border-border/50">
      <span className="text-muted-foreground">{icon}</span>
      <div>
        <p className="text-[9px] text-muted-foreground">{label}</p>
        <p className={`text-sm font-bold ${color || "text-foreground"}`}>{value}</p>
      </div>
    </div>
  );
}

function generateSummary(
  overall: { score: number; grade: string },
  dimensions: Record<string, { score: number }>,
  pop: any,
  fixCount: number,
): string {
  const entries = Object.entries(dimensions);
  const best = entries.reduce((a, b) => a[1].score > b[1].score ? a : b);
  const worst = entries.reduce((a, b) => a[1].score < b[1].score ? a : b);

  const bestName = best[0].replace(/_/g, " ");
  const worstName = worst[0].replace(/_/g, " ");

  let summary = `This site scores ${overall.score}/100 (${overall.grade}). `;

  if (best[1].score >= 70) {
    summary += `It performs strongest in ${bestName} (${best[1].score}/100). `;
  }

  if (worst[1].score < 60) {
    summary += `The biggest area for improvement is ${worstName} (${worst[1].score}/100). `;
  }

  if (pop) {
    if (pop.frustrated_pct > 30) {
      summary += `${pop.frustrated_pct}% of simulated personas reported frustration. `;
    } else if (pop.satisfied_pct > 60) {
      summary += `${pop.satisfied_pct}% of personas were satisfied with the experience. `;
    }
  }

  if (fixCount > 0) {
    summary += `${fixCount} actionable fixes were identified.`;
  }

  return summary;
}
