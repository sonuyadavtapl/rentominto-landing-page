/**
 * RENTOMINTO — Google Ads High-Converting Landing Page Engine
 * -----------------------------------------------------------
 * Update ONLY the RENTOMINTO_CONFIG object below to connect:
 *  - Your real WhatsApp & phone numbers
 *  - Your live product API / JSON feed URL (syncs every product automatically!)
 *  - Your CRM / Google Sheet / Zapier webhook URL for form submissions
 */
window.RENTOMINTO_CONFIG = {
  brandName: 'RentoMinto',
  whatsappNumber: '919372942347', // Live RentoMinto WhatsApp number
  phoneDisplay: '+91 93729 42347',
  phoneHref: '+919372942347',
  email: 'support@rentominto.com',

  // Paste your live rentominto.com REST/JSON feed URL here (CORS-enabled).
  // When empty or unreachable, falls back automatically to ./data/products.json.
  productsApiUrl: '',
  fallbackCatalogUrl: 'data/products.json',
  cacheTtlMinutes: 30,

  // Option 2: Paste your deployed Google Apps Script Web App URL (/exec) below
  // to auto-save EVERY lead into Google Sheets (see google-apps-script.js).
  leadWebhookUrl: '',

  // Option 1: Automatically open pre-filled WhatsApp chat when the form is submitted.
  autoOpenWhatsAppOnSubmit: true,

  // Cards shown initially before clicking "Load More" (shows all 17 RentoMinto models).
  initialBatchSize: 17,
  batchIncrement: 6
};

(function () {
  const cfg = window.RENTOMINTO_CONFIG;
  const params = new URLSearchParams(window.location.search);

  const attribution = {
    gclid: params.get('gclid') || '',
    utm_source: params.get('utm_source') || 'google_ads',
    utm_medium: params.get('utm_medium') || 'cpc',
    utm_campaign: params.get('utm_campaign') || '',
    utm_adgroup: params.get('utm_adgroup') || '',
    utm_term: params.get('utm_term') || '',
    landing_url: window.location.href
  };

  let allProducts = [];
  let filteredProducts = [];
  let activeCategory = 'All';
  let visibleCount = cfg.initialBatchSize;

  const WA_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">' +
    '<path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm5.82 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.12.11-1.81-.11-.42-.13-.95-.31-1.64-.61-2.88-1.24-4.76-4.14-4.9-4.33-.14-.19-1.17-1.56-1.17-2.97s.74-2.1 1.01-2.39c.26-.29.57-.36.76-.36h.55c.18 0 .41-.07.64.49.24.57.81 1.98.88 2.12.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.41.29.14.46.12.62-.07.17-.19.72-.84.91-1.12.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.21.55.33.07.12.07.69-.17 1.37z"/>' +
    '</svg>';

  function trackEvent(eventName, data) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(Object.assign({ event: eventName }, attribution, data || {}));
  }

  function buildWhatsAppUrl(message) {
    return (
      'https://wa.me/' +
      encodeURIComponent(cfg.whatsappNumber) +
      '?text=' +
      encodeURIComponent(message)
    );
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function applyGlobalContactLinks() {
    document.querySelectorAll('[data-js="phone-display"]').forEach(function (el) {
      el.textContent = cfg.phoneDisplay;
    });
    document.querySelectorAll('[data-js="call-link"]').forEach(function (el) {
      el.href = 'tel:' + cfg.phoneHref;
      el.addEventListener('click', function () {
        trackEvent('call_click', { placement: el.dataset.track || 'unknown' });
      });
    });
    document.querySelectorAll('[data-js="email-link"]').forEach(function (el) {
      el.href = 'mailto:' + cfg.email;
      el.textContent = cfg.email;
    });

    const generalWaMsg =
      'Hi ' +
      cfg.brandName +
      ', I want to rent fitness equipment (treadmill / cycle / cross trainer). Please share monthly rental rates & availability.' +
      (attribution.utm_term ? ' (Searching: ' + attribution.utm_term + ')' : ' (Ref: GADS-LP)');
    const generalWaUrl = buildWhatsAppUrl(generalWaMsg);

    ['hero-wa-link', 'bottom-wa-link', 'sticky-wa-link'].forEach(function (key) {
      const el = document.querySelector('[data-js="' + key + '"]');
      if (el) {
        el.href = generalWaUrl;
        el.addEventListener('click', function () {
          trackEvent('whatsapp_click', { placement: key, product_name: 'General Inquiry' });
        });
      }
    });

    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  }

  // Dynamic Google Ads City & Keyword Message Match (?city=Mumbai or ?utm_term=...)
  function applyDynamicMessageMatch() {
    const cityParam = (params.get('city') || '').trim();
    const heroCity = document.getElementById('hero-city');
    if (heroCity && cityParam && cityParam.length <= 28) {
      const prettyCity = cityParam
        .replace(/[+_-]+/g, ' ')
        .replace(/\b\w/g, function (c) {
          return c.toUpperCase();
        });
      heroCity.textContent = prettyCity;

      // Also pre-select matching city dropdown option in forms
      document.querySelectorAll('select[name="city"]').forEach(function (sel) {
        Array.from(sel.options).forEach(function (opt) {
          if (opt.value.toLowerCase() === prettyCity.toLowerCase()) {
            sel.value = opt.value;
          }
        });
      });
    }
  }

  // Normalize any external API format (Shopify, WooCommerce, custom REST, JSON feed)
  function normalizeProduct(item, idx) {
    const name = item.name || item.title || 'Rental Product ' + (idx + 1);
    const id = item.id || item.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const category = item.category || item.type || 'Equipment';
    const description =
      item.description ||
      item.short_description ||
      'Professional rental unit with delivery, setup, and live technical support.';
    const image3d =
      item.image3d ||
      item.image ||
      (item.images && item.images[0] && (item.images[0].src || item.images[0])) ||
      'assets/products/TR-005.jpg';
    const inStock =
      typeof item.inStock === 'boolean'
        ? item.inStock
        : typeof item.in_stock === 'boolean'
          ? item.in_stock
          : true;

    return {
      id: String(id),
      name: String(name),
      category: String(category),
      specBadge: item.specBadge ? String(item.specBadge) : '',
      description: String(description).replace(/<[^>]+>/g, '').slice(0, 140),
      image3d: String(image3d),
      imageFit: item.imageFit === 'cover' ? 'cover' : 'contain',
      watermark: item.watermark || 'run',
      watermarkType: item.watermarkType || 'icon',
      whatsappTag: item.whatsappTag || 'GADS-' + String(id).toUpperCase().slice(0, 10),
      keywords: Array.isArray(item.keywords) ? item.keywords : [name, category, description],
      inStock: inStock
    };
  }

  function extractProductsArray(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.products)) return payload.products;
    if (payload && Array.isArray(payload.data)) return payload.data;
    if (payload && Array.isArray(payload.items)) return payload.items;
    return [];
  }

  function updateSyncStatus() {
    // Catalog sync runs silently in the background without exposing UI badges to shoppers.
  }

  async function loadSyncedProducts() {
    const cacheKey = 'rm_catalog_cache_v1';
    const ttlMs = (cfg.cacheTtlMinutes || 30) * 60 * 1000;

    // 1. Try sessionStorage cache when live API URL is configured
    if (cfg.productsApiUrl) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (cached && Date.now() - cached.savedAt < ttlMs && Array.isArray(cached.products)) {
          allProducts = cached.products;
          updateSyncStatus(allProducts.length + ' products synced live', false);
          return;
        }
      } catch (_) {}

      // 2. Fetch from live external API
      try {
        const res = await fetch(cfg.productsApiUrl, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const json = await res.json();
        const items = extractProductsArray(json).map(normalizeProduct).filter(function (p) {
          return p.inStock;
        });
        if (items.length) {
          allProducts = items;
          try {
            sessionStorage.setItem(
              cacheKey,
              JSON.stringify({ savedAt: Date.now(), products: items })
            );
          } catch (_) {}
          updateSyncStatus(items.length + ' products synced live', false);
          return;
        }
      } catch (err) {
        console.warn('Live catalog sync failed, using fallback JSON:', err);
      }
    }

    // 3. Fallback to bundled data/products.json (guaranteed fast load)
    try {
      const res = await fetch(cfg.fallbackCatalogUrl);
      const json = await res.json();
      allProducts = extractProductsArray(json).map(normalizeProduct).filter(function (p) {
        return p.inStock;
      });
      updateSyncStatus(allProducts.length + ' products synced from catalog', true);
    } catch (err) {
      console.error('Failed to load product catalog:', err);
      updateSyncStatus('Catalog temporarily unavailable', true);
    }
  }

  function populateFormDropdowns() {
    // Form uses the exact 4 options requested (Treadmill / Cycle / Cross Trainer / Help me choose).
    // Pre-selects matching option when ?category= or ?product= is present in Google Ads URL.
    const urlCat = (params.get('product') || params.get('category') || '').toLowerCase();
    if (!urlCat) return;
    document.querySelectorAll('select[name="product"]').forEach(function (select) {
      Array.from(select.options).forEach(function (opt) {
        if (opt.value && urlCat.includes(opt.value.toLowerCase())) {
          select.value = opt.value;
        }
      });
    });
  }

  function renderCategoryPills() {
    const container = document.getElementById('category-filters');
    if (!container) return;

    const categories = ['All'];
    allProducts.forEach(function (p) {
      if (categories.indexOf(p.category) === -1) categories.push(p.category);
    });

    // Auto-select matching category tab from URL parameter
    const urlCategory = (params.get('category') || '').toLowerCase();
    if (urlCategory) {
      const found = categories.find(function (c) {
        return c.toLowerCase() === urlCategory || c.toLowerCase().includes(urlCategory);
      });
      if (found) activeCategory = found;
    }

    container.innerHTML = categories
      .map(function (cat) {
        const isActive = cat === activeCategory;
        return (
          '<button type="button" role="tab" aria-selected="' +
          isActive +
          '" class="filter-pill' +
          (isActive ? ' active' : '') +
          '" data-category="' +
          escapeHtml(cat) +
          '">' +
          escapeHtml(cat) +
          '</button>'
        );
      })
      .join('');

    container.querySelectorAll('.filter-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCategory = btn.dataset.category;
        visibleCount = cfg.initialBatchSize;
        container.querySelectorAll('.filter-pill').forEach(function (b) {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        applyFiltersAndRender();
        trackEvent('category_filter', { category: activeCategory });
      });
    });
  }

  function buildCardHtml(product, idx) {
    const waMessage =
      'Hi ' +
      cfg.brandName +
      ', I want to rent ' +
      product.name +
      '. Please share monthly rates & city availability.' +
      (attribution.utm_term ? ' (Keyword: ' + attribution.utm_term + ')' : '') +
      ' (Ref: ' +
      product.whatsappTag +
      ')';

    const waUrl = buildWhatsAppUrl(waMessage);
    const loadingAttr = idx < 3 ? 'eager' : 'lazy';
    const specTags = (product.specBadge || '')
      .split('•')
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean)
      .map(function (s) {
        return '<span class="rm-card__spec-tag">' + escapeHtml(s) + '</span>';
      })
      .join('');

    const isCover = product.imageFit === 'cover';
    const mediaClass = isCover
      ? 'rm-card__media rm-card__media--cover'
      : 'rm-card__media rm-card__media--blur-fill';
    const bgFillHtml = isCover
      ? ''
      : '<img src="' +
        escapeHtml(product.image3d) +
        '" alt="" aria-hidden="true" class="rm-card__media-bg" loading="' +
        loadingAttr +
        '" />';

    return (
      '<article class="rm-card" data-category="' +
      escapeHtml(product.category) +
      '">' +
      '<div class="' +
      mediaClass +
      '">' +
      bgFillHtml +
      '<span class="rm-card__cat">' +
      escapeHtml(product.category) +
      '</span>' +
      '<img src="' +
      escapeHtml(product.image3d) +
      '" alt="' +
      escapeHtml(product.name) +
      ' on rent" class="rm-card__img" width="500" height="400" loading="' +
      loadingAttr +
      '" />' +
      '</div>' +
      '<div class="rm-card__body">' +
      '<h3 class="rm-card__title">' +
      escapeHtml(product.name) +
      '</h3>' +
      (specTags ? '<div class="rm-card__specs">' + specTags + '</div>' : '') +
      '<p class="rm-card__desc">' +
      escapeHtml(product.description) +
      '</p>' +
      '<div class="rm-card__footer">' +
      '<span class="rm-card__perk">Free setup &amp; service</span>' +
      '<a href="' +
      waUrl +
      '" target="_blank" rel="noopener noreferrer" class="rm-card__wa-btn" data-product="' +
      escapeHtml(product.name) +
      '" data-category="' +
      escapeHtml(product.category) +
      '">' +
      WA_ICON_SVG +
      '<span>Get Rent Price</span>' +
      '</a>' +
      '</div>' +
      '</div>' +
      '</article>'
    );
  }

  function applyFiltersAndRender() {
    const searchInput = document.getElementById('catalog-search');
    const query = (searchInput ? searchInput.value : '').trim().toLowerCase();

    filteredProducts = allProducts.filter(function (p) {
      const catOk = activeCategory === 'All' || p.category === activeCategory;
      if (!catOk) return false;
      if (!query) return true;
      const haystack = [p.name, p.category, p.description]
        .concat(p.keywords || [])
        .join(' ')
        .toLowerCase();
      return haystack.indexOf(query) !== -1;
    });

    const grid = document.getElementById('products-grid');
    const empty = document.getElementById('catalog-empty');
    const loadMoreWrap = document.getElementById('load-more-wrap');
    const countEl = document.getElementById('catalog-count');

    if (!grid) return;

    if (!filteredProducts.length) {
      grid.innerHTML = '';
      if (empty) empty.classList.remove('hidden');
      if (loadMoreWrap) loadMoreWrap.classList.add('hidden');
      return;
    }

    if (empty) empty.classList.add('hidden');
    const slice = filteredProducts.slice(0, visibleCount);
    grid.innerHTML = slice.map(buildCardHtml).join('');

    // Gentle staggered reveal when cards render or filter changes
    grid.querySelectorAll('.rm-card').forEach(function (card, i) {
      card.classList.add('rm-card-enter');
      card.style.animationDelay = Math.min(i * 40, 280) + 'ms';
    });

    // Track every WhatsApp product card click for Google Ads / GTM
    grid.querySelectorAll('.rm-card__wa-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        trackEvent('whatsapp_click', {
          placement: 'product_card',
          product_name: btn.dataset.product,
          category: btn.dataset.category
        });
      });
    });

    if (loadMoreWrap) {
      const hasMore = filteredProducts.length > slice.length;
      loadMoreWrap.classList.toggle('hidden', !hasMore);
      if (countEl) {
        countEl.textContent = 'Showing ' + slice.length + ' of ' + filteredProducts.length + ' products';
      }
    }
  }

  function setupCatalogEvents() {
    const searchInput = document.getElementById('catalog-search');
    if (searchInput) {
      const urlQuery = params.get('q') || '';
      if (urlQuery) searchInput.value = urlQuery;
      searchInput.addEventListener('input', function () {
        visibleCount = cfg.initialBatchSize;
        applyFiltersAndRender();
      });
    }

    const loadMoreBtn = document.getElementById('load-more-btn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', function () {
        visibleCount += cfg.batchIncrement;
        applyFiltersAndRender();
      });
    }

    const resetBtn = document.getElementById('reset-filters-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        activeCategory = 'All';
        if (searchInput) searchInput.value = '';
        visibleCount = cfg.initialBatchSize;
        renderCategoryPills();
        applyFiltersAndRender();
      });
    }
  }

  function setupLeadForms() {
    document.querySelectorAll('.lead-form').forEach(function (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const errEl = form.querySelector('.form-error');
        const submitBtn = form.querySelector('button[type="submit"]');
        if (errEl) errEl.textContent = '';

        const name = (form.name.value || '').trim();
        const phone = (form.phone.value || '').replace(/\D/g, '');
        const product = (form.product.value || '').trim();
        const city = (form.city.value || '').trim();
        const eventDate = form.eventDate ? (form.eventDate.value || '').trim() : '';

        if (name.length < 2) {
          if (errEl) errEl.textContent = 'Please enter your full name.';
          form.name.focus();
          return;
        }
        if (phone.length < 10 || phone.length > 13) {
          if (errEl) errEl.textContent = 'Please enter a valid phone / WhatsApp number.';
          form.phone.focus();
          return;
        }
        if (!product) {
          if (errEl) errEl.textContent = 'Please select the machine you need.';
          form.product.focus();
          return;
        }
        if (city.length < 2) {
          if (errEl) errEl.textContent = 'Please enter your event city.';
          form.city.focus();
          return;
        }

        const payload = Object.assign(
          {
            name: name,
            phone: phone,
            product: product,
            city: city,
            eventDate: eventDate,
            formLocation: form.dataset.formLocation || 'page',
            submittedAt: new Date().toISOString()
          },
          attribution
        );

        const origLabel = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending request...';

        trackEvent('lead_form_submit', {
          form_location: payload.formLocation,
          product_name: product,
          city: city
        });

        // Build pre-filled WhatsApp message containing full lead details
        const waLeadMsg =
          'Hi ' +
          cfg.brandName +
          ', I want rental pricing:\n' +
          'Name: ' +
          name +
          '\nPhone: ' +
          phone +
          '\nCity: ' +
          city +
          '\nMachine: ' +
          product +
          (attribution.utm_term ? '\nKeyword: ' + attribution.utm_term : '') +
          '\n(Ref: GADS-FORM)';
        const waLeadUrl = buildWhatsAppUrl(waLeadMsg);

        // Save lead summary for thank-you.html fallback
        try {
          sessionStorage.setItem(
            'rm_last_lead',
            JSON.stringify(Object.assign({}, payload, { waUrl: waLeadUrl }))
          );
        } catch (_) {}

        // Option 1: Open WhatsApp in a new tab synchronously on submit gesture (avoids popup block)
        if (cfg.autoOpenWhatsAppOnSubmit) {
          try {
            window.open(waLeadUrl, '_blank', 'noopener,noreferrer');
          } catch (_) {}
        }

        // Option 2: Save lead to Google Sheet via Apps Script Web App (no-cors + text/plain avoids CORS preflight)
        if (cfg.leadWebhookUrl) {
          try {
            await fetch(cfg.leadWebhookUrl, {
              method: 'POST',
              mode: 'no-cors',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify(payload)
            });
          } catch (err) {
            console.warn('Google Sheet webhook warning:', err);
          }
        }

        submitBtn.textContent = origLabel;
        submitBtn.disabled = false;

        const nextParams = new URLSearchParams({
          product: product,
          city: city
        });
        window.location.href = 'thank-you.html?' + nextParams.toString();
      });
    });
  }

  function setupModals() {
    document.querySelectorAll('[data-modal-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const dialog = document.getElementById(btn.dataset.modalOpen);
        if (dialog && typeof dialog.showModal === 'function') dialog.showModal();
      });
    });
    document.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const dialog = btn.closest('dialog');
        if (dialog) dialog.close();
      });
    });
    document.querySelectorAll('.legal-modal').forEach(function (dialog) {
      dialog.addEventListener('click', function (e) {
        if (e.target === dialog) dialog.close();
      });
    });
  }

  function setupHelperBanner() {
    const waBtn = document.getElementById('helper-wa-btn');
    if (!waBtn) return;

    const state = { goal: 'Walk', weight: '70–100 kg' };

    function updateHelperLink() {
      const msg =
        'Hi ' +
        cfg.brandName +
        ', please suggest the best treadmill for me. Goal: ' +
        state.goal +
        ', Approx Weight: ' +
        state.weight +
        '. (Ref: GADS-HELPER)';
      waBtn.href = buildWhatsAppUrl(msg);
    }

    document.querySelectorAll('.helper-chips').forEach(function (group) {
      const key = group.dataset.group;
      group.querySelectorAll('.helper-chip').forEach(function (chip) {
        chip.addEventListener('click', function () {
          state[key] = chip.dataset.value;
          group.querySelectorAll('.helper-chip').forEach(function (c) {
            c.classList.toggle('active', c === chip);
          });
          updateHelperLink();
        });
      });
    });

    waBtn.addEventListener('click', function () {
      trackEvent('whatsapp_click', {
        placement: 'helper_banner',
        goal: state.goal,
        weight: state.weight
      });
    });

    updateHelperLink();
  }

  function setupSmoothScrollerAndMotion() {
    document.documentElement.classList.add('anim-ready');

    // 1. Scroll progress bar + sticky header elevation + back-to-top visibility
    const progressEl = document.getElementById('scroll-progress');
    const headerEl = document.querySelector('.site-header');
    const backBtn = document.getElementById('back-to-top');
    let ticking = false;

    function updateScrollUI() {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;

      if (progressEl) progressEl.style.transform = 'scaleX(' + ratio + ')';
      if (headerEl) headerEl.classList.toggle('is-scrolled', scrollTop > 16);
      if (backBtn) backBtn.classList.toggle('visible', scrollTop > 420);
      ticking = false;
    }

    window.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          window.requestAnimationFrame(updateScrollUI);
          ticking = true;
        }
      },
      { passive: true }
    );
    updateScrollUI();

    if (backBtn) {
      backBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // 2. Smooth anchor navigation with sticky-header offset
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
      anchor.addEventListener('click', function (e) {
        const targetId = anchor.getAttribute('href');
        if (!targetId || targetId === '#') return;
        const target = document.querySelector(targetId);
        if (!target) return;
        e.preventDefault();
        const headerOffset = headerEl ? headerEl.offsetHeight + 16 : 80;
        const top =
          target.getBoundingClientRect().top + (window.scrollY || 0) - headerOffset;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      });
    });

    // 3. Tasteful scroll-reveal via IntersectionObserver
    const revealTargets = document.querySelectorAll(
      '.section-head-split, .section-head-left, .benefit-item, .helper-banner, .step-item, .faq-item, .final-grid > *'
    );

    revealTargets.forEach(function (el) {
      el.setAttribute('data-reveal', '');
      const parent = el.parentElement;
      if (parent && (parent.classList.contains('benefits-grid') || parent.classList.contains('steps-row'))) {
        const idx = Array.from(parent.children).indexOf(el);
        el.style.setProperty('--reveal-delay', Math.max(0, idx) * 65 + 'ms');
      }
    });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
      );
      revealTargets.forEach(function (el) {
        io.observe(el);
      });
    } else {
      revealTargets.forEach(function (el) {
        el.classList.add('is-visible');
      });
    }
  }

  async function init() {
    applyGlobalContactLinks();
    applyDynamicMessageMatch();
    setupModals();
    setupLeadForms();
    setupCatalogEvents();
    setupHelperBanner();
    setupSmoothScrollerAndMotion();
    await loadSyncedProducts();
    populateFormDropdowns();
    renderCategoryPills();
    applyFiltersAndRender();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
