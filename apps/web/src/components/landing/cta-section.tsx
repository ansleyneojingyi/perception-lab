"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CTASection() {
  return (
    <section className="py-24 px-6 bg-surface">
      <div className="mx-auto max-w-3xl text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Stop guessing what users <span className="text-primary">actually see</span>
          </h2>
          <p className="mt-4 text-muted-foreground max-w-md mx-auto">
            Your website is losing visitors you'll never know about. Perception Labs shows you why — and exactly how to fix it.
          </p>
          <div className="mt-8">
            <Link href="/playground"
              className="group inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-primary-foreground bg-primary rounded-xl hover:bg-primary/90 transition-all glow-lg">
              Analyze Your Site Free <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">No signup required. Free forever for 3 analyses per month.</p>
        </motion.div>
      </div>
    </section>
  );
}
