"use client";

import { useState, useEffect } from "react";
import { Users, Sliders, Sparkles, Database, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const PRESETS = [
  { id: "diverse-panel", label: "Diverse Panel", desc: "All demographics represented", icon: "🌍", category: "general" },
  { id: "gen-z", label: "Gen Z (18-28)", desc: "Digital natives", icon: "📱", category: "generation" },
  { id: "millennials", label: "Millennials (29-44)", desc: "Career-focused adults", icon: "💻", category: "generation" },
  { id: "gen-x", label: "Gen X (45-60)", desc: "Experienced professionals", icon: "📊", category: "generation" },
  { id: "boomers", label: "Boomers (61-80)", desc: "Senior users", icon: "📰", category: "generation" },
  { id: "seniors", label: "Seniors (65+)", desc: "Elderly, lower-tech", icon: "👴", category: "generation" },
  { id: "women-50s", label: "Women 50-59", desc: "Women in their fifties", icon: "👩", category: "gender" },
  { id: "men-20s", label: "Men 20-29", desc: "Young men", icon: "👨", category: "gender" },
  { id: "low-tech", label: "Low Tech Literacy", desc: "Users who struggle with tech", icon: "🔰", category: "tech" },
  { id: "tech-savvy", label: "Tech Savvy", desc: "Power users", icon: "⚡", category: "tech" },
  { id: "accessibility", label: "Accessibility Focus", desc: "Users with diverse needs", icon: "♿", category: "special" },
  { id: "global", label: "Global Audience", desc: "Culturally diverse panel", icon: "🌐", category: "special" },
  { id: "enterprise", label: "Enterprise Users", desc: "Business professionals", icon: "🏢", category: "special" },
  { id: "ecommerce", label: "E-Commerce Shoppers", desc: "Purchase-oriented goals", icon: "🛒", category: "special" },
  { id: "content", label: "Content Readers", desc: "Reading & learning focused", icon: "📖", category: "special" },
];

const POP_SIZES = [
  { value: 50, label: "50" },
  { value: 100, label: "100" },
  { value: 200, label: "200" },
  { value: 500, label: "500" },
];

interface AudienceSelectorProps {
  value: {
    preset?: string;
    custom?: { count: number; age_min: number; age_max: number; gender?: string; tech_literacy?: string };
    population_size?: number;
  };
  onChange: (v: AudienceSelectorProps["value"]) => void;
  collapsed?: boolean;
}

export function AudienceSelector({ value, onChange, collapsed: collapsedProp }: AudienceSelectorProps) {
  const [isCollapsed, setIsCollapsed] = useState(collapsedProp ?? false);
  const [mode, setMode] = useState<"preset" | "custom">(value.custom ? "custom" : "preset");
  const [customAge, setCustomAge] = useState([value.custom?.age_min ?? 18, value.custom?.age_max ?? 80]);
  const [customGender, setCustomGender] = useState<string | undefined>(value.custom?.gender);
  const [customTech, setCustomTech] = useState<string | undefined>(value.custom?.tech_literacy);
  const [popSize, setPopSize] = useState(value.population_size ?? 200);

  // Sync with parent collapsed prop
  useEffect(() => {
    if (collapsedProp !== undefined) setIsCollapsed(collapsedProp);
  }, [collapsedProp]);

  function emitChange(overrides: Partial<AudienceSelectorProps["value"]> = {}) {
    if (mode === "preset") {
      onChange({ preset: value.preset || "diverse-panel", population_size: popSize, ...overrides });
    } else {
      onChange({
        custom: { count: popSize, age_min: customAge[0], age_max: customAge[1], gender: customGender, tech_literacy: customTech },
        population_size: popSize,
        ...overrides,
      });
    }
  }

  return (
    <div className={`rounded-2xl border border-border bg-card ${isCollapsed ? "p-2" : "p-5"} transition-all`}>
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={`flex items-center justify-between w-full ${isCollapsed ? "px-3 py-2.5" : ""}`}
      >
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          {isCollapsed ? (
            <span className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{popSize}</span> personas · {value.preset?.replace(/-/g, " ") || "Custom"}
            </span>
          ) : (
            <h3 className="text-sm font-semibold">Audience Panel</h3>
          )}
        </div>
        <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${isCollapsed ? "" : "rotate-180"}`} />
      </button>

      <AnimatePresence initial={false}>
      {!isCollapsed && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="overflow-hidden"
      >
      <div className="mt-4">

      {/* Population Size Selector */}
      <div className="mb-4 p-3 rounded-xl bg-muted/30 border border-border/50">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Database className="h-3 w-3 text-primary" />
            <span className="text-[10px] font-semibold">Population Size</span>
          </div>
          <span className="text-[9px] text-muted-foreground">
            From 1,010,690 real assessments
          </span>
        </div>
        <div className="flex gap-2">
          {POP_SIZES.map((size) => (
            <button
              key={size.value}
              onClick={() => {
                setPopSize(size.value);
                emitChange({ population_size: size.value });
              }}
              className={`flex-1 py-2 text-sm font-bold rounded-lg border transition-all ${
                popSize === size.value
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:bg-muted"
              }`}
            >
              {size.label}
            </button>
          ))}
        </div>
        <p className="text-[9px] text-muted-foreground mt-1.5 text-center">
          {popSize} AI personas will evaluate your site using real Big Five personality data
        </p>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => { setMode("preset"); onChange({ preset: value.preset || "diverse-panel", population_size: popSize }); }}
          className={`flex-1 py-2 px-3 text-xs font-medium rounded-lg transition-all ${mode === "preset" ? "bg-primary/20 text-primary border border-primary/30" : "bg-muted text-muted-foreground border border-transparent hover:bg-muted"}`}
        >
          <Sparkles className="h-3 w-3 inline mr-1.5" />Presets
        </button>
        <button
          onClick={() => { setMode("custom"); onChange({ custom: { count: popSize, age_min: customAge[0], age_max: customAge[1], gender: customGender, tech_literacy: customTech }, population_size: popSize }); }}
          className={`flex-1 py-2 px-3 text-xs font-medium rounded-lg transition-all ${mode === "custom" ? "bg-primary/20 text-primary border border-primary/30" : "bg-muted text-muted-foreground border border-transparent hover:bg-muted"}`}
        >
          <Sliders className="h-3 w-3 inline mr-1.5" />Custom
        </button>
      </div>

      {mode === "preset" ? (
        <div className="grid grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => onChange({ preset: preset.id, population_size: popSize })}
              className={`text-left p-3 rounded-xl border transition-all ${value.preset === preset.id ? "border-primary/40 bg-primary/[0.06]" : "border-border/50 bg-muted/30 hover:border-border"}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-base">{preset.icon}</span>
                <span className="text-xs font-medium">{preset.label}</span>
              </div>
              <p className="text-[10px] text-muted-foreground">{preset.desc}</p>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Age range */}
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Age Range: {customAge[0]} - {customAge[1]}</label>
            <div className="flex gap-3">
              <input type="range" min={18} max={80} value={customAge[0]}
                onChange={(e) => { const v = [parseInt(e.target.value), customAge[1]]; setCustomAge(v); onChange({ custom: { count: popSize, age_min: v[0], age_max: v[1], gender: customGender, tech_literacy: customTech }, population_size: popSize }); }}
                className="flex-1 accent-primary" />
              <input type="range" min={18} max={80} value={customAge[1]}
                onChange={(e) => { const v = [customAge[0], parseInt(e.target.value)]; setCustomAge(v); onChange({ custom: { count: popSize, age_min: v[0], age_max: v[1], gender: customGender, tech_literacy: customTech }, population_size: popSize }); }}
                className="flex-1 accent-primary" />
            </div>
          </div>

          {/* Gender */}
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Gender</label>
            <div className="flex gap-2">
              {[{ v: undefined, l: "Any" }, { v: "male", l: "Male" }, { v: "female", l: "Female" }].map((opt) => (
                <button key={opt.l} onClick={() => { setCustomGender(opt.v); onChange({ custom: { count: popSize, age_min: customAge[0], age_max: customAge[1], gender: opt.v, tech_literacy: customTech }, population_size: popSize }); }}
                  className={`flex-1 py-1.5 text-xs rounded-lg border transition-all ${customGender === opt.v ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}>
                  {opt.l}
                </button>
              ))}
            </div>
          </div>

          {/* Tech literacy */}
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Tech Literacy</label>
            <div className="flex gap-2">
              {[{ v: undefined, l: "Any" }, { v: "low", l: "Low" }, { v: "moderate", l: "Med" }, { v: "high", l: "High" }].map((opt) => (
                <button key={opt.l} onClick={() => { setCustomTech(opt.v); onChange({ custom: { count: popSize, age_min: customAge[0], age_max: customAge[1], gender: customGender, tech_literacy: opt.v }, population_size: popSize }); }}
                  className={`flex-1 py-1.5 text-xs rounded-lg border transition-all ${customTech === opt.v ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"}`}>
                  {opt.l}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      </div>
      </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
