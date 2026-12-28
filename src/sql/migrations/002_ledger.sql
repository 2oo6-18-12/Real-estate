CREATE TABLE IF NOT EXISTS admin_sessions (
  id uuid PRIMARY KEY,
  admin_id integer NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS he_one_closing
  ON he_finance ((record->>'closingId'))
  WHERE record ? 'closingId' AND NOT record ? 'voidedAt';
CREATE UNIQUE INDEX IF NOT EXISTS he_expense_request
  ON he_finance ((record->>'requestId')) WHERE record ? 'requestId';

-- Import the current closing balance once. Legacy rows have no closing date.
INSERT INTO he_finance(id, record, amount)
SELECT gen_random_uuid(), jsonb_build_object('kind','commission','closingId',p.id,
       'propertyTitle',p.title,'amount',p.profit_amount,'createdBy','migration',
       'date',null,'createdAt',now()), p.profit_amount
FROM properties p WHERE status IN ('sold','rented') AND profit_amount > 0
AND NOT EXISTS (SELECT FROM he_finance f WHERE f.record->>'closingId'=p.id::text)
ON CONFLICT DO NOTHING;

CREATE OR REPLACE VIEW he_monthly AS
SELECT COALESCE(left(record->>'date',7),'Undated') AS month,
       COALESCE(sum(amount) FILTER (WHERE record->>'kind'='commission'),0)::float8 AS commission,
       COALESCE(sum(amount) FILTER (WHERE record->>'kind'='expense'),0)::float8 AS expenses,
       sum(CASE WHEN record->>'kind'='commission' THEN amount ELSE -amount END)::float8 AS net
FROM he_finance
WHERE NOT record ? 'voidedAt' AND record->>'kind' IN ('commission','expense')
GROUP BY 1;
