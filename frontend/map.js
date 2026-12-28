const mapForm = document.getElementById("mapForm");
const mapListing = document.getElementById("mapListing");
const mapCategory = document.getElementById("mapCategory");
const mapCount = document.getElementById("mapCount");
const mapList = document.getElementById("mapList");

const propertyMap = L.map("propertyMap", { scrollWheelZoom: false }).setView([32.5, 3], 5);
const markerLayer = L.layerGroup().addTo(propertyMap);
let mapProperties = [];

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(propertyMap);

function hasPosition(item) {
  return Number.isFinite(item.latitude) && Number.isFinite(item.longitude);
}

function renderMap() {
  const list = mapProperties.filter(function (item) {
    return (
      (!mapListing.value || item.listing_type === mapListing.value) &&
      (!mapCategory.value || item.property_category === mapCategory.value)
    );
  });
  const points = [];

  markerLayer.clearLayers();
  mapList.innerHTML = list.length
    ? ""
    : '<p class="map-empty">No available properties match your choice.</p>';
  mapCount.textContent = list.length + (list.length === 1 ? " Property" : " Properties");

  list.forEach(function (item) {
    const link = "property-details.html?id=" + item.id;
    const card = document.createElement("article");
    card.className = "map-card";
    card.innerHTML = `
      <h3>${escapeHtml(item.title)}</h3>
      <p class="location"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(item.location)}</p>
      <strong>${formatDetailPrice(item)}</strong>
      <div class="map-card-links">
        <a href="${link}">View Details</a>
        ${hasPosition(item) ? '<button type="button">Show on Map</button>' : "<span>Position not set yet</span>"}
      </div>
    `;
    mapList.appendChild(card);
    if (!hasPosition(item)) return;

    const position = [item.latitude, item.longitude];
    points.push(position);
    const marker = L.circleMarker(position, {
      radius: 10,
      color: "#ffffff",
      weight: 3,
      fillColor: "#f25c19",
      fillOpacity: 1,
    }).addTo(markerLayer);
    marker.bindPopup(
      `<strong>${escapeHtml(item.title)}</strong><br />${formatDetailPrice(item)}<br /><a href="${link}">View Details</a>`
    );
    card.querySelector("button").addEventListener("click", function () {
      propertyMap.flyTo(position, 14, { duration: 0.8 });
      marker.openPopup();
    });
  });

  if (points.length > 0) propertyMap.fitBounds(points, { maxZoom: 13, padding: [40, 40] });
}

mapForm.addEventListener("change", renderMap);
mapForm.addEventListener("submit", function (event) {
  event.preventDefault();
});

fetch(API_BASE + "/properties")
  .then(function (response) {
    if (!response.ok) throw new Error("Failed to load properties");
    return response.json();
  })
  .then(function (result) {
    mapProperties = result.data;
    renderMap();
  })
  .catch(function () {
    mapCount.textContent = "Not available";
    mapList.innerHTML = '<p class="map-empty">The properties could not be loaded. Please try again later.</p>';
  });
