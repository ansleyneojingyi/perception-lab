"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, X, AlertTriangle, TrendingDown, BarChart3, Filter, ChevronDown, ChevronUp, Eye } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts";

import { CursorReplay } from "./cursor-replay";

// ─── Types ───────────────────────────────────────────
interface PopulationResults {
  individual_scores: IndividualScore[];
  aggregate: {
    mean: number;
    median: number;
    std: number;
    ci_95_lower: number;
    ci_95_upper: number;
    satisfied_count: number;
    neutral_count: number;
    frustrated_count: number;
    satisfied_pct: number;
    neutral_pct: number;
    frustrated_pct: number;
    histogram: { score: number; count: number }[];
  };
  demographic_breakdowns: Record<string, Record<string, { mean: number; count: number; satisfied_pct: number; frustrated_pct: number }>>;
  divergence_highlights: DivergenceHighlight[];
  top_issues: { label: string; category: string; count: number; pct: number }[];
  extrapolation: {
    estimated_population_mean: number;
    total_population_represented: number;
    sample_size: number;
    note: string;
  };
  metadata: { population_size: number; data_source: string; issue_library_size: number };
}

interface IndividualScore {
  persona_id: string;
  persona_name: string;
  age: number;
  gender: string;
  tech_literacy: string;
  accessibility_needs: string;
  device_preference: string;
  profession_category: string;
  satisfaction_score: number;
  pain_points: string[];
  issues_triggered: number;
  categories_flagged: string[];
  ocean_scores: Record<string, number>;
}

interface DivergenceHighlight {
  dimension: string;
  high_group: string;
  high_mean: number;
  low_group: string;
  low_mean: number;
  delta: number;
  insight: string;
}

interface PersonaSocietyProps {
  personas: any[];
  populationResults?: PopulationResults;
  featuredPersonas?: any[];
  screenshotBase64?: string;
}

// ─── Helpers ─────────────────────────────────────────
function scoreColor(score: number) {
  if (score >= 7) return { bg: "bg-success/10", text: "text-success", ring: "ring-success/30", bar: "#22c55e" };
  if (score >= 5) return { bg: "bg-warning/10", text: "text-warning", ring: "ring-warning/30", bar: "#eab308" };
  return { bg: "bg-destructive/10", text: "text-destructive", ring: "ring-destructive/30", bar: "#ef4444" };
}

function histogramColor(score: number) {
  if (score >= 7) return "#22c55e";
  if (score >= 5) return "#eab308";
  return "#ef4444";
}

function heatColor(mean: number) {
  if (mean >= 7.5) return "bg-success/30 text-success";
  if (mean >= 6.5) return "bg-success/15 text-success";
  if (mean >= 5.5) return "bg-warning/15 text-warning";
  if (mean >= 4.5) return "bg-warning/30 text-warning";
  return "bg-destructive/20 text-destructive";
}

const DIM_LABELS: Record<string, string> = {
  age_bracket: "Age",
  gender: "Gender",
  tech_literacy: "Tech Level",
  accessibility_needs: "Accessibility",
  device_preference: "Device",
  profession_category: "Profession",
};

// ─── Filter Chip ─────────────────────────────────────
function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-2.5 py-1 rounded-full text-[10px] font-medium transition-all border ${
        active
          ? "bg-primary/15 border-primary/30 text-primary"
          : "bg-muted/50 border-border text-muted-foreground hover:bg-muted"
      }`}
    >
      {label.replace(/_/g, " ")}
    </button>
  );
}

// ─── Main Component ──────────────────────────────────
export function PersonaSociety({ personas, populationResults, featuredPersonas, screenshotBase64 }: PersonaSocietyProps) {
  const [selected, setSelected] = useState<any>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Record<string, Set<string>>>({});
  const [expandedSection, setExpandedSection] = useState<string | null>("histogram");

  // If no population results, fall back to legacy view
  const pop = populationResults;
  const featured = featuredPersonas || personas || [];

  if (!pop && (!personas || personas.length === 0)) return null;

  // If no population data, render legacy persona grid
  if (!pop) {
    return <LegacyPersonaGrid personas={personas} screenshotBase64={screenshotBase64} />;
  }

  // ─── Filtered Scores ────────────────────────────
  const filteredScores = useMemo(() => {
    if (Object.keys(filters).length === 0) return pop.individual_scores;
    return pop.individual_scores.filter((s) => {
      for (const [dim, values] of Object.entries(filters)) {
        if (values.size === 0) continue;
        const sVal = dim === "age_bracket" ? ageBracket(s.age) : (s as any)[dim] || "";
        if (!values.has(sVal)) return false;
      }
      return true;
    });
  }, [pop.individual_scores, filters]);

  const filteredMean = filteredScores.length > 0
    ? filteredScores.reduce((a, b) => a + b.satisfaction_score, 0) / filteredScores.length
    : 0;

  const filteredHistogram = useMemo(() => {
    const bins: Record<number, number> = {};
    for (let i = 1; i <= 10; i++) bins[i] = 0;
    for (const s of filteredScores) {
      const b = Math.max(1, Math.min(10, Math.round(s.satisfaction_score)));
      bins[b] = (bins[b] || 0) + 1;
    }
    return Object.entries(bins).map(([k, v]) => ({ score: Number(k), count: v }));
  }, [filteredScores]);

  const isFiltered = Object.values(filters).some((s) => s.size > 0);
  const agg = pop.aggregate;

  function toggleFilter(dim: string, value: string) {
    setFilters((prev) => {
      const next = { ...prev };
      const set = new Set(next[dim] || []);
      if (set.has(value)) set.delete(value);
      else set.add(value);
      next[dim] = set;
      return next;
    });
  }

  function clearFilters() {
    setFilters({});
  }

  function toggleSection(section: string) {
    setExpandedSection((prev) => (prev === section ? null : section));
  }

  return (
    <div className="space-y-4">
      {/* ─── Population Header ────────────────────── */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">
              Population Study — {pop.metadata.population_size.toLocaleString()} personas
            </h3>
          </div>
          <span className="text-[9px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            Powered by 1,010,690 real Big Five assessments
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-4">
          <div className="text-center">
            <p className="text-3xl font-bold">{(isFiltered ? filteredMean : agg.mean).toFixed(1)}</p>
            <p className="text-[10px] text-muted-foreground">
              {isFiltered ? "Filtered Mean" : "Mean Satisfaction"}
            </p>
          </div>
          <div className="text-center">
            <p className="text-[10px] text-muted-foreground mb-0.5">95% CI</p>
            <p className="text-sm font-mono">[{agg.ci_95_lower}, {agg.ci_95_upper}]</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-success">{agg.satisfied_pct}%</p>
            <p className="text-[10px] text-muted-foreground">Satisfied (7+)</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-warning">{agg.neutral_pct}%</p>
            <p className="text-[10px] text-muted-foreground">Neutral (5-6)</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-destructive">{agg.frustrated_pct}%</p>
            <p className="text-[10px] text-muted-foreground">Frustrated (&lt;5)</p>
          </div>
        </div>

        {/* Satisfaction bar */}
        <div className="h-3 rounded-full bg-muted overflow-hidden flex">
          {agg.satisfied_pct > 0 && <div className="bg-success h-full transition-all" style={{ width: `${agg.satisfied_pct}%` }} />}
          {agg.neutral_pct > 0 && <div className="bg-warning h-full transition-all" style={{ width: `${agg.neutral_pct}%` }} />}
          {agg.frustrated_pct > 0 && <div className="bg-destructive h-full transition-all" style={{ width: `${agg.frustrated_pct}%` }} />}
        </div>
      </div>

      {/* ─── Filter Panel ─────────────────────────── */}
      <div className="rounded-xl border border-border bg-card p-4">
        <button onClick={() => setShowFilters(!showFilters)} className="flex items-center gap-2 text-sm font-semibold w-full">
          <Filter className="h-3.5 w-3.5 text-primary" />
          <span>Filter Population</span>
          {isFiltered && <span className="text-[10px] bg-primary/15 text-primary px-1.5 py-0.5 rounded-full">{filteredScores.length} of {pop.metadata.population_size}</span>}
          <span className="ml-auto">{showFilters ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}</span>
        </button>

        {showFilters && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="mt-3 space-y-3">
            {Object.entries(pop.demographic_breakdowns).map(([dim, groups]) => (
              <div key={dim}>
                <p className="text-[10px] font-medium text-muted-foreground mb-1">{DIM_LABELS[dim] || dim}</p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.keys(groups).map((val) => (
                    <FilterChip
                      key={val}
                      label={val}
                      active={filters[dim]?.has(val) || false}
                      onClick={() => toggleFilter(dim, val)}
                    />
                  ))}
                </div>
              </div>
            ))}
            {isFiltered && (
              <button onClick={clearFilters} className="text-[10px] text-primary hover:underline">
                Clear all filters
              </button>
            )}
          </motion.div>
        )}
      </div>

      {/* ─── Satisfaction Distribution ─────────────── */}
      <SectionToggle title="Satisfaction Distribution" icon={<BarChart3 className="h-3.5 w-3.5 text-primary" />} section="histogram" expanded={expandedSection} toggle={toggleSection}>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={filteredHistogram} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
              <XAxis dataKey="score" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "11px" }}
                formatter={(value: any) => [`${value} personas`, "Count"]}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {filteredHistogram.map((entry) => (
                  <Cell key={entry.score} fill={histogramColor(entry.score)} fillOpacity={0.8} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionToggle>

      {/* ─── Divergence Highlights ─────────────────── */}
      {pop.divergence_highlights.length > 0 && (
        <SectionToggle title="Key Divergences" icon={<TrendingDown className="h-3.5 w-3.5 text-destructive" />} section="divergence" expanded={expandedSection} toggle={toggleSection}
          subtitle="Where demographics disagree most">
          <div className="space-y-2">
            {pop.divergence_highlights.map((d, i) => (
              <div key={i} className="p-3 rounded-lg bg-destructive/5 border border-destructive/10">
                <div className="flex items-center gap-2 mb-1">
                  <AlertTriangle className="h-3 w-3 text-destructive" />
                  <span className="text-[10px] font-semibold uppercase text-muted-foreground">{DIM_LABELS[d.dimension] || d.dimension} gap: {d.delta.toFixed(1)} points</span>
                </div>
                <p className="text-xs text-foreground">{d.insight}</p>
              </div>
            ))}
          </div>
        </SectionToggle>
      )}

      {/* ─── Demographic Heatmap ──────────────────── */}
      <SectionToggle title="Demographic Breakdown" icon={<Users className="h-3.5 w-3.5 text-primary" />} section="heatmap" expanded={expandedSection} toggle={toggleSection}>
        <div className="space-y-3">
          {Object.entries(pop.demographic_breakdowns).map(([dim, groups]) => {
            const entries = Object.entries(groups).filter(([, v]) => v.count >= 2);
            if (entries.length < 2) return null;
            return (
              <div key={dim}>
                <p className="text-[10px] font-semibold text-muted-foreground mb-1.5">{DIM_LABELS[dim] || dim}</p>
                <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(entries.length, 6)}, minmax(0, 1fr))` }}>
                  {entries.map(([group, data]) => (
                    <div key={group} className={`rounded-lg p-2 text-center ${heatColor(data.mean)}`}>
                      <p className="text-[9px] font-medium truncate">{group.replace(/_/g, " ")}</p>
                      <p className="text-lg font-bold">{data.mean.toFixed(1)}</p>
                      <p className="text-[8px] opacity-70">{data.count} personas</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </SectionToggle>

      {/* ─── Top Issues ───────────────────────────── */}
      {pop.top_issues.length > 0 && (
        <SectionToggle title="Top UX Issues" icon={<AlertTriangle className="h-3.5 w-3.5 text-warning" />} section="issues" expanded={expandedSection} toggle={toggleSection}
          subtitle="Most common across all personas">
          <div className="space-y-1.5">
            {pop.top_issues.slice(0, 10).map((issue, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-12 text-right">
                  <span className="text-[10px] font-mono font-bold text-foreground">{issue.pct}%</span>
                </div>
                <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-warning/70 transition-all"
                    style={{ width: `${issue.pct}%` }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground flex-1 min-w-0 truncate">{issue.label}</span>
                <span className="text-[9px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground">{issue.category}</span>
              </div>
            ))}
          </div>
        </SectionToggle>
      )}

      {/* ─── Featured Persona Deep-Dives ──────────── */}
      {featured.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <Eye className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Featured Deep-Dive Personas</h3>
            <span className="text-[10px] text-muted-foreground">— AI-simulated walkthroughs for {featured.length} representative personas</span>
          </div>

          <div className="flex flex-wrap gap-2 mb-3">
            {featured.map((p: any, i: number) => {
              const score = p.satisfaction_score || 5;
              const colors = scoreColor(score);
              return (
                <motion.button
                  key={i}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => setSelected(p)}
                  className={`relative w-10 h-10 rounded-full ${colors.bg} ring-1 ${colors.ring} flex items-center justify-center text-xs font-bold ${colors.text} hover:scale-110 transition-transform cursor-pointer`}
                  title={`${p.persona_name || "?"}: ${score}/10`}
                >
                  {(p.persona_name || "?")[0]}
                  <span className="absolute -bottom-0.5 -right-0.5 text-[8px] font-mono bg-card border border-border rounded-full w-4 h-4 flex items-center justify-center">{Math.round(score)}</span>
                </motion.button>
              );
            })}
          </div>

          {/* Expanded Persona Detail */}
          <AnimatePresence>
            {selected && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                className="rounded-xl border border-primary/20 bg-card p-5 relative">
                <button onClick={() => setSelected(null)} className="absolute top-3 right-3 p-1 rounded-md hover:bg-muted text-muted-foreground">
                  <X className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-12 h-12 rounded-full ${scoreColor(selected.satisfaction_score || 5).bg} flex items-center justify-center text-lg font-bold ${scoreColor(selected.satisfaction_score || 5).text}`}>
                    {(selected.persona_name || "?")[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{selected.persona_name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {selected.persona_age && `${selected.persona_age}yo`} {selected.persona_gender} {selected.persona_occupation} | Tech: {selected.persona_tech}
                      {selected.generation_method && ` | via ${selected.generation_method}`}
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    <span className="text-3xl font-bold text-primary">{selected.satisfaction_score}</span>
                    <span className="text-sm text-muted-foreground">/10</span>
                  </div>
                </div>

                {/* OCEAN bars */}
                {selected.ocean_scores && (
                  <div className="flex gap-3 mb-4">
                    {Object.entries(selected.ocean_scores).map(([k, v]: [string, any]) => (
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

                {selected.error ? (
                  <p className="text-xs text-destructive">{String(selected.error).slice(0, 200)}</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {selected.first_impression && <div><span className="font-medium">First impression:</span> <span className="text-muted-foreground">{selected.first_impression}</span></div>}
                    {selected.trust_assessment && <div><span className="font-medium">Trust:</span> <span className="text-muted-foreground">{selected.trust_assessment}</span></div>}
                    {selected.cta_interaction && <div><span className="font-medium">CTA:</span> <span className="text-muted-foreground">{selected.cta_interaction}</span></div>}
                    {selected.pain_points?.length > 0 && (
                      <div><span className="font-medium text-destructive">Pain points:</span>
                        <ul className="mt-1 space-y-0.5">{selected.pain_points.map((p: string, j: number) => <li key={j} className="text-muted-foreground">• {p}</li>)}</ul>
                      </div>
                    )}
                    {selected.key_recommendation && (
                      <div className="mt-2 p-2.5 rounded-lg bg-primary/5 border border-primary/10">
                        <p className="text-[10px] font-semibold text-primary uppercase mb-0.5">Recommendation</p>
                        <p className="text-muted-foreground">{selected.key_recommendation}</p>
                      </div>
                    )}
                  </div>
                )}

                {selected.scanpath && selected.scanpath.length > 0 && screenshotBase64 && (
                  <div className="mt-4">
                    <CursorReplay
                      screenshotBase64={screenshotBase64}
                      scanpath={selected.scanpath}
                      personaName={selected.persona_name || "User"}
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ─── Extrapolation Note ───────────────────── */}
      {pop.extrapolation && (
        <div className="text-center text-[10px] text-muted-foreground py-2">
          {pop.extrapolation.note} · {pop.metadata.issue_library_size} UX heuristics evaluated per persona
        </div>
      )}
    </div>
  );
}


// ─── Section Toggle ──────────────────────────────────
function SectionToggle({
  title, icon, section, expanded, toggle, subtitle, children,
}: {
  title: string; icon: React.ReactNode; section: string;
  expanded: string | null; toggle: (s: string) => void;
  subtitle?: string; children: React.ReactNode;
}) {
  const isOpen = expanded === section;
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <button onClick={() => toggle(section)} className="flex items-center gap-2 p-4 w-full text-left hover:bg-muted/30 transition-colors">
        {icon}
        <span className="text-sm font-semibold">{title}</span>
        {subtitle && <span className="text-[10px] text-muted-foreground hidden sm:inline">— {subtitle}</span>}
        <span className="ml-auto">{isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}</span>
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="px-4 pb-4">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


// ─── Age Bracket Helper ──────────────────────────────
function ageBracket(age: number): string {
  if (age < 25) return "18-24";
  if (age < 35) return "25-34";
  if (age < 45) return "35-44";
  if (age < 55) return "45-54";
  if (age < 65) return "55-64";
  return "65+";
}


// ─── Legacy Persona Grid (backward compat) ───────────
function LegacyPersonaGrid({ personas, screenshotBase64 }: { personas: any[]; screenshotBase64?: string }) {
  const [selected, setSelected] = useState<any>(null);
  if (!personas || personas.length === 0) return null;

  const scores = personas.filter((p) => p.satisfaction_score).map((p) => p.satisfaction_score);
  const avg = scores.length > 0 ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : 0;
  const satisfied = scores.filter((s: number) => s >= 7).length;
  const frustrated = scores.filter((s: number) => s < 5).length;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Persona Responses — {personas.length} personas</h3>
        </div>
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="text-center"><p className="text-2xl font-bold">{avg.toFixed(1)}</p><p className="text-[10px] text-muted-foreground">Avg</p></div>
          <div className="text-center"><p className="text-2xl font-bold text-success">{satisfied}</p><p className="text-[10px] text-muted-foreground">Satisfied</p></div>
          <div className="text-center"><p className="text-2xl font-bold text-destructive">{frustrated}</p><p className="text-[10px] text-muted-foreground">Frustrated</p></div>
        </div>
        <div className="flex flex-wrap gap-2">
          {personas.map((p: any, i: number) => {
            const score = p.satisfaction_score || 5;
            const colors = scoreColor(score);
            return (
              <motion.button key={i} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }}
                onClick={() => setSelected(p)}
                className={`relative w-10 h-10 rounded-full ${colors.bg} ring-1 ${colors.ring} flex items-center justify-center text-xs font-bold ${colors.text} hover:scale-110 transition-transform cursor-pointer`}
                title={`${p.persona_name || "?"}: ${score}/10`}>
                {(p.persona_name || "?")[0]}
                <span className="absolute -bottom-0.5 -right-0.5 text-[8px] font-mono bg-card border border-border rounded-full w-4 h-4 flex items-center justify-center">{Math.round(score)}</span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
