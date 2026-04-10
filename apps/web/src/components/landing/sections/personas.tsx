"use client";

import { motion, useInView } from "framer-motion";
import { useRef, useState } from "react";

const PERSONA_EXAMPLES = [
  { name: "Alex Rivera", age: 22, role: "CS Student", tech: "High", trait: "Fast scanner, skips instructions", score: 7, satisfaction: "satisfied", color: "bg-success/10 text-success ring-success/20" },
  { name: "Margaret Chen", age: 45, role: "Teacher", tech: "Moderate", trait: "Reads everything carefully", score: 5, satisfaction: "neutral", color: "bg-warning/10 text-warning ring-warning/20" },
  { name: "David Okafor", age: 38, role: "Financial Analyst", tech: "High", trait: "Skeptical, checks credentials", score: 4, satisfaction: "frustrated", color: "bg-destructive/10 text-destructive ring-destructive/20" },
  { name: "Priya Sharma", age: 29, role: "Marketing Mgr", tech: "High", trait: "Looks for social proof", score: 8, satisfaction: "satisfied", color: "bg-success/10 text-success ring-success/20" },
  { name: "Linda Torres", age: 52, role: "Business Owner", tech: "Low", trait: "Overwhelmed by complexity", score: 3, satisfaction: "frustrated", color: "bg-destructive/10 text-destructive ring-destructive/20" },
  { name: "Robert Williams", age: 68, role: "Retired Engineer", tech: "Low", trait: "Needs large text, clear nav", score: 4, satisfaction: "frustrated", color: "bg-destructive/10 text-destructive ring-destructive/20" },
  { name: "Sam Liu", age: 31, role: "Content Writer", tech: "High", trait: "Keyboard navigation, a11y", score: 6, satisfaction: "neutral", color: "bg-warning/10 text-warning ring-warning/20" },
  { name: "James Park", age: 34, role: "Software Eng", tech: "High", trait: "Wants to sign up in 30s", score: 8, satisfaction: "satisfied", color: "bg-success/10 text-success ring-success/20" },
];

export function PersonasSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const satisfied = PERSONA_EXAMPLES.filter((p) => p.score >= 7).length;
  const frustrated = PERSONA_EXAMPLES.filter((p) => p.score < 5).length;

  return (
    <section ref={ref} className="py-28 px-6">
      <div className="mx-auto max-w-6xl">
        <motion.div initial={{ opacity: 0 }} animate={inView ? { opacity: 1 } : {}}
          className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-16 items-start">

          {/* Left: Persona grid */}
          <div>
            <div className="flex flex-wrap gap-2 mb-4">
              {PERSONA_EXAMPLES.map((p, i) => (
                <motion.div
                  key={p.name}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={inView ? { opacity: 1, scale: 1 } : {}}
                  transition={{ delay: 0.05 * i, type: "spring" }}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`w-11 h-11 rounded-full ring-2 ${p.color} flex items-center justify-center text-xs font-bold cursor-default transition-transform hover:scale-125`}
                >
                  {p.name[0]}
                </motion.div>
              ))}
              {/* Extra faded dots suggesting more */}
              {Array.from({ length: 12 }).map((_, i) => (
                <motion.div key={`extra-${i}`}
                  initial={{ opacity: 0 }}
                  animate={inView ? { opacity: 0.3 } : {}}
                  transition={{ delay: 0.4 + i * 0.03 }}
                  className="w-11 h-11 rounded-full bg-muted flex items-center justify-center text-[10px] text-muted-foreground"
                >
                  +
                </motion.div>
              ))}
            </div>

            {/* Satisfaction bar */}
            <div className="h-3 rounded-full bg-muted overflow-hidden flex">
              <div className="bg-success h-full" style={{ width: `${(satisfied / PERSONA_EXAMPLES.length) * 100}%` }} />
              <div className="bg-warning h-full" style={{ width: `${((PERSONA_EXAMPLES.length - satisfied - frustrated) / PERSONA_EXAMPLES.length) * 100}%` }} />
              <div className="bg-destructive h-full" style={{ width: `${(frustrated / PERSONA_EXAMPLES.length) * 100}%` }} />
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">{satisfied} satisfied · {PERSONA_EXAMPLES.length - satisfied - frustrated} neutral · {frustrated} frustrated</p>
          </div>

          {/* Right: Description + hovered persona */}
          <div>
            <p className="text-xs font-semibold text-primary tracking-widest uppercase mb-3">Persona Society</p>
            <h2 className="text-3xl sm:text-4xl font-heading tracking-tight leading-tight">
              <span className="font-sketch text-primary text-[1.15em]">50+ personas</span>{" "}
              experience your site.
            </h2>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              Not fictional characters — statistical archetypes from GMM clustering on 1,010,690 real Big Five personality assessments.
              Each has real OCEAN scores, age-calibrated behavior, and a unique reading pattern.
            </p>

            {/* Hovered persona detail */}
            {hoveredIdx !== null && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="mt-6 p-4 rounded-xl border border-border bg-card">
                <div className="flex items-center gap-3 mb-2">
                  <div className={`w-9 h-9 rounded-full ring-2 ${PERSONA_EXAMPLES[hoveredIdx].color} flex items-center justify-center text-sm font-bold`}>
                    {PERSONA_EXAMPLES[hoveredIdx].name[0]}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{PERSONA_EXAMPLES[hoveredIdx].name}</p>
                    <p className="text-[11px] text-muted-foreground">{PERSONA_EXAMPLES[hoveredIdx].age}yo · {PERSONA_EXAMPLES[hoveredIdx].role} · Tech: {PERSONA_EXAMPLES[hoveredIdx].tech}</p>
                  </div>
                  <span className="ml-auto text-xl font-bold text-primary" style={{ fontFamily: "Caveat, cursive" }}>
                    {PERSONA_EXAMPLES[hoveredIdx].score}/10
                  </span>
                </div>
                <p className="text-xs text-muted-foreground italic">&ldquo;{PERSONA_EXAMPLES[hoveredIdx].trait}&rdquo;</p>
              </motion.div>
            )}

            {/* Presets */}
            <div className="mt-6 flex flex-wrap gap-2">
              {["Gen Z", "Millennials", "Seniors", "Low-Tech", "Women 50s", "Custom..."].map((preset) => (
                <span key={preset} className="px-3 py-1 rounded-full border border-border bg-card text-[11px] text-muted-foreground">
                  {preset}
                </span>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
