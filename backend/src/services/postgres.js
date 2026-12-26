import pg from 'pg';
export const pool = process.env.DATABASE_URL
  ? new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5000,
    })
  : null;
const original = Symbol('snapshot');
export async function snapshot() {
  const { rows } = await pool.query(
    'SELECT *,xmin::text AS revision FROM public.properties ORDER BY id DESC'
  );
  const properties = rows.map((r) => ({
    ...r.admin_meta,
    id: r.api_id,
    publicId: r.id,
    title: r.title,
    description: r.description,
    city: r.location,
    type: r.property_category,
    purpose: r.listing_type,
    status: r.status === 'pending' ? 'reserved' : r.status,
    area: Number(r.area_sqm),
    rooms: r.bedrooms,
    bathrooms: r.bathrooms,
    price: Number(r.price),
    images: r.images ?? [],
    rentPeriod: r.rent_period,
    latitude: r.latitude === null ? null : Number(r.latitude),
    longitude: r.longitude === null ? null : Number(r.longitude),
    coordinatesVerified: r.coordinates_verified,
  }));
  const entries = (
    await pool.query(
      "SELECT record FROM he_finance ORDER BY record->>'createdAt' DESC"
    )
  ).rows.map((r) => r.record);
  const data = { properties, entries };
  data[original] = structuredClone(data);
  data[original].versions = new Map(rows.map((r) => [r.api_id, r.revision]));
  return data;
}
const conflict = () =>
  Object.assign(new Error('Concurrent edit'), { status: 409 });
export async function persist(data) {
  const before = data[original],
    client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const p of data.properties) {
      const old = before.properties.find((x) => x.id === p.id);
      if (JSON.stringify(old) === JSON.stringify(p)) continue;
      const values = [
        p.title,
        p.description ?? '',
        p.city,
        p.type,
        p.purpose,
        p.status === 'reserved' ? 'pending' : p.status,
        p.area,
        p.rooms ?? 0,
        p.price,
        p.images,
        p.purpose === 'rent' ? (p.rentPeriod ?? 'monthly') : null,
        p.latitude ?? null,
        p.longitude ?? null,
        p.coordinatesVerified ?? false,
        JSON.stringify({
          address: p.address,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
        }),
        p.bathrooms ?? 0,
        p.id,
      ];
      const cols =
        'title,description,location,property_category,listing_type,status,area_sqm,bedrooms,price,images,rent_period,latitude,longitude,coordinates_verified,admin_meta,bathrooms'.split(
          ','
        );
      if (!old)
        await client.query(
          'INSERT INTO properties(' +
            cols +
            ',api_id) VALUES(' +
            values.map((_, i) => '$' + (i + 1)) +
            ')',
          values
        );
      else if (
        !(
          await client.query(
            'UPDATE properties SET ' +
              cols.map((c, i) => c + '=$' + (i + 1)) +
              ' WHERE api_id=$17 AND xmin::text = $18',
            [...values, before.versions.get(old.id)]
          )
        ).rowCount
      )
        throw conflict();
    }
    for (const p of before.properties.filter(
      (x) => !data.properties.some((y) => y.id === x.id)
    )) {
      await client.query(
        'SELECT id FROM properties WHERE api_id=$1 FOR UPDATE',
        [p.id]
      );
      const result = await client.query(
        'DELETE FROM properties WHERE api_id=$1 AND xmin::text = $2 AND NOT EXISTS(SELECT 1 FROM inquiries WHERE property_id=properties.id)',
        [p.id, before.versions.get(p.id)]
      );
      if (!result.rowCount) throw conflict();
    }
    for (const e of data.entries) {
      const old = before.entries.find((x) => x.id === e.id);
      if (!old)
        await client.query('INSERT INTO he_finance VALUES($1,$2,$3)', [
          e.id,
          e,
          e.amount,
        ]);
      else if (
        JSON.stringify(old) !== JSON.stringify(e) &&
        !(
          await client.query(
            'UPDATE he_finance SET record=$1 WHERE id=$2 AND record=$3',
            [e, e.id, old]
          )
        ).rowCount
      )
        throw conflict();
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
