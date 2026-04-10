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
              Your website is losing visitors you&apos;ll{" "}
              <span className="font-sketch text-destructive text-[1.15em]">never</span>{" "}
              know about.
            </h2>
            <div className="mt-4 p-4 rounded-xl bg-card border border-border/70">
              <p className="text-xs font-semibold text-primary mb-1">Meet Margaret, 67</p>
              <p className="text-sm text-muted-foreground leading-relaxed italic">
                &ldquo;I just wanted to book a doctor&apos;s appointment. But the buttons were tiny.
                The text was grey on grey. I couldn&apos;t find the phone number. I gave up.&rdquo;
              </p>
              <p className="text-[10px] text-muted-foreground/60 mt-2">
                — A real user experience. And your designers will never hear about it.
              </p>
            </div>
            <p className="mt-4 text-muted-foreground leading-relaxed text-sm">
              Traditional UX testing costs $10,000 and takes 6 weeks. Meanwhile, every day,
              thousands of Margarets silently bounce from your site.
              <span className="text-foreground font-medium"> We simulate 200 of them in 60 seconds.</span>
            </p>
          </div>

          {/* Right: Stats */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { stat: "60%", desc: "of dev time spent reading code, not writing it", src: "GitHub Research" },
              { stat: "53%", desc: "of mobile visitors leave if page takes >3 seconds", src: "Google" },
              { stat: "88%", desc: "of users won't return after a bad UX experience", src: "Toptal" },
              { stat: "$2.6B", desc: "lost annually to poor website usability", src: "Forrester" },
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
