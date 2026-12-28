const { randomUUID } = require('node:crypto');

async function syncCommission(client, before, after, actor) {
  const earned = (p) => (['sold', 'rented'].includes(p?.status) ? Number(p.profit_amount) : 0);
  const amount = earned(after);
  if (amount === earned(before)) return;
  const { rows } = await client.query(
    `UPDATE he_finance SET record=record || jsonb_build_object('voidedAt',now(),'voidedBy',$2::text)
     WHERE record->>'closingId'=$1 AND NOT record ? 'voidedAt'
     RETURNING record->>'date' AS date`,
    [String(after.id), actor],
  );
  const day = rows.length
    ? rows[0].date
    : new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Algiers' });
  if (amount) {
    const record = {
      kind: 'commission',
      closingId: after.id,
      propertyTitle: after.title,
      amount,
      createdBy: actor,
      createdAt: new Date().toISOString(),
      date: day,
    };
    await client.query('INSERT INTO he_finance(id,record,amount) VALUES($1,$2,$3)', [
      randomUUID(),
      record,
      amount,
    ]);
  }
  if (day)
    await client.query(
      `INSERT INTO analytics(record_date,daily_profit) VALUES($1,GREATEST(0,$2::numeric))
     ON CONFLICT(record_date) DO UPDATE SET daily_profit=GREATEST(0,COALESCE(analytics.daily_profit,0)+$2::numeric)`,
      [day, (Math.round(amount * 100) - Math.round(earned(before) * 100)) / 100],
    );
}
module.exports = syncCommission;
