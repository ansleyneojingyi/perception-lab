"use client";

import { motion, useInView } from "framer-motion";
import { useRef } from "react";

export function ProblemSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section ref={ref} className="py-28 px-6 bg-surface">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-16 items-center"
        >
          {/* Left: The problem — human story */}
          <div>
            <p className="text-xs font-semibold text-primary tracking-widest uppercase mb-4">The Problem</p>
            <h2 className="text-3xl sm:text-4xl font-heading tracking-tight leading-tight">
              You&apos;re a developer, not a designer.{" "}
              <span className="font-sketch text-destructive text-[1.15em]">And it shows.</span>
            </h2>
            <div className="mt-4 p-4 rounded-xl bg-card border border-border/70">
              <p className="text-xs font-semibold text-primary mb-1">Meet Alex, solo founder</p>
              <p className="text-sm text-muted-foreground leading-relaxed italic">
                &ldquo;It&apos;s 2am the night before launch. I just finished the backend. My landing page
                is a Tailwind template and three buttons I slapped together. I have no idea if anyone
                is going to click Sign Up tomorrow.&rdquo;
              </p>
              <p className="text-[10px] text-muted-foreground/60 mt-2">
                — Every indie hacker on launch day, ever.
              </p>
            </div>
            <p className="mt-4 text-muted-foreground leading-relaxed text-sm">
              Traditional UX studies cost $10,000 and take 6 weeks. Hiring a designer costs more.
              You don&apos;t have either.
              <span className="text-foreground font-medium"> We built the UX team every solo founder wishes they had.</span>
            </p>
          </div>

          {/* Right: Stats */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { stat: "90%", desc: "of startup landing pages convert below 2%", src: "ConversionXL" },
              { stat: "53%", desc: "of mobile visitors leave if page takes >3 seconds", src: "Google" },
              { stat: "$10K", desc: "average cost of a single UX research study", src: "Nielsen Norman" },
              { stat: "6 wks", desc: "how long traditional user testing takes", src: "NN/g 2024" },
            ].map((item, i) => (
              <motion.div
                key={item.stat}
                initial={{ opacity: 0, y: 20 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 0.2 + i * 0.1, duration: 0.5 }}
                className="rounded-xl border border-border bg-card p-5"
              >
                <p className="text-3xl font-bold text-primary" style={{ fontFamily: "Caveat, cursive" }}>{item.stat}</p>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{item.desc}</p>
                <p className="text-[9px] text-muted-foreground/50 mt-1">{item.src}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
