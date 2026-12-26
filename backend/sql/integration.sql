SET LOCAL search_path=public;
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS api_id uuid DEFAULT gen_random_uuid(), ADD COLUMN IF NOT EXISTS admin_meta jsonb NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS latitude numeric CHECK(latitude BETWEEN -90 AND 90), ADD COLUMN IF NOT EXISTS longitude numeric CHECK(longitude BETWEEN -180 AND 180), ADD COLUMN IF NOT EXISTS coordinates_verified boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS properties_api_id ON public.properties(api_id);
CREATE TABLE IF NOT EXISTS he_finance(id uuid PRIMARY KEY, record jsonb NOT NULL, amount numeric(16,2) NOT NULL CHECK(amount>0));
CREATE UNIQUE INDEX IF NOT EXISTS he_commission_event ON he_finance ((record->>'eventId')) WHERE record->>'kind'='commission' AND NOT(record ? 'voidedAt');
CREATE TABLE IF NOT EXISTS he_audit(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz DEFAULT now(), event jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS he_visit_events(
  day date NOT NULL,
  session_id uuid NOT NULL,
  kind text NOT NULL CHECK(kind IN ('visit','property_view')),
  property_id text NOT NULL DEFAULT '',
  PRIMARY KEY(day,session_id,kind,property_id),
  CHECK ((kind='visit' AND property_id='') OR (kind='property_view' AND property_id<>''))
);
COMMIT;
