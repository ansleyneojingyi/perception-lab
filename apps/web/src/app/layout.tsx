import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Perception Labs — See Your Website Through Everyone's Eyes",
  description:
    "AI-powered UX analysis that combines computer vision, data-driven personas, and design heuristics to show you exactly what users experience on your website.",
  icons: {
    icon: "/favicon.png",
    apple: "/favicon.png",
  },
  openGraph: {
    title: "Perception Labs",
    description: "See your website through everyone's eyes.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="grain antialiased">
        {children}
      </body>
    </html>
  );
}
