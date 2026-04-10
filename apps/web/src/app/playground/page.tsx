"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Globe, Loader2, ArrowRight, AlertCircle, Eye, GitCompare, Wrench, BarChart3, Users, Lightbulb, MessageSquareQuote, Download, Sparkles, TrendingUp } from "lucide-react";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { AudienceSelector } from "@/components/playground/audience-selector";
import { ABTesting } from "@/components/playground/ab-testing";
import { HeroScore } from "@/components/playground/hero-score";
import { VisualAnalysis } from "@/components/playground/visual-analysis";
import { PersonaSociety } from "@/components/playground/persona-society";
import { KeyFindings } from "@/components/playground/key-findings";
import { FeaturedPersonas } from "@/components/playground/featured-personas";
import { ConnectCodebase } from "@/components/playground/connect-codebase";
import { QualitativeAnalysis } from "@/components/playground/qualitative-analysis";
import { AIRedesign } from "@/components/playground/ai-redesign";
import { ConversionScore } from "@/components/playground/conversion-score";
import { ValidationDisplay } from "@/components/playground/validation-display";
import { LivePanelFeed } from "@/components/playground/live-panel-feed";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

type Mode = "analyze" | "compare";
type Status = "idle" | "loading" | "complete" | "error";
type Tab = "visual" | "population" | "findings" | "personas" | "conversion" | "redesign" | "fixes";

const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: "visual", label: "Visual Analysis", icon: Eye },
  { id: "population", label: "Population Study", icon: Users },
  { id: "findings", label: "Key Findings", icon: Lightbulb },
  { id: "personas", label: "Persona Deep-Dives", icon: MessageSquareQuote },
  { id: "conversion", label: "Conversion", icon: TrendingUp },
  { id: "redesign", label: "AI Redesign", icon: Sparkles },
  { id: "fixes", label: "Fixes & Actions", icon: Wrench },
];

function PlaygroundContent() {
  const [mode, setMode] = useState<Mode>("analyze");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [audience, setAudience] = useState<any>({ preset: "diverse-panel", population_size: 200 });
  const [audienceCollapsed, setAudienceCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("visual");
  const [codebaseConnected, setCodebaseConnected] = useState(false);
  const [codebaseData, setCodebaseData] = useState<any>(null);

  const searchParams = useSearchParams();

  useEffect(() => {
    if (status !== "loading") return;
    const start = Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, [status]);

  // Auto-start analysis if URL is passed via query param (from landing CTA)
  useEffect(() => {
    const urlParam = searchParams?.get("url");
    if (urlParam && !url && status === "idle") {
      setUrl(urlParam);
      // Small delay so state updates before analyze
      setTimeout(() => {
        const fakeInput = { trim: () => urlParam } as any;
        // Inline trigger
        (async () => {
          let target = urlParam.trim();
          if (!target.startsWith("http")) target = "https://" + target;
          setStatus("loading");
          setError(null);
          setResult(null);
          setAudienceCollapsed(true);
          setElapsed(0);
          setActiveTab("visual");
          try {
            const body: any = { url: target, population_size: 200, panel_preset: "diverse-panel" };
            const res = await fetch(`${API_URL}/api/analyze`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
              signal: AbortSignal.timeout(180000),
            });
            if (!res.ok) throw new Error(await res.text() || `HTTP ${res.status}`);
            setResult(await res.json());
            setStatus("complete");
          } catch (err: any) {
            setError(err.name === "AbortError" ? "Timed out (>3 min)" : err.message);
            setStatus("error");
          }
        })();
      }, 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleAnalyze = async () => {
    if (!url.trim()) return;
    let target = url.trim();
    if (!target.startsWith("http")) target = "https://" + target;

    setStatus("loading");
    setError(null);
    setResult(null);
    setAudienceCollapsed(true);
    setElapsed(0);
    setActiveTab("visual");

    try {
      const body: any = { url: target, population_size: audience.population_size || 200 };
      if (audience.preset) body.panel_preset = audience.preset;
      else if (audience.custom) body.panel_config = audience.custom;

      const res = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(180000),
      });

      if (!res.ok) throw new Error(await res.text() || `HTTP ${res.status}`);
      setResult(await res.json());
      setStatus("complete");
    } catch (err: any) {
      setError(err.name === "AbortError" ? "Timed out (>3 min)" : err.message);
      setStatus("error");
    }
  };

  const overall = result?.scores?.overall;
  const dimensions = result?.scores?.dimensions || result?.scores?.categories || {};

  return (
    <main className="relative min-h-screen">
      <Navbar />
      <div className="pt-28 pb-20 px-6">
        <div className="mx-auto max-w-6xl">
          {/* Header + Mode Toggle */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Playground</h1>
              <p className="text-muted-foreground mt-1">Analyze websites with AI-powered UX research</p>
            </div>
            <div className="flex gap-1 p-1 bg-muted rounded-lg">
              <button onClick={() => setMode("analyze")} className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${mode === "analyze" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}>
                <Eye className="h-3 w-3 inline mr-1.5" />Analyze
              </button>
              <button onClick={() => setMode("compare")} className={`px-4 py-1.5 text-xs font-medium rounded-md transition-all ${mode === "compare" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground"}`}>
                <GitCompare className="h-3 w-3 inline mr-1.5" />A/B Test
              </button>
            </div>
          </div>

          {mode === "compare" ? (
            <ABTesting />
          ) : (
            <>
              {/* URL Input + Audience Selector */}
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 mb-8">
                <div>
                  <div className="relative">
                    <div className="absolute -inset-[1px] rounded-2xl bg-linear-to-r from-primary/15 via-primary/5 to-primary/15 opacity-60" />
                    <div className="relative flex items-center gap-3 rounded-2xl bg-card border border-border p-2">
                      <div className="flex items-center px-3"><Globe className="h-5 w-5 text-muted-foreground" /></div>
                      <input type="text" value={url} onChange={(e) => setUrl(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && status !== "loading" && handleAnalyze()}
                        placeholder="Enter any website URL..." disabled={status === "loading"}
                        className="flex-1 bg-transparent text-foreground text-base placeholder:text-muted-foreground/50 outline-none py-3" />
                      <button onClick={handleAnalyze} disabled={!url.trim() || status === "loading"}
                        className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-all glow-sm">
                        {status === "loading" ? <><Loader2 className="h-4 w-4 animate-spin" />{elapsed}s</> : <><ArrowRight className="h-4 w-4" />Analyze</>}
                      </button>
                    </div>
                  </div>

                  {status === "loading" && (
                    <div className="mt-6 text-center">
                      <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">Analyzing with {audience.population_size || 200} AI personas...</p>
                      <p className="text-xs text-muted-foreground/50 mt-2">{elapsed}s elapsed</p>
                      <div className="mt-3 mx-auto max-w-xs">
                        <div className="h-1 rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full bg-primary/60 transition-all duration-1000" style={{ width: `${Math.min(95, elapsed * 2.5)}%` }} />
                        </div>
                      </div>
                    </div>
                  )}

                  {status === "error" && (
                    <div className="mt-4 flex items-start gap-3 p-4 rounded-xl border border-destructive/30 bg-destructive/10">
                      <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0" />
                      <p className="text-sm text-destructive">{error}</p>
                    </div>
                  )}
                </div>

                <AudienceSelector value={audience} onChange={setAudience} collapsed={audienceCollapsed} />
              </div>

              {/* ═══ RESULTS ═══ */}
              {status === "complete" && result && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

                  {/* Hero Score — always visible */}
                  <HeroScore
                    overall={overall}
                    dimensions={dimensions}
                    metadata={result.metadata}
                    populationResults={result.population_results}
                    fixCount={result.fix_suggestions?.length || 0}
                  />

                  {/* Tab Bar */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-border">
                    {TABS.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-t-lg whitespace-nowrap transition-all border-b-2 -mb-[1px] ${
                          activeTab === tab.id
                            ? "border-primary text-primary bg-primary/5"
                            : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                        }`}
                      >
                        <tab.icon className="h-3.5 w-3.5" />{tab.label}
                      </button>
                    ))}
                    <div className="ml-auto flex-shrink-0">
                      <button onClick={() => window.print()} title="Download Report"
                        className="flex items-center gap-1.5 px-3 py-2 text-[10px] text-muted-foreground hover:text-primary rounded-lg hover:bg-muted transition-colors">
                        <Download className="h-3.5 w-3.5" /> Export
                      </button>
                    </div>
                  </div>

                  {/* Tab Content */}
                  <div>
                    {activeTab === "visual" && (
                      <VisualAnalysis
                        screenshot={result.screenshot}
                        saliency={result.saliency}
                        accessibility={result.accessibility}
                        designMetrics={result.design_metrics}
                        domSummary={result.dom_summary}
                      />
                    )}

                    {activeTab === "population" && result.population_results && (
                      <PersonaSociety
                        personas={result.persona_simulations || []}
                        populationResults={result.population_results}
                        featuredPersonas={result.featured_personas || []}
                        screenshotBase64={result.screenshot}
                      />
                    )}

                    {activeTab === "findings" && (
                      <div className="space-y-6">
                        <KeyFindings
                          populationResults={result.population_results}
                          fixSuggestions={result.fix_suggestions}
                          readability={result.readability}
                          performance={result.performance}
                          domSummary={result.dom_summary}
                        />
                        {result.qualitative_analysis && (
                          <QualitativeAnalysis
                            analysis={result.qualitative_analysis}
                            featuredPersonas={result.featured_personas}
                          />
                        )}
                      </div>
                    )}

                    {activeTab === "personas" && (
                      <div className="space-y-6">
                        <LivePanelFeed
                          personas={result.featured_personas || result.persona_simulations || []}
                          populationResults={result.population_results}
                        />
                        <FeaturedPersonas
                          personas={result.featured_personas || result.persona_simulations || []}
                          screenshotBase64={result.screenshot}
                        />
                      </div>
                    )}

                    {activeTab === "conversion" && (
                      <div className="space-y-6">
                        <ConversionScore data={result.conversion_potential} />
                        <ValidationDisplay />
                      </div>
                    )}

                    {activeTab === "redesign" && (
                      <AIRedesign
                        url={result.url || url}
                        originalScreenshot={result.screenshot}
                        originalScore={result.scores?.overall?.score}
                      />
                    )}

                    {activeTab === "fixes" && (
                      <div className="rounded-2xl border border-border bg-card p-5">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <Wrench className="h-4 w-4 text-warning" />
                            <h3 className="text-sm font-semibold">Prioritized Fixes</h3>
                            <span className="text-[10px] text-muted-foreground">{result.fix_suggestions?.length || 0} issues found</span>
                          </div>
                        </div>

                        {result.fix_suggestions?.length > 0 ? (
                          <div className="space-y-2.5">
                            {result.fix_suggestions.map((fix: any, i: number) => (
                              <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-muted/20 border border-border/50">
                                <span className={`mt-0.5 px-2 py-0.5 rounded text-[9px] font-bold uppercase flex-shrink-0 ${
                                  fix.priority === "high" ? "bg-destructive/20 text-destructive"
                                  : fix.priority === "medium" ? "bg-warning/20 text-warning"
                                  : "bg-muted text-muted-foreground"
                                }`}>{fix.priority}</span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-medium">{fix.issue}</p>
                                  <p className="text-[10px] text-muted-foreground mt-0.5">{fix.impact}</p>
                                  {codebaseConnected && fix.fix && (
                                    <pre className="mt-2 text-[10px] font-mono bg-foreground/5 rounded-lg p-2.5 text-primary overflow-x-auto border border-border/50">{fix.fix}</pre>
                                  )}
                                  {fix.variants && fix.variants.length > 0 && (
                                    <div className="mt-2 space-y-1.5">
                                      <p className="text-[9px] font-semibold text-primary">Suggested Alternatives:</p>
                                      {fix.variants.map((v: any, vi: number) => (
                                        <div key={vi} className="p-2 rounded-lg bg-primary/5 border border-primary/10 text-[10px]">
                                          <span className="font-medium">{v.label}:</span>{" "}
                                          <span className="text-muted-foreground">{v.description}</span>
                                          {v.expected_improvement && (
                                            <span className="text-success ml-1">- {v.expected_improvement}</span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-4">No issues found</p>
                        )}

                        {!codebaseConnected && result.fix_suggestions?.length > 0 && (
                          <div className="mt-4">
                            <ConnectCodebase onConnect={async (type, data) => {
                              if (type === "github" && data.repo && data.token) {
                                try {
                                  const cssContent = result.fix_suggestions
                                    .filter((f: any) => f.fix?.includes(":"))
                                    .map((f: any) => `/* ${f.issue} */\n/* Priority: ${f.priority} */\n${f.fix}`)
                                    .join("\n\n");
                                  const resp = await fetch(`${API_URL}/api/github/create-pr`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ token: data.token, repo: data.repo, css_content: cssContent || "/* No CSS fixes needed */" }),
                                  });
                                  if (resp.ok) {
                                    const pr = await resp.json();
                                    setCodebaseConnected(true);
                                    setCodebaseData({ type, pr_url: pr.pr_url, ...data });
                                  } else {
                                    alert(`Failed: ${await resp.text()}`);
                                  }
                                } catch (e: any) {
                                  alert(`Error: ${e.message}`);
                                }
                              } else {
                                setCodebaseConnected(true);
                                setCodebaseData({ type, ...data });
                              }
                            }} />
                          </div>
                        )}
                        {codebaseConnected && codebaseData?.pr_url && (
                          <div className="mt-3 p-3 rounded-lg bg-success/10 border border-success/20">
                            <p className="text-xs text-success font-medium">PR created: <a href={codebaseData.pr_url} target="_blank" rel="noopener" className="underline">{codebaseData.pr_url}</a></p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </>
          )}
        </div>
      </div>
      <Footer />
    </main>
  );
}

export default function PlaygroundPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="text-muted-foreground">Loading...</div></div>}>
      <PlaygroundContent />
    </Suspense>
  );
}
