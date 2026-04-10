"use client";

import { motion, useInView, type Variants } from "framer-motion";
import { useRef, useEffect, useState } from "react";
import { Globe, Cpu, Users, FileCheck } from "lucide-react";

/* ─── Step data ─── */
const STEPS = [
  {
    icon: Globe,
    title: "Paste any URL",
    desc: "We capture full-page screenshots, DOM structure, computed CSS, accessibility data, and Core Web Vitals in a single Playwright sweep.",
    detail: "~5 sec",
    pipeline: ["Screenshot captured", "DOM extracted", "Performance measured"],
  },
  {
    icon: Cpu,
    title: "ML models analyze everything",
    desc: "TranSalNet saliency, CLIP aesthetics, OpenCV design metrics, axe-core WCAG, and information scent models all run in parallel.",
    detail: "~3 sec",
    pipeline: ["Heatmap generated", "Scores computed", "Issues detected"],
  },
  {
    icon: Users,
    title: "50+ personas react to your site",
    desc: "Each persona has real OCEAN personality scores from 1M+ Big Five assessments. They simulate visiting your page with realistic cursor paths.",
    detail: "~4 sec",
    pipeline: ["Personas generated", "Walkthroughs simulated", "Satisfaction scored"],
  },
  {
    icon: FileCheck,
    title: "Get scores, fixes & cursor replays",
    desc: "8 dimension scores, aggregate satisfaction distribution, prioritized CSS fixes, and animated cursor replays showing how each persona interacts.",
    detail: "Instant",
    pipeline: ["Scores aggregated", "Fixes generated", "Report ready"],
  },
];

/* ─── Shared animation variants ─── */
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.15, duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  }),
};

/* ─── Mini-illustration components ─── */

function UrlBarVisual({ active }: { active: boolean }) {
  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {/* Browser chrome */}
      <div className="w-[260px] rounded-xl border border-border/60 bg-card shadow-lg overflow-hidden">
        {/* Title bar */}
        <div className="flex items-center gap-1.5 px-3 py-2 bg-muted/60 border-b border-border/40">
          <span className="w-2 h-2 rounded-full bg-red-400/70" />
          <span className="w-2 h-2 rounded-full bg-yellow-400/70" />
          <span className="w-2 h-2 rounded-full bg-green-400/70" />
        </div>
        {/* URL bar */}
        <div className="px-3 py-2">
          <div className="flex items-center gap-2 rounded-lg bg-muted/80 border border-border/40 px-3 py-1.5">
            <Globe className="w-3 h-3 text-primary/60 flex-shrink-0" />
            <motion.div
              className="overflow-hidden"
              initial={{ width: 0 }}
              animate={active ? { width: "100%" } : { width: 0 }}
              transition={{ duration: 1.8, ease: "easeOut", delay: 0.3 }}
            >
              <span className="text-[11px] font-mono text-foreground/70 whitespace-nowrap">
                https://yoursite.com
              </span>
            </motion.div>
            <motion.div
              className="w-[1px] h-3.5 bg-primary"
              animate={active ? { opacity: [1, 0, 1] } : { opacity: 0 }}
              transition={{ repeat: Infinity, duration: 0.8 }}
            />
          </div>
        </div>
        {/* Page loading skeleton */}
        <div className="px-3 pb-3 space-y-1.5">
          {[100, 75, 88, 60].map((w, i) => (
            <motion.div
              key={i}
              className="h-2 rounded-full bg-primary/10"
              style={{ width: `${w}%` }}
              initial={{ opacity: 0, scaleX: 0 }}
              animate={active ? { opacity: 1, scaleX: 1 } : { opacity: 0, scaleX: 0 }}
              transition={{ delay: 1.2 + i * 0.15, duration: 0.5, ease: "easeOut" }}
            />
          ))}
          <motion.div
            className="mt-2 h-14 rounded-lg bg-gradient-to-br from-primary/8 to-primary/3 border border-primary/10"
            initial={{ opacity: 0 }}
            animate={active ? { opacity: 1 } : { opacity: 0 }}
            transition={{ delay: 1.8, duration: 0.6 }}
          />
        </div>
      </div>
      {/* Loading progress bar */}
      <motion.div
        className="absolute top-[33px] left-[calc(50%-130px)] h-[2px] bg-gradient-to-r from-primary to-[#2D9B6E] rounded-full"
        initial={{ width: 0 }}
        animate={active ? { width: 260 } : { width: 0 }}
        transition={{ delay: 0.5, duration: 2, ease: "easeInOut" }}
      />
    </div>
  );
}

const MODEL_TILES = [
  { label: "Saliency", color: "#E8634A" },
  { label: "CLIP", color: "#2D9B6E" },
  { label: "OpenCV", color: "#E8634A" },
  { label: "axe-core", color: "#2D9B6E" },
  { label: "SNIF-ACT", color: "#E8634A" },
  { label: "Gemini", color: "#2D9B6E" },
];

function ModelGridVisual({ active }: { active: boolean }) {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="grid grid-cols-3 gap-2 w-[240px]">
        {MODEL_TILES.map((tile, i) => (
          <motion.div
            key={tile.label}
            className="relative rounded-lg border border-border/40 bg-card p-2.5 flex flex-col items-center gap-1.5 overflow-hidden"
            initial={{ opacity: 0.3 }}
            animate={
              active
                ? {
                    opacity: [0.3, 1, 0.7, 1],
                    scale: [1, 1.05, 1],
                  }
                : { opacity: 0.3 }
            }
            transition={{
              delay: i * 0.25,
              duration: 1,
              ease: "easeInOut",
              repeat: active ? Infinity : 0,
              repeatDelay: MODEL_TILES.length * 0.25,
            }}
          >
            {/* Glow effect */}
            <motion.div
              className="absolute inset-0 rounded-lg"
              style={{
                background: `radial-gradient(circle at center, ${tile.color}15, transparent 70%)`,
              }}
              initial={{ opacity: 0 }}
              animate={
                active
                  ? { opacity: [0, 0.8, 0.3, 0] }
                  : { opacity: 0 }
              }
              transition={{
                delay: i * 0.25,
                duration: 1,
                repeat: active ? Infinity : 0,
                repeatDelay: MODEL_TILES.length * 0.25,
              }}
            />
            {/* Pulsing dot */}
            <motion.div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: tile.color }}
              animate={
                active
                  ? { scale: [0.8, 1.2, 0.8], opacity: [0.4, 1, 0.4] }
                  : { scale: 0.8, opacity: 0.3 }
              }
              transition={{
                delay: i * 0.25,
                duration: 1.2,
                repeat: Infinity,
                repeatDelay: MODEL_TILES.length * 0.25 - 0.5,
              }}
            />
            <span className="text-[9px] font-mono text-muted-foreground relative z-10">
              {tile.label}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

const PERSONA_COLORS = ["#E8634A", "#2D9B6E", "#D4533B", "#E5A63B", "#78716C", "#C47A5A"];

function PersonaWalkVisual({ active }: { active: boolean }) {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="relative w-[260px] h-[140px]">
        {/* Mini page backdrop */}
        <div className="absolute inset-0 rounded-xl border border-border/40 bg-muted/30 overflow-hidden">
          <div className="h-5 bg-muted/60 border-b border-border/30" />
          <div className="p-2 space-y-1">
            <div className="h-1.5 w-3/4 rounded-full bg-border/40" />
            <div className="h-1.5 w-1/2 rounded-full bg-border/30" />
            <div className="mt-2 h-8 w-full rounded bg-border/20" />
            <div className="h-1.5 w-2/3 rounded-full bg-border/30" />
          </div>
        </div>
        {/* Persona avatars walking across */}
        {PERSONA_COLORS.map((color, i) => (
          <motion.div
            key={i}
            className="absolute flex flex-col items-center"
            style={{ top: 18 + (i % 3) * 30 }}
            initial={{ left: -20, opacity: 0 }}
            animate={
              active
                ? {
                    left: [-(20 + i * 8), 100 + i * 25, 200 + i * 10],
                    opacity: [0, 1, 1, 0.6],
                    y: [0, -4, 2, 0],
                  }
                : { left: -20, opacity: 0 }
            }
            transition={{
              delay: 0.3 + i * 0.35,
              duration: 2.5,
              ease: "easeInOut",
              repeat: active ? Infinity : 0,
              repeatDelay: 2,
            }}
          >
            <div
              className="w-5 h-5 rounded-full border-2 border-white/80 shadow-sm flex items-center justify-center"
              style={{ backgroundColor: color }}
            >
              <span className="text-[7px] font-bold text-white">
                {String.fromCharCode(65 + i)}
              </span>
            </div>
            {/* Cursor trail */}
            <motion.div
              className="w-[2px] h-2 rounded-full mt-0.5"
              style={{ backgroundColor: color }}
              animate={active ? { opacity: [0.6, 0.2, 0.6], scaleY: [1, 0.5, 1] } : { opacity: 0 }}
              transition={{ duration: 0.4, repeat: Infinity }}
            />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function CountUpNumber({ target, active, suffix = "" }: { target: number; active: boolean; suffix?: string }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) { setValue(0); return; }
    let frame: number;
    const start = performance.now();
    const duration = 1500;
    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [active, target]);
  return <span>{value}{suffix}</span>;
}

function DashboardVisual({ active }: { active: boolean }) {
  const scores = [
    { label: "Aesthetics", value: 87, color: "#E8634A" },
    { label: "Usability", value: 92, color: "#2D9B6E" },
    { label: "Accessibility", value: 78, color: "#E5A63B" },
    { label: "Trust", value: 94, color: "#78716C" },
  ];
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-[260px] rounded-xl border border-border/40 bg-card shadow-lg overflow-hidden">
        {/* Dashboard header */}
        <div className="px-3 py-2 border-b border-border/30 flex items-center justify-between">
          <span className="text-[10px] font-semibold text-foreground/70">UX Report</span>
          <motion.div
            className="flex items-center gap-1"
            initial={{ opacity: 0 }}
            animate={active ? { opacity: 1 } : { opacity: 0 }}
            transition={{ delay: 1.5 }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#2D9B6E]" />
            <span className="text-[8px] text-[#2D9B6E] font-mono">Complete</span>
          </motion.div>
        </div>
        {/* Score bars */}
        <div className="p-3 space-y-2.5">
          {scores.map((s, i) => (
            <div key={s.label}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] text-muted-foreground">{s.label}</span>
                <span className="text-[10px] font-mono font-semibold" style={{ color: s.color }}>
                  <CountUpNumber target={s.value} active={active} />
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted/80 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: s.color }}
                  initial={{ width: "0%" }}
                  animate={active ? { width: `${s.value}%` } : { width: "0%" }}
                  transition={{ delay: 0.3 + i * 0.2, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>
          ))}
        </div>
        {/* Fix count */}
        <motion.div
          className="mx-3 mb-3 rounded-lg bg-primary/5 border border-primary/10 px-3 py-2 flex items-center justify-between"
          initial={{ opacity: 0, y: 8 }}
          animate={active ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ delay: 1.8, duration: 0.5 }}
        >
          <span className="text-[9px] text-muted-foreground">Actionable fixes</span>
          <span className="text-[11px] font-mono font-bold text-primary">
            <CountUpNumber target={14} active={active} suffix=" found" />
          </span>
        </motion.div>
      </div>
    </div>
  );
}

const VISUALS = [UrlBarVisual, ModelGridVisual, PersonaWalkVisual, DashboardVisual];

/* ─── Pipeline pills with staggered entrance ─── */
function PipelinePills({ items, active }: { items: string[]; active: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 mt-4">
      {items.map((stage, j) => (
        <motion.span
          key={j}
          className="flex items-center gap-2"
          initial={{ opacity: 0, y: 8 }}
          animate={active ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ delay: 0.6 + j * 0.2, duration: 0.4, ease: "easeOut" }}
        >
          {j > 0 && (
            <motion.span
              className="text-primary/40 text-xs"
              initial={{ opacity: 0, x: -4 }}
              animate={active ? { opacity: 1, x: 0 } : { opacity: 0, x: -4 }}
              transition={{ delay: 0.7 + j * 0.2, duration: 0.3 }}
            >
              →
            </motion.span>
          )}
          <span className="bg-primary/5 border border-primary/15 rounded-full px-3 py-1 text-[11px] font-mono text-primary/70 whitespace-nowrap">
            {stage}
          </span>
        </motion.span>
      ))}
    </div>
  );
}

/* ─── Individual step card ─── */
function StepCard({ step, index }: { step: (typeof STEPS)[number]; index: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const Visual = VISUALS[index];
  const isEven = index % 2 === 0;

  return (
    <motion.div
      ref={ref}
      custom={index}
      variants={fadeUp}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      className="relative"
    >
      <div
        className={`flex flex-col ${
          isEven ? "lg:flex-row" : "lg:flex-row-reverse"
        } items-center gap-8 lg:gap-14`}
      >
        {/* Text side */}
        <div className="flex-1 w-full lg:w-auto">
          <div className="flex items-center gap-4 mb-3">
            <span className="text-5xl font-bold text-primary/10 font-heading leading-none select-none">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <step.icon className="h-5 w-5 text-primary" />
            </div>
          </div>
          <h3 className="text-xl sm:text-2xl font-heading font-semibold tracking-tight mb-1">
            {step.title}
          </h3>
          <span className="inline-block text-[11px] font-mono text-primary bg-primary/8 border border-primary/15 rounded-full px-2.5 py-0.5 mb-3">
            {step.detail}
          </span>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-md">
            {step.desc}
          </p>
          <PipelinePills items={step.pipeline} active={inView} />
        </div>

        {/* Visual side */}
        <motion.div
          className="flex-1 w-full lg:w-auto min-h-[200px] flex items-center justify-center"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={inView ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.92 }}
          transition={{ delay: index * 0.15 + 0.25, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="relative rounded-2xl bg-gradient-to-br from-muted/50 to-muted/20 border border-border/40 p-6 w-full min-h-[200px] flex items-center justify-center group hover:border-primary/20 hover:shadow-lg hover:shadow-primary/5 transition-all duration-500">
            {/* Corner glow on hover */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/5 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
            <Visual active={inView} />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

/* ─── Main section ─── */
export function HowItWorksSection() {
  const headerRef = useRef(null);
  const headerInView = useInView(headerRef, { once: true, margin: "-60px" });

  return (
    <section className="py-28 px-6 overflow-hidden">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <motion.div
          ref={headerRef}
          initial={{ opacity: 0, y: 24 }}
          animate={headerInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-20"
        >
          <p className="text-xs font-semibold text-primary tracking-widest uppercase mb-3">
            How It Works
          </p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading tracking-tight">
            Full analysis in{" "}
            <span className="font-sketch text-primary text-[1.15em]">~13 seconds</span>
          </h2>
          <p className="mt-4 text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
            From URL to actionable UX insights. No setup, no SDK, no waiting.
          </p>
        </motion.div>

        {/* Steps with timeline */}
        <div className="relative">
          {/* Vertical timeline connector */}
          <div className="hidden lg:block absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-px">
            <motion.div
              className="w-full h-full bg-gradient-to-b from-primary/30 via-primary/15 to-transparent"
              initial={{ scaleY: 0 }}
              animate={headerInView ? { scaleY: 1 } : { scaleY: 0 }}
              transition={{ duration: 1.5, delay: 0.3, ease: "easeOut" }}
              style={{ transformOrigin: "top" }}
            />
          </div>

          {/* Timeline dots */}
          {STEPS.map((_, i) => (
            <TimelineDot key={i} index={i} total={STEPS.length} />
          ))}

          {/* Step cards */}
          <div className="space-y-20 lg:space-y-28">
            {STEPS.map((step, i) => (
              <StepCard key={step.title} step={step} index={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Timeline dot (centered on the vertical line) ─── */
function TimelineDot({ index, total }: { index: number; total: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <motion.div
      ref={ref}
      className="hidden lg:flex absolute left-1/2 -translate-x-1/2 z-10 items-center justify-center"
      style={{ top: `${(index / (total - 1)) * 100}%` }}
      initial={{ scale: 0, opacity: 0 }}
      animate={inView ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
      transition={{ delay: 0.2, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="w-3 h-3 rounded-full bg-primary/20 border-2 border-primary/40 relative">
        <motion.div
          className="absolute inset-0 rounded-full bg-primary/30"
          animate={inView ? { scale: [1, 2, 1], opacity: [0.4, 0, 0.4] } : {}}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
    </motion.div>
  );
}
