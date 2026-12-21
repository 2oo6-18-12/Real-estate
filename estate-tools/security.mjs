import { request, node, notice } from './client.mjs';
async function refresh() {
  try {
    const events = await request('/admin/security');
    notice.textContent = events.length ? '' : 'No events recorded.';
    document
      .querySelector('#results')
      .replaceChildren(
        ...events.map((e) =>
          node(
            'article',
            [
              new Date(e.at).toLocaleString(),
              e.actor || 'Unauthenticated',
              e.method,
              e.resource,
              'HTTP ' + e.status,
            ].join(' · ')
          )
        )
      );
  } catch (e) {
    notice.textContent = e.message;
  }
}
document.querySelector('button').onclick = refresh;
refresh();
