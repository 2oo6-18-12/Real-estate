import { submit, request } from './client.mjs';
submit(async (fields) => {
  const out = document.querySelector('output');
  out.textContent = '';
  const r = await request(
    '/admin/valuation/xindian',
    Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Number(v)]))
  );
  out.textContent = r.twdPerPing.toLocaleString() + ' TWD per ping (3.3 m²)';
});
