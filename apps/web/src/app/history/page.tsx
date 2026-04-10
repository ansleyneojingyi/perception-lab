"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Clock, Globe, BarChart3, Loader2, ExternalLink } from "lucide-react";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

function gradeColor(grade: string) {
  if (grade?.startsWith("A")) return "text-success bg-success/10";
  if (grade?.startsWith("B")) return "text-primary bg-primary/10";
  if (grade?.startsWith("C")) return "text-warning bg-warning/10";
  return "text-destructive bg-destructive/10";
}

export default function HistoryPage() {
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/analyses?limit=50`)
      .then(r => r.json())
      .then(d => { setAnalyses(d.analyses || []); setLoading(false); })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  return (
    <main className="relative min-h-screen">
      <Navbar />
      <div className="pt-28 pb-20 px-6">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Analysis History</h1>
            <p className="text-muted-foreground mt-1">View your past website analyses</p>
          </div>

          {loading && (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              {error}
            </div>
          )}

          {!loading && analyses.length === 0 && !error && (
            <div className="text-center py-20">
              <BarChart3 className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No analyses yet</p>
              <Link href="/playground" className="text-primary text-sm hover:underline mt-2 inline-block">
                Analyze your first website
              </Link>
            </div>
          )}

          {analyses.length > 0 && (
            <div className="space-y-3">
              {analyses.map((a: any, i: number) => (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="rounded-xl border border-border bg-card p-4 hover:border-primary/20 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg ${gradeColor(a.overall_grade)}`}>
                      {a.overall_grade || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Globe className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        <p className="text-sm font-medium truncate">{a.url}</p>
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted-foreground">Score: <span className="font-bold text-foreground">{a.overall_score}/100</span></span>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />{a.elapsed_seconds}s
                        </span>
                        <span className="text-xs text-muted-foreground">{a.viewport}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(a.created_at).toLocaleDateString()} {new Date(a.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                    <Link
                      href={`/playground?reanalyze=${encodeURIComponent(a.url)}`}
                      className="flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      Re-analyze <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </main>
  );
}
