"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";

const NAV = [
  { href: "/playground", label: "Playground" },
  { href: "/features", label: "Features" },
  { href: "/science", label: "Science" },
  { href: "/personas", label: "Personas" },
  { href: "/history", label: "History" },
  { href: "/pricing", label: "Pricing" },
];

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed top-0 z-40 w-full">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6 backdrop-blur-xl bg-background/80 border-b border-border/50">
        <Link href="/" className="flex items-center">
          <Image src="/logo-full.png" alt="Perception Labs" width={180} height={36} className="h-8 w-auto" priority />
        </Link>

        <nav className="hidden md:flex items-center gap-0.5">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href}
              className="px-3 py-1.5 text-[13px] text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-muted/50">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Link href="/playground"
            className="px-4 py-1.5 text-[13px] font-medium text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 transition-all glow-sm">
            Try Free
          </Link>
        </div>

        <button className="md:hidden p-2 text-muted-foreground" onClick={() => setOpen(!open)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="md:hidden bg-background/95 backdrop-blur-xl border-b border-border px-6 pb-4 pt-2">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)}
                className="block py-2.5 text-sm text-muted-foreground hover:text-foreground">{item.label}</Link>
            ))}
            <Link href="/playground" onClick={() => setOpen(false)}
              className="mt-2 block w-full text-center py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg">
              Try Free
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
