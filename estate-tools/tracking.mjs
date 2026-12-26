import { apiOrigin } from './config.mjs';

// Call after your site's analytics consent decision. No automatic collection.
export async function trackVisit(propertyId) {
  let session;
  const day = new Date().toISOString().slice(0, 10);
  try {
    session = JSON.parse(sessionStorage.getItem('he_visitor'));
    if (session?.day !== day) session = null;
    if (!session) {
      session = { day, id: crypto.randomUUID() };
      sessionStorage.setItem('he_visitor', JSON.stringify(session));
    }
  } catch { return false; }
  const body = propertyId == null
    ? { kind: 'visit', sessionId: session.id }
    : { kind: 'property_view', sessionId: session.id, propertyId };
  try {
    const response = await fetch(apiOrigin + '/api/visits', {
      method: 'POST', credentials: 'omit',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    return response.ok;
  } catch { return false; }
}
