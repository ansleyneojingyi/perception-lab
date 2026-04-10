"use client";

import { motion } from "framer-motion";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";

const PERSONAS = [
  {
    id: "digital-explorer",
    name: "Alex Rivera",
    age: 22,
    occupation: "CS Student",
    tech: "High",
    traits: "Fast scanner, tries new things, skips instructions",
    ocean: { O: 0.78, C: 0.42, E: 0.71, A: 0.55, N: 0.35 },
    clusterSize: "142,583",
    color: "from-violet-500/20 to-violet-600/5",
    emoji: "AR",
  },
  {
    id: "methodical-analyst",
    name: "Margaret Chen",
    age: 45,
    occupation: "Teacher",
    tech: "Moderate",
    traits: "Reads everything, follows structure, frustrated by ambiguity",
    ocean: { O: 0.48, C: 0.82, E: 0.41, A: 0.71, N: 0.39 },
    clusterSize: "127,432",
    color: "from-blue-500/20 to-blue-600/5",
    emoji: "MC",
  },
  {
    id: "cautious-skeptic",
    name: "David Okafor",
    age: 38,
    occupation: "Financial Analyst",
    tech: "High",
    traits: "Looks for trust signals, suspicious of claims, needs reassurance",
    ocean: { O: 0.45, C: 0.73, E: 0.38, A: 0.32, N: 0.68 },
    clusterSize: "98,214",
    color: "from-amber-500/20 to-amber-600/5",
    emoji: "DO",
  },
  {
    id: "social-validator",
    name: "Priya Sharma",
    age: 29,
    occupation: "Marketing Manager",
    tech: "High",
    traits: "Looks for social proof, testimonials, community",
    ocean: { O: 0.65, C: 0.58, E: 0.82, A: 0.76, N: 0.44 },
    clusterSize: "115,678",
    color: "from-pink-500/20 to-pink-600/5",
    emoji: "PS",
  },
  {
    id: "efficiency-seeker",
    name: "James Park",
    age: 34,
    occupation: "Software Engineer",
    tech: "High",
    traits: "Wants to complete task FAST, skips fluff",
    ocean: { O: 0.62, C: 0.55, E: 0.48, A: 0.50, N: 0.28 },
    clusterSize: "134,891",
    color: "from-cyan-500/20 to-cyan-600/5",
    emoji: "JP",
  },
  {
    id: "anxious-newcomer",
    name: "Linda Torres",
    age: 52,
    occupation: "Small Business Owner",
    tech: "Low",
    traits: "Overwhelmed by complexity, needs handholding",
    ocean: { O: 0.35, C: 0.65, E: 0.42, A: 0.68, N: 0.72 },
    clusterSize: "89,345",
    color: "from-rose-500/20 to-rose-600/5",
    emoji: "LT",
  },
  {
    id: "senior-deliberator",
    name: "Robert Williams",
    age: 68,
    occupation: "Retired Engineer",
    tech: "Low",
    traits: "Large text needed, linear navigation, slow deliberate reading",
    ocean: { O: 0.40, C: 0.70, E: 0.35, A: 0.72, N: 0.45 },
    clusterSize: "67,234",
    color: "from-emerald-500/20 to-emerald-600/5",
    emoji: "RW",
  },
  {
    id: "accessibility-user",
    name: "Sam Liu",
    age: 31,
    occupation: "Content Writer",
    tech: "High",
    traits: "Keyboard nav, screen reader compat, high contrast needed",
    ocean: { O: 0.60, C: 0.65, E: 0.50, A: 0.70, N: 0.40 },
    clusterSize: "45,123",
    color: "from-teal-500/20 to-teal-600/5",
    emoji: "SL",
  },
];

function OceanBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-muted-foreground w-4 font-mono">{label}</span>
      <div className="flex-1 h-1.5 rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary/60"
          style={{ width: `${value * 100}%` }}
        />
      </div>
      <span className="text-[10px] text-muted-foreground font-mono w-8 text-right">
        {value.toFixed(2)}
      </span>
    </div>
  );
}

export default function PersonasPage() {
  return (
    <main className="relative min-h-screen">
      <Navbar />

      <div className="pt-28 pb-20 px-6">
        <div className="mx-auto max-w-6xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-16"
          >
            <p className="text-sm font-medium text-primary mb-3 uppercase tracking-wide">
              Persona Library
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
              8 data-backed personas
            </h1>
            <p className="mt-4 text-lg text-muted-foreground max-w-2xl mx-auto">
              Each persona is derived from GMM clustering on 1,015,342 real Big Five
              personality assessments. Not fictional characters — statistical archetypes.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PERSONAS.map((persona, i) => (
              <motion.div
                key={persona.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="group rounded-2xl border border-border bg-card p-6 hover:border-primary/20 transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className={`flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br ${persona.color} flex items-center justify-center text-sm font-bold text-foreground`}>
                    {persona.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-[15px]">{persona.name}</h3>
                      <span className="text-xs text-muted-foreground">
                        {persona.age}yo, {persona.occupation}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground/70 mb-3">
                      Tech: {persona.tech} | Cluster: {persona.clusterSize} real people
                    </p>
                    <p className="text-[13px] text-muted-foreground mb-4">{persona.traits}</p>

                    {/* OCEAN scores */}
                    <div className="space-y-1.5">
                      <OceanBar label="O" value={persona.ocean.O} />
                      <OceanBar label="C" value={persona.ocean.C} />
                      <OceanBar label="E" value={persona.ocean.E} />
                      <OceanBar label="A" value={persona.ocean.A} />
                      <OceanBar label="N" value={persona.ocean.N} />
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <Footer />
    </main>
  );
}
