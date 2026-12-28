const pool = require('../src/config/db');
const listings = require('./listings.json');
async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(727345)');
    await client.query('CREATE TABLE IF NOT EXISTS he_seeds(name text PRIMARY KEY)');
    const marker = await client.query(
      "INSERT INTO he_seeds VALUES ('algeria-v1') ON CONFLICT DO NOTHING",
    );
    if (marker.rowCount) {
      const fields = [
        'title',
        'description',
        'listing_type',
        'rent_period',
        'property_category',
        'price',
        'bedrooms',
        'bathrooms',
        'area_sqm',
        'location',
        'images',
        'features',
        'latitude',
        'longitude',
        'coordinates_verified',
        'status',
        'profit_amount',
      ];
      const deals = [
        { ...listings[0], title: 'Hydra Garden House', status: 'sold', profit_amount: 385000 },
        { ...listings[1], title: 'Oran Marina Flat', status: 'rented', profit_amount: 68000 },
      ];
      for (const [i, item] of [...listings, ...deals].entries()) {
        const [latitude, longitude] = item.coordinates;
        const row = {
          profit_amount: 0,
          status: 'available',
          ...item,
          latitude,
          longitude,
          coordinates_verified: true,
        };
        const { rows } = await client.query(
          'INSERT INTO properties(' +
            fields.join(',') +
            ') VALUES(' +
            fields.map((_, i) => '$' + (i + 1)) +
            ') RETURNING id',
          fields.map((k) => row[k]),
        );
        const id = rows[0].id;
        if (i < 4)
          await client.query(
            `INSERT INTO inquiries(property_id,client_name,client_email,client_phone,inquiry_type,message,created_at,status,preferred_date)
     VALUES($1,'Demo Visitor','visitor@example.invalid','0000000000','visit','Is an afternoon visit possible?',current_date-$2::int,$3,current_date+3)`,
            [id, i, i < 2 ? 'new' : 'contacted'],
          );
        if (row.profit_amount) {
          const days = row.status === 'sold' ? 35 : 8;
          for (const [kind, amount] of [
            ['commission', row.profit_amount],
            ['expense', 12500],
          ]) {
            const record = {
              kind,
              amount,
              note: 'Demo agency costs',
              createdBy: 'agency@example.invalid',
              propertyTitle: row.title,
            };
            if (kind === 'commission') record.closingId = id;
            await client.query(
              `INSERT INTO he_finance(id,record,amount) VALUES(gen_random_uuid(),$1::jsonb || jsonb_build_object('date',current_date-$2::int,'createdAt',now()),$3)`,
              [record, days, amount],
            );
          }
        }
      }
      await client.query(`INSERT INTO analytics(record_date,total_visitors,property_views,inquiries_received,daily_profit)
    SELECT current_date-d,12+(d*7)%17,26+(d*5)%23,(d<4)::int,CASE d WHEN 35 THEN 385000 WHEN 8 THEN 68000 ELSE 0 END
    FROM generate_series(0,35)d ON CONFLICT(record_date) DO NOTHING`);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
seed()
  .catch((err) => {
    console.error('Seed failed', err.code);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
