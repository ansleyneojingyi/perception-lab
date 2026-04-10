"use client";

import { motion, useInView } from "framer-motion";
import { useRef, useState } from "react";
import { ArrowRight, Globe, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";

export function CTASection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const [url, setUrl] = useState("");
  const router = useRouter();

  const handleAnalyze = () => {
    if (!url.trim()) return;
    let target = url.trim();
    if (!target.startsWith("http")) target = "https://" + target;
    // Pass the URL via query param so the playground auto-starts
    router.push(`/playground?url=${encodeURIComponent(target)}`);
  };

  return (
    <section ref={ref} className="py-28 px-6">
      <div className="mx-auto max-w-4xl text-center">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.7 }}>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 mb-5">
            <Sparkles className="h-3 w-3 text-primary" />
            <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">Try it live</span>
          </div>
          <h2 className="text-4xl sm:text-5xl font-heading tracking-tight leading-tight">
            Stop guessing.
            <br />
            <span className="font-sketch text-primary text-[1.15em]">Start seeing.</span>
          </h2>
          <p className="mt-5 text-muted-foreground max-w-md mx-auto text-lg">
            Paste any URL below. Watch 200 personas react in under a minute.
          </p>

          {/* Inline URL input — judge-friendly */}
          <div className="mt-8 max-w-xl mx-auto">
            <div className="relative">
              <div className="absolute -inset-[1px] rounded-2xl bg-linear-to-r from-primary/20 via-primary/10 to-primary/20 opacity-80 blur-sm" />
              <div className="relative flex items-center gap-2 rounded-2xl bg-card border border-border p-2">
                <div className="flex items-center px-3"><Globe className="h-5 w-5 text-muted-foreground" /></div>
                <input
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
                  placeholder="https://yoursite.com"
                  className="flex-1 bg-transparent text-foreground text-base placeholder:text-muted-foreground/50 outline-none py-3 min-w-0"
                />
                <button
                  onClick={handleAnalyze}
                  disabled={!url.trim()}
                  className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:bg-primary/90 disabled:opacity-50 transition-all glow-sm whitespace-nowrap"
                >
                  <ArrowRight className="h-4 w-4" />Analyze
                </button>
              </div>
            </div>
            <p className="mt-3 text-[10px] text-muted-foreground">
              Try: apple.com · stripe.com · your own site
            </p>
          </div>

          <p className="mt-8 text-xs text-muted-foreground">No signup · 200 AI personas · Real ML models</p>
        </motion.div>
      </div>
    </section>
  );
}
