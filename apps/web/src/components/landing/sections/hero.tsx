"use client";

import { motion, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { ArrowRight, MousePointer2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useEffect, useCallback } from "react";

// ── Cursor keyframes for the animation loop ──────────────────────────
// Each step: move to position, optionally "click" to trigger a layout change
const CURSOR_SCRIPT = [
  { x: 180, y: 60,  click: false, pause: 600 },   // hover nav
  { x: 120, y: 140, click: false, pause: 400 },    // drift to hero text
  { x: 200, y: 210, click: true,  pause: 800 },    // click CTA — triggers fix 1
  { x: 80,  y: 300, click: false, pause: 500 },    // move to cards
  { x: 160, y: 320, click: true,  pause: 900 },    // click card — triggers fix 2
  { x: 280, y: 100, click: false, pause: 400 },    // drift to image
  { x: 260, y: 170, click: true,  pause: 800 },    // click image — triggers fix 3
  { x: 140, y: 380, click: false, pause: 600 },    // move to footer
  { x: 100, y: 60,  click: false, pause: 1200 },   // return to top (reset)
];

const _TOTAL_CYCLE_MS = CURSOR_SCRIPT.reduce((s, k) => s + k.pause + 500, 0);

// ── Spring config for block rearrangements ───────────────────────────
const blockSpring = { type: "spring" as const, stiffness: 300, damping: 24 };

// ── Mock website layout states ───────────────────────────────────────
// 0 = "before" (bad UX), 1/2/3 = progressive fixes
interface LayoutState {
  ctaY: number;
  ctaWidth: string;
  ctaColor: string;
  cardOrder: number[];
  imgHeight: number;
  navSpacing: string;
  heroTextSize: string;
}

const LAYOUTS: LayoutState[] = [
  // State 0 — original "bad" layout
  { ctaY: 220, ctaWidth: "45%", ctaColor: "bg-muted-foreground/20", cardOrder: [2, 0, 1], imgHeight: 56, navSpacing: "gap-3", heroTextSize: "text-[9px]" },
  // State 1 — CTA fixed (moved up, made prominent)
  { ctaY: 190, ctaWidth: "55%", ctaColor: "bg-primary", cardOrder: [2, 0, 1], imgHeight: 56, navSpacing: "gap-3", heroTextSize: "text-[9px]" },
  // State 2 — cards reordered
  { ctaY: 190, ctaWidth: "55%", ctaColor: "bg-primary", cardOrder: [0, 1, 2], imgHeight: 56, navSpacing: "gap-4", heroTextSize: "text-[10px]" },
  // State 3 — image resized, full polish
  { ctaY: 185, ctaWidth: "60%", ctaColor: "bg-primary", cardOrder: [0, 1, 2], imgHeight: 48, navSpacing: "gap-5", heroTextSize: "text-[10px]" },
];

const CARD_LABELS = ["Features", "Pricing", "Reviews"];
const CARD_COLORS = ["bg-primary/8", "bg-[#2D9B6E]/8", "bg-[#E5A63B]/8"];
const CARD_ACCENTS = ["bg-primary/30", "bg-[#2D9B6E]/30", "bg-[#E5A63B]/30"];

export function HeroSection() {
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  // Animation state
  const [cursorPos, setCursorPos] = useState({ x: 140, y: 200 });
  const [clicking, setClicking] = useState(false);
  const [layoutIdx, setLayoutIdx] = useState(0);
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const rippleId = useRef(0);

  const layout = LAYOUTS[layoutIdx];

  // Run the cursor script in a loop
  const runScript = useCallback(async () => {
    let fixCounter = 0;
    for (const step of CURSOR_SCRIPT) {
      // Move cursor
      setCursorPos({ x: step.x, y: step.y });

      // Wait for cursor to arrive
      await new Promise((r) => setTimeout(r, 500));

      if (step.click) {
        // Click effect
        setClicking(true);
        rippleId.current += 1;
        setRipple({ x: step.x, y: step.y, id: rippleId.current });

        await new Promise((r) => setTimeout(r, 150));
        setClicking(false);

        // Advance layout
        fixCounter = Math.min(fixCounter + 1, LAYOUTS.length - 1);
        setLayoutIdx(fixCounter);
      }

      await new Promise((r) => setTimeout(r, step.pause));
    }

    // Reset for next loop
    setLayoutIdx(0);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loop = async () => {
      while (!cancelled) {
        await runScript();
        await new Promise((r) => setTimeout(r, 800));
      }
    };
    loop();
    return () => { cancelled = true; };
  }, [runScript]);

  return (
    <section ref={sectionRef} className="relative min-h-screen flex items-center px-6 pt-20 pb-24">
      <div className="hero-gradient absolute inset-0" />

      <div className="mx-auto max-w-6xl w-full grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
        {/* ── Left: Text ─────────────────────────────────────── */}
        <motion.div style={{ y, opacity }}>
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.1 }}
          >
            <div className="flex flex-wrap gap-2 mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-medium">
                1,010,690 real Big Five assessments
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-success/20 bg-success/5 text-success text-xs font-medium">
                TranSalNet eye-tracking ML
              </div>
            </div>

            <h1 className="text-5xl sm:text-6xl lg:text-7xl tracking-tight leading-[1.05]">
              <span className="font-heading">See your site</span>
              <br />
              <span className="font-heading">through</span>{" "}
              <span className="font-sketch text-primary text-6xl sm:text-7xl lg:text-8xl">
                real eyes
              </span>
            </h1>

            <p className="mt-6 text-lg text-muted-foreground leading-relaxed max-w-md">
              Shipping a landing page and worried nobody will click Sign Up?
              200 AI personas evaluate your site in 60 seconds — then we
              <span className="text-primary font-semibold"> redesign it for you</span>.
              For developers who can&apos;t afford a designer.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/playground"
                className="group flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:bg-primary/90 transition-all glow-md"
              >
                Try It Live
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                href="/science"
                className="flex items-center gap-2 px-6 py-3.5 text-sm font-medium text-foreground border border-border rounded-xl hover:bg-muted/50 transition-all"
              >
                The Science
              </Link>
            </div>
          </motion.div>
        </motion.div>

        {/* ── Right: Animated mock landing page ──────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="relative"
        >
          <div className="rounded-2xl border border-border bg-card shadow-2xl shadow-primary/[0.06] overflow-hidden">
            {/* Browser chrome */}
            <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border bg-surface">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
                <div className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
              </div>
              <div className="flex-1 mx-4">
                <div className="bg-muted rounded-md px-3 py-1 text-[10px] text-muted-foreground text-center font-mono">
                  acme-saas.com
                </div>
              </div>
            </div>

            {/* Mock website content */}
            <div className="relative p-4 h-[420px] bg-white overflow-hidden select-none">
              {/* ── Nav bar ── */}
              <motion.div
                layout
                transition={blockSpring}
                className={`flex items-center justify-between mb-4 ${layout.navSpacing}`}
              >
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded bg-primary/20" />
                  <div className="w-14 h-2 rounded-full bg-foreground/10" />
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-1.5 rounded-full bg-foreground/8" />
                  <div className="w-10 h-1.5 rounded-full bg-foreground/8" />
                  <div className="w-10 h-1.5 rounded-full bg-foreground/8" />
                  <div className="w-14 h-5 rounded-md bg-primary/15 border border-primary/20" />
                </div>
              </motion.div>

              <div className="h-px bg-border/60 mb-4" />

              {/* ── Hero area of mock site ── */}
              <div className="flex gap-4 mb-4">
                <div className="flex-1">
                  {/* Headline placeholder */}
                  <motion.div layout transition={blockSpring} className="space-y-1.5 mb-3">
                    <motion.div
                      layout
                      transition={blockSpring}
                      className={`h-3 rounded-full bg-foreground/12 w-[85%] ${layout.heroTextSize === "text-[10px]" ? "h-3.5" : ""}`}
                    />
                    <div className="h-3 rounded-full bg-foreground/8 w-[65%]" />
                  </motion.div>

                  {/* Subtext */}
                  <div className="space-y-1 mb-4">
                    <div className="h-1.5 rounded-full bg-foreground/5 w-[90%]" />
                    <div className="h-1.5 rounded-full bg-foreground/5 w-[75%]" />
                    <div className="h-1.5 rounded-full bg-foreground/5 w-[60%]" />
                  </div>

                  {/* CTA button */}
                  <motion.div
                    layout
                    transition={blockSpring}
                    style={{ width: layout.ctaWidth }}
                  >
                    <motion.div
                      layout
                      transition={blockSpring}
                      className={`h-7 rounded-lg ${layout.ctaColor} transition-colors duration-500`}
                    >
                      {layout.ctaColor === "bg-primary" && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex items-center justify-center h-full"
                        >
                          <div className="w-12 h-1.5 rounded-full bg-white/50" />
                        </motion.div>
                      )}
                    </motion.div>
                  </motion.div>
                </div>

                {/* Image placeholder */}
                <motion.div
                  layout
                  transition={blockSpring}
                  className="w-[140px] rounded-lg bg-gradient-to-br from-primary/8 to-primary/3 border border-primary/10 flex items-center justify-center overflow-hidden"
                  style={{ height: layout.imgHeight + 60 }}
                >
                  <div className="flex flex-col items-center gap-1 opacity-30">
                    <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} className="text-primary">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0 0 22.5 18.75V5.25A2.25 2.25 0 0 0 20.25 3H3.75A2.25 2.25 0 0 0 1.5 5.25v13.5A2.25 2.25 0 0 0 3.75 21Z" />
                    </svg>
                    <div className="w-8 h-1 rounded-full bg-foreground/10" />
                  </div>
                </motion.div>
              </div>

              {/* ── Feature cards ── */}
              <div className="grid grid-cols-3 gap-2.5 mb-4">
                {layout.cardOrder.map((cardIdx) => (
                  <motion.div
                    key={`card-${cardIdx}`}
                    layout
                    transition={blockSpring}
                    className={`rounded-lg border border-border/60 p-2.5 ${CARD_COLORS[cardIdx]}`}
                  >
                    <motion.div
                      layout
                      transition={blockSpring}
                      className={`w-6 h-6 rounded-md ${CARD_ACCENTS[cardIdx]} mb-2`}
                    />
                    <div className="w-12 h-1.5 rounded-full bg-foreground/10 mb-1" />
                    <div className="space-y-0.5">
                      <div className="h-1 rounded-full bg-foreground/5 w-full" />
                      <div className="h-1 rounded-full bg-foreground/5 w-[70%]" />
                    </div>
                    <div className="mt-2 text-[7px] font-medium text-muted-foreground/60 tracking-wide uppercase">
                      {CARD_LABELS[cardIdx]}
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* ── Stats / social proof bar ── */}
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface/80 border border-border/40">
                <div className="flex items-center gap-4">
                  {["2.4k", "98%", "4.9★"].map((stat, i) => (
                    <div key={i} className="text-center">
                      <div className="text-[8px] font-bold text-foreground/50">{stat}</div>
                      <div className="w-8 h-0.5 rounded-full bg-foreground/5 mt-0.5" />
                    </div>
                  ))}
                </div>
                <div className="flex -space-x-1">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="w-4 h-4 rounded-full border border-white"
                      style={{ background: ["#E8634A", "#2D9B6E", "#E5A63B", "#D4533B"][i] }}
                    />
                  ))}
                </div>
              </div>

              {/* ── Footer placeholder ── */}
              <div className="mt-3 flex items-center justify-between">
                <div className="flex gap-2">
                  <div className="w-8 h-1 rounded-full bg-foreground/5" />
                  <div className="w-8 h-1 rounded-full bg-foreground/5" />
                  <div className="w-8 h-1 rounded-full bg-foreground/5" />
                </div>
                <div className="w-16 h-1 rounded-full bg-foreground/5" />
              </div>

              {/* ── Animated cursor ─────────────────────────────── */}
              <motion.div
                className="absolute pointer-events-none z-30"
                animate={{ x: cursorPos.x, y: cursorPos.y }}
                transition={{ type: "spring", stiffness: 120, damping: 20, mass: 0.8 }}
              >
                {/* Cursor glow */}
                <motion.div
                  className="absolute -inset-3 rounded-full bg-primary/20 blur-md"
                  animate={{ scale: clicking ? 1.8 : 1, opacity: clicking ? 0.5 : 0.25 }}
                  transition={{ duration: 0.15 }}
                />
                {/* Cursor icon */}
                <motion.div
                  animate={{ scale: clicking ? 0.75 : 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                >
                  <MousePointer2
                    className="w-5 h-5 text-primary drop-shadow-lg"
                    fill="currentColor"
                    strokeWidth={1.5}
                  />
                </motion.div>
                {/* Click ripple */}
                <AnimatePresence>
                  {ripple && (
                    <motion.div
                      key={ripple.id}
                      className="absolute top-0 left-0 w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary/50"
                      initial={{ scale: 0.3, opacity: 0.8 }}
                      animate={{ scale: 2.5, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          </div>

          {/* Floating fix annotation */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{
              opacity: layoutIdx > 0 ? 1 : 0,
              y: layoutIdx > 0 ? 0 : 20,
            }}
            transition={{ duration: 0.4 }}
            className="absolute -bottom-4 -left-4 bg-card border border-border rounded-xl p-3 shadow-lg"
          >
            <p className="text-[11px] font-medium" style={{ fontFamily: "Caveat, cursive" }}>
              {layoutIdx === 1 && "CTA contrast boosted +340%"}
              {layoutIdx === 2 && "Cards reordered by intent"}
              {layoutIdx === 3 && "Layout balanced — score 94"}
              {layoutIdx === 0 && "Analyzing layout..."}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {layoutIdx >= 1 ? `Fix ${layoutIdx} of 3 applied` : "Scanning..."}
            </p>
          </motion.div>

          {/* Score badge */}
          <AnimatePresence>
            {layoutIdx === 3 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.5, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="absolute -top-3 -right-3 w-14 h-14 rounded-2xl bg-[#2D9B6E] shadow-lg flex items-center justify-center"
              >
                <span className="text-white text-lg font-bold" style={{ fontFamily: "Caveat, cursive" }}>94</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}
