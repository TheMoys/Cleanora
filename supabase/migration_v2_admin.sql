-- Migración v2 para Cleanora: Rol Admin, control de viajes (in_rotation) y asignaciones manuales semanales.
-- Es idempotente: puedes ejecutarla sobre tu proyecto Supabase existente en el SQL Editor.

ALTER TABLE public.roommates
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.roommates
  ADD COLUMN IF NOT EXISTS in_rotation BOOLEAN NOT NULL DEFAULT TRUE;

-- Garantizar que haya al menos un administrador activo si aún no hay ninguno
UPDATE public.roommates
SET is_admin = TRUE
WHERE id = (
  SELECT id
  FROM public.roommates
  WHERE active = TRUE
  ORDER BY sort_order ASC, created_at ASC
  LIMIT 1
)
AND NOT EXISTS (
  SELECT 1
  FROM public.roommates
  WHERE active = TRUE AND is_admin = TRUE
);

-- Asignaciones manuales puntuales por semana (sobrescriben la rotación automática esa semana)
CREATE TABLE IF NOT EXISTS public.weekly_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  week_key TEXT NOT NULL,
  space_id UUID NOT NULL REFERENCES public.spaces(id) ON DELETE CASCADE,
  roommate_id UUID REFERENCES public.roommates(id) ON DELETE SET NULL,
  updated_by_roommate_id UUID REFERENCES public.roommates(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (household_id, week_key, space_id)
);

CREATE INDEX IF NOT EXISTS idx_weekly_overrides_lookup
  ON public.weekly_overrides (household_id, week_key);

-- Permisos explícitos para service_role y RLS activo para bloquear acceso anónimo directo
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
