-- Migración v3 para Cleanora: Soporte multi-foto (hasta 4 fotos por limpieza)
ALTER TABLE public.cleaning_completions
  ADD COLUMN IF NOT EXISTS photo_paths JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.cleaning_completions
  ADD COLUMN IF NOT EXISTS photo_urls JSONB NOT NULL DEFAULT '[]'::jsonb;
