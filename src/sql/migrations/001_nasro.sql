ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS latitude numeric CHECK (latitude BETWEEN -90 AND 90),
  ADD COLUMN IF NOT EXISTS longitude numeric CHECK (longitude BETWEEN -180 AND 180),
  ADD COLUMN IF NOT EXISTS coordinates_verified boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.he_finance (
  id uuid PRIMARY KEY,
  record jsonb NOT NULL,
  amount numeric(16,2) NOT NULL CHECK (amount > 0)
);

CREATE TABLE IF NOT EXISTS public.he_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz DEFAULT now(),
  event jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS he_audit_at_idx ON public.he_audit(at DESC);
