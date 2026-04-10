"use client";

import { motion, useInView } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";

const EASE: [number, number, number, number] = [0.21, 0.47, 0.32, 0.98];

export function Hero() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });

  return (
    <section ref={ref} className="relative min-h-[90vh] flex flex-col items-center justify-center px-6 pt-24 pb-16 overflow-hidden">
      <div className="hero-gradient absolute inset-0" />

      {/* Floating shapes */}
      <div className="absolute top-20 right-[15%] w-72 h-72 rounded-full bg-primary/[0.04] blur-[80px] animate-float" />
      <div className="absolute bottom-32 left-[10%] w-56 h-56 rounded-full bg-accent/[0.05] blur-[60px] animate-float" style={{ animationDelay: "2s" }} />

      {/* Badge */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5, ease: EASE }}>
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-primary/15 bg-primary/[0.04] text-primary text-xs font-medium">
          Trained on 1M+ real personality assessments
        </div>
      </motion.div>

      {/* Headline */}
      <motion.h1 initial={{ opacity: 0, y: 25 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
        className="mt-6 max-w-3xl text-center text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.1]">
        See your website through{" "}
        <span className="text-primary">everyone&apos;s eyes</span>
      </motion.h1>

      {/* Sub */}
      <motion.p initial={{ opacity: 0, y: 15 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.6, ease: EASE, delay: 0.2 }}
        className="mt-5 max-w-xl text-center text-base text-muted-foreground leading-relaxed">
        AI-powered UX analysis combining computer vision, data-driven personas, and design heuristics. 8 scoring dimensions. 50+ simulated users. Real data.
      </motion.p>

      {/* CTAs */}
      <motion.div initial={{ opacity: 0, y: 15 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.5, ease: EASE, delay: 0.35 }}
        className="mt-8 flex flex-col sm:flex-row items-center gap-3">
        <Link href="/playground"
          className="group flex items-center gap-2 px-6 py-3 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:bg-primary/90 transition-all glow-md">
          Analyze Your Site <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
        </Link>
        <Link href="/features"
          className="flex items-center gap-2 px-6 py-3 text-sm font-medium text-muted-foreground border border-border rounded-xl hover:border-foreground/20 hover:bg-muted/30 transition-all">
          How It Works
        </Link>
      </motion.div>

      {/* Product Demo Animation */}
      <motion.div initial={{ opacity: 0, y: 40 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
        className="mt-16 w-full max-w-4xl">
        <div className="relative rounded-2xl border border-border bg-card shadow-xl shadow-black/[0.03] overflow-hidden">
          {/* Mock browser bar */}
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border bg-surface">
            <div className="flex gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-400/60" />
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/60" />
              <div className="w-2.5 h-2.5 rounded-full bg-green-400/60" />
            </div>
            <div className="flex-1 mx-8">
              <div className="bg-muted rounded-md px-3 py-1 text-[11px] text-muted-foreground text-center">perceptionlab.app/playground</div>
            </div>
          </div>

          {/* Mock analysis result */}
          <div className="p-6 space-y-4">
            {/* Score bar animation */}
            <div className="flex items-center gap-4">
              <motion.div initial={{ scale: 0 }} animate={inView ? { scale: 1 } : {}} transition={{ delay: 1.2, type: "spring", stiffness: 200 }}
                className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                <span className="text-2xl font-bold text-primary">81</span>
              </motion.div>
              <div className="flex-1">
                <p className="text-sm font-semibold">stripe.com</p>
                <p className="text-xs text-muted-foreground">Analyzed in 39s with 12 personas</p>
              </div>
            </div>

            {/* Dimension bars */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { name: "Hierarchy", score: 100, delay: 1.4 },
                { name: "Typography", score: 78, delay: 1.5 },
                { name: "Accessibility", score: 92, delay: 1.6 },
                { name: "Performance", score: 96, delay: 1.7 },
              ].map((d) => (
                <div key={d.name} className="text-center">
                  <p className="text-[10px] text-muted-foreground mb-1">{d.name}</p>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={inView ? { width: `${d.score}%` } : {}}
                      transition={{ delay: d.delay, duration: 0.8, ease: EASE }}
                      className="h-full rounded-full bg-primary" />
                  </div>
                  <p className="text-xs font-semibold mt-1">{d.score}</p>
                </div>
              ))}
            </div>

            {/* Mock persona bubbles */}
            <div className="flex items-center gap-2 pt-2">
              {["A", "M", "D", "P", "J", "L", "R", "S"].map((initial, i) => (
                <motion.div key={initial} initial={{ opacity: 0, scale: 0 }} animate={inView ? { opacity: 1, scale: 1 } : {}}
                  transition={{ delay: 1.9 + i * 0.08, type: "spring" }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${i < 5 ? "bg-success/15 text-success" : i < 7 ? "bg-warning/15 text-warning" : "bg-destructive/15 text-destructive"}`}>
                  {initial}
                </motion.div>
              ))}
              <motion.span initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}} transition={{ delay: 2.6 }}
                className="text-xs text-muted-foreground ml-2">72% satisfied</motion.span>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
