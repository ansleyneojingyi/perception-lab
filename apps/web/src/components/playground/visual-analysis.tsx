"use client";

import { useState } from "react";
import { Eye, Shield, Layers, Flame } from "lucide-react";

interface VisualAnalysisProps {
  screenshot?: string;
  saliency?: any;
  accessibility?: any;
  designMetrics?: any;
  domSummary?: any;
}

type OverlayMode = "heatmap" | "attention" | "accessibility" | "none";

export function VisualAnalysis({ screenshot, saliency, accessibility, designMetrics, domSummary }: VisualAnalysisProps) {
  const hasMLHeatmap = !!saliency?.heatmap_base64;
  const [overlay, setOverlay] = useState<OverlayMode>(hasMLHeatmap ? "heatmap" : "attention");

  if (!screenshot) return null;

  const attentionZones = saliency?.attention_zones || [];
  const attentionRegions = saliency?.attention_regions || [];
  const a11yViolations = accessibility?.violations || [];

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold">Visual Analysis</h3>
          {hasMLHeatmap && (
            <p className="text-[9px] text-muted-foreground mt-0.5">TranSalNet eye-tracking prediction (trained on 10K images with real human gaze data)</p>
          )}
        </div>
        <div className="flex gap-1 p-0.5 bg-muted rounded-lg">
          {hasMLHeatmap && (
            <ToggleBtn active={overlay === "heatmap"} onClick={() => setOverlay("heatmap")} icon={<Flame className="h-3 w-3" />} label="Heatmap" />
          )}
          <ToggleBtn active={overlay === "attention"} onClick={() => setOverlay("attention")} icon={<Eye className="h-3 w-3" />} label="Zones" />
          <ToggleBtn active={overlay === "accessibility"} onClick={() => setOverlay("accessibility")} icon={<Shield className="h-3 w-3" />} label="Issues" />
          <ToggleBtn active={overlay === "none"} onClick={() => setOverlay("none")} icon={<Layers className="h-3 w-3" />} label="Clean" />
        </div>
      </div>

      {/* Screenshot with overlays */}
      <div className="relative rounded-xl overflow-hidden border border-border">
        {/* Base screenshot (always shown) */}
        <img
          src={screenshot.startsWith("/9j") ? `data:image/jpeg;base64,${screenshot}` : `data:image/png;base64,${screenshot}`}
          alt="Website screenshot"
          className="w-full"
        />

        {/* ML Heatmap overlay — real TranSalNet saliency prediction */}
        {overlay === "heatmap" && hasMLHeatmap && (
          <div className="absolute inset-0">
            <img
              src={`data:image/png;base64,${saliency.heatmap_base64}`}
              alt="Attention heatmap"
              className="w-full h-full object-cover"
              style={{ opacity: 0.65, mixBlendMode: "normal" }}
            />
            <div className="absolute bottom-3 right-3 flex gap-3 bg-card/90 backdrop-blur-sm rounded-lg px-3 py-1.5 border border-border/50">
              <span className="flex items-center gap-1.5 text-[9px]">
                <span className="w-8 h-2 rounded-sm" style={{ background: "linear-gradient(90deg, blue, cyan, lime, yellow, red)" }} />
                Low → High attention
              </span>
              <span className="text-[9px] text-muted-foreground">ML-predicted (TranSalNet)</span>
            </div>
          </div>
        )}

        {/* DOM-based attention zones (fallback when no ML) */}
        {overlay === "attention" && attentionZones.length > 0 && (
          <div className="absolute inset-0">
            {attentionZones.map((zone: any, i: number) => {
              const pageW = saliency?.page_width || 1440;
              const pageH = saliency?.page_height || Math.max(900, ...attentionZones.map((z: any) => (z.y || 0) + (z.height || 0)));
              return (
                <div
                  key={i}
                  className="absolute rounded-xl"
                  style={{
                    left: `${(zone.x / pageW) * 100}%`,
                    top: `${(zone.y / pageH) * 100}%`,
                    width: `${(zone.width / pageW) * 100}%`,
                    height: `${(zone.height / pageH) * 100}%`,
                    background: zone.type === "cta"
                      ? "radial-gradient(ellipse, rgba(239,68,68,0.35) 0%, transparent 70%)"
                      : zone.type === "heading"
                      ? "radial-gradient(ellipse, rgba(251,191,36,0.30) 0%, transparent 70%)"
                      : "radial-gradient(ellipse, rgba(139,92,246,0.20) 0%, transparent 70%)",
                    pointerEvents: "none",
                  }}
                />
              );
            })}
            <div className="absolute bottom-3 right-3 flex gap-2 bg-card/90 backdrop-blur-sm rounded-lg px-3 py-1.5 border border-border/50">
              <span className="flex items-center gap-1 text-[9px]"><span className="w-2 h-2 rounded-full bg-red-500/60" />CTA</span>
              <span className="flex items-center gap-1 text-[9px]"><span className="w-2 h-2 rounded-full bg-yellow-500/60" />Heading</span>
              <span className="flex items-center gap-1 text-[9px]"><span className="w-2 h-2 rounded-full bg-violet-500/60" />Region</span>
            </div>
          </div>
        )}

        {/* Grid fallback when no zones and no ML */}
        {overlay === "attention" && attentionZones.length === 0 && attentionRegions.length > 0 && (
          <div className="absolute inset-0 grid grid-cols-3 grid-rows-3">
            {attentionRegions.map((region: any, i: number) => (
              <div key={i} className="flex items-center justify-center"
                style={{ background: `rgba(239,68,68,${Math.min(0.4, region.attention_pct / 80)})` }}>
                <span className="text-white/80 text-xs font-bold bg-black/30 px-1.5 py-0.5 rounded">{region.attention_pct}%</span>
              </div>
            ))}
          </div>
        )}

        {/* Accessibility overlay */}
        {overlay === "accessibility" && a11yViolations.length > 0 && (
          <div className="absolute inset-0">
            {a11yViolations.slice(0, 8).map((v: any, i: number) => (
              <div key={i} className="absolute" style={{ left: `${10 + (i % 4) * 22}%`, top: `${15 + Math.floor(i / 4) * 35}%` }}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white ${
                  v.impact === "critical" ? "bg-destructive" : v.impact === "serious" ? "bg-orange-500" : "bg-warning"
                }`}>{i + 1}</div>
              </div>
            ))}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-card via-card/95 to-transparent p-4 pt-8">
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {a11yViolations.slice(0, 5).map((v: any, i: number) => (
                  <div key={i} className="flex items-start gap-2 text-[10px]">
                    <span className={`w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center text-[8px] font-bold text-white ${
                      v.impact === "critical" ? "bg-destructive" : v.impact === "serious" ? "bg-orange-500" : "bg-warning"
                    }`}>{i + 1}</span>
                    <span className="text-muted-foreground">{v.help || v.description || "Accessibility issue"}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {overlay === "accessibility" && a11yViolations.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-success/10">
            <div className="bg-card/90 backdrop-blur-sm rounded-lg px-4 py-2 border border-success/30">
              <p className="text-sm font-medium text-success">No accessibility violations detected</p>
            </div>
          </div>
        )}
      </div>

      {/* Attention grid summary */}
      {attentionRegions.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {attentionRegions.map((r: any) => (
            <div key={r.name} className="text-center p-2 rounded-lg bg-muted/50 border border-border/50">
              <p className="text-[9px] text-muted-foreground">{r.name}</p>
              <p className="text-sm font-bold">{r.attention_pct}%</p>
            </div>
          ))}
        </div>
      )}

      {/* Color palette */}
      {designMetrics?.dominant_colors && (
        <div className="mt-4">
          <p className="text-[10px] font-semibold text-muted-foreground mb-2">Extracted Color Palette</p>
          <div className="flex gap-2">
            {designMetrics.dominant_colors.map((c: any, i: number) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="w-10 h-10 rounded-lg border border-white/10 shadow-sm" style={{ backgroundColor: c.hex }} />
                <span className="text-[8px] text-muted-foreground font-mono">{c.hex}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button onClick={onClick}
      className={`flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium rounded-md transition-all ${
        active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
      }`}>
      {icon}{label}
    </button>
  );
}
