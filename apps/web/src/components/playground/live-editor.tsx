"use client";

import { useState, useRef, useEffect } from "react";
import { Code, Eye, Copy, Check, RotateCcw, GitBranch } from "lucide-react";

interface LiveEditorProps {
  originalUrl: string;
  fixes: Array<{
    issue: string;
    fix: string;
    priority: string;
    selector?: string;
    category?: string;
  }>;
}

export function LiveEditor({ originalUrl, fixes }: LiveEditorProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [appliedFixes, setAppliedFixes] = useState<Set<number>>(new Set());
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
  const [cssOverrides, setCssOverrides] = useState("");
  const [copied, setCopied] = useState(false);
  const [showGithub, setShowGithub] = useState(false);

  // Build CSS from applied fixes
  useEffect(() => {
    const css = fixes
      .filter((_, i) => appliedFixes.has(i))
      .map((f) => f.fix || "")
      .filter(Boolean)
      .join("\n\n");
    setCssOverrides(css);
  }, [appliedFixes, fixes]);

  // Inject CSS into iframe
  useEffect(() => {
    if (!iframeRef.current?.contentDocument) return;
    try {
      let style = iframeRef.current.contentDocument.getElementById("perception-lab-overrides");
      if (!style) {
        style = iframeRef.current.contentDocument.createElement("style");
        style.id = "perception-lab-overrides";
        iframeRef.current.contentDocument.head.appendChild(style);
      }
      style.textContent = cssOverrides;
    } catch {
      // Cross-origin iframe — can't inject, show code only
    }
  }, [cssOverrides]);

  const toggleFix = (index: number) => {
    setAppliedFixes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const copyAllCSS = () => {
    navigator.clipboard.writeText(cssOverrides);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const resetAll = () => setAppliedFixes(new Set());

  const cssFixes = fixes.filter((f) => f.fix && f.fix.includes(":"));

  return (
    <div className="rounded-2xl border border-white/[0.06] bg-card/50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.04]">
        <div className="flex items-center gap-2">
          <Code className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Live Fix Editor</h3>
          <span className="text-[10px] text-muted-foreground bg-white/[0.04] px-2 py-0.5 rounded">
            {appliedFixes.size}/{cssFixes.length} fixes applied
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={resetAll} className="p-1.5 text-muted-foreground hover:text-foreground rounded-md hover:bg-white/[0.04]">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button onClick={copyAllCSS} disabled={!cssOverrides} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.1] disabled:opacity-30 transition-all">
            {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied!" : "Copy CSS"}
          </button>
          <button onClick={() => setShowGithub(true)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-all">
            <GitBranch className="h-3 w-3" />
            Push to GitHub
          </button>
        </div>
      </div>

      <div className="flex">
        {/* Fix toggles (left panel) */}
        <div className="w-[320px] border-r border-white/[0.04] max-h-[500px] overflow-y-auto">
          {cssFixes.length === 0 ? (
            <p className="p-4 text-xs text-muted-foreground">No CSS fixes available for this analysis.</p>
          ) : (
            cssFixes.map((fix, i) => (
              <button
                key={i}
                onClick={() => toggleFix(i)}
                className={`w-full text-left p-3 border-b border-white/[0.02] transition-all ${appliedFixes.has(i) ? "bg-primary/[0.06]" : "hover:bg-white/[0.02]"}`}
              >
                <div className="flex items-start gap-2">
                  <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all ${appliedFixes.has(i) ? "bg-primary border-primary" : "border-white/20"}`}>
                    {appliedFixes.has(i) && <Check className="h-2.5 w-2.5 text-white" />}
                  </div>
                  <div>
                    <p className="text-xs font-medium leading-snug">{fix.issue.slice(0, 80)}</p>
                    <pre className="text-[10px] font-mono text-primary/70 mt-1 whitespace-pre-wrap">{fix.fix.slice(0, 100)}</pre>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Preview / Code (right panel) */}
        <div className="flex-1">
          {/* Tab bar */}
          <div className="flex border-b border-white/[0.04]">
            <button onClick={() => setViewMode("preview")} className={`px-4 py-2 text-xs font-medium ${viewMode === "preview" ? "text-primary border-b border-primary" : "text-muted-foreground"}`}>
              <Eye className="h-3 w-3 inline mr-1" />Preview
            </button>
            <button onClick={() => setViewMode("code")} className={`px-4 py-2 text-xs font-medium ${viewMode === "code" ? "text-primary border-b border-primary" : "text-muted-foreground"}`}>
              <Code className="h-3 w-3 inline mr-1" />CSS Output
            </button>
          </div>

          {viewMode === "preview" ? (
            <div className="h-[450px] bg-white">
              <iframe
                ref={iframeRef}
                src={originalUrl}
                className="w-full h-full border-0"
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                title="Website Preview"
              />
            </div>
          ) : (
            <div className="h-[450px] overflow-auto p-4 bg-black/30">
              <pre className="text-xs font-mono text-primary whitespace-pre-wrap">
                {cssOverrides || "/* Toggle fixes on the left to generate CSS */"}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* GitHub PR Modal */}
      {showGithub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowGithub(false)}>
          <div className="bg-card rounded-2xl border border-white/[0.08] p-6 max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <GitBranch className="h-5 w-5" />Push Fixes to GitHub
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Connect your GitHub repository to create a pull request with these CSS fixes automatically.
            </p>
            <div className="space-y-3">
              <input type="text" placeholder="owner/repo (e.g. myname/my-website)" className="w-full px-3 py-2 bg-background border border-white/[0.08] rounded-lg text-sm" />
              <input type="text" placeholder="CSS file path (e.g. styles/main.css)" className="w-full px-3 py-2 bg-background border border-white/[0.08] rounded-lg text-sm" />
              <button className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:bg-primary/90 transition-all glow-sm">
                Create Pull Request
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-3">
              Requires a GitHub personal access token. We never store your credentials.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
