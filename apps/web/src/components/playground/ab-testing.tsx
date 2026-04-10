"use client";

import { useState } from "react";
import { GitCompare, Loader2, Trophy } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export function ABTesting() {
  const [urlA, setUrlA] = useState("");
  const [urlB, setUrlB] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const runComparison = async () => {
    if (!urlA.trim() || !urlB.trim()) return;

    let a = urlA.trim();
    let b = urlB.trim();
    if (!a.startsWith("http")) a = "https://" + a;
    if (!b.startsWith("http")) b = "https://" + b;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/api/compare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url_a: a, url_b: b }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input */}
      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <GitCompare className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">A/B Persona Voting</h3>
          <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded">SimAB Protocol</span>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Upload two designs. Personas evaluate both with counterbalanced presentation (preventing 6-17x order bias).
          Based on SimAB research achieving 75% accuracy on historical A/B tests.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Design A</label>
            <input
              type="text" value={urlA} onChange={(e) => setUrlA(e.target.value)}
              placeholder="https://example.com/version-a"
              className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-sm placeholder:text-muted-foreground/40"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Design B</label>
            <input
              type="text" value={urlB} onChange={(e) => setUrlB(e.target.value)}
              placeholder="https://example.com/version-b"
              className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-sm placeholder:text-muted-foreground/40"
            />
          </div>
        </div>

        <button
          onClick={runComparison}
          disabled={!urlA.trim() || !urlB.trim() || loading}
          className="mt-4 flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-all glow-sm"
        >
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Comparing...</> : <><GitCompare className="h-4 w-4" />Run A/B Test</>}
        </button>

        {error && <p className="text-xs text-destructive mt-3">{error}</p>}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Winner banner */}
          <div className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-6 text-center">
            <Trophy className="h-8 w-8 text-primary mx-auto mb-2" />
            <h3 className="text-2xl font-bold">
              {result.winner === "Tie" ? "It's a Tie!" : `Design ${result.winner} Wins`}
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              {result.votes?.A || 0} vs {result.votes?.B || 0} persona votes
              {result.confidence && ` (${(result.confidence * 100).toFixed(0)}% confidence)`}
            </p>
          </div>

          {/* Score comparison */}
          <div className="grid grid-cols-2 gap-4">
            {["a", "b"].map((variant) => {
              const scores = result[`scores_${variant}`];
              const isWinner = result.winner === variant.toUpperCase();
              return (
                <div key={variant} className={`rounded-xl border p-4 ${isWinner ? "border-primary/30 bg-primary/[0.04]" : "border-border bg-card"}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-lg font-bold">Design {variant.toUpperCase()}</span>
                    {isWinner && <span className="text-[10px] font-bold bg-primary/20 text-primary px-2 py-0.5 rounded">WINNER</span>}
                  </div>
                  <div className="text-3xl font-bold">{scores?.overall?.score || "?"}</div>
                  <div className="text-sm text-primary">{scores?.overall?.grade || "?"}</div>
                  <div className="mt-3 space-y-1">
                    {scores?.categories && Object.entries(scores.categories).map(([k, v]: [string, any]) => (
                      <div key={k} className="flex justify-between text-xs">
                        <span className="text-muted-foreground capitalize">{k}</span>
                        <span className="font-mono">{v.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Persona votes */}
          {result.vote_details?.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-5">
              <h4 className="text-sm font-semibold mb-3">Persona Votes (Counterbalanced)</h4>
              <div className="space-y-2">
                {result.vote_details.map((v: any, i: number) => (
                  <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-surface">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                      {v.persona?.[0] || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium">{v.persona}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{v.reasoning}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${v.vote === result.winner ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>
                      {v.vote}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
