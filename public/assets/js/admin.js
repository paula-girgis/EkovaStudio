/**
 * ékovâ studios — Admin Panel JavaScript
 */

const ADMIN_API = window.EKOVA_API || 'https://ekova-studios-api.workers.dev';

// ─── Auth ─────────────────────────────────────────────────────────────────────
function getToken() { return localStorage.getItem('ekova_admin_token'); }
function setToken(t) { localStorage.setItem('ekova_admin_token', t); }
function clearToken() { localStorage.removeItem('ekova_admin_token'); }

async function adminFetch(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${ADMIN_API}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });
  if (res.status === 401) {
    clearToken();
    window.location.href = '/admin/';
    return null;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ─── Guard ────────────────────────────────────────────────────────────────────
async function requireAdminAuth() {
  const token = getToken();
  if (!token) { window.location.href = '/admin/'; return false; }
  try {
    await adminFetch('/api/admin/auth/verify');
    return true;
  } catch {
    clearToken();
    window.location.href = '/admin/';
    return false;
  }
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function adminToast(message, type = 'info', duration = 4000) {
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
    toast.style.transition = 'opacity 0.3s ease';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ─── Admin Nav Active State ───────────────────────────────────────────────────
function markActiveNav() {
  const path = window.location.pathname;
  document.querySelectorAll('.admin-nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href && path.endsWith(href.split('/').pop())) {
      link.classList.add('active');
    }
  });
}

// ─── Logout ───────────────────────────────────────────────────────────────────
function initLogout() {
  document.querySelectorAll('[data-logout]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      clearToken();
      window.location.href = '/admin/';
    });
  });
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────
function adminConfirm(message) {
  return new Promise(resolve => {
    const modal = document.createElement('div');
    modal.style.cssText = `
      position:fixed;inset:0;z-index:9999;background:rgba(10,14,30,0.85);
      display:flex;align-items:center;justify-content:center;padding:1rem;
    `;
    modal.innerHTML = `
      <div style="background:#232D54;border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:2rem;max-width:400px;width:100%">
        <p style="color:#F6EFE2;font-size:0.95rem;margin-bottom:1.5rem;line-height:1.6">${message}</p>
        <div style="display:flex;gap:0.75rem;justify-content:flex-end">
          <button id="confirmNo" style="padding:0.6em 1.5em;border-radius:9999px;border:1px solid rgba(255,255,255,0.15);color:#C8BFAE;background:none;cursor:pointer;font-size:0.8rem;letter-spacing:0.1em;text-transform:uppercase">Cancel</button>
          <button id="confirmYes" style="padding:0.6em 1.5em;border-radius:9999px;background:#f87171;color:#fff;border:none;cursor:pointer;font-size:0.8rem;letter-spacing:0.1em;text-transform:uppercase">Delete</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#confirmYes').onclick = () => { modal.remove(); resolve(true); };
    modal.querySelector('#confirmNo').onclick  = () => { modal.remove(); resolve(false); };
    modal.onclick = e => { if (e.target === modal) { modal.remove(); resolve(false); } };
  });
}

// ─── Modal Builder ────────────────────────────────────────────────────────────
function createModal(title, bodyHTML, onSave) {
  const existing = document.getElementById('adminModal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'adminModal';
  modal.style.cssText = `
    position:fixed;inset:0;z-index:9000;background:rgba(10,14,30,0.88);
    display:flex;align-items:flex-start;justify-content:center;padding:2rem 1rem;overflow-y:auto;
  `;
  modal.innerHTML = `
    <div class="admin-modal-box" style="background:#1A2342;border:1px solid rgba(255,255,255,0.1);border-radius:16px;width:100%;max-width:600px;margin:auto">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:1.5rem 2rem;border-bottom:1px solid rgba(255,255,255,0.06)">
        <h3 style="color:#F6EFE2;font-family:'Outfit',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;font-style:italic;font-size:1.4rem;font-weight:300">${title}</h3>
        <button id="modalClose" style="background:none;border:none;color:#8C8273;font-size:1.25rem;cursor:pointer;padding:0.25rem">✕</button>
      </div>
      <form id="modalForm" style="padding:2rem">
        ${bodyHTML}
        <div style="display:flex;justify-content:flex-end;gap:0.75rem;margin-top:1.5rem;padding-top:1.5rem;border-top:1px solid rgba(255,255,255,0.06)">
          <button type="button" id="modalCancel" class="admin-btn admin-btn-ghost">Cancel</button>
          <button type="submit" class="admin-btn admin-btn-primary">
            <span class="btn-label">Save</span>
          </button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(modal);

  function close() { modal.remove(); document.body.style.overflow = ''; }
  modal.querySelector('#modalClose').onclick  = close;
  modal.querySelector('#modalCancel').onclick = close;
  modal.onclick = e => { if (e.target === modal) close(); };

  modal.querySelector('#modalForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = modal.querySelector('[type=submit]');
    const label = btn.querySelector('.btn-label');
    btn.disabled = true;
    label.textContent = 'Saving…';
    try {
      await onSave(new FormData(e.target), e.target);
      close();
    } catch (err) {
      adminToast(err.message || 'Save failed', 'error');
    } finally {
      btn.disabled = false;
      if (label) label.textContent = 'Save';
    }
  };

  document.body.style.overflow = 'hidden';
  return modal;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
async function loadDashboard() {
  if (!document.getElementById('dash-stats')) return;
  try {
    const stats = await adminFetch('/api/admin/dashboard');
    if (!stats) return;
    document.getElementById('stat-services').textContent   = stats.services || 0;
    document.getElementById('stat-areas').textContent      = stats.areas || 0;
    document.getElementById('stat-gallery').textContent    = stats.gallery || 0;
    document.getElementById('stat-posts').textContent      = stats.posts || 0;
    document.getElementById('stat-submissions').textContent= stats.submissions || 0;
    const badge = document.getElementById('unread-badge');
    if (badge) {
      badge.textContent = stats.unread_submissions || 0;
      badge.style.display = stats.unread_submissions > 0 ? '' : 'none';
    }
  } catch (err) {
    adminToast('Could not load dashboard stats', 'error');
  }
}

// ─── Settings Page ────────────────────────────────────────────────────────────
async function loadSettings() {
  const form = document.getElementById('settings-form');
  if (!form) return;

  try {
    const rows = await adminFetch('/api/admin/settings');
    if (!rows) return;

    rows.forEach(row => {
      const el = form.querySelector(`[name="${row.key}"]`);
      if (!el) return;
      if (el.type === 'checkbox') { el.checked = row.value === '1' || row.value === 'true'; }
      else { el.value = row.value || ''; }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      const settings = {};
      rows.forEach(row => {
        const el = form.querySelector(`[name="${row.key}"]`);
        if (!el) return;
        settings[row.key] = el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value;
      });
      try {
        await adminFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
        adminToast('Settings saved', 'success');
      } catch (err) {
        adminToast(err.message || 'Save failed', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  } catch (err) {
    adminToast('Could not load settings', 'error');
  }
}

// ─── Services Page ────────────────────────────────────────────────────────────
async function loadServicesAdmin() {
  const tbody = document.getElementById('services-tbody');
  if (!tbody) return;

  async function refresh() {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--fg3)"><div class="spinner" style="margin:0 auto"></div></td></tr>';
    try {
      const services = await adminFetch('/api/admin/services');
      if (!services) return;
      tbody.innerHTML = services.map(s => `
        <tr>
          <td>${escHtml(s.name)}</td>
          <td><span class="badge">${escHtml(s.category)}</span></td>
          <td style="color:var(--fg3);font-size:.875rem">${Array.isArray(s.features) ? s.features.length : 0} features</td>
          <td><span class="${s.is_active ? 'admin-status-active' : 'admin-status-inactive'}">${s.is_active ? 'Active' : 'Hidden'}</span></td>
          <td>
            <div class="admin-actions">
              <button class="admin-btn admin-btn-sm admin-btn-ghost" onclick="editService(${s.id})">Edit</button>
              <button class="admin-btn admin-btn-sm admin-btn-danger" onclick="deleteService(${s.id},'${escHtml(s.name)}')">Delete</button>
            </div>
          </td>
        </tr>
      `).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--fg3);padding:2rem">No services yet.</td></tr>';
    } catch {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#f87171;padding:2rem">Failed to load services.</td></tr>';
    }
  }

  window.editService = async (id) => {
    const services = await adminFetch('/api/admin/services').catch(() => []);
    const s = services?.find(x => x.id === id);
    if (!s) return;
    createModal(`Edit — ${s.name}`, serviceFormHTML(s), async (fd, formEl) => {
      const data = formDataToObj(fd);
      data.features = (data.features || '').split('\n').map(f => f.trim()).filter(Boolean);
      data.is_active = formEl.querySelector('[name=is_active]').checked ? 1 : 0;
      await adminFetch(`/api/admin/services/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      adminToast('Service updated', 'success');
      refresh();
    });
  };

  window.deleteService = async (id, name) => {
    const ok = await adminConfirm(`Delete service "${name}"? This cannot be undone.`);
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/services/${id}`, { method: 'DELETE' });
      adminToast('Service deleted', 'success');
      refresh();
    } catch (err) { adminToast(err.message, 'error'); }
  };

  document.getElementById('add-service-btn')?.addEventListener('click', () => {
    createModal('Add Service', serviceFormHTML({}), async (fd, formEl) => {
      const data = formDataToObj(fd);
      data.features = (data.features || '').split('\n').map(f => f.trim()).filter(Boolean);
      data.is_active = formEl.querySelector('[name=is_active]').checked ? 1 : 0;
      await adminFetch('/api/admin/services', { method: 'POST', body: JSON.stringify(data) });
      adminToast('Service added', 'success');
      refresh();
    });
  });

  refresh();
}

function serviceFormHTML(s = {}) {
  return `
    ${adminField('Name', 'name', 'text', s.name || '', true)}
    ${adminField('Slug', 'slug', 'text', s.slug || '')}
    <div class="admin-form-group">
      <label class="admin-form-label">Category</label>
      <select name="category" class="admin-form-input" required>
        ${['photography','videography'].map(c => `<option value="${c}" ${s.category===c?'selected':''}>${c}</option>`).join('')}
      </select>
    </div>
    ${adminField('Description', 'description', 'textarea', s.description || '')}
    <div class="admin-form-group">
      <label class="admin-form-label">Features (one per line)</label>
      <textarea name="features" class="admin-form-input" rows="5">${Array.isArray(s.features) ? s.features.join('\n') : (s.features || '')}</textarea>
    </div>
    ${adminField('Image URL', 'image_url', 'url', s.image_url || '')}
    <label class="admin-form-check"><input type="checkbox" name="is_active" ${s.is_active !== 0 ? 'checked' : ''}> Active</label>
  `;
}

// ─── Areas Page ───────────────────────────────────────────────────────────────
async function loadAreasAdmin() {
  const tbody = document.getElementById('areas-tbody');
  if (!tbody) return;

  let branches = [];
  try { branches = await adminFetch('/api/admin/branches') || []; } catch {}

  async function refresh() {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem"><div class="spinner" style="margin:0 auto"></div></td></tr>';
    try {
      const areas = await adminFetch('/api/admin/areas');
      if (!areas) return;
      tbody.innerHTML = areas.map(a => `
        <tr>
          <td>${escHtml(a.name)}</td>
          <td style="color:var(--fg3)">${escHtml(a.branch_name || '')}</td>
          <td>${a.price_egp_hr ? `EGP ${a.price_egp_hr}/hr` : '—'}</td>
          <td><span class="${a.is_active ? 'admin-status-active' : 'admin-status-inactive'}">${a.is_active ? 'Active' : 'Hidden'}</span></td>
          <td>
            <div class="admin-actions">
              <button class="admin-btn admin-btn-sm admin-btn-ghost" onclick="editArea(${a.id})">Edit</button>
              <button class="admin-btn admin-btn-sm admin-btn-danger" onclick="deleteArea(${a.id},'${escHtml(a.name)}')">Delete</button>
            </div>
          </td>
        </tr>
      `).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--fg3);padding:2rem">No areas yet.</td></tr>';
    } catch {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#f87171;padding:2rem">Failed to load areas.</td></tr>';
    }
  }

  window.editArea = async (id) => {
    const areas = await adminFetch('/api/admin/areas').catch(() => []);
    const a = areas?.find(x => x.id === id);
    if (!a) return;
    createModal(`Edit — ${a.name}`, areaFormHTML(a, branches), async (fd, formEl) => {
      const data = formDataToObj(fd);
      data.amenities = (data.amenities_text || '').split('\n').map(f => f.trim()).filter(Boolean);
      data.is_active = formEl.querySelector('[name=is_active]').checked ? 1 : 0;
      await adminFetch(`/api/admin/areas/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      adminToast('Area updated', 'success');
      refresh();
    });
  };

  window.deleteArea = async (id, name) => {
    const ok = await adminConfirm(`Delete area "${name}"?`);
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/areas/${id}`, { method: 'DELETE' });
      adminToast('Area deleted', 'success');
      refresh();
    } catch (err) { adminToast(err.message, 'error'); }
  };

  document.getElementById('add-area-btn')?.addEventListener('click', () => {
    createModal('Add Area', areaFormHTML({}, branches), async (fd, formEl) => {
      const data = formDataToObj(fd);
      data.amenities = (data.amenities_text || '').split('\n').map(f => f.trim()).filter(Boolean);
      data.is_active = formEl.querySelector('[name=is_active]').checked ? 1 : 0;
      await adminFetch('/api/admin/areas', { method: 'POST', body: JSON.stringify(data) });
      adminToast('Area added', 'success');
      refresh();
    });
  });

  refresh();
}

function areaFormHTML(a = {}, branches = []) {
  return `
    ${adminField('Name', 'name', 'text', a.name || '', true)}
    ${adminField('Slug', 'slug', 'text', a.slug || '')}
    <div class="admin-form-group">
      <label class="admin-form-label">Branch</label>
      <select name="branch_id" class="admin-form-input" required>
        ${branches.map(b => `<option value="${b.id}" ${a.branch_id===b.id?'selected':''}>${escHtml(b.name)}</option>`).join('')}
      </select>
    </div>
    ${adminField('Description', 'description', 'textarea', a.description || '')}
    ${adminField('Size (m²)', 'size_sqm', 'number', a.size_sqm || '')}
    ${adminField('Max Crew', 'max_crew', 'number', a.max_crew || '')}
    ${adminField('Price (EGP/hr)', 'price_egp_hr', 'number', a.price_egp_hr || '')}
    <div class="admin-form-group">
      <label class="admin-form-label">Amenities (one per line)</label>
      <textarea name="amenities_text" class="admin-form-input" rows="4">${Array.isArray(a.amenities) ? a.amenities.join('\n') : ''}</textarea>
    </div>
    ${adminField('Cover Image URL', 'image_url', 'url', a.image_url || '')}
    <label class="admin-form-check"><input type="checkbox" name="is_active" ${a.is_active !== 0 ? 'checked' : ''}> Active</label>
  `;
}

// ─── Gallery Admin ────────────────────────────────────────────────────────────
async function loadGalleryAdmin() {
  const grid = document.getElementById('gallery-admin-grid');
  if (!grid) return;

  const CATEGORIES = ['fashion','product','portrait','interview','lifestyle','podcast','reel','behind-the-scenes'];

  async function refresh() {
    grid.innerHTML = '<div class="loading-state"><div class="spinner"></div></div>';
    try {
      const items = await adminFetch('/api/admin/gallery');
      if (!items) return;
      if (!items.length) { grid.innerHTML = '<p style="color:var(--fg3)">No gallery items yet.</p>'; return; }
      grid.innerHTML = items.map(item => `
        <div class="admin-gallery-item" style="position:relative;border-radius:8px;overflow:hidden;background:var(--carbon);aspect-ratio:1">
          <img src="${item.image_url}" alt="${escHtml(item.alt_text || item.title || '')}" loading="lazy"
               style="width:100%;height:100%;object-fit:cover;opacity:0.85">
          <div style="position:absolute;inset:0;background:rgba(18,26,54,0.7);opacity:0;transition:.3s;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem"
               class="gallery-admin-overlay">
            <span class="badge">${escHtml(item.category)}</span>
            ${item.is_featured ? '<span class="badge" style="background:rgba(242,182,109,0.2);color:var(--gold)">Featured</span>' : ''}
          </div>
          <div style="position:absolute;top:.5rem;right:.5rem;display:flex;gap:.25rem;z-index:2">
            <button class="admin-btn admin-btn-sm admin-btn-ghost" style="padding:.3em .7em;font-size:.7rem" onclick="editGalleryItem(${item.id})">✎</button>
            <button class="admin-btn admin-btn-sm admin-btn-danger" style="padding:.3em .7em;font-size:.7rem" onclick="deleteGalleryItem(${item.id})">✕</button>
          </div>
        </div>
      `).join('');

      grid.querySelectorAll('.admin-gallery-item').forEach(el => {
        el.addEventListener('mouseenter', () => el.querySelector('.gallery-admin-overlay').style.opacity = '1');
        el.addEventListener('mouseleave', () => el.querySelector('.gallery-admin-overlay').style.opacity = '0');
      });
    } catch {
      grid.innerHTML = '<p style="color:#f87171">Failed to load gallery.</p>';
    }
  }

  window.editGalleryItem = async (id) => {
    const items = await adminFetch('/api/admin/gallery').catch(() => []);
    const item = items?.find(x => x.id === id);
    if (!item) return;
    createModal('Edit Gallery Item', galleryFormHTML(item, CATEGORIES), async (fd) => {
      const data = formDataToObj(fd);
      data.is_featured = !!data.is_featured;
      await adminFetch(`/api/admin/gallery/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      adminToast('Item updated', 'success');
      refresh();
    });
  };

  window.deleteGalleryItem = async (id) => {
    const ok = await adminConfirm('Delete this gallery item?');
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/gallery/${id}`, { method: 'DELETE' });
      adminToast('Item deleted', 'success');
      refresh();
    } catch (err) { adminToast(err.message, 'error'); }
  };

  document.getElementById('add-gallery-btn')?.addEventListener('click', () => {
    createModal('Add Gallery Item', galleryFormHTML({}, CATEGORIES), async (fd) => {
      const data = formDataToObj(fd);
      data.is_featured = !!data.is_featured;
      await adminFetch('/api/admin/gallery', { method: 'POST', body: JSON.stringify(data) });
      adminToast('Item added', 'success');
      refresh();
    });
  });

  refresh();
}

function galleryFormHTML(item = {}, cats = []) {
  return `
    ${adminField('Image URL', 'image_url', 'url', item.image_url || '', true)}
    <div class="admin-form-group">
      <label class="admin-form-label">Category</label>
      <select name="category" class="admin-form-input" required>
        ${cats.map(c => `<option value="${c}" ${item.category===c?'selected':''}>${c}</option>`).join('')}
      </select>
    </div>
    ${adminField('Title (optional)', 'title', 'text', item.title || '')}
    ${adminField('Alt Text', 'alt_text', 'text', item.alt_text || '')}
    <label class="admin-form-check"><input type="checkbox" name="is_featured" ${item.is_featured ? 'checked' : ''}> Featured</label>
  `;
}

// ─── Journal Admin ────────────────────────────────────────────────────────────
async function loadJournalAdmin() {
  const tbody = document.getElementById('journal-tbody');
  if (!tbody) return;

  async function refresh() {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:2rem"><div class="spinner" style="margin:0 auto"></div></td></tr>';
    try {
      const posts = await adminFetch('/api/admin/journal');
      if (!posts) return;
      tbody.innerHTML = posts.map(p => `
        <tr>
          <td>${escHtml(p.title)}</td>
          <td style="color:var(--fg3);font-size:.875rem">${p.published_at ? formatAdminDate(p.published_at) : '—'}</td>
          <td><span class="${p.is_published ? 'admin-status-active' : 'admin-status-inactive'}">${p.is_published ? 'Published' : 'Draft'}</span></td>
          <td>
            <div class="admin-actions">
              <button class="admin-btn admin-btn-sm admin-btn-ghost" onclick="editPost(${p.id})">Edit</button>
              <button class="admin-btn admin-btn-sm admin-btn-danger" onclick="deletePost(${p.id},'${escHtml(p.title)}')">Delete</button>
            </div>
          </td>
        </tr>
      `).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--fg3);padding:2rem">No posts yet.</td></tr>';
    } catch {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#f87171;padding:2rem">Failed to load posts.</td></tr>';
    }
  }

  window.editPost = async (id) => {
    const posts = await adminFetch('/api/admin/journal').catch(() => []);
    const p = posts?.find(x => x.id === id);
    if (!p) return;
    createModal(`Edit — ${p.title}`, postFormHTML(p), async (fd, formEl) => {
      const data = formDataToObj(fd);
      data.tags = (data.tags_text || '').split(',').map(t => t.trim()).filter(Boolean);
      data.is_published = formEl.querySelector('[name=is_published]').checked ? 1 : 0;
      await adminFetch(`/api/admin/journal/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      adminToast('Post updated', 'success');
      refresh();
    });
  };

  window.deletePost = async (id, title) => {
    const ok = await adminConfirm(`Delete post "${title}"?`);
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/journal/${id}`, { method: 'DELETE' });
      adminToast('Post deleted', 'success');
      refresh();
    } catch (err) { adminToast(err.message, 'error'); }
  };

  document.getElementById('add-post-btn')?.addEventListener('click', () => {
    createModal('New Post', postFormHTML({}), async (fd, formEl) => {
      const data = formDataToObj(fd);
      data.tags = (data.tags_text || '').split(',').map(t => t.trim()).filter(Boolean);
      data.is_published = formEl.querySelector('[name=is_published]').checked ? 1 : 0;
      await adminFetch('/api/admin/journal', { method: 'POST', body: JSON.stringify(data) });
      adminToast('Post created', 'success');
      refresh();
    });
  });

  refresh();
}

function postFormHTML(p = {}) {
  return `
    ${adminField('Title', 'title', 'text', p.title || '', true)}
    ${adminField('Slug', 'slug', 'text', p.slug || '')}
    ${adminField('Excerpt', 'excerpt', 'textarea', p.excerpt || '')}
    <div class="admin-form-group">
      <label class="admin-form-label">Body (HTML)</label>
      <textarea name="body" class="admin-form-input" rows="8" style="font-family:monospace;font-size:.8rem">${escHtml(p.body || '')}</textarea>
    </div>
    ${adminField('Cover Image URL', 'cover_image', 'url', p.cover_image || '')}
    ${adminField('Tags (comma-separated)', 'tags_text', 'text', Array.isArray(p.tags) ? p.tags.join(', ') : (p.tags || ''))}
    <label class="admin-form-check"><input type="checkbox" name="is_published" ${p.is_published ? 'checked' : ''}> Published</label>
  `;
}

// ─── Submissions Admin ────────────────────────────────────────────────────────
async function loadSubmissionsAdmin() {
  const list = document.getElementById('submissions-list');
  if (!list) return;

  async function refresh() {
    list.innerHTML = '<div class="loading-state"><div class="spinner"></div></div>';
    try {
      const result = await adminFetch('/api/admin/submissions?limit=50');
      if (!result) return;
      const { submissions } = result;
      if (!submissions.length) {
        list.innerHTML = '<p style="color:var(--fg3);text-align:center;padding:3rem 0">No submissions yet.</p>';
        return;
      }
      list.innerHTML = submissions.map(s => `
        <div class="admin-submission ${s.is_read ? '' : 'unread'}" id="sub-${s.id}">
          <div class="admin-submission-header">
            <div>
              <strong style="color:var(--bone)">${escHtml(s.name)}</strong>
              ${!s.is_read ? '<span class="badge" style="margin-left:.5rem">New</span>' : ''}
              <div style="font-size:.8rem;color:var(--fg3);margin-top:.25rem">${formatAdminDate(s.created_at)}</div>
            </div>
            <div class="admin-actions">
              ${!s.is_read ? `<button class="admin-btn admin-btn-sm admin-btn-ghost" onclick="markRead(${s.id})">Mark Read</button>` : ''}
              <button class="admin-btn admin-btn-sm admin-btn-danger" onclick="deleteSubmission(${s.id})">Delete</button>
            </div>
          </div>
          <div style="margin:.75rem 0;font-size:.875rem;color:var(--fg2);line-height:1.7">${escHtml(s.message)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:1rem;font-size:.8rem;color:var(--fg3)">
            ${s.email ? `<span>✉ <a href="mailto:${escHtml(s.email)}" style="color:var(--gold)">${escHtml(s.email)}</a></span>` : ''}
            ${s.phone ? `<span>📞 ${escHtml(s.phone)}</span>` : ''}
            ${s.service ? `<span>Service: ${escHtml(s.service)}</span>` : ''}
            ${s.branch ? `<span>Branch: ${escHtml(s.branch)}</span>` : ''}
          </div>
        </div>
      `).join('');
    } catch {
      list.innerHTML = '<p style="color:#f87171;text-align:center;padding:2rem">Failed to load submissions.</p>';
    }
  }

  window.markRead = async (id) => {
    try {
      await adminFetch(`/api/admin/submissions/${id}/read`, { method: 'PATCH' });
      const el = document.getElementById(`sub-${id}`);
      if (el) {
        el.classList.remove('unread');
        el.querySelector('[onclick*="markRead"]')?.remove();
        el.querySelector('.badge')?.remove();
      }
    } catch (err) { adminToast(err.message, 'error'); }
  };

  window.deleteSubmission = async (id) => {
    const ok = await adminConfirm('Delete this submission permanently?');
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/submissions/${id}`, { method: 'DELETE' });
      document.getElementById(`sub-${id}`)?.remove();
      adminToast('Deleted', 'success');
    } catch (err) { adminToast(err.message, 'error'); }
  };

  refresh();
}

// ─── SEO Admin ────────────────────────────────────────────────────────────────
async function loadSEOAdmin() {
  const form = document.getElementById('seo-form');
  const pageSelect = document.getElementById('seo-page-select');
  if (!form || !pageSelect) return;

  let currentPage = pageSelect.value;

  async function loadPage(slug) {
    try {
      const rows = await adminFetch('/api/admin/seo');
      const row = rows?.find(r => r.page_slug === slug) || {};
      ['title','description','og_title','og_description','og_image','twitter_title','twitter_description','canonical_url'].forEach(key => {
        const el = form.querySelector(`[name="${key}"]`);
        if (el) el.value = row[key] || '';
      });
    } catch {}
  }

  pageSelect.addEventListener('change', () => {
    currentPage = pageSelect.value;
    loadPage(currentPage);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    const data = formDataToObj(new FormData(form));
    try {
      await adminFetch(`/api/admin/seo/${currentPage}`, { method: 'PUT', body: JSON.stringify(data) });
      adminToast('SEO updated', 'success');
    } catch (err) {
      adminToast(err.message || 'Save failed', 'error');
    } finally {
      btn.disabled = false;
    }
  });

  loadPage(currentPage);
}

// ─── Change Password ──────────────────────────────────────────────────────────
function initChangePassword() {
  const form = document.getElementById('change-password-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    const data = formDataToObj(new FormData(form));
    if (data.new_password !== data.confirm_password) {
      adminToast('New passwords do not match', 'error');
      btn.disabled = false;
      return;
    }
    try {
      await adminFetch('/api/admin/auth/password', { method: 'PUT', body: JSON.stringify(data) });
      adminToast('Password changed successfully', 'success');
      form.reset();
    } catch (err) {
      adminToast(err.message || 'Failed to change password', 'error');
    } finally {
      btn.disabled = false;
    }
  });
}

// ─── Login Page ───────────────────────────────────────────────────────────────
function initLoginPage() {
  const form = document.getElementById('login-form');
  if (!form) return;

  // Already logged in?
  if (getToken()) {
    adminFetch('/api/admin/auth/verify').then(ok => {
      if (ok) window.location.href = '/admin/dashboard.html';
    }).catch(() => {});
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type=submit]');
    const errEl = document.getElementById('login-error');
    btn.disabled = true;
    if (errEl) errEl.textContent = '';

    const data = formDataToObj(new FormData(form));
    const turnstile = window.turnstile?.getResponse();
    if (turnstile) data['cf-turnstile-response'] = turnstile;

    try {
      const res = await fetch(`${ADMIN_API}/api/admin/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Login failed');
      setToken(json.token);
      window.location.href = '/admin/dashboard.html';
    } catch (err) {
      if (errEl) errEl.textContent = err.message;
      btn.disabled = false;
      window.turnstile?.reset();
    }
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formDataToObj(fd) {
  const obj = {};
  fd.forEach((v, k) => { obj[k] = v; });
  return obj;
}

function adminField(label, name, type = 'text', value = '', required = false) {
  const isTextarea = type === 'textarea';
  return `
    <div class="admin-form-group">
      <label class="admin-form-label">${label}${required ? ' *' : ''}</label>
      ${isTextarea
        ? `<textarea name="${name}" class="admin-form-input" rows="3" ${required ? 'required' : ''}>${escHtml(value)}</textarea>`
        : `<input type="${type}" name="${name}" value="${escHtml(value)}" class="admin-form-input" ${required ? 'required' : ''}>`
      }
    </div>
  `;
}

function formatAdminDate(iso) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }); }
  catch { return iso; }
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  const path = window.location.pathname;

  if (path.endsWith('/admin/') || path.endsWith('/admin/index.html')) {
    initLoginPage();
    return;
  }

  const authed = await requireAdminAuth();
  if (!authed) return;

  markActiveNav();
  initLogout();

  if (path.includes('dashboard'))    loadDashboard();
  if (path.includes('settings'))     { loadSettings(); initChangePassword(); }
  if (path.includes('/admin/services')) loadServicesAdmin();
  if (path.includes('/admin/areas'))    loadAreasAdmin();
  if (path.includes('gallery'))      loadGalleryAdmin();
  if (path.includes('journal'))      loadJournalAdmin();
  if (path.includes('submissions'))  loadSubmissionsAdmin();
  if (path.includes('seo'))          loadSEOAdmin();
});
