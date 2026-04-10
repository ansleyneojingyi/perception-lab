"use client";

import { useState } from "react";
import { Download, Copy, Check, GitBranch, FileCode, ExternalLink } from "lucide-react";

interface FixExportProps {
  url: string;
  fixes: Array<{
    issue: string;
    fix: string;
    priority: string;
    category?: string;
    impact?: string;
    affected_personas?: string[];
  }>;
}

export function FixExport({ url, fixes }: FixExportProps) {
  const [copied, setCopied] = useState(false);
  const [showConnect, setShowConnect] = useState(false);

  const cssFixes = fixes.filter((f) => f.fix && f.fix.includes(":"));

  const allCSS = `/* Perception Labs — Generated CSS Fixes for ${url} */\n/* Generated on ${new Date().toISOString().split("T")[0]} */\n\n` +
    cssFixes.map((f, i) => `/* Fix ${i + 1}: ${f.issue.slice(0, 80)} */\n/* Priority: ${f.priority} */\n${f.fix}`).join("\n\n");

  const copyCSS = () => {
    navigator.clipboard.writeText(allCSS);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadCSS = () => {
    const blob = new Blob([allCSS], { type: "text/css" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "perception-lab-fixes.css";
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* Export options */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold mb-1">Export Fixes</h3>
        <p className="text-xs text-muted-foreground mb-4">
          {cssFixes.length} CSS fixes generated. Copy, download, or push directly to your repository.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button onClick={copyCSS}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-border bg-muted/50 hover:bg-muted text-sm font-medium transition-all">
            {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied!" : "Copy All CSS"}
          </button>
          <button onClick={downloadCSS}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-border bg-muted/50 hover:bg-muted text-sm font-medium transition-all">
            <Download className="h-4 w-4" />Download .css File
          </button>
          <button onClick={() => setShowConnect(true)}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-primary/30 bg-primary/[0.06] hover:bg-primary/10 text-sm font-medium text-primary transition-all">
            <GitBranch className="h-4 w-4" />Connect GitHub
          </button>
        </div>
      </div>

      {/* CSS Preview */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border/50">
          <div className="flex items-center gap-2">
            <FileCode className="h-4 w-4 text-primary" />
            <span className="text-xs font-medium">perception-lab-fixes.css</span>
          </div>
          <span className="text-[10px] text-muted-foreground">{cssFixes.length} rules</span>
        </div>
        <pre className="p-4 text-xs font-mono text-primary/80 bg-foreground/5 overflow-auto max-h-[400px] leading-relaxed">
          {allCSS || "/* No CSS fixes available */"}
        </pre>
      </div>

      {/* Connect GitHub Modal */}
      {showConnect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm" onClick={() => setShowConnect(false)}>
          <div className="bg-card rounded-2xl border border-border p-6 max-w-lg w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-primary" />
              Connect Your Repository
            </h3>
            <p className="text-sm text-muted-foreground mb-5">
              Connect your GitHub repo to automatically create a pull request with these fixes.
              Perception Labs will create a new branch and commit the CSS changes.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Repository</label>
                <input type="text" placeholder="username/repo-name"
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm placeholder:text-muted-foreground/40" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">CSS file path in repo</label>
                <input type="text" placeholder="src/styles/global.css" defaultValue="styles/perception-lab-fixes.css"
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm placeholder:text-muted-foreground/40" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">GitHub Personal Access Token</label>
                <input type="password" placeholder="ghp_xxxx..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm placeholder:text-muted-foreground/40" />
                <p className="text-[10px] text-muted-foreground mt-1">
                  Need a token? <a href="https://github.com/settings/tokens/new?scopes=repo" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-0.5">
                    Create one here <ExternalLink className="h-2.5 w-2.5" />
                  </a> (select "repo" scope)
                </p>
              </div>

              <button className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:bg-primary/90 transition-all glow-sm mt-2">
                Create Pull Request
              </button>
            </div>

            <p className="text-[10px] text-muted-foreground mt-4 text-center">
              Your token is used once to create the PR and is never stored.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
