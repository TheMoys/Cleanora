-- Esquema SQL para Cleanora en Supabase (PostgreSQL + Storage)
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Piso / Hogar
CREATE TABLE IF NOT EXISTS households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Nuestro Piso',
  invite_code TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  rotation_day SMALLINT NOT NULL DEFAULT 1 CHECK (rotation_day BETWEEN 1 AND 7), -- 1 = Lunes .. 7 = Domingo
  rotation_offset INTEGER NOT NULL DEFAULT 0,
  anchor_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Compañeros de piso
CREATE TABLE IF NOT EXISTS roommates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#0F766E',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  in_rotation BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Espacios comunes
CREATE TABLE IF NOT EXISTS spaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'sparkles',
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Retos efímeros de cámara en vivo (evitan envíos sin sesión de cámara)
CREATE TABLE IF NOT EXISTS camera_challenges (
  token TEXT PRIMARY KEY,
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  roommate_id UUID NOT NULL REFERENCES roommates(id) ON DELETE CASCADE,
  space_id UUID NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_camera_challenges_expires
  ON camera_challenges (expires_at);

-- 5. Registro de limpiezas con prueba fotográfica obligatoria desde cámara
CREATE TABLE IF NOT EXISTS cleaning_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  space_id UUID NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  roommate_id UUID NOT NULL REFERENCES roommates(id) ON DELETE CASCADE,
  week_key TEXT NOT NULL, -- Formato YYYY-MM-DD del inicio del ciclo semanal
  photo_path TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  photo_paths JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  note TEXT NOT NULL DEFAULT '',
  capture_method TEXT NOT NULL CHECK (capture_method IN ('live_camera', 'admin_manual')),
  camera_label TEXT NOT NULL DEFAULT 'Cámara en vivo',
  verified_by_roommate_id UUID REFERENCES roommates(id) ON DELETE SET NULL,
  challenge_token TEXT NOT NULL UNIQUE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cleaning_completions_week
  ON cleaning_completions (household_id, week_key, completed_at DESC);

-- 6. Artículos de limpieza faltantes
CREATE TABLE IF NOT EXISTS supply_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General' CHECK (category IN ('Cocina', 'Baño', 'General')),
  urgency TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('normal', 'urgent')),
  status TEXT NOT NULL DEFAULT 'missing' CHECK (status IN ('missing', 'bought')),
  added_by_roommate_id UUID REFERENCES roommates(id) ON DELETE SET NULL,
  bought_by_roommate_id UUID REFERENCES roommates(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bought_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_supply_items_status
  ON supply_items (household_id, status, created_at DESC);

-- 7. Asignaciones manuales puntuales por semana
CREATE TABLE IF NOT EXISTS weekly_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  week_key TEXT NOT NULL,
  space_id UUID NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  roommate_id UUID REFERENCES roommates(id) ON DELETE SET NULL,
  updated_by_roommate_id UUID REFERENCES roommates(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (household_id, week_key, space_id)
);

CREATE INDEX IF NOT EXISTS idx_weekly_overrides_lookup
  ON weekly_overrides (household_id, week_key);

-- 8. Bucket de Storage para las fotos de prueba
-- También puedes crearlo desde Storage -> New Bucket con nombre "cleaning-proofs" y acceso Public (o usar URLs firmadas).
INSERT INTO storage.buckets (id, name, public)
VALUES ('cleaning-proofs', 'cleaning-proofs', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 9. Permisos para service_role y RLS activo para bloquear acceso directo anónimo
GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.households,
  public.roommates,
  public.spaces,
  public.camera_challenges,
  public.cleaning_completions,
  public.supply_items,
  public.weekly_overrides
TO service_role;

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roommates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camera_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cleaning_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supply_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_overrides ENABLE ROW LEVEL SECURITY;

-- La aplicación accede a Supabase desde los Route Handlers de servidor usando SUPABASE_SERVICE_ROLE_KEY,
-- manteniendo el control de acceso, validación de PIN y verificación de camera_challenges en el servidor.
