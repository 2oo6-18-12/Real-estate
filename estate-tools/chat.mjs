import { request, submit, node, notice } from './client.mjs';
submit(async ({ message, ...fields }) => {
  const results = document.querySelector('#results');
  results.replaceChildren();
  const filters = Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v !== '')
  );
  for (const k of ['budget', 'rooms'])
    if (k in filters) filters[k] = Number(filters[k]);
  const { mode, hits } = await request('/chat', { message, filters });
  notice.textContent =
    (mode === 'local' ? 'Local search. ' : '') +
    (hits.length ? '' : 'No matching available listings.');
  for (const p of hits) {
    const card = node('article', '');
    card.append(
      node('strong', p.title),
      node(
        'p',
        [
          p.city,
          p.type,
          p.purpose,
          p.price.toLocaleString() + ' DZD',
          p.rentPeriod,
        ]
          .filter(Boolean)
          .join(' · ')
      )
    );
    const link=node('a','View listing');
    link.href='./details.html?id='+encodeURIComponent(p.id);
    card.append(link);
    results.append(card);
  }
});
