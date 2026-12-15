-- Migración v5 para Cleanora: Permitir validación manual de limpieza por el admin (sin foto)
-- Idempotente y no destructiva.

DO $$
DECLARE
  constraint_rec RECORD;
BEGIN
  FOR constraint_rec IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.cleaning_completions'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%capture_method%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.cleaning_completions DROP CONSTRAINT %I',
      constraint_rec.conname
    );
  END LOOP;
END $$;

ALTER TABLE public.cleaning_completions
  ADD CONSTRAINT cleaning_completions_capture_method_check
  CHECK (capture_method IN ('live_camera', 'admin_manual'));

ALTER TABLE public.cleaning_completions
  ADD COLUMN IF NOT EXISTS verified_by_roommate_id UUID REFERENCES public.roommates(id) ON DELETE SET NULL;
