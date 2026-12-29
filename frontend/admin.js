const API = (globalThis.HE_API_ORIGIN || '') + '/api';
const $ = (id) => document.getElementById(id);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
const token = localStorage.getItem('adminToken');
if (!token) window.location.href = 'admin-login.html';

const state = {
  kept: [],
  properties: [],
  inquiries: [],
  daily: [],
  admins: [],
  typeFilter: 'all',
  editingId: null,
  files: [],
};
let profitChart = null;
let trafficChart = null;

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const dzd = (n) => Number(n || 0).toLocaleString() + ' DZD';
const priceLabel = (p) =>
  p.listing_type === 'rent' ? `${dzd(p.price)} / ${p.rent_period || 'monthly'}` : dzd(p.price);

async function apiFetch(path, opts = {}) {
  const headers = {
    Authorization: 'Bearer ' + localStorage.getItem('adminToken'),
    ...(opts.headers || {}),
  };
  const res = await fetch(API + path, { ...opts, headers });
  if (res.status === 401) {
    localStorage.removeItem('adminToken');
    window.location.href = 'admin-login.html';
    throw new Error('Session expired');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) throw new Error(json.message || 'Request failed');
  return json;
}

async function loadData() {
  try {
    const [propsRes, inqRes, statsRes] = await Promise.all([
      apiFetch('/properties'),
      apiFetch('/inquiries'),
      apiFetch('/admin/stats'),
    ]);

    $('offlineBanner').hidden = true;
    state.properties = Array.isArray(propsRes.data) ? propsRes.data : [];
    state.inquiries = Array.isArray(inqRes.data) ? inqRes.data : [];
    document.querySelectorAll('.view').forEach((v) => (v.hidden = false));
    const s = statsRes.data || statsRes;
    state.currentAdmin = s.currentAdmin;
    state.monthly = s.monthly;
    $('monthlyBody').replaceChildren(
      ...s.monthly.map((row) => {
        const tr = document.createElement('tr');
        for (const value of [row.month, dzd(row.commission), dzd(row.expenses), dzd(row.net)]) {
          const td = document.createElement('td');
          td.textContent = value;
          tr.append(td);
        }
        return tr;
      }),
    );
    $('monthlyEmpty').hidden = s.monthly.length > 0;
    $('expNet').textContent = dzd(s.summary.net_profit);
    state.daily = s.daily || s.analytics || [];
    state.admins = Array.isArray(s.admins) ? s.admins : [];
    renderAll(s.summary || s);
  } catch {
    $('offlineBanner').hidden = false;
    document.querySelectorAll('.view').forEach((v) => (v.hidden = true));
  }
}

function renderAll(summary = null) {
  const active = state.properties.filter((p) => (p.status || 'available') === 'available');
  const closed = state.properties.filter((p) => p.status === 'sold' || p.status === 'rented');
  const pendingOrClosed = state.properties.filter((p) => (p.status || 'available') !== 'available');
  const totalProfit =
    summary?.total_profit ?? state.daily.reduce((a, r) => a + Number(r.daily_profit || 0), 0);
  const pendingInq =
    summary?.pending_inquiries ?? state.inquiries.filter((i) => i.status === 'new').length;
  const totalValue = active
    .filter((p) => p.listing_type === 'sale')
    .reduce((a, p) => a + Number(p.price || 0), 0);

  $('ovProfit').textContent = dzd(summary.net_profit);
  $('ovActive').textContent = summary?.active_listings ?? active.length;
  $('ovClosed').textContent = summary?.closed_deals ?? closed.length;
  $('ovPending').textContent = pendingInq;

  $('invTotal').textContent = state.properties.length;
  $('invActive').textContent = active.length;
  $('invClosed').textContent = pendingOrClosed.length;
  $('invValue').textContent = dzd(totalValue);

  const visitors = state.daily.reduce((a, r) => a + Number(r.total_visitors || 0), 0);
  const views = state.daily.reduce((a, r) => a + Number(r.property_views || 0), 0);
  const inqRecv = state.daily.reduce((a, r) => a + Number(r.inquiries_received || 0), 0);
  $('anVisitors').textContent = visitors.toLocaleString();
  $('anViews').textContent = views.toLocaleString();
  $('anInquiries').textContent = inqRecv.toLocaleString();
  $('anRate').textContent = visitors ? ((inqRecv / visitors) * 100).toFixed(1) + '%' : '0%';

  const avgProfit = closed.length ? Math.round(totalProfit / closed.length) : 0;
  const pipeline = active.reduce((a, p) => a + Number(p.profit_amount || 0), 0);
  $('prTotal').textContent = dzd(totalProfit);
  $('prClosed').textContent = closed.length;
  $('prAvg').textContent = dzd(avgProfit);
  $('prPending').textContent = dzd(pipeline);

  renderHouses();
  renderInquiries();
  renderAnalyticsAndProfits(closed);
  renderAdmins();
  renderCharts();
}

function renderHouses() {
  const q = $('houseSearch').value.trim().toLowerCase();
  const stFilter = $('houseStatusFilter').value;
  const priceFilter = $('housePriceFilter').value;

  const list = state.properties.filter((p) => {
    const st = p.status || 'available';
    const price = Number(p.price || 0);
    const matchPrice =
      priceFilter === 'all' ||
      (priceFilter === 'under-50000' && price < 50000) ||
      (priceFilter === 'under-5000000' && price < 5000000) ||
      (priceFilter === 'over-5000000' && price >= 5000000);
    return (
      (state.typeFilter === 'all' || p.listing_type === state.typeFilter) &&
      (stFilter === 'all' || st === stFilter) &&
      matchPrice &&
      (!q || p.title.toLowerCase().includes(q) || p.location.toLowerCase().includes(q))
    );
  });

  $('showingCount').textContent = `SHOWING ${list.length} OF ${state.properties.length} PROPERTIES`;
  $('housesBody').innerHTML =
    list
      .map((p) => {
        const img = Array.isArray(p.images) && p.images[0] ? p.images[0] : 'Picture/logo.jpeg';
        const st = p.status || 'available';
        return `
        <tr>
          <td><img src="${esc(img)}" alt="" class="thumb" /></td>
          <td><strong>${esc(p.title)}</strong><div class="sub">${esc(p.location)}</div></td>
          <td><span class="badge b-${esc(p.listing_type)}">${p.listing_type === 'rent' ? 'For Rent' : 'For Sale'}</span><div class="sub">${esc(p.property_category)}</div></td>
          <td><strong>${esc(priceLabel(p))}</strong><div class="sub">Profit: ${esc(dzd(p.profit_amount))}</div></td>
          <td>${esc(p.bedrooms)} bd · ${esc(p.bathrooms)} ba · ${esc(p.area_sqm)} m²</td>
          <td><span class="badge b-${esc(st)}">${esc(st)}</span></td>
          <td>
            <div class="row">
              <button type="button" class="icon-btn" data-edit="${esc(p.id)}" title="Edit"><i class="fa-solid fa-pen"></i></button>
              <button type="button" class="icon-btn del" data-del="${esc(p.id)}" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
      })
      .join('') || `<tr><td colspan="7" class="sub">No properties matched your filters.</td></tr>`;
}

function renderInquiries() {
  const stFilter = $('inqStatusFilter').value;
  const list = state.inquiries.filter((i) => stFilter === 'all' || (i.status || 'new') === stFilter);
  $('inqBody').innerHTML =
    list
      .map((i) => {
        const st = i.status || 'new';
        const prop =
          i.property_title || (i.property_id ? `Property #${i.property_id}` : 'General Contact Us');
        return `
        <tr>
          <td><strong>${esc(i.client_name)}</strong><div class="sub">${esc(i.client_email)} · ${esc(i.client_phone)}</div></td>
          <td><span class="badge b-${esc(i.inquiry_type)}">${esc(i.inquiry_type)}</span></td>
          <td>${esc(prop)}</td>
          <td>${i.preferred_date ? esc(String(i.preferred_date).slice(0, 10)) : '—'}</td>
          <td class="msg-cell">${esc(i.message)}</td>
          <td>
            <select aria-label="Inquiry status" class="input w-auto" data-inq="${esc(i.id)}">
              <option value="new" ${st === 'new' ? 'selected' : ''}>New</option>
              <option value="contacted" ${st === 'contacted' ? 'selected' : ''}>Contacted</option>
              <option value="closed" ${st === 'closed' ? 'selected' : ''}>Closed</option>
            </select>
          </td>
        </tr>`;
      })
      .join('') || `<tr><td colspan="6" class="sub">No inquiries found.</td></tr>`;
}

function renderAnalyticsAndProfits(closed) {
  $('analyticsBody').innerHTML =
    state.daily
      .map(
        (r) =>
          `<tr><td>${esc(String(r.record_date).slice(0, 10))}</td><td>${esc(r.total_visitors)}</td><td>${esc(r.property_views)}</td><td>${esc(r.inquiries_received ?? 0)}</td><td><strong>${esc(dzd(r.daily_profit))}</strong></td></tr>`,
      )
      .join('') || `<tr><td colspan="5" class="sub">No analytics records yet.</td></tr>`;

  $('closedDealsBody').innerHTML =
    closed
      .map(
        (p) =>
          `<tr><td><strong>${esc(p.title)}</strong><div class="sub">${esc(p.location)}</div></td><td><span class="badge b-${esc(p.listing_type)}">${esc(p.listing_type)}</span></td><td>${esc(priceLabel(p))}</td><td><strong>${esc(dzd(p.profit_amount))}</strong></td><td><span class="badge b-${esc(p.status)}">${esc(p.status)}</span></td></tr>`,
      )
      .join('') ||
    `<tr><td colspan="5" class="sub">No sold or rented deals yet. Mark a listing as Sold or Rented to record commission.</td></tr>`;
}

function renderAdmins() {
  $('adminsBody').innerHTML =
    state.admins
      .map(
        (a) =>
          `<tr><td>#${esc(a.id)}</td><td><strong>${esc(a.full_name)}</strong></td><td>${esc(a.email)}</td><td>${esc(String(a.created_at || '').slice(0, 10))}</td><td><span class="badge b-available">Admin</span></td></tr>`,
      )
      .join('') || `<tr><td colspan="5" class="sub">No admin accounts found.</td></tr>`;
  const me = state.admins.find((a) => a.id === state.currentAdmin);
  if (me) $('adminNameChip').textContent = me.full_name;
  state.admins.forEach((admin, index) => {
    if (admin === me) return;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'link-btn';
    remove.textContent = 'Remove';
    remove.onclick = async () => {
      if (!confirm('Remove access for ' + admin.email + '?')) return;
      try {
        await apiFetch('/admin/accounts/' + admin.id, { method: 'DELETE' });
        await loadData();
      } catch (error) {
        alert(error.message);
      }
    };
    $('adminsBody').rows[index].lastElementChild.append(remove);
  });
}

new MutationObserver(() => {
  if (trafficChart || profitChart) renderCharts();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

function renderCharts() {
  if (typeof Chart === 'undefined') return;
  const palette = getComputedStyle(document.documentElement);
  Chart.defaults.color = palette.getPropertyValue('--muted').trim();
  Chart.defaults.borderColor = palette.getPropertyValue('--border').trim();
  const labels = state.daily.map((r) => String(r.record_date || '').slice(5, 10));
  if (trafficChart) trafficChart.destroy();
  if (profitChart) profitChart.destroy();

  trafficChart = new Chart($('trafficChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Visitors',
          data: state.daily.map((r) => Number(r.total_visitors || 0)),
          backgroundColor: '#ffffff',
          borderColor: '#f25c19',
          borderWidth: 2,
          borderSkipped: false,
          borderRadius: 6,
        },
        {
          label: 'Property Views',
          data: state.daily.map((r) => Number(r.property_views || 0)),
          backgroundColor: '#f25c19',
          borderRadius: 6,
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });

  profitChart = new Chart($('profitChart'), {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Profit (DZD)',
          data: state.daily.map((r) => Number(r.daily_profit || 0)),
          borderColor: '#f25c19',
          backgroundColor: 'rgba(242,92,25,0.14)',
          fill: true,
          tension: 0.35,
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  });
}

function setListingType(val) {
  $('pListingType').value = val;
  document
    .querySelectorAll('.seg-btn')
    .forEach((b) => b.classList.toggle('active', b.dataset.lt === val));
  const isRent = val === 'rent';
  $('rentPeriodWrap').hidden = !isRent;
  $('rentPeriodWrap').style.display = isRent ? '' : 'none';
  $('pRentPeriod').required = isRent;
  if (!isRent) $('pRentPeriod').value = '';
  else if (!$('pRentPeriod').value) $('pRentPeriod').value = 'monthly';
}

let priorFocus;
function closeEditor() {
  $('houseModal').hidden = true;
  document.querySelector('.main').inert = false;
  $('sidebar').inert = false;
  priorFocus?.focus();
}
$('dropZone').onkeydown = (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    $('pImages').click();
  }
};
function openModal(prop = null) {
  priorFocus = document.activeElement;
  $('houseForm').reset();
  document.querySelector('.main').inert = true;
  $('sidebar').inert = true;
  $('modalErr').hidden = true;

  state.files = [];
  state.kept = [...(prop?.images || [])];
  state.revision = prop?.revision;
  renderPhotos();
  state.editingId = prop ? prop.id : null;
  $('modalTitle').textContent = prop ? 'Edit Property' : 'Add a Property';
  $('saveBtn').textContent = prop ? 'Save Changes' : 'Publish';

  if (prop) {
    $('pTitle').value = prop.title || '';
    $('pLocation').value = prop.location || '';
    $('pCategory').value = prop.property_category || 'villa';
    $('pStatus').value = prop.status || 'available';
    $('pPrice').value = prop.price ?? 0;
    $('pProfit').value = prop.profit_amount ?? 0;
    $('pBeds').value = prop.bedrooms ?? 0;
    $('pBaths').value = prop.bathrooms ?? 0;
    $('pArea').value = prop.area_sqm ?? 1;
    $('pFeatures').value = Array.isArray(prop.features) ? prop.features.join(', ') : '';
    $('pDesc').value = prop.description || '';
    $('pRentPeriod').value = prop.rent_period || '';
    setListingType(prop.listing_type || 'sale');
  } else {
    setListingType('sale');
  }
  $('houseModal').hidden = false;
  showPicker(prop);
  $('pTitle').focus();
}

function addFiles(fileList) {
  const incoming = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
  state.files = state.files.concat(incoming);
  $('pImages').value = '';
  renderPhotos();
}
function renderPhotos() {
  const box = $('imgPreview');
  for (const image of box.querySelectorAll('img[src^="blob:"]')) URL.revokeObjectURL(image.src);
  box.replaceChildren();
  for (const list of [state.kept, state.files]) {
    list.forEach((file, index) => {
      const group = document.createElement('div');
      const img = document.createElement('img');
      img.src = typeof file === 'string' ? file : URL.createObjectURL(file);
      img.alt = 'Property photo ' + (index + 1);
      group.append(img);
      const control = (text, fn) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.className = 'link-btn';
        button.onclick = () => {
          fn();
          renderPhotos();
        };
        group.append(button);
      };
      if (index)
        control('Move left', () => {
          [list[index - 1], list[index]] = [list[index], list[index - 1]];
        });
      control('Remove', () => list.splice(index, 1));
      box.append(group);
    });
  }
}
$('houseForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('modalErr').hidden = true;
  const lt = $('pListingType').value;
  const rentPeriod = lt === 'rent' ? $('pRentPeriod').value : null;
  const features = $('pFeatures')
    .value.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (lt === 'rent' && !rentPeriod) {
    $('modalErr').hidden = false;
    $('modalErr').textContent = 'Rent period is required for rental listings.';
    return;
  }

  const record = {
    title: $('pTitle').value.trim(),
    location: $('pLocation').value.trim(),
    listing_type: lt,
    rent_period: rentPeriod,
    property_category: $('pCategory').value,
    status: $('pStatus').value,
    price: Number($('pPrice').value),
    profit_amount: Number($('pProfit').value || 0),
    bedrooms: parseInt($('pBeds').value || '0', 10),
    bathrooms: parseInt($('pBaths').value || '0', 10),
    area_sqm: Number($('pArea').value),
    description: $('pDesc').value.trim(),
    features,
    latitude: $('pLatitude').value === '' ? null : Number($('pLatitude').value),
    longitude: $('pLongitude').value === '' ? null : Number($('pLongitude').value),
  };

  if (state.editingId) {
    record.keepImages = JSON.stringify(state.kept);
    record.revision = state.revision;
  }
  if (state.kept.length + state.files.length > 12) {
    $('modalErr').textContent = 'Keep up to 12 photos.';
    $('modalErr').hidden = false;
    return;
  }
  $('saveBtn').disabled = true;
  try {
    const isEdit = Boolean(state.editingId);
    const url = isEdit ? `/properties/${encodeURIComponent(state.editingId)}` : '/properties';
    const method = isEdit ? 'PUT' : 'POST';

    if (!isEdit || state.files.length > 0) {
      const fd = new FormData();
      Object.entries(record).forEach(([k, v]) => {
        if (k === 'features') features.forEach((f) => fd.append('features', f));
        else if (v !== null) fd.append(k, String(v));
      });
      state.files.forEach((f) => fd.append('images', f));
      await apiFetch(url, { method, body: fd });
    } else {
      await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });
    }
    closeEditor();
    await loadData();
  } catch (err) {
    $('modalErr').hidden = false;
    $('modalErr').textContent = err.message;
  } finally {
    $('saveBtn').disabled = false;
  }
});

document.querySelectorAll('.nav-btn[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const v = btn.dataset.view;
    document
      .querySelectorAll('.nav-btn[data-view]')
      .forEach((b) => b.classList.toggle('active', b === btn));
    document
      .querySelectorAll('.view')
      .forEach((s) => s.classList.toggle('active', s.id === 'view-' + v));
    $('sidebar').classList.remove('open');
    if (v === 'analytics' || v === 'profits') requestAnimationFrame(renderCharts);
  });
});

document
  .querySelectorAll('.open-add-btn')
  .forEach((b) => b.addEventListener('click', () => openModal(null)));
document
  .querySelectorAll('.seg-btn')
  .forEach((b) => b.addEventListener('click', () => setListingType(b.dataset.lt)));
document.querySelectorAll('.pill-tab').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.pill-tab').forEach((t) => t.classList.toggle('active', t === b));
    state.typeFilter = b.dataset.type;
    renderHouses();
  });
});

$('menuBtn').addEventListener('click', () => $('sidebar').classList.toggle('open'));
$('logoutBtn').addEventListener('click', async () => {
  try {
    await apiFetch('/admin/logout', { method: 'POST' });
    localStorage.removeItem('adminToken');
    location.replace('admin-login.html');
  } catch (error) {
    alert(error.message);
  }
});
$('closeModalBtn').addEventListener('click', () => closeEditor());
$('cancelModalBtn').addEventListener('click', () => closeEditor());
$('houseModal').addEventListener('click', (e) => {
  if (e.target === $('houseModal')) closeEditor();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('houseModal').hidden) closeEditor();
});
$('dropZone').addEventListener('click', () => $('pImages').click());
$('dropZone').addEventListener('dragover', (e) => {
  e.preventDefault();
  $('dropZone').classList.add('over');
});
$('dropZone').addEventListener('dragleave', () => $('dropZone').classList.remove('over'));
$('dropZone').addEventListener('drop', (e) => {
  e.preventDefault();
  $('dropZone').classList.remove('over');
  addFiles(e.dataTransfer.files);
});
$('pImages').addEventListener('change', () => addFiles($('pImages').files));
['houseSearch', 'houseStatusFilter', 'housePriceFilter'].forEach((id) => {
  $(id).addEventListener('input', renderHouses);
  $(id).addEventListener('change', renderHouses);
});
$('inqStatusFilter').addEventListener('change', renderInquiries);

$('exportCsvBtn').addEventListener('click', () => {
  const header = 'ID,Title,Location,ListingType,Category,Price,Profit,Bedrooms,Bathrooms,AreaSqm,Status';
  const rows = state.properties.map((p) =>
    [
      p.id,
      p.title,
      p.location,
      p.listing_type,
      p.property_category,
      p.price,
      p.profit_amount || 0,
      p.bedrooms,
      p.bathrooms,
      p.area_sqm,
      p.status || 'available',
    ]
      .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
      .join(','),
  );
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: 'horizon-properties.csv',
  });
  a.click();
});

$('housesBody').addEventListener('click', async (e) => {
  const edit = e.target.closest('[data-edit]');
  const del = e.target.closest('[data-del]');
  if (edit) {
    const p = state.properties.find((x) => Number(x.id) === Number(edit.dataset.edit));
    if (p) openModal(p);
  } else if (
    del &&
    confirm('Delete this property? Listings with inquiries or closed deals are protected.')
  ) {
    const id = del.dataset.del;
    try {
      await apiFetch('/properties/' + id, { method: 'DELETE' });
      await loadData();
    } catch (error) {
      alert(error.message);
    }
  }
});
$('inqBody').addEventListener('change', async (event) => {
  const select = event.target.closest('[data-inq]');
  if (!select) return;
  try {
    await apiFetch('/inquiries/' + select.dataset.inq, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: select.value }),
    });
  } catch (error) {
    alert(error.message);
  }
  await loadData();
});
$('accountForm').onsubmit = async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await apiFetch('/admin/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    form.reset();
    $('accountFeedback').textContent = 'Administrator added.';
    await loadData();
  } catch (error) {
    $('accountFeedback').textContent = error.message;
  }
};
if (token) loadData();
