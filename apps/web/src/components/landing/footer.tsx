"use client";

import Link from "next/link";
import Image from "next/image";

export function Footer() {
  return (
    <footer className="border-t border-border py-10 px-6">
      <div className="mx-auto max-w-6xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center">
          <Image src="/logo-full.png" alt="Perception Labs" width={140} height={28} className="h-6 w-auto" />
        </div>
        <nav className="flex items-center gap-5 text-xs text-muted-foreground">
          {["Features", "Playground", "Personas", "Pricing", "About"].map((l) => (
            <Link key={l} href={`/${l.toLowerCase()}`} className="hover:text-foreground transition-colors">{l}</Link>
          ))}
        </nav>
        <p className="text-[11px] text-muted-foreground/50">&copy; {new Date().getFullYear()} Perception Labs</p>
      </div>
    </footer>
  );
}
