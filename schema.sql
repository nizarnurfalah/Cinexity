-- ============================================================================
-- CINEXITY DATABASE SCHEMA (DUMMY DATA ONLY)
-- ============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. PROJECTS TABLE
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE,
    genre VARCHAR(100) DEFAULT 'Drama',
    category VARCHAR(50) DEFAULT 'film',
    format VARCHAR(100) DEFAULT 'Short Film (16:9)',
    status VARCHAR(50) DEFAULT 'in_production',
    progress_percentage INT DEFAULT 0,
    aspect_ratio VARCHAR(20) DEFAULT '16:9',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert Dummy Data
INSERT INTO public.projects (title, slug, genre, category, format, progress_percentage)
VALUES 
('Film Pendek', 'film-pendek', 'Drama', 'film', 'Short Film (16:9)', 20),
('Project Film Pendek', 'project-film-pendek', 'Drama', 'film', 'Short Film (16:9)', 10),
('Film Pendek Nihh', 'film-pendek-nihh', 'Drama', 'film', 'Short Film (16:9)', 30),
('Nizar', 'nizar', 'Drama', 'film', 'Short Film (16:9)', 5),
('Cinexity Portfolio', 'cinexity-portfolio', 'Drama', 'film', 'Short Film (16:9)', 0);
