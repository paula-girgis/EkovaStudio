/**
 * ékovâ studios — Main Site JavaScript
 */

const API = window.EKOVA_API || 'https://ekova-studios-api.workers.dev';

// ─── Navigation ───────────────────────────────────────────────────────────────
(function initNav() {
  const nav    = document.querySelector('.nav');
  const burger = document.querySelector('.nav-burger');
  const mobile = document.querySelector('.nav-mobile');
  const links  = document.querySelectorAll('.nav-link');

  if (!nav) return;

  // Scroll state
  function updateNav() {
    nav.classList.toggle('scrolled', window.scrollY > 20);
  }
  window.addEventListener('scroll', updateNav, { passive: true });
  updateNav();

  // Active link
  const path = window.location.pathname;
  links.forEach(link => {
    const href = link.getAttribute('href');
    if (href && (path === href || (href !== '/' && path.startsWith(href)))) {
      link.classList.add('active');
    }
  });

  // Mobile toggle
  if (burger && mobile) {
    burger.addEventListener('click', () => {
      const open = burger.classList.toggle('open');
      mobile.classList.toggle('open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    });
    mobile.querySelectorAll('.nav-mobile-link').forEach(l => {
      l.addEventListener('click', () => {
        burger.classList.remove('open');
        mobile.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }
})();

// ─── Reveal on Scroll ─────────────────────────────────────────────────────────
(function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => io.observe(el));
})();

// ─── Lazy Images ──────────────────────────────────────────────────────────────
(function initLazy() {
  const imgs = document.querySelectorAll('img[data-src]');
  if (!imgs.length) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        const img = e.target;
        img.src = img.dataset.src;
        if (img.dataset.srcset) img.srcset = img.dataset.srcset;
        img.removeAttribute('data-src');
        io.unobserve(img);
      }
    });
  });
  imgs.forEach(img => io.observe(img));
})();

// ─── Lightbox ─────────────────────────────────────────────────────────────────
(function initLightbox() {
  const lb    = document.querySelector('.lightbox');
  const lbImg = document.querySelector('.lightbox-img');
  const lbClose = document.querySelector('.lightbox-close');
  if (!lb) return;

  function open(src, alt) {
    lbImg.src = src;
    lbImg.alt = alt || '';
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    lb.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(() => { lbImg.src = ''; }, 300);
  }

  document.querySelectorAll('[data-lightbox]').forEach(el => {
    el.addEventListener('click', () => {
      open(el.dataset.lightbox, el.dataset.alt || el.querySelector('img')?.alt);
    });
  });
  lbClose?.addEventListener('click', close);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  window.openLightbox = open;
})();

// ─── Filter Tabs ──────────────────────────────────────────────────────────────
function initFilterTabs(containerSelector, onFilter) {
  const tabs = document.querySelectorAll(`${containerSelector} .filter-tab`);
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      onFilter(tab.dataset.filter || '');
    });
  });
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function showToast(message, type = 'info', duration = 4000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}
window.showToast = showToast;

// ─── API Fetch Helper ─────────────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const url = `${API}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
window.apiFetch = apiFetch;

// ─── SEO Dynamic Update ───────────────────────────────────────────────────────
async function loadSEO(pageSlug) {
  try {
    const seo = await apiFetch(`/api/seo?page=${pageSlug}`);
    if (seo.title) document.title = seo.title;
    setMeta('description', seo.description);
    setMeta('og:title', seo.og_title || seo.title);
    setMeta('og:description', seo.og_description || seo.description);
    if (seo.og_image) setMeta('og:image', seo.og_image);
  } catch {}
}
function setMeta(name, content) {
  if (!content) return;
  let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(name.startsWith('og:') ? 'property' : 'name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

// ─── Settings Loader ──────────────────────────────────────────────────────────
let _settings = null;
async function getSettings() {
  if (_settings) return _settings;
  try { _settings = await apiFetch('/api/settings'); } catch { _settings = {}; }
  return _settings;
}
window.getSettings = getSettings;

// ─── Date Formatter ───────────────────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return iso; }
}
window.formatDate = formatDate;

// ─── Gallery Loader (public) ──────────────────────────────────────────────────
async function loadGallery(containerEl, category = '', featured = false) {
  if (!containerEl) return;
  containerEl.innerHTML = '<div class="loading-state"><div class="spinner"></div></div>';
  try {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (featured) params.set('featured', '1');
    params.set('limit', '24');
    const items = await apiFetch(`/api/gallery?${params}`);
    if (!items.length) {
      containerEl.innerHTML = '<p class="text-fg3 text-center" style="padding:3rem 0">No images yet.</p>';
      return;
    }
    containerEl.innerHTML = items.map((item, i) => `
      <div class="gallery-item ${i === 0 && !category ? 'featured' : ''}"
           data-lightbox="${item.image_url}" data-alt="${item.alt_text || item.title || ''}">
        <img src="${item.image_url}" alt="${item.alt_text || item.title || 'Gallery image'}" loading="lazy">
        <div class="gallery-item-overlay">
          <span class="eyebrow eyebrow-gold">${item.category || ''}</span>
          ${item.title ? `<p style="color:var(--fg2);font-size:.875rem;margin-top:.5rem">${item.title}</p>` : ''}
        </div>
      </div>
    `).join('');

    containerEl.querySelectorAll('[data-lightbox]').forEach(el => {
      el.addEventListener('click', () => {
        window.openLightbox?.(el.dataset.lightbox, el.dataset.alt);
      });
    });
  } catch (err) {
    containerEl.innerHTML = '<p class="text-fg3 text-center" style="padding:3rem 0">Could not load gallery.</p>';
  }
}
window.loadGallery = loadGallery;

// ─── Contact Form ─────────────────────────────────────────────────────────────
(function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type=submit]');
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" style="width:16px;height:16px;border-width:1.5px"></span>';

    const data = Object.fromEntries(new FormData(form));
    const turnstile = window.turnstile?.getResponse();
    if (turnstile) data['cf-turnstile-response'] = turnstile;

    try {
      const res = await apiFetch('/api/contact', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      form.innerHTML = `<div class="form-success">${res.message || 'Your message has been sent. We\'ll be in touch shortly.'}</div>`;
    } catch (err) {
      showToast(err.message || 'Something went wrong. Please try again.', 'error');
      btn.disabled = false;
      btn.textContent = originalText;
      window.turnstile?.reset();
    }
  });
})();
