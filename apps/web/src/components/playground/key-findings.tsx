"use client";

import { motion } from "framer-motion";
import { TrendingDown, AlertTriangle, CheckCircle, Users } from "lucide-react";

interface KeyFindingsProps {
  populationResults?: any;
  fixSuggestions?: any[] | undefined;
  readability?: any;
  performance?: any;
  domSummary?: any;
}

interface Finding {
  type: "warning" | "critical" | "positive";
  stat: string;
  insight: string;
  category: string;
}

export function KeyFindings({ populationResults, fixSuggestions, readability, performance, domSummary }: KeyFindingsProps) {
  const findings = generateFindings(populationResults, fixSuggestions || [], readability, performance, domSummary);

  if (findings.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="h-4 w-4 text-warning" />
        <h3 className="text-sm font-semibold">Key Findings</h3>
        <span className="text-[10px] text-muted-foreground">Auto-generated from population analysis</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {findings.map((f, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`p-4 rounded-xl border ${
              f.type === "critical" ? "border-destructive/20 bg-destructive/5"
              : f.type === "warning" ? "border-warning/20 bg-warning/5"
              : "border-success/20 bg-success/5"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 ${
                f.type === "critical" ? "text-destructive" : f.type === "warning" ? "text-warning" : "text-success"
              }`}>
                {f.type === "positive" ? <CheckCircle className="h-4 w-4" /> : f.type === "critical" ? <TrendingDown className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
              </div>
              <div>
                <p className={`text-lg font-bold ${
                  f.type === "critical" ? "text-destructive" : f.type === "warning" ? "text-warning" : "text-success"
                }`}>{f.stat}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{f.insight}</p>
                <span className="inline-block mt-1.5 text-[9px] px-2 py-0.5 rounded bg-muted text-muted-foreground">{f.category}</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function generateFindings(pop: any, fixes: any[], readability: any, performance: any, dom: any): Finding[] {
  const findings: Finding[] = [];

  // From population divergence highlights
  if (pop?.divergence_highlights) {
    for (const d of pop.divergence_highlights.slice(0, 3)) {
      findings.push({
        type: d.delta > 2 ? "critical" : "warning",
        stat: `${d.delta.toFixed(1)} point gap`,
        insight: d.insight,
        category: d.dimension.replace(/_/g, " "),
      });
    }
  }

  // From population aggregate
  if (pop?.aggregate) {
    const agg = pop.aggregate;
    if (agg.frustrated_pct > 40) {
      findings.push({
        type: "critical",
        stat: `${agg.frustrated_pct}% frustrated`,
        insight: `${agg.frustrated_count} out of ${agg.satisfied_count + agg.neutral_count + agg.frustrated_count} personas reported a poor experience`,
        category: "satisfaction",
      });
    } else if (agg.satisfied_pct > 70) {
      findings.push({
        type: "positive",
        stat: `${agg.satisfied_pct}% satisfied`,
        insight: "The majority of simulated personas had a good experience with this site",
        category: "satisfaction",
      });
    }
  }

  // From top issues
  if (pop?.top_issues) {
    for (const issue of pop.top_issues.slice(0, 2)) {
      if (issue.pct > 40) {
        findings.push({
          type: issue.pct > 70 ? "critical" : "warning",
          stat: `${issue.pct}% affected`,
          insight: issue.label,
          category: issue.category || "usability",
        });
      }
    }
  }

  // From performance
  if (performance?.fcp && performance.fcp > 3000) {
    findings.push({
      type: "critical",
      stat: `${(performance.fcp / 1000).toFixed(1)}s load time`,
      insight: "First Contentful Paint exceeds 3 seconds. 53% of mobile visitors leave after 3s.",
      category: "performance",
    });
  }

  // From readability
  if (readability?.flesch_kincaid_grade && readability.flesch_kincaid_grade > 12) {
    findings.push({
      type: "warning",
      stat: `Grade ${Math.round(readability.flesch_kincaid_grade)} reading level`,
      insight: "Content is written at a college level. Most web content should target grade 7-8 for broad accessibility.",
      category: "readability",
    });
  }

  // From fixes
  const highFixes = (fixes || []).filter(f => f.priority === "high").length;
  if (highFixes > 0) {
    findings.push({
      type: "warning",
      stat: `${highFixes} high-priority fixes`,
      insight: "Critical issues that should be addressed to improve the user experience",
      category: "actionable",
    });
  }

  return findings.slice(0, 6);
}
