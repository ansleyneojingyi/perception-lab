"use client";

import { motion, useInView, useMotionValue, useTransform, animate } from "framer-motion";
import { useRef, useState, useEffect, useCallback } from "react";
import {
  Eye,
  Type,
  Palette,
  Layout,
  FileText,
  Shield,
  Accessibility,
  Zap,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Data                                                               */
/* ------------------------------------------------------------------ */

const DIMS = [
  {
    icon: Eye,
    name: "Visual Hierarchy",
    score: 100,
    desc: "Do the right things grab attention? Measured by TranSalNet saliency model trained on 600K+ eye-tracking observations.",
    hue: "violet",
    ring: "#8B5CF6",
    glow: "rgba(139,92,246,0.35)",
    bg: "rgba(139,92,246,0.06)",
    border: "rgba(139,92,246,0.18)",
  },
  {
    icon: Type,
    name: "Typography",
    score: 78,
    desc: "Heading progression, font sizes, readability grade. Validated against Flesch-Kincaid psychometric instruments.",
    hue: "blue",
    ring: "#3B82F6",
    glow: "rgba(59,130,246,0.35)",
    bg: "rgba(59,130,246,0.06)",
    border: "rgba(59,130,246,0.18)",
  },
  {
    icon: Palette,
    name: "Color & Palette",
    score: 73,
    desc: "Harmony scoring via K-means hue clustering. Colorfulness metric from Hasler & Susstrunk (2003).",
    hue: "pink",
    ring: "#EC4899",
    glow: "rgba(236,72,153,0.35)",
    bg: "rgba(236,72,153,0.06)",
    border: "rgba(236,72,153,0.18)",
  },
  {
    icon: Layout,
    name: "Layout & Spacing",
    score: 72,
    desc: "Whitespace ratio, symmetry, element density. Optimal ranges from Reinecke et al. (CHI 2013).",
    hue: "amber",
    ring: "#F59E0B",
    glow: "rgba(245,158,11,0.35)",
    bg: "rgba(245,158,11,0.06)",
    border: "rgba(245,158,11,0.18)",
  },
  {
    icon: FileText,
    name: "Content Quality",
    score: 66,
    desc: "Word count, navigation depth, meta completeness. Sparse pages get penalized.",
    hue: "emerald",
    ring: "#10B981",
    glow: "rgba(16,185,129,0.35)",
    bg: "rgba(16,185,129,0.06)",
    border: "rgba(16,185,129,0.18)",
  },
  {
    icon: Shield,
    name: "Trustworthiness",
    score: 83,
    desc: "Automated detection of testimonials, SSL, privacy policy, social proof, and guarantees.",
    hue: "cyan",
    ring: "#06B6D4",
    glow: "rgba(6,182,212,0.35)",
    bg: "rgba(6,182,212,0.06)",
    border: "rgba(6,182,212,0.18)",
  },
  {
    icon: Accessibility,
    name: "Accessibility",
    score: 92,
    desc: "WCAG 2.1 AA/AAA via axe-core. Catches 57% of violations with exact selectors + fix guidance.",
    hue: "teal",
    ring: "#14B8A6",
    glow: "rgba(20,184,166,0.35)",
    bg: "rgba(20,184,166,0.06)",
    border: "rgba(20,184,166,0.18)",
  },
  {
    icon: Zap,
    name: "Performance",
    score: 96,
    desc: "FCP, LCP, CLS, TTFB measured live. Sigmoid-normalized for smooth scoring curves.",
    hue: "orange",
    ring: "#F97316",
    glow: "rgba(249,115,22,0.35)",
    bg: "rgba(249,115,22,0.06)",
    border: "rgba(249,115,22,0.18)",
  },
];


/* ------------------------------------------------------------------ */
/*  Animated counter hook                                              */
/* ------------------------------------------------------------------ */

function useAnimatedCounter(target: number, play: boolean, delay = 0) {
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => Math.round(v));
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!play) return;
    const timeout = setTimeout(() => {
      const controls = animate(mv, target, {
        duration: 1.4,
        ease: [0.22, 1, 0.36, 1],
      });
      return () => controls.stop();
    }, delay);
    return () => clearTimeout(timeout);
  }, [play, target, delay, mv]);

  useEffect(() => {
    const unsub = rounded.on("change", (v) => setDisplay(v));
    return unsub;
  }, [rounded]);

  return display;
}

/* ------------------------------------------------------------------ */
/*  Circular progress ring (SVG)                                       */
/* ------------------------------------------------------------------ */

function ScoreRing({
  score,
  size,
  strokeWidth,
  color,
  play,
  delay = 0,
  children,
}: {
  score: number;
  size: number;
  strokeWidth: number;
  color: string;
  play: boolean;
  delay?: number;
  children?: React.ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="transform -rotate-90"
      >
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-border"
          strokeWidth={strokeWidth}
        />
        {/* Progress */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={play ? { strokeDashoffset: circumference * (1 - score / 100) } : {}}
          transition={{ duration: 1.6, delay, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Dimension card                                                     */
/* ------------------------------------------------------------------ */

function DimensionCard({
  dim,
  index,
  play,
  isSelected,
  onSelect,
}: {
  dim: (typeof DIMS)[number];
  index: number;
  play: boolean;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const Icon = dim.icon;
  const counter = useAnimatedCounter(dim.score, play, 200 + index * 80);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      animate={play ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{
        delay: 0.08 * index,
        duration: 0.55,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={{
        y: -6,
        scale: 1.02,
        transition: { duration: 0.25 },
      }}
      onClick={onSelect}
      className="group relative cursor-pointer"
    >
      {/* Glow layer */}
      <motion.div
        className="absolute -inset-px rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 blur-md"
        style={{ background: dim.glow }}
        animate={isSelected ? { opacity: 0.7 } : {}}
      />

      {/* Card body — glassmorphism */}
      <div
        className="relative rounded-2xl border p-5 backdrop-blur-xl transition-colors duration-300 overflow-hidden"
        style={{
          background: isSelected
            ? `linear-gradient(135deg, ${dim.bg}, rgba(255,255,255,0.85))`
            : "rgba(255,255,255,0.72)",
          borderColor: isSelected ? dim.ring : "var(--color-border)",
          boxShadow: isSelected
            ? `0 0 0 1px ${dim.border}, 0 8px 32px ${dim.glow}`
            : undefined,
        }}
      >
        {/* Subtle gradient overlay */}
        <div
          className="absolute inset-0 opacity-[0.035] group-hover:opacity-[0.07] transition-opacity duration-500 pointer-events-none"
          style={{
            background: `radial-gradient(ellipse at 30% 0%, ${dim.ring}, transparent 70%)`,
          }}
        />

        <div className="relative flex items-start justify-between gap-3">
          {/* Icon + Name */}
          <div className="flex-1 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center mb-3 transition-shadow duration-300"
              style={{
                background: dim.bg,
                color: dim.ring,
                boxShadow: isSelected ? `0 0 12px ${dim.glow}` : undefined,
              }}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
            </div>
            <p className="text-[13px] font-semibold tracking-tight text-foreground leading-tight">
              {dim.name}
            </p>
          </div>

          {/* Ring + score */}
          <ScoreRing
            score={dim.score}
            size={52}
            strokeWidth={4}
            color={dim.ring}
            play={play}
            delay={0.15 + index * 0.07}
          >
            <span
              className="text-base font-bold tabular-nums"
              style={{ color: dim.ring, fontFamily: "Caveat, cursive" }}
            >
              {counter}
            </span>
          </ScoreRing>
        </div>

        {/* Mini bar beneath */}
        <div className="mt-3 h-1 rounded-full bg-muted overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={play ? { width: `${dim.score}%` } : {}}
            transition={{
              delay: 0.35 + index * 0.07,
              duration: 1,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="h-full rounded-full"
            style={{ background: dim.ring }}
          />
        </div>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main section                                                       */
/* ------------------------------------------------------------------ */

export function DimensionsSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });
  const [selected, setSelected] = useState<number | null>(null);
  const handleSelect = useCallback(
    (i: number) => setSelected((prev) => (prev === i ? null : i)),
    []
  );

  return (
    <section ref={ref} className="py-28 px-6 bg-surface relative overflow-hidden">
      {/* Background decorative blurs */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-primary/[0.04] rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-primary/[0.03] rounded-full blur-[100px] pointer-events-none" />

      <div className="mx-auto max-w-6xl relative">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-16 items-start">
          {/* ---- Left: sticky headline + aggregate ring ---- */}
          <div className="lg:sticky lg:top-28 space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6 }}
            >
              <p className="text-xs font-semibold text-primary tracking-widest uppercase mb-3">
                Not One Score
              </p>
              <h2 className="text-3xl sm:text-4xl font-heading tracking-tight leading-tight">
                <span className="font-sketch text-primary text-[1.15em]">
                  8 dimensions
                </span>{" "}
                of design quality.
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed max-w-md">
                Every dimension is measured independently with different models
                and datasets. No single number hides what&apos;s actually wrong.
              </p>
            </motion.div>

            {/* Selected dimension detail panel */}
            <motion.div
              initial={false}
              animate={{
                height: selected !== null ? "auto" : 0,
                opacity: selected !== null ? 1 : 0,
              }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              {selected !== null && (
                <div
                  className="p-5 rounded-2xl border backdrop-blur-xl"
                  style={{
                    background: `linear-gradient(135deg, ${DIMS[selected].bg}, rgba(255,255,255,0.9))`,
                    borderColor: DIMS[selected].border,
                  }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className="w-6 h-6 rounded-lg flex items-center justify-center"
                      style={{ background: DIMS[selected].bg, color: DIMS[selected].ring }}
                    >
                      {(() => {
                        const Ic = DIMS[selected].icon;
                        return <Ic className="h-3.5 w-3.5" />;
                      })()}
                    </div>
                    <p className="text-sm font-semibold">{DIMS[selected].name}</p>
                    <span
                      className="ml-auto text-sm font-bold"
                      style={{
                        color: DIMS[selected].ring,
                        fontFamily: "Caveat, cursive",
                      }}
                    >
                      {DIMS[selected].score}/100
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {DIMS[selected].desc}
                  </p>
                </div>
              )}
            </motion.div>
          </div>

          {/* ---- Right: dimension cards ---- */}
          <div className="grid grid-cols-2 gap-3.5">
            {DIMS.map((dim, i) => (
              <DimensionCard
                key={dim.name}
                dim={dim}
                index={i}
                play={inView}
                isSelected={selected === i}
                onSelect={() => handleSelect(i)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
