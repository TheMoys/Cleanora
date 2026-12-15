-- Migración v4 para Cleanora: Soporte multi-piso con invite_code único (100% no destructiva)
-- No borra ni modifica compañeros, espacios, fotos ni compras existentes.

ALTER TABLE public.households
  ADD COLUMN IF NOT EXISTS invite_code TEXT;

UPDATE public.households
SET invite_code = UPPER(SUBSTR(MD5(id::text || created_at::text), 1, 6))
WHERE invite_code IS NULL OR TRIM(invite_code) = '';

ALTER TABLE public.households
  ALTER COLUMN invite_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_households_invite_code
  ON public.households (invite_code);
