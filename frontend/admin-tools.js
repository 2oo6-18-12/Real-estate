let pickerMap = null;
let pickerMarker = null;

const pickerIcon = L.divIcon({ className: 'picker-pin', iconSize: [26, 26], iconAnchor: [13, 13] });

function setPosition(position) {
  $('pLatitude').value = position ? position.lat.toFixed(6) : '';
  $('pLongitude').value = position ? position.lng.toFixed(6) : '';
  $('clearPosition').hidden = !position;
  $('pickerText').textContent = position
    ? 'Position chosen. Drag the marker or click again to correct it.'
    : 'Search a place, or click on the map.';
  if (!position) {
    if (pickerMarker) pickerMarker.remove();
    pickerMarker = null;
  } else if (pickerMarker) {
    pickerMarker.setLatLng(position);
  } else {
    pickerMarker = L.marker(position, { icon: pickerIcon, draggable: true }).addTo(pickerMap);
    pickerMarker.on('dragend', () => setPosition(pickerMarker.getLatLng().wrap()));
  }
}

function showPicker(prop) {
  $('estimateResult').textContent = '';
  $('placeInput').value = '';
  $('placeResults').innerHTML = '';
  if (!pickerMap) {
    pickerMap = L.map('pickerMap', { scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(pickerMap);
    pickerMap.setView([33.8, 2.9], 5);
    pickerMap.on('click', (e) => {
      pickerMap.scrollWheelZoom.enable();
      setPosition(e.latlng.wrap());
      if (pickerMap.getZoom() < 15)
        pickerMap.flyTo(e.latlng, Math.min(pickerMap.getZoom() + 3, 15), { duration: 0.6 });
    });
  }
  pickerMap.scrollWheelZoom.disable();
  pickerMap.invalidateSize();
  const saved = prop && Number.isFinite(prop.latitude) && Number.isFinite(prop.longitude);
  pickerMap.setView(saved ? [prop.latitude, prop.longitude] : [33.8, 2.9], saved ? 15 : 5);
  setPosition(saved ? L.latLng(prop.latitude, prop.longitude) : null);
}

function goToPlace(place) {
  const position = L.latLng(Number(place.lat), Number(place.lon));
  setPosition(position);
  pickerMap.setView(position, 15);
}

async function findPlace() {
  const text = $('placeInput').value.trim() || $('pLocation').value.trim();
  if (!text) {
    $('placeResults').textContent = 'Write a city, a district or a street first.';
    return;
  }
  $('placeInput').value = text;
  $('placeBtn').disabled = true;
  $('placeResults').textContent = 'Searching...';
  try {
    const query = new URLSearchParams({
      q: text,
      format: 'jsonv2',
      limit: '4',
      countrycodes: 'dz',
      'accept-language': 'fr',
    });
    const res = await fetch('https://nominatim.openstreetmap.org/search?' + query);
    if (!res.ok) throw new Error('Search failed');
    const places = await res.json();
    $('placeResults').innerHTML = '';
    if (places.length === 0) {
      $('placeResults').textContent =
        'Place not found. Try only the city, then click the exact position on the map.';
      return;
    }
    places.forEach((place, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = place.display_name;
      button.classList.toggle('active', index === 0);
      button.addEventListener('click', () => {
        $('placeResults')
          .querySelectorAll('button')
          .forEach((b) => b.classList.toggle('active', b === button));
        goToPlace(place);
      });
      $('placeResults').appendChild(button);
    });
    goToPlace(places[0]);
  } catch {
    $('placeResults').textContent = 'The search is not available now. You can still click on the map.';
  } finally {
    $('placeBtn').disabled = false;
  }
}

$('placeBtn').addEventListener('click', findPlace);
$('placeInput').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  if (!$('placeBtn').disabled) findPlace();
});
$('clearPosition').addEventListener('click', () => setPosition(null));

$('estimateBtn').addEventListener('click', async () => {
  const query = new URLSearchParams({
    listing_type: $('pListingType').value,
    rent_period: $('pRentPeriod').value,
    category: $('pCategory').value,
    location: $('pLocation').value.trim(),
    area: $('pArea').value,
    bedrooms: $('pBeds').value,
    exclude: state.editingId || 0,
  });
  $('estimateResult').textContent = 'Comparing...';
  try {
    const { data } = await apiFetch('/admin/estimate?' + query);
    $('estimateResult').textContent =
      `About ${dzd(data.price)}, from ${data.compared} similar listings. This is only an indication.`;
  } catch (err) {
    $('estimateResult').textContent = err.message;
  }
});

async function loadExpenses() {
  try {
    const { data } = await apiFetch('/admin/expenses');
    $('expTotal').textContent = dzd(data.total);

    $('expensesBody').innerHTML =
      data.entries
        .map(
          (e) =>
            `<tr><td>${esc(e.date)}</td><td>${esc(e.note)}</td><td><strong>${esc(dzd(e.amount))}</strong></td><td>${esc(e.created_by)}</td><td><button type="button" class="icon-btn del" data-expense="${esc(e.id)}" title="Remove"><i class="fa-solid fa-trash"></i></button></td></tr>`,
        )
        .join('') || `<tr><td colspan="5" class="sub">No expenses yet.</td></tr>`;
  } catch (err) {
    $('expensesBody').innerHTML = `<tr><td colspan="5" class="sub">${esc(err.message)}</td></tr>`;
  }
}

async function loadActivity() {
  try {
    const { data } = await apiFetch('/admin/activity');
    $('activityBody').innerHTML =
      data
        .map((a) => {
          const done = a.status < 400;
          return `<tr><td>${esc(new Date(a.at).toLocaleString())}</td><td><strong>${esc(a.action)}</strong></td><td>${esc(a.actor || 'Unknown')}</td><td><span class="badge ${done ? 'b-available' : 'b-new'}">${done ? 'Done' : 'Refused'}</span></td></tr>`;
        })
        .join('') || `<tr><td colspan="4" class="sub">No activity yet.</td></tr>`;
  } catch (err) {
    $('activityBody').innerHTML = `<tr><td colspan="4" class="sub">${esc(err.message)}</td></tr>`;
  }
}

document.querySelector('[data-view="profits"]').addEventListener('click', loadExpenses);
document.querySelector('[data-view="activity"]').addEventListener('click', loadActivity);
$('expDate').value = new Date().toLocaleDateString('en-CA');

let expenseRequest = crypto.randomUUID();
$('expenseForm').addEventListener('input', () => {
  expenseRequest = crypto.randomUUID();
});
$('expenseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('expError').hidden = true;
  const button = $('expenseForm').querySelector('button');
  button.disabled = true;
  try {
    await apiFetch('/admin/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestId: expenseRequest,
        date: $('expDate').value,
        amount: Number($('expAmount').value),
        note: $('expNote').value,
      }),
    });
    expenseRequest = crypto.randomUUID();
    $('expAmount').value = '';
    $('expNote').value = '';
    await Promise.all([loadData(), loadExpenses()]);
  } catch (err) {
    $('expError').hidden = false;
    $('expError').textContent = err.message;
  } finally {
    button.disabled = false;
  }
});

$('expensesBody').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-expense]');
  if (!button || !confirm('Remove this expense from the list?')) return;
  try {
    await apiFetch(`/admin/expenses/${encodeURIComponent(button.dataset.expense)}/void`, {
      method: 'POST',
    });
    await Promise.all([loadData(), loadExpenses()]);
  } catch (err) {
    alert(err.message);
  }
});
