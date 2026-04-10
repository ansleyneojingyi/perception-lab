-- Perception Lab — Supabase Schema
-- Run this in Supabase Dashboard > SQL Editor

CREATE TABLE IF NOT EXISTS analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url TEXT NOT NULL,
    status TEXT DEFAULT 'completed',
    overall_score INT,
    overall_grade TEXT,
    scores JSONB,
    saliency_heatmap_url TEXT,
    accessibility JSONB,
    performance JSONB,
    design_metrics JSONB,
    aesthetics JSONB,
    readability JSONB,
    cognitive_load JSONB,
    info_scent JSONB,
    dom_summary JSONB,
    fix_suggestions JSONB,
    persona_simulations JSONB,
    viewport TEXT DEFAULT 'desktop',
    elapsed_seconds FLOAT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS persona_profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    age INT,
    occupation TEXT,
    tech_literacy TEXT,
    ocean_scores JSONB NOT NULL,
    behavioral_modifiers JSONB,
    cluster_size INT,
    goal TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security but allow anonymous reads for now
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE persona_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous read" ON analyses FOR SELECT USING (true);
CREATE POLICY "Allow anonymous insert" ON analyses FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow anonymous read" ON persona_profiles FOR SELECT USING (true);
CREATE POLICY "Allow anonymous insert" ON persona_profiles FOR INSERT WITH CHECK (true);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_analyses_created ON analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_url ON analyses(url);
