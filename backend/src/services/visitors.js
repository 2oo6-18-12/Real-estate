import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { pool } from './postgres.js';
import { directory } from './store.js';

const file = join(directory, 'visitors.json');
function localEvents() {
  try { return JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}

export async function recordVisit(event) {
  // UTC day scopes session estimates and deduplication.
  if (pool) {
    const result = await pool.query(
      'INSERT INTO he_visit_events(day,session_id,kind,property_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
      [event.day, event.sessionId, event.kind, event.propertyId]
    );
    return result.rowCount > 0;
  }
  const events = localEvents();
  if (events.some(e => e.day === event.day && e.sessionId === event.sessionId &&
      e.kind === event.kind && e.propertyId === event.propertyId)) return false;
  events.push(event);
  mkdirSync(directory, { recursive: true });
  writeFileSync(file + '.tmp', JSON.stringify(events), { mode: 0o600 });
  renameSync(file + '.tmp', file);
  return true;
}

export async function visitorStats({ from, to }) {
  const events = pool
    ? (await pool.query('SELECT day::text, session_id AS "sessionId", kind, property_id AS "propertyId" FROM he_visit_events WHERE day >= $1 AND day <= $2', [from, to])).rows
    : localEvents().filter(e => e.day >= from && e.day <= to);
  const daily = new Map(), properties = new Map(), sessions = new Set();
  for (const e of events) {
    if (!daily.has(e.day)) daily.set(e.day, { date: e.day, visits: 0, propertyViews: 0, sessions: new Set() });
    const day = daily.get(e.day);
    day.sessions.add(e.sessionId);
    sessions.add(e.day + '/' + e.sessionId);
    if (e.kind === 'visit') day.visits++;
    else {
      day.propertyViews++;
      properties.set(e.propertyId, (properties.get(e.propertyId) || 0) + 1);
    }
  }
  return {
    from, to, visits: events.filter(e => e.kind === 'visit').length,
    propertyViews: events.filter(e => e.kind === 'property_view').length,
    estimatedUniqueSessions: sessions.size,
    daily: [...daily.values()].sort((a,b) => a.date.localeCompare(b.date)).map(({sessions, ...day}) => ({...day, estimatedUniqueSessions: sessions.size})),
    mostViewedProperties: [...properties].map(([propertyId, views]) => ({propertyId, views})).sort((a,b) => b.views - a.views || a.propertyId.localeCompare(b.propertyId)).slice(0,10)
  };
}
