import { request, node, form, submit, notice } from './client.mjs';
import { located } from './geo.mjs';
const map = L.map('map').setView([28, 3], 5);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution:
    '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);
const markers = L.layerGroup().addTo(map);
async function show({ purpose, type }) {
  markers.clearLayers();
  const out = document.querySelector('#results');
  out.replaceChildren();
  const rows = (await request('/properties')).data.filter(
    (p) =>
      (!purpose || p.listing_type === purpose) &&
      (!type || p.property_category === type)
  );
  const points = [];
  for (const p of rows) {
    const card = node('article', ''),
      link = node('a', p.title);
    link.href = './details.html?id=' + encodeURIComponent(p.id);
    card.append(
      link,
      node(
        'p',
        p.location +
          ' · ' +
          Number(p.price).toLocaleString() +
          ' DZD' +
          (p.rent_period ? ' / ' + p.rent_period : '')
      )
    );
    if (located(p)) {
      const xy = [p.latitude, p.longitude];
      points.push(xy);
      const marker = L.circleMarker(xy, { color: '#a23c11' }).addTo(markers);
      marker.bindPopup(card.cloneNode(true));
      const g = node('a', 'Open in Google Maps');
      g.href =
        'https://www.google.com/maps/search/?api=1&query=' + xy.join(',');
      card.append(g);
    } else
      card.append(
        node('small', 'Approximate area only · exact position unavailable')
      );
    out.append(card);
  }
  if (points.length) map.fitBounds(points, { maxZoom: 15 });
  notice.textContent = rows.length + ' available listings';
}
submit(show);
show(Object.fromEntries(new FormData(form))).catch(
  (e) => (notice.textContent = e.message)
);
