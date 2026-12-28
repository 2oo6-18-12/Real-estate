const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const navLinks = document.getElementById('navLinks');

if (mobileMenuBtn && navLinks) {
  function closeMenu() {
    navLinks.classList.remove('open');
    mobileMenuBtn.setAttribute('aria-expanded','false');
  }
  mobileMenuBtn.addEventListener('click', () => {
    mobileMenuBtn.setAttribute('aria-expanded',String(navLinks.classList.toggle('open')));
  });
  document.addEventListener('click', e => {
    if (!mobileMenuBtn.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navLinks.classList.contains('open')) {
      closeMenu();
      mobileMenuBtn.focus();
    }
  });
  window.addEventListener('pageshow',closeMenu);
  matchMedia('(max-width:1200px)').addEventListener('change',closeMenu);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function coverImageHtml(src, title) {
  if (!src) return `<div class="no-photo"><i class="fa-solid fa-house"></i></div>`;
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(title)}" class="property-image" />`;
}

const heroBanner = document.getElementById('heroBanner');
const heroOverlay = document.querySelector('.hero-overlay');
const heroTitle = document.getElementById('heroTitle');
const heroSubtitle = document.getElementById('heroSubtitle');
const heroCta = document.getElementById('heroCta');
const carouselDots = document.getElementById('carouselDots');

if (heroBanner && typeof HERO_SLIDES !== 'undefined' && HERO_SLIDES.length > 0) {
  let currentSlide = 0;

  function renderHeroSlide(index) {
    const slide = HERO_SLIDES[index];
    heroBanner.style.backgroundImage = `linear-gradient(rgba(15, 23, 42, 0.55), rgba(15, 23, 42, 0.55)), url("${slide.image}")`;
    heroTitle.textContent = slide.title;
    heroSubtitle.textContent = slide.subtitle;
    heroCta.href = slide.ctaHref;
    heroCta.innerHTML = `${slide.ctaText} <i class="fa-solid fa-arrow-right"></i>`;

    const allDots = carouselDots.querySelectorAll('.carousel-dot');
    allDots.forEach(function (dot, i) {
      dot.classList.toggle('active', i === index);
    });
  }

  function changeHeroSlide(index) {
    heroOverlay.classList.add('is-changing');
    setTimeout(function () {
      renderHeroSlide(index);
      heroOverlay.classList.remove('is-changing');
    }, 280);
  }

  HERO_SLIDES.forEach(function (slide) {
    new Image().src = slide.image;
  });

  HERO_SLIDES.forEach(function (_, index) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'carousel-dot';
    dot.setAttribute('aria-label', `Go to slide ${index + 1}`);
    dot.addEventListener('click', function () {
      currentSlide = index;
      changeHeroSlide(currentSlide);
    });
    carouselDots.appendChild(dot);
  });

  renderHeroSlide(currentSlide);

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    setInterval(function () {
      currentSlide = (currentSlide + 1) % HERO_SLIDES.length;
      changeHeroSlide(currentSlide);
    }, 5000);
}

const propertyGrid = document.getElementById('propertyGrid');
const emptyMessage = document.getElementById('emptyMessage');
const resetFilterBtn = document.getElementById('resetFilterBtn');
const resultsCount = document.getElementById('resultsCount');
const filterTabs = document.querySelectorAll('.filter-tab');
const searchForm = document.getElementById('searchForm');
const locationInput = document.getElementById('locationInput');
const typeSelect = document.getElementById('typeSelect');
const budgetSelect = document.getElementById('budgetSelect');
const sortSelect = document.getElementById('sortSelect');

if (propertyGrid) {
  const currentPage = window.location.pathname.split('/').filter(Boolean).pop()?.toLowerCase().replace(/\.html$/, '') || 'index';
  const defaultType =
    currentPage === 'for-sale' ? 'sale' : currentPage === 'for-rent' ? 'rent' : 'all';
  let activeTab = defaultType;

  function formatPrice(property) {
    const formatted = Number(property.price).toLocaleString() + ' DZD';
    if (property.listing_type !== 'rent') return formatted;
    if (property.rent_period === 'daily') return formatted + ' / day';
    if (property.rent_period === 'yearly') return formatted + ' / yr';
    return formatted + ' / mo';
  }

  const pager = document.createElement('div');
  pager.className = 'catalog-pages';
  propertyGrid.after(pager);
  function renderProperties(list, page = 1) {
    pager.replaceChildren();
    const pages = Math.ceil(list.length / 9);
    if (pages > 1) {
      for (const [label, next] of [
        ['Previous', page - 1],
        ['Next', page + 1],
      ]) {
        const button = document.createElement('button');
        button.className = 'btn btn-outline';
        button.textContent = label;
        button.disabled = next < 1 || next > pages;
        button.onclick = () => {
          renderProperties(list, next);
          propertyGrid.scrollIntoView();
        };
        pager.append(button);
        if (label === 'Previous') pager.append(document.createTextNode(page + ' / ' + pages));
      }
    }
    propertyGrid.setAttribute('aria-busy','false');
    propertyGrid.innerHTML = '';

    if (resultsCount) {
      resultsCount.textContent = list.length + (list.length === 1 ? ' Property' : ' Properties');
    }

    if (list.length === 0) {
      if (emptyMessage) emptyMessage.hidden = false;
      return;
    }

    if (emptyMessage) emptyMessage.hidden = true;

    list.slice((page - 1) * 9, page * 9).forEach(function (item) {
      const badgeLabel = item.listing_type === 'sale' ? 'For Sale' : 'For Rent';
      const badgeClass = item.listing_type === 'sale' ? 'badge-sale' : 'badge-rent';
      const coverImage = Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : '';

      const card = document.createElement('article');
      card.className = 'property-card';
      card.innerHTML = `
        <div class="property-image-wrap">
          ${coverImageHtml(coverImage, item.title)}
          <span class="badge ${badgeClass}">${badgeLabel}</span>
          <span class="category-tag">${escapeHtml(item.property_category)}</span>
        </div>
        <div class="property-content">
          <div class="property-price">${formatPrice(item)}</div>
          <h3 class="property-title">${escapeHtml(item.title)}</h3>
          <p class="location">
            <i class="fa-solid fa-location-dot"></i> ${escapeHtml(item.location)}
          </p>
          <div class="property-specs">
            <span><i class="fa-solid fa-bed" style="color: orangered;"></i> ${item.bedrooms} Beds</span>
            <span><i class="fa-solid fa-bath" style="color: orangered;"></i> ${item.bathrooms} Baths</span>
            <span><i class="fa-solid fa-ruler-combined" style="color: orangered;"></i> ${item.area_sqm} m²</span>
          </div>
          <a href="property-details.html?id=${item.id}" class="btn btn-outline btn-full">
            View Details
          </a>
        </div>
      `;
      propertyGrid.appendChild(card);
    });
  }

  let latestCatalogRequest = 0;

  async function applyFilters() {
    const requestId = ++latestCatalogRequest;
    const query = locationInput ? locationInput.value.trim() : '';
    const selectedType = typeSelect ? typeSelect.value : 'all';
    const selectedBudget = budgetSelect ? budgetSelect.value : 'all';
    const selectedSort = sortSelect ? sortSelect.value : 'default';

    let budgetType = null;
    let minPrice = null;
    let maxPrice = null;

    if (selectedBudget === 'rent-under-80000') {
      budgetType = 'rent';
      maxPrice = 80000;
    } else if (selectedBudget === 'rent-under-150000') {
      budgetType = 'rent';
      maxPrice = 150000;
    } else if (selectedBudget === 'sale-over-15000000') {
      budgetType = 'sale';
      minPrice = 15000000;
    } else if (selectedBudget === 'sale-over-30000000') {
      budgetType = 'sale';
      minPrice = 30000000;
    }

    if (activeTab !== 'all' && budgetType && activeTab !== budgetType) {
      renderProperties([]);
      return;
    }

    const effectiveType = activeTab !== 'all' ? activeTab : budgetType;
    const params = new URLSearchParams();
    if (effectiveType) params.set('type', effectiveType);
    if (selectedType !== 'all') params.set('category', selectedType);
    if (minPrice !== null) params.set('minPrice', String(minPrice));
    if (maxPrice !== null) params.set('maxPrice', String(maxPrice));
    if (query !== '') params.set('location', query);

    if (resultsCount) {
      resultsCount.textContent = 'Loading...';
    }

    let filtered;

    try {
      const qs = params.toString();
      const url = (globalThis.HE_API_ORIGIN || '') + '/api/properties' + (qs ? '?' + qs : '');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to load properties');
      const result = await response.json();
      if (!result.success || !Array.isArray(result.data)) {
        throw new Error('Unexpected response format');
      }
      filtered = result.data.slice();
    } catch (error) {
      if (requestId !== latestCatalogRequest) return;
      propertyGrid.setAttribute('aria-busy','false');
      propertyGrid.textContent = 'Listings could not be loaded. Please try again.';
      if (resultsCount) resultsCount.textContent = 'Unavailable';
      if (emptyMessage) emptyMessage.hidden = true;
      pager.replaceChildren();
      return;
    }

    if (requestId !== latestCatalogRequest) return;

    if (budgetType === 'rent') {
      filtered = filtered.filter(function (item) {
        return !item.rent_period || item.rent_period === 'monthly';
      });
    }

    if (selectedSort === 'price-asc') {
      filtered.sort(function (a, b) {
        return Number(a.price) - Number(b.price);
      });
    } else if (selectedSort === 'price-desc') {
      filtered.sort(function (a, b) {
        return Number(b.price) - Number(a.price);
      });
    }

    renderProperties(filtered);
  }

  filterTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      filterTabs.forEach(function (t) {
        t.classList.remove('active');
      });
      tab.classList.add('active');

      const label = ['all', 'sale', 'rent'][Array.from(filterTabs).indexOf(tab)] || 'all';
      if (label.includes('sale')) {
        activeTab = 'sale';
      } else if (label.includes('rent')) {
        activeTab = 'rent';
      } else {
        activeTab = 'all';
      }

      applyFilters();
    });
  });

  if (sortSelect) {
    sortSelect.addEventListener('change', function () {
      applyFilters();
    });
  }

  if (searchForm) {
    searchForm.addEventListener('submit', function (event) {
      event.preventDefault();
      applyFilters();
      const listingsSection = document.getElementById('listings');
      if (listingsSection) {
        listingsSection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  if (resetFilterBtn) {
    resetFilterBtn.addEventListener('click', function () {
      if (locationInput) locationInput.value = '';
      if (typeSelect) typeSelect.value = 'all';
      if (budgetSelect) budgetSelect.value = 'all';
      if (sortSelect) sortSelect.value = 'default';
      activeTab = defaultType;

      filterTabs.forEach(function (t, index) {
        t.classList.toggle('active', index === 0);
      });

      applyFilters();
    });
  }

  applyFilters();
}

const togglePasswordBtn = document.getElementById('togglePasswordBtn');
const adminPasswordInput = document.getElementById('adminPassword');

if (togglePasswordBtn && adminPasswordInput) {
  togglePasswordBtn.addEventListener('click', function () {
    const isHidden = adminPasswordInput.type === 'password';
    adminPasswordInput.type = isHidden ? 'text' : 'password';
    togglePasswordBtn.textContent = isHidden ? 'Hide' : 'Show';
  });
}

const API_BASE = (globalThis.HE_API_ORIGIN || '') + '/api';

function formatDetailPrice(property) {
  const formatted = Number(property.price).toLocaleString() + ' DZD';
  if (property.listing_type !== 'rent') return formatted;
  if (property.rent_period === 'daily') return formatted + ' / day';
  if (property.rent_period === 'yearly') return formatted + ' / yr';
  return formatted + ' / mo';
}

function createSimilarCard(item) {
  const badgeLabel = item.listing_type === 'sale' ? 'For Sale' : 'For Rent';
  const badgeClass = item.listing_type === 'sale' ? 'badge-sale' : 'badge-rent';
  const coverImage = Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : '';

  const card = document.createElement('article');
  card.className = 'property-card';
  card.innerHTML = `
    <div class="property-image-wrap">
      ${coverImageHtml(coverImage, item.title)}
      <span class="badge ${badgeClass}">${badgeLabel}</span>
      <span class="category-tag">${escapeHtml(item.property_category)}</span>
    </div>
    <div class="property-content">
      <div class="property-price">${formatDetailPrice(item)}</div>
      <h3 class="property-title">${escapeHtml(item.title)}</h3>
      <p class="location">
        <i class="fa-solid fa-location-dot"></i> ${escapeHtml(item.location)}
      </p>
      <div class="property-specs">
        <span><i class="fa-solid fa-bed" style="color: orangered;"></i> ${item.bedrooms} Beds</span>
        <span><i class="fa-solid fa-bath" style="color: orangered;"></i> ${item.bathrooms} Baths</span>
        <span><i class="fa-solid fa-ruler-combined" style="color: orangered;"></i> ${item.area_sqm} m²</span>
      </div>
      <a href="property-details.html?id=${item.id}" class="btn btn-outline btn-full">
        View Details
      </a>
    </div>
  `;
  return card;
}

const propertyDetailsRoot = document.getElementById('propertyDetailsRoot');

if (propertyDetailsRoot) {
  (async function () {
    const params = new URLSearchParams(window.location.search);
    const propertyId = Number(params.get('id'));
    if (!Number.isInteger(propertyId) || propertyId < 1) {
      propertyDetailsRoot.textContent = 'Choose a property from the catalog.';
      return;
    }
    let property = null;

    try {
      const response = await fetch(API_BASE + '/properties/' + encodeURIComponent(propertyId));
      if (!response.ok) throw new Error('Failed to load property');
      const result = await response.json();
      if (!result.success || !result.data) {
        throw new Error('Property not found');
      }
      property = result.data;
    } catch (error) {
      propertyDetailsRoot.textContent = 'This listing is unavailable.';
      return;
    }

    if (!property) return;

    const detailMainImg = document.getElementById('detailMainImg');
    const detailThumbs = document.getElementById('detailThumbs');
    const detailStatusBadge = document.getElementById('detailStatusBadge');
    const detailTag = document.getElementById('detailTag');
    const detailTitle = document.getElementById('detailTitle');
    const detailLocation = document.getElementById('detailLocation');
    const detailPrice = document.getElementById('detailPrice');
    const detailBeds = document.getElementById('detailBeds');
    const detailBaths = document.getElementById('detailBaths');
    const detailArea = document.getElementById('detailArea');
    const detailStatus = document.getElementById('detailStatus');
    const detailDescription = document.getElementById('detailDescription');
    const detailAmenities = document.getElementById('detailAmenities');
    const advisoryPhoneText = document.getElementById('advisoryPhoneText');
    const advisoryEmailText = document.getElementById('advisoryEmailText');
    const similarPropertiesGrid = document.getElementById('similarPropertiesGrid');
    const viewingForm = document.getElementById('viewingForm');
    const viewingFeedback = document.getElementById('viewingFeedback');

    const images = Array.isArray(property.images) ? property.images : [];
    if (detailMainImg && images.length > 0) {
      detailMainImg.src = images[0];
      detailMainImg.alt = property.title;
    } else if (detailMainImg) {
      detailMainImg.outerHTML = `<div class="details-main-img no-photo"><i class="fa-solid fa-house"></i></div>`;
    }

    if (detailThumbs) {
      detailThumbs.innerHTML = '';
      images.forEach(function (imgSrc, index) {
        const thumb = document.createElement('img');
        thumb.tabIndex = 0;
        thumb.setAttribute('role', 'button');
        thumb.onkeydown = (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            thumb.click();
          }
        };
        thumb.src = imgSrc;
        thumb.alt = property.title + ' view ' + (index + 1);
        thumb.className = 'details-thumb' + (index === 0 ? ' active' : '');
        thumb.addEventListener('click', function () {
          if (detailMainImg) detailMainImg.src = imgSrc;
          detailThumbs.querySelectorAll('.details-thumb').forEach(function (t) {
            t.classList.remove('active');
          });
          thumb.classList.add('active');
        });
        detailThumbs.appendChild(thumb);
      });
    }

    const isRent = property.listing_type === 'rent';
    if (detailStatusBadge) {
      detailStatusBadge.textContent = isRent ? 'For Rent' : 'For Sale';
      detailStatusBadge.className = 'badge details-badge ' + (isRent ? 'badge-rent' : 'badge-sale');
    }
    if (detailTag) detailTag.textContent = property.property_category;
    if (detailTitle) detailTitle.textContent = property.title;
    if (detailLocation) {
      detailLocation.innerHTML = `<i class="fa-solid fa-location-dot"></i> ${escapeHtml(property.location)}`;
    }
    if (detailPrice) detailPrice.textContent = formatDetailPrice(property);
    if (detailBeds) detailBeds.textContent = property.bedrooms;
    if (detailBaths) detailBaths.textContent = property.bathrooms;
    if (detailArea) detailArea.textContent = property.area_sqm + ' m²';
    if (detailStatus) {
      detailStatus.textContent = property.status || 'available';
    }
    if (detailDescription) detailDescription.textContent = property.description;

    if (detailAmenities) {
      detailAmenities.innerHTML = '';
      const features = Array.isArray(property.features) ? property.features : [];
      features.forEach(function (feat) {
        const li = document.createElement('li');
        li.textContent = feat;
        detailAmenities.appendChild(li);
      });
    }

    if (advisoryPhoneText) {
      advisoryPhoneText.innerHTML = `<i class="fa-solid fa-phone"></i> +213 000 00 00 00`;
    }
    if (advisoryEmailText) {
      advisoryEmailText.innerHTML = `<i class="fa-solid fa-envelope"></i> contact@horizonestate.example`;
    }

    if (similarPropertiesGrid) {
      let allProps;
      try {
        const listRes = await fetch(API_BASE + '/properties');
        if (!listRes.ok) throw new Error('Failed to load similar properties');
        const listResult = await listRes.json();
        if (!listResult.success || !Array.isArray(listResult.data)) {
          throw new Error('Unexpected response format');
        }
        allProps = listResult.data;
      } catch (error) {
        allProps = [];
      }

      const similar = allProps
        .filter(function (p) {
          return Number(p.id) !== Number(property.id) && (!p.status || p.status === 'available');
        })
        .sort(function (a, b) {
          const aMatch = a.property_category === property.property_category ? 1 : 0;
          const bMatch = b.property_category === property.property_category ? 1 : 0;
          return bMatch - aMatch;
        })
        .slice(0, 3);

      similarPropertiesGrid.innerHTML = '';
      similar.forEach(function (item) {
        similarPropertiesGrid.appendChild(createSimilarCard(item));
      });
    }

    if (viewingForm && viewingFeedback) {
      viewingForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        const visitorName = document.getElementById('visitorName').value.trim();
        const visitorEmail = document.getElementById('visitorEmail').value.trim();
        const visitorPhoneEl = document.getElementById('visitorPhone');
        const visitorPhone = visitorPhoneEl ? visitorPhoneEl.value.trim() : '';
        const visitorDate = document.getElementById('visitorDate').value;
        const visitorNotes = document.getElementById('visitorNotes').value.trim();

        const payload = {
          property_id: Number(property.id),
          client_name: visitorName,
          client_email: visitorEmail,
          client_phone: visitorPhone,
          inquiry_type: 'visit',
          preferred_date: visitorDate || null,
          message: visitorNotes || 'Visit request for ' + property.title,
        };

        const submitBtn = viewingForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const response = await fetch(API_BASE + '/inquiries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.success) {
            throw new Error(result.message || 'Could not send your request.');
          }
          viewingFeedback.hidden = false;
          viewingFeedback.className = 'form-feedback success';
          viewingFeedback.textContent =
            'We received your request. We will call you to confirm the visit.';
          viewingForm.reset();
        } catch (error) {
          viewingFeedback.hidden = false;
          viewingFeedback.className = 'form-feedback error';
          viewingFeedback.textContent =
            error.message || 'Could not reach the server. Please try again later.';
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  })();
}

const contactForm = document.getElementById('contactForm');
const contactFeedback = document.getElementById('contactFeedback');

if (contactForm && contactFeedback) {
  contactForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    const clientName = document.getElementById('contactName').value.trim();
    const clientEmail = document.getElementById('contactEmail').value.trim();
    const phoneEl = document.getElementById('contactPhone');
    const clientPhone = phoneEl ? phoneEl.value.trim() : '';
    const topicEl = document.getElementById('contactTopic');
    const topicLabel = topicEl ? topicEl.options[topicEl.selectedIndex].text : '';
    const rawMessage = document.getElementById('contactMessage').value.trim();

    const payload = {
      client_name: clientName,
      client_email: clientEmail,
      client_phone: clientPhone,
      inquiry_type: 'general',
      message: topicLabel ? '[' + topicLabel + '] ' + rawMessage : rawMessage,
    };

    const submitBtn = contactForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const response = await fetch(API_BASE + '/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Could not send your message.');
      }
      contactFeedback.hidden = false;
      contactFeedback.className = 'form-feedback success';
      contactFeedback.textContent = 'Thank you, we received your message.';
      contactForm.reset();
    } catch (error) {
      contactFeedback.hidden = false;
      contactFeedback.className = 'form-feedback error';
      contactFeedback.textContent =
        error.message || 'Could not reach the server. Please try again later.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

const adminLoginForm = document.getElementById('adminLoginForm');
const loginFeedback = document.getElementById('loginFeedback');

if (adminLoginForm && loginFeedback) {
  adminLoginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    const email = document.getElementById('adminEmail').value.trim();
    const passwordEl = document.getElementById('adminPassword');
    const password = passwordEl ? passwordEl.value : '';

    const submitBtn = adminLoginForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const response = await fetch(API_BASE + '/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Invalid email or password.');
      }

      const token = result.token || (result.data && result.data.token) || '';
      if (!token) {
        throw new Error('Login response did not include an authentication token.');
      }
      localStorage.setItem('adminToken', token);

      loginFeedback.hidden = false;
      loginFeedback.className = 'form-feedback success';
      loginFeedback.textContent = 'Login successful. Redirecting to dashboard...';
      window.location.href = 'admin-dashboard.html';
    } catch (error) {
      loginFeedback.hidden = false;
      loginFeedback.className = 'form-feedback error';
      loginFeedback.textContent = error.message || 'Could not reach the authentication server.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

const statAvailable = document.getElementById('statAvailable');

if (statAvailable) {
  fetch(API_BASE + '/properties')
    .then(function (response) {
      return response.json();
    })
    .then(function (result) {
      if (!Array.isArray(result.data)) return;
      const list = result.data;
      const countType = function (type) {
        return list.filter(function (item) {
          return item.listing_type === type;
        }).length;
      };
      const places = new Set(
        list.map(function (item) {
          return item.location.trim().toLowerCase();
        }),
      );
      statAvailable.textContent = list.length;
      document.getElementById('statSale').textContent = countType('sale');
      document.getElementById('statRent').textContent = countType('rent');
      document.getElementById('statLocations').textContent = places.size;
    })
    .catch(function () {});
}

async function countVisit() {
  const today = new Date().toLocaleDateString('en-CA');
  try {
    if (localStorage.getItem('lastVisit') === today) return;
    const response = await fetch(API_BASE + '/analytics/visit', { method: 'POST' });
    if (response.ok) localStorage.setItem('lastVisit', today);
  } catch (error) {
    return;
  }
}

if (!adminLoginForm) countVisit();
