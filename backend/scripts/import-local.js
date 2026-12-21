import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { directory } from '../src/services/store.js';
import { snapshot, persist, pool } from '../src/services/postgres.js';
if (!pool) throw Error('Set DATABASE_URL first');
try {
  const incoming = JSON.parse(
    await readFile(join(directory, 'estate.json'), 'utf8')
  );
  const target = await snapshot();
  for (const key of ['properties', 'entries']) {
    for (const row of incoming[key]) {
      if (target[key].some((r) => r.id === row.id))
        throw Error('ID already exists; review records before importing');
      if (key === 'entries' && row.kind === 'commission')
        row.eventId ??= row.propertyId + '|' + row.date + '|' + row.amount;
      target[key].push(row);
    }
  }
  await persist(target);
  console.log(
    'Import committed. Retain the image directory and original JSON backup.'
  );
} finally {
  await pool.end();
}
