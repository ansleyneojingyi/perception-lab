"use client";

import { useState } from "react";
import { GitBranch, Upload, Code, ArrowRight, Check } from "lucide-react";

interface ConnectCodebaseProps {
  onConnect: (type: string, data: any) => void;
}

export function ConnectCodebase({ onConnect }: ConnectCodebaseProps) {
  const [method, setMethod] = useState<"github" | "upload" | "paste" | null>(null);
  const [repo, setRepo] = useState("");
  const [token, setToken] = useState("");
  const [pastedCode, setPastedCode] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  function handleGitHubConnect() {
    if (!repo || !token) return;
    onConnect("github", { repo, token });
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const uploaded = Array.from(e.target.files || []);
    setFiles(uploaded);
    if (uploaded.length > 0) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        onConnect("upload", { files: uploaded.map(f => f.name), content: ev.target?.result });
      };
      reader.readAsText(uploaded[0]);
    }
  }

  function handlePaste() {
    if (!pastedCode.trim()) return;
    onConnect("paste", { code: pastedCode });
  }

  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-8">
      <div className="text-center mb-6">
        <Code className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
        <h3 className="text-lg font-semibold">Connect Your Codebase</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Connect your code to get specific, implementable fixes
        </p>
      </div>

      {!method ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl mx-auto">
          <button
            onClick={() => setMethod("github")}
            className="p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/[0.03] transition-all text-left"
          >
            <GitBranch className="h-5 w-5 text-foreground mb-2" />
            <p className="text-sm font-medium">GitHub Repo</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Connect via personal access token</p>
          </button>
          <button
            onClick={() => setMethod("upload")}
            className="p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/[0.03] transition-all text-left"
          >
            <Upload className="h-5 w-5 text-foreground mb-2" />
            <p className="text-sm font-medium">Upload Files</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Drag & drop CSS, HTML, or JSX</p>
          </button>
          <button
            onClick={() => setMethod("paste")}
            className="p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/[0.03] transition-all text-left"
          >
            <Code className="h-5 w-5 text-foreground mb-2" />
            <p className="text-sm font-medium">Paste Code</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Paste your CSS or component code</p>
          </button>
        </div>
      ) : method === "github" ? (
        <div className="max-w-md mx-auto space-y-3">
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Repository (owner/repo)</label>
            <input
              type="text"
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="username/my-website"
              className="w-full px-3 py-2 text-sm bg-card border border-border rounded-lg outline-none focus:border-primary/40"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground block mb-1">Personal Access Token</label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_..."
              className="w-full px-3 py-2 text-sm bg-card border border-border rounded-lg outline-none focus:border-primary/40"
            />
            <p className="text-[9px] text-muted-foreground mt-1">Needs repo scope. Token is used once and never stored.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setMethod(null)} className="px-4 py-2 text-xs text-muted-foreground hover:text-foreground">Back</button>
            <button onClick={handleGitHubConnect} disabled={!repo || !token}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50">
              <GitBranch className="h-3.5 w-3.5" />Connect
            </button>
          </div>
        </div>
      ) : method === "upload" ? (
        <div className="max-w-md mx-auto space-y-3">
          <label className="block p-8 border-2 border-dashed border-border rounded-xl text-center cursor-pointer hover:border-primary/30 transition-colors">
            <Upload className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Drop files here or click to browse</p>
            <p className="text-[10px] text-muted-foreground mt-1">.css, .html, .tsx, .jsx</p>
            <input type="file" accept=".css,.html,.tsx,.jsx,.js,.ts" multiple onChange={handleFileUpload} className="hidden" />
          </label>
          {files.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-success">
              <Check className="h-3.5 w-3.5" />{files.length} file(s) uploaded
            </div>
          )}
          <button onClick={() => setMethod(null)} className="text-xs text-muted-foreground hover:text-foreground">Back</button>
        </div>
      ) : (
        <div className="max-w-lg mx-auto space-y-3">
          <textarea
            value={pastedCode}
            onChange={(e) => setPastedCode(e.target.value)}
            placeholder="Paste your CSS, HTML, or component code here..."
            rows={8}
            className="w-full px-3 py-2 text-xs font-mono bg-card border border-border rounded-lg outline-none focus:border-primary/40 resize-none"
          />
          <div className="flex gap-2">
            <button onClick={() => setMethod(null)} className="px-4 py-2 text-xs text-muted-foreground hover:text-foreground">Back</button>
            <button onClick={handlePaste} disabled={!pastedCode.trim()}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50">
              <ArrowRight className="h-3.5 w-3.5" />Analyze Code
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
