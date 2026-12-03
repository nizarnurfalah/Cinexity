-- ============================================================================
-- CINEXITY DATABASE SCHEMA (Supabase / PostgreSQL Ready)
-- Workspace Pre-Produksi All-in-One: Scripting, Storyboard & Camera Logs
-- ============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. PROJECTS TABLE
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID, -- References auth.users(id) in Supabase
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    genre VARCHAR(100) DEFAULT 'Drama / Thriller',
    category VARCHAR(50) DEFAULT 'film', -- 'film' or 'social_media'
    format VARCHAR(100) DEFAULT 'Feature Film (2.39:1)',
    status VARCHAR(50) DEFAULT 'in_production', -- 'scripting', 'storyboarding', 'in_production', 'completed'
    progress_percentage INT DEFAULT 0,
    aspect_ratio VARCHAR(20) DEFAULT '2.39:1',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. STORYBOARDS TABLE
CREATE TABLE IF NOT EXISTS public.storyboards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    scene_number INT DEFAULT 1,
    shot_number VARCHAR(50) NOT NULL, -- e.g. "Shot 1A", "Shot 2B"
    shot_type VARCHAR(50) NOT NULL,   -- e.g. "Close Up (CU)", "Wide Shot (WS)"
    camera_body VARCHAR(100) DEFAULT 'Sony FX3',
    lens VARCHAR(100) DEFAULT '35mm f/1.4 GM',
    location VARCHAR(255),
    image_url TEXT,
    description TEXT,
    specs JSONB DEFAULT '{
        "resolution": "4K DCI (4096x2160)",
        "fps": "24.00 fps",
        "shutter": "180° (1/48s)",
        "iso": "800",
        "wb": "4300K"
    }'::jsonb,
    peripherals JSONB DEFAULT '[]'::jsonb, -- Array of { id, name, checked }
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. SCRIPTS TABLE (Structured Screenplay Blocks)
CREATE TABLE IF NOT EXISTS public.scripts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    title VARCHAR(255) DEFAULT 'Shooting Script',
    version VARCHAR(50) DEFAULT 'v1.0 Draft',
    blocks JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of { id, type, content, linkedShotId, pageIndex }
    total_words INT DEFAULT 0,
    total_pages INT DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. CAMERA & SUPERVISOR LOGS TABLE
CREATE TABLE IF NOT EXISTS public.camera_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    storyboard_id UUID REFERENCES public.storyboards(id) ON DELETE SET NULL,
    scene_number VARCHAR(50) DEFAULT '01',
    shot_number VARCHAR(50) NOT NULL,
    take_number INT NOT NULL DEFAULT 1,
    status VARCHAR(20) DEFAULT 'pending', -- 'good', 'bad', 'hold', 'pending'
    camera_file_name VARCHAR(255),        -- Manual crew input on-set e.g. A001_C001.MOV
    sound_roll VARCHAR(100),
    lens_used VARCHAR(100),
    crew_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS (Row Level Security) Configuration
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storyboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camera_logs ENABLE ROW LEVEL SECURITY;

-- Auto-update updated_at Trigger
CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

CREATE TRIGGER update_projects_modtime BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE PROCEDURE update_modified_column();
CREATE TRIGGER update_storyboards_modtime BEFORE UPDATE ON public.storyboards FOR EACH ROW EXECUTE PROCEDURE update_modified_column();
CREATE TRIGGER update_scripts_modtime BEFORE UPDATE ON public.scripts FOR EACH ROW EXECUTE PROCEDURE update_modified_column();
