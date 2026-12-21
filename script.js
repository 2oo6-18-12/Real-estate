const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const navLinks = document.getElementById("navLinks");

if (mobileMenuBtn && navLinks) {
  mobileMenuBtn.addEventListener("click", function () {
    navLinks.classList.toggle("open");
  });
}

const heroBanner = document.getElementById("heroBanner");
const heroPillText = document.getElementById("heroPillText");
const heroTitle = document.getElementById("heroTitle");
const heroSubtitle = document.getElementById("heroSubtitle");
const heroCta = document.getElementById("heroCta");
const carouselDots = document.getElementById("carouselDots");

if (heroBanner && typeof HERO_SLIDES !== "undefined" && HERO_SLIDES.length > 0) {
  let currentSlide = 0;

  function renderHeroSlide(index) {
    const slide = HERO_SLIDES[index];
    heroBanner.style.backgroundImage = `linear-gradient(rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.55)), url("${slide.image}")`;
    heroPillText.textContent = slide.pill;
    heroTitle.textContent = slide.title;
    heroSubtitle.textContent = slide.subtitle;
    heroCta.href = slide.ctaHref;
    heroCta.innerHTML = `${slide.ctaText} <i class="fa-solid fa-arrow-right"></i>`;

    const allDots = carouselDots.querySelectorAll(".carousel-dot");
    allDots.forEach(function (dot, i) {
      dot.classList.toggle("active", i === index);
    });
  }

  HERO_SLIDES.forEach(function (_, index) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "carousel-dot";
    dot.setAttribute("aria-label", `Go to slide ${index + 1}`);
    dot.addEventListener("click", function () {
      currentSlide = index;
      renderHeroSlide(currentSlide);
    });
    carouselDots.appendChild(dot);
  });

  renderHeroSlide(currentSlide);

  setInterval(function () {
    currentSlide = (currentSlide + 1) % HERO_SLIDES.length;
    renderHeroSlide(currentSlide);
  }, 5000);
}

const propertyGrid = document.getElementById("propertyGrid");
const emptyMessage = document.getElementById("emptyMessage");
const resetFilterBtn = document.getElementById("resetFilterBtn");
const filterTabs = document.querySelectorAll(".filter-tab");
const searchForm = document.getElementById("searchForm");
const locationInput = document.getElementById("locationInput");
const typeSelect = document.getElementById("typeSelect");
const budgetSelect = document.getElementById("budgetSelect");

if (propertyGrid && typeof PROPERTIES !== "undefined") {
  let activeTab = "all";

  function formatPrice(property) {
    const formatted = property.price.toLocaleString() + " DZ";
    return property.listing_type === "rent" ? formatted + " / mo" : formatted;
  }

  function renderProperties(list) {
    propertyGrid.innerHTML = "";

    if (list.length === 0) {
      if (emptyMessage) emptyMessage.hidden = false;
      return;
    }

    if (emptyMessage) emptyMessage.hidden = true;

    list.forEach(function (item) {
      const badgeLabel = item.listing_type === "sale" ? "For Sale" : "For Rent";
      const badgeClass = item.listing_type === "sale" ? "badge-sale" : "badge-rent";

      const card = document.createElement("article");
      card.className = "property-card";
      card.innerHTML = `
        <div class="property-image-wrap">
          <img src="${item.images[0]}" alt="${item.title}" class="property-image" />
          <span class="badge ${badgeClass}">${badgeLabel}</span>
          <span class="category-tag">${item.property_category}</span>
        </div>
        <div class="property-content">
          <div class="property-price">${formatPrice(item)}</div>
          <h3 class="property-title">${item.title}</h3>
          <p class="location">
            <i class="fa-solid fa-location-dot"></i> ${item.location}
          </p>
          <div class="property-specs">
            <span><i class="fa-solid fa-bed"></i> ${item.bedrooms} Beds</span>
            <span><i class="fa-solid fa-bath"></i> ${item.bathrooms} Baths</span>
            <span><i class="fa-solid fa-ruler-combined"></i> ${item.area_sqm} m²</span>
          </div>
          <a href="property-details.html?id=${item.id}" class="btn btn-outline btn-full">
            View Details
          </a>
        </div>
      `;
      propertyGrid.appendChild(card);
    });
  }

  function applyFilters() {
    const query = locationInput ? locationInput.value.trim().toLowerCase() : "";
    const selectedType = typeSelect ? typeSelect.value : "all";
    const selectedBudget = budgetSelect ? budgetSelect.value : "all";

    const filtered = PROPERTIES.filter(function (item) {
      const matchesTab = activeTab === "all" || item.listing_type === activeTab;

      const matchesLocation =
        query === "" ||
        item.location.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query);

      const matchesType =
        selectedType === "all" || item.property_category === selectedType;

      let matchesBudget = true;
      if (selectedBudget === "rent-under-20000") {
        matchesBudget = item.listing_type === "rent" && item.price <= 20000;
      } else if (selectedBudget === "rent-under-30000") {
        matchesBudget = item.listing_type === "rent" && item.price <= 30000;
      } else if (selectedBudget === "sale-under-3000000") {
        matchesBudget = item.listing_type === "sale" && item.price >= 3000000;
      } else if (selectedBudget === "sale-over-9000000") {
        matchesBudget = item.listing_type === "sale" && item.price >= 9000000;
      }

      return matchesTab && matchesLocation && matchesType && matchesBudget;
    });

    renderProperties(filtered);
  }

  filterTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      filterTabs.forEach(function (t) {
        t.classList.remove("active");
      });
      tab.classList.add("active");

      const label = tab.textContent.trim().toLowerCase();
      if (label.includes("sale")) {
        activeTab = "sale";
      } else if (label.includes("rent")) {
        activeTab = "rent";
      } else {
        activeTab = "all";
      }

      applyFilters();
    });
  });

  if (searchForm) {
    searchForm.addEventListener("submit", function (event) {
      event.preventDefault();
      applyFilters();
      const listingsSection = document.getElementById("listings");
      if (listingsSection) {
        listingsSection.scrollIntoView({ behavior: "smooth" });
      }
    });
  }

  if (resetFilterBtn) {
    resetFilterBtn.addEventListener("click", function () {
      if (locationInput) locationInput.value = "";
      if (typeSelect) typeSelect.value = "all";
      if (budgetSelect) budgetSelect.value = "all";
      activeTab = "all";

      filterTabs.forEach(function (t, index) {
        t.classList.toggle("active", index === 0);
      });

      applyFilters();
    });
  }

  renderProperties(PROPERTIES);
}

const togglePasswordBtn = document.getElementById("togglePasswordBtn");
const adminPasswordInput = document.getElementById("adminPassword");

if (togglePasswordBtn && adminPasswordInput) {
  togglePasswordBtn.addEventListener("click", function () {
    const isHidden = adminPasswordInput.type === "password";
    adminPasswordInput.type = isHidden ? "text" : "password";
    togglePasswordBtn.textContent = isHidden ? "Hide" : "Show";
  });
}