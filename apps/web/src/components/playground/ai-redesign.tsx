"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Loader2, Download, ArrowRight, CheckCircle, TrendingUp } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

interface AIRedesignProps {
  url: string;
  originalScreenshot?: string;
  originalScore?: number;
}

export function AIRedesign({ url, originalScreenshot, originalScore }: AIRedesignProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${API_URL}/api/redesign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
        signal: AbortSignal.timeout(180000),
      });
      if (!res.ok) throw new Error(await res.text());
      setResult(await res.json());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!result?.html) return;
    const blob = new Blob([result.html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "perception-lab-redesign.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">AI-Generated Redesign</h3>
          <span className="text-[10px] text-muted-foreground">Transforms diagnosis into treatment</span>
        </div>
        {!result && (
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-all"
          >
            {loading ? (
              <><Loader2 className="h-3.5 w-3.5 animate-spin" />Generating...</>
            ) : (
              <><Sparkles className="h-3.5 w-3.5" />Generate Improved Version</>
            )}
          </button>
        )}
      </div>

      {!result && !loading && (
        <div className="text-center py-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 mb-3">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <p className="text-sm font-medium mb-1">See what your site should look like</p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Our AI takes the identified issues and generates a completely redesigned version of your site
            that addresses all of them — in seconds.
          </p>
        </div>
      )}

      {loading && (
        <div className="text-center py-10">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">AI is redesigning your website...</p>
          <p className="text-[10px] text-muted-foreground/60 mt-1">This takes 30-60 seconds</p>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            {/* Score improvement banner */}
            <div className="mb-4 p-4 rounded-xl bg-gradient-to-r from-primary/10 via-success/10 to-primary/10 border border-primary/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase">Redesign Complete</p>
                  <p className="text-lg font-bold mt-0.5">
                    {result.issues_fixed?.length || 0} issues addressed
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[10px] text-muted-foreground">Original</p>
                    <p className="text-2xl font-bold">{originalScore || "?"}</p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-success" />
                  <div className="text-right">
                    <p className="text-[10px] text-muted-foreground">Expected</p>
                    <p className="text-2xl font-bold text-success">
                      {originalScore ? Math.min(100, originalScore + 12) : "?"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Fixed issues summary */}
            {result.issues_fixed && result.issues_fixed.length > 0 && (
              <div className="mb-4 p-3 rounded-xl bg-success/5 border border-success/20">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="h-3.5 w-3.5 text-success" />
                  <p className="text-xs font-semibold">Issues Addressed in Redesign</p>
                </div>
                <ul className="space-y-1">
                  {result.issues_fixed.slice(0, 5).map((issue: any, i: number) => (
                    <li key={i} className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                      <span className="text-success mt-0.5">✓</span>{issue.issue}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Side-by-side comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {originalScreenshot && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase">Original</span>
                    {originalScore !== undefined && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{originalScore}/100</span>
                    )}
                  </div>
                  <div className="rounded-xl border border-border overflow-hidden">
                    <img
                      src={originalScreenshot.startsWith("/9j") ? `data:image/jpeg;base64,${originalScreenshot}` : `data:image/png;base64,${originalScreenshot}`}
                      alt="Original"
                      className="w-full"
                    />
                  </div>
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-semibold text-primary uppercase">AI Redesign</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary">Generated</span>
                </div>
                <div className="rounded-xl border border-primary/30 overflow-hidden bg-white relative" style={{ height: 720 }}>
                  <iframe
                    srcDoc={result.html}
                    sandbox=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full border-0"
                    title="AI Redesign"
                    scrolling="yes"
                  />
                  <div className="absolute bottom-2 right-2 text-[9px] px-2 py-1 rounded bg-black/60 text-white pointer-events-none">scroll inside ↕</div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-4 flex items-center justify-between flex-wrap gap-2">
              <div className="text-[10px] text-muted-foreground">
                Generated by {result.metadata?.model} · {result.metadata?.length_chars?.toLocaleString()} chars · {result.issues_fixed?.length || 0} issues addressed
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-foreground bg-muted hover:bg-muted/70 rounded-lg transition-colors"
                >
                  <Download className="h-3 w-3" />Download HTML
                </button>
                <button
                  onClick={handleGenerate}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-primary bg-primary/10 hover:bg-primary/20 rounded-lg transition-colors disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" />Regenerate
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
