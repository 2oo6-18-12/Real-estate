import { request, node, notice } from './client.mjs';
try {
  const { data: p } = await request(
    '/properties/' +
      encodeURIComponent(new URLSearchParams(location.search).get('id'))
  );
  document
    .querySelector('article')
    .append(
      node('h2', p.title),
      node('p', p.location + ' · ' + Number(p.price).toLocaleString() + ' DZD'),
      node('p', p.description)
    );
} catch (e) {
  notice.textContent = e.message;
}
