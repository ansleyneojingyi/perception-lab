"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Play, Pause, RotateCcw, MousePointer2 } from "lucide-react";

interface ScanpathStep {
  x: number;
  y: number;
  duration_ms: number;
  action: string;
  element: string;
  move_time_ms: number;
  type?: string;
  scroll_amount?: number;
}

interface CursorReplayProps {
  screenshotBase64: string;
  scanpath: ScanpathStep[];
  personaName: string;
}

export function CursorReplay({ screenshotBase64, scanpath, personaName }: CursorReplayProps) {
  const [playing, setPlaying] = useState(true);
  const [step, setStep] = useState(-1);
  const [cursor, setCursor] = useState({ x: 720, y: 50 });
  const [scrollY, setScrollY] = useState(0);
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);
  const [clickRipple, setClickRipple] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Viewport height of the visible area (simulates browser window)
  const VIEWPORT_H = 900;
  const containerWidth = containerRef.current?.clientWidth || 700;
  const scale = containerWidth / 1440;

  useEffect(() => {
    if (!playing || !scanpath?.length) return;

    const run = (i: number) => {
      if (i >= scanpath.length) {
        // Loop after pause
        timeoutRef.current = setTimeout(() => {
          setStep(-1);
          setTrail([]);
          setCursor({ x: 720, y: 50 });
          setScrollY(0);
          setTimeout(() => run(0), 600);
        }, 2000);
        return;
      }

      const s = scanpath[i];
      setStep(i);

      if (s.action === "scroll") {
        // Animate scroll — shift the image up
        setScrollY((prev) => prev + (s.scroll_amount || 400));
        const delay = s.move_time_ms || 500;
        timeoutRef.current = setTimeout(() => run(i + 1), delay);
        return;
      }

      // Move cursor
      setCursor({ x: s.x, y: s.y });
      setTrail((prev) => [...prev.slice(-25), { x: s.x, y: s.y }]);

      // Click effect
      if (s.action === "click") {
        setClickRipple(true);
        setTimeout(() => setClickRipple(false), 500);
      }

      const moveTime = Math.min(s.move_time_ms || 300, 500);
      const fixTime = Math.min(s.duration_ms || 300, 700);
      timeoutRef.current = setTimeout(() => run(i + 1), moveTime + fixTime);
    };

    run(step < 0 ? 0 : step);
    return () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); };
  }, [playing, scanpath]);

  const reset = () => {
    setPlaying(false);
    setStep(-1);
    setCursor({ x: 720, y: 50 });
    setScrollY(0);
    setTrail([]);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  };

  const current = step >= 0 && step < (scanpath?.length || 0) ? scanpath[step] : null;

  // Cursor position relative to viewport (subtracting scroll)
  const cursorViewX = cursor.x * scale;
  const cursorViewY = (cursor.y - scrollY) * scale;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Controls bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-surface">
        <div className="flex items-center gap-2">
          <MousePointer2 className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs font-medium">{personaName}</span>
        </div>
        <div className="flex items-center gap-2">
          {current && (
            <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded">
              {current.action === "click" ? "Clicking" : current.action === "scroll" ? "Scrolling down" : current.action === "hover" ? "Hovering" : "Looking at"}{" "}
              {current.element?.slice(0, 20)}
            </span>
          )}
          <button onClick={() => setPlaying(!playing)} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground">
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button onClick={reset} className="p-1.5 rounded-md hover:bg-muted text-muted-foreground">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <span className="text-[10px] text-muted-foreground font-mono">{step + 1}/{scanpath?.length || 0}</span>
        </div>
      </div>

      {/* Screenshot viewport — clips to simulate browser window, image scrolls inside */}
      <div
        ref={containerRef}
        className="relative overflow-hidden bg-white"
        style={{ height: VIEWPORT_H * scale, maxHeight: 450 }}
      >
        {/* Full-page screenshot that scrolls */}
        {screenshotBase64 && (
          <motion.img
            src={screenshotBase64.startsWith("/9j") ? `data:image/jpeg;base64,${screenshotBase64}` : `data:image/png;base64,${screenshotBase64}`}
            alt="Website"
            className="w-full"
            style={{ position: "absolute", top: 0, left: 0 }}
            animate={{ y: -scrollY * scale }}
            transition={{ type: "tween", duration: 0.6, ease: "easeInOut" }}
          />
        )}

        {/* Trail SVG */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 10 }}>
          {trail.length > 1 && trail.map((pt, i) => {
            if (i === 0) return null;
            const prev = trail[i - 1];
            const x1 = prev.x * scale, y1 = (prev.y - scrollY) * scale;
            const x2 = pt.x * scale, y2 = (pt.y - scrollY) * scale;
            // Only draw if visible in viewport
            if (y1 < -50 || y2 < -50 || y1 > 500 || y2 > 500) return null;
            return (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="rgba(232, 99, 74, 0.2)" strokeWidth={1.5} strokeLinecap="round" />
            );
          })}
          {/* Fixation dots */}
          {trail.map((pt, i) => {
            const cy = (pt.y - scrollY) * scale;
            if (cy < -20 || cy > 480) return null;
            return (
              <circle key={`d${i}`} cx={pt.x * scale} cy={cy}
                r={i === trail.length - 1 ? 4 : 2}
                fill={i === trail.length - 1 ? "rgba(232, 99, 74, 0.6)" : "rgba(232, 99, 74, 0.15)"} />
            );
          })}
        </svg>

        {/* Cursor */}
        {cursorViewY > -30 && cursorViewY < 480 && (
          <motion.div
            animate={{ x: cursorViewX - 4, y: cursorViewY - 2 }}
            transition={{ type: "tween", duration: 0.35, ease: "easeOut" }}
            className="absolute pointer-events-none" style={{ zIndex: 20 }}
          >
            <svg width="18" height="22" viewBox="0 0 24 28" fill="none" className="drop-shadow">
              <path d="M4 2L20 14L12 15.5L8.5 23L4 2Z"
                fill={current?.action === "click" ? "#E8634A" : "white"}
                stroke="#E8634A" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            {/* Click ripple */}
            {clickRipple && (
              <motion.div
                initial={{ scale: 0.3, opacity: 0.7 }}
                animate={{ scale: 3.5, opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute top-2 left-1 w-3 h-3 rounded-full bg-primary"
              />
            )}
          </motion.div>
        )}

        {/* Scroll indicator */}
        {current?.action === "scroll" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-0 bottom-4 flex justify-center z-30"
          >
            <div className="bg-foreground/70 text-background text-[10px] font-medium px-3 py-1 rounded-full">
              Scrolling down...
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
