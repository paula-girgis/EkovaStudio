/**
 * ékovâ studios — Cloudflare Worker API
 * Handles all backend logic: public API, admin API, auth, caching, security.
 */

// ─── Constants ─────────────────────────────────────────────────────────────────
const CACHE_TTL = 300;          // 5 minutes for public API responses
const RATE_LIMIT_WINDOW = 900;  // 15 minutes window for login attempts
const RATE_LIMIT_MAX = 10;      // max login attempts per window
const JWT_EXPIRY = 86400;       // 24 hours in seconds
const MAX_BODY_SIZE = 32768;    // 32KB max request body

// ─── CORS ──────────────────────────────────────────────────────────────────────
function corsHeaders(env, request) {
  const origin = request.headers.get('Origin') || '';
  const allowed = [
    env.CORS_ORIGIN,
    'http://localhost:3000',
    'http://localhost:8787',
    'http://127.0.0.1:8787',
  ].filter(Boolean);
  const allowOrigin = allowed.includes(origin) ? origin : (env.CORS_ORIGIN || '*');
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
  };
}

function securityHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
  };
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...securityHeaders(),
      ...extraHeaders,
    },
  });
}

function errorResponse(message, status = 400, extraHeaders = {}) {
  return jsonResponse({ success: false, error: message }, status, extraHeaders);
}

// ─── JWT ───────────────────────────────────────────────────────────────────────
async function createJWT(payload, secret) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const claims = { ...payload, iat: now, exp: now + JWT_EXPIRY };
  const enc = (obj) => btoa(JSON.stringify(obj)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const data = `${enc(header)}.${enc(claims)}`;
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${data}.${sigB64}`;
}

async function verifyJWT(token, secret) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const data = `${headerB64}.${payloadB64}`;
    const key = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
    );
    const sigBytes = Uint8Array.from(
      atob(sigB64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)
    );
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, new TextEncoder().encode(data));
    if (!valid) return null;
    const payload = JSON.parse(atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

// ─── Password Hashing (PBKDF2 via Web Crypto) ──────────────────────────────────
async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
    keyMaterial, 256
  );
  return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateSalt() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(b => b.toString(16).padStart(2, '0')).join('');
}

// ─── Auth Middleware ────────────────────────────────────────────────────────────
async function requireAuth(request, env) {
  const auth = request.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  return await verifyJWT(token, env.JWT_SECRET);
}

// ─── Rate Limiting (D1-based) ──────────────────────────────────────────────────
async function checkRateLimit(env, key) {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - RATE_LIMIT_WINDOW;
  await env.DB.prepare(
    `DELETE FROM rate_limits WHERE window_start < ?`
  ).bind(String(windowStart)).run();

  const row = await env.DB.prepare(
    `SELECT attempts, blocked_until FROM rate_limits WHERE key = ?`
  ).bind(key).first();

  if (row?.blocked_until && now < parseInt(row.blocked_until)) {
    return { allowed: false, retryAfter: parseInt(row.blocked_until) - now };
  }

  if (!row) {
    await env.DB.prepare(
      `INSERT INTO rate_limits (key, attempts, window_start) VALUES (?, 1, ?)`
    ).bind(key, String(now)).run();
    return { allowed: true };
  }

  const attempts = (row.attempts || 0) + 1;
  if (attempts >= RATE_LIMIT_MAX) {
    const blockedUntil = now + RATE_LIMIT_WINDOW;
    await env.DB.prepare(
      `UPDATE rate_limits SET attempts = ?, blocked_until = ? WHERE key = ?`
    ).bind(attempts, String(blockedUntil), key).run();
    return { allowed: false, retryAfter: RATE_LIMIT_WINDOW };
  }

  await env.DB.prepare(
    `UPDATE rate_limits SET attempts = ? WHERE key = ?`
  ).bind(attempts, key).run();
  return { allowed: true };
}

async function clearRateLimit(env, key) {
  await env.DB.prepare(`DELETE FROM rate_limits WHERE key = ?`).bind(key).run();
}

// ─── Input Sanitization ────────────────────────────────────────────────────────
function sanitizeText(str, maxLen = 500) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function sanitizeHtml(str, maxLen = 50000) {
  if (typeof str !== 'string') return '';
  // Allow safe HTML tags for rich content, strip dangerous ones
  return str
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/javascript:/gi, '')
    .trim()
    .slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  return /^[+\d\s\-()]{7,20}$/.test(phone);
}

// ─── Turnstile Verification ────────────────────────────────────────────────────
async function verifyTurnstile(token, secret, ip) {
  if (!secret || !token) return !secret; // skip if not configured
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, response: token, remoteip: ip }),
  });
  const data = await res.json();
  return data.success === true;
}

// ─── Cache Helpers ─────────────────────────────────────────────────────────────
async function getCached(cache, key) {
  try { return await cache.match(new Request(`https://cache.local/${key}`)); }
  catch { return null; }
}

async function setCached(cache, key, data, ttl = CACHE_TTL) {
  try {
    const resp = new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${ttl}`,
      },
    });
    await cache.put(new Request(`https://cache.local/${key}`), resp);
  } catch {}
}

async function invalidateCache(cache, ...keys) {
  for (const key of keys) {
    try { await cache.delete(new Request(`https://cache.local/${key}`)); } catch {}
  }
}

// ─── Body Parser ───────────────────────────────────────────────────────────────
async function parseBody(request) {
  const ct = request.headers.get('Content-Type') || '';
  if (!ct.includes('application/json')) return {};
  const text = await request.text();
  if (text.length > MAX_BODY_SIZE) throw new Error('Request body too large');
  try { return JSON.parse(text); } catch { return {}; }
}

// ─── Router ────────────────────────────────────────────────────────────────────
export default {
  async fetch(request, env, ctx) {
    const cache = caches.default;
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const cors = corsHeaders(env, request);

    // Preflight
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      // ── Public API ──────────────────────────────────────────────────────────

      if (path === '/api/health' && method === 'GET') {
        return jsonResponse({ ok: true }, 200, cors);
      }

      if (path === '/api/settings' && method === 'GET') {
        return await handleGetSettings(env, cache, cors);
      }

      if (path === '/api/seo' && method === 'GET') {
        const slug = url.searchParams.get('page') || 'home';
        return await handleGetSEO(env, cache, cors, slug);
      }

      if (path === '/api/services' && method === 'GET') {
        return await handleGetServices(env, cache, cors, url);
      }

      if (path === '/api/branches' && method === 'GET') {
        return await handleGetBranches(env, cache, cors);
      }

      if (path === '/api/areas' && method === 'GET') {
        return await handleGetAreas(env, cache, cors, url);
      }

      if (path.match(/^\/api\/areas\/[^/]+$/) && method === 'GET') {
        const slug = path.split('/').pop();
        return await handleGetArea(env, cache, cors, slug);
      }

      if (path === '/api/gallery' && method === 'GET') {
        return await handleGetGallery(env, cache, cors, url);
      }

      if (path === '/api/journal' && method === 'GET') {
        return await handleGetJournal(env, cache, cors, url);
      }

      if (path.match(/^\/api\/journal\/[^/]+$/) && method === 'GET') {
        const slug = path.split('/').pop();
        return await handleGetJournalPost(env, cache, cors, slug);
      }

      if (path === '/api/contact' && method === 'POST') {
        return await handleContact(request, env, cors, ip);
      }

      // ── Admin Auth ──────────────────────────────────────────────────────────

      if (path === '/api/admin/auth/login' && method === 'POST') {
        return await handleAdminLogin(request, env, cors, ip);
      }

      if (path === '/api/admin/auth/verify' && method === 'GET') {
        const user = await requireAuth(request, env);
        if (!user) return errorResponse('Unauthorized', 401, cors);
        return jsonResponse({ success: true, user: { id: user.id, username: user.username } }, 200, cors);
      }

      if (path === '/api/admin/setup' && method === 'POST') {
        return await handleAdminSetup(request, env, cors);
      }

      // ── Admin Routes (require auth) ─────────────────────────────────────────
      if (path.startsWith('/api/admin/')) {
        const user = await requireAuth(request, env);
        if (!user) return errorResponse('Unauthorized', 401, cors);
        return await handleAdminRoute(path, method, request, env, cache, cors, user);
      }

      return errorResponse('Not found', 404, cors);
    } catch (err) {
      console.error('Worker error:', err);
      return errorResponse('Internal server error', 500, cors);
    }
  },
};

// ─── Public Handlers ───────────────────────────────────────────────────────────

async function handleGetSettings(env, cache, cors) {
  const cacheKey = 'public:settings';
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_TTL}` } });

  const rows = await env.DB.prepare(
    `SELECT key, value FROM settings ORDER BY group_name, sort_order`
  ).all();

  const settings = {};
  for (const row of rows.results) settings[row.key] = row.value;
  await setCached(cache, cacheKey, settings);
  return jsonResponse(settings, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetSEO(env, cache, cors, slug) {
  const cacheKey = `public:seo:${slug}`;
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  const row = await env.DB.prepare(`SELECT * FROM seo WHERE page_slug = ?`).bind(slug).first();
  if (!row) return errorResponse('Not found', 404, cors);
  await setCached(cache, cacheKey, row);
  return jsonResponse(row, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetServices(env, cache, cors, url) {
  const category = url.searchParams.get('category') || '';
  const cacheKey = `public:services:${category}`;
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  let query = `SELECT id, slug, category, name, description, features, image_url, sort_order FROM services WHERE is_active = 1`;
  const params = [];
  if (category) { query += ` AND category = ?`; params.push(category); }
  query += ` ORDER BY sort_order`;

  const rows = await env.DB.prepare(query).bind(...params).all();
  const services = rows.results.map(s => ({ ...s, features: tryParseJSON(s.features, []) }));
  await setCached(cache, cacheKey, services);
  return jsonResponse(services, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetBranches(env, cache, cors) {
  const cached = await getCached(cache, 'public:branches');
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  const rows = await env.DB.prepare(
    `SELECT id, slug, name, address, phone, whatsapp, maps_url FROM branches WHERE is_active = 1 ORDER BY sort_order`
  ).all();
  await setCached(cache, 'public:branches', rows.results);
  return jsonResponse(rows.results, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetAreas(env, cache, cors, url) {
  const branchSlug = url.searchParams.get('branch') || '';
  const cacheKey = `public:areas:${branchSlug}`;
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  let query = `
    SELECT a.id, a.slug, a.name, a.description, a.size_sqm, a.max_crew,
           a.amenities, a.price_egp_hr, a.image_url, a.gallery_json,
           b.name as branch_name, b.slug as branch_slug
    FROM areas a
    JOIN branches b ON b.id = a.branch_id
    WHERE a.is_active = 1`;
  const params = [];
  if (branchSlug) { query += ` AND b.slug = ?`; params.push(branchSlug); }
  query += ` ORDER BY a.sort_order`;

  const rows = await env.DB.prepare(query).bind(...params).all();
  const areas = rows.results.map(a => ({
    ...a,
    amenities: tryParseJSON(a.amenities, []),
    gallery_json: tryParseJSON(a.gallery_json, []),
  }));
  await setCached(cache, cacheKey, areas);
  return jsonResponse(areas, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetArea(env, cache, cors, slug) {
  const cacheKey = `public:area:${slug}`;
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  const row = await env.DB.prepare(`
    SELECT a.*, b.name as branch_name, b.slug as branch_slug, b.phone as branch_phone, b.whatsapp as branch_whatsapp
    FROM areas a JOIN branches b ON b.id = a.branch_id
    WHERE a.slug = ? AND a.is_active = 1
  `).bind(slug).first();
  if (!row) return errorResponse('Not found', 404, cors);
  const area = { ...row, amenities: tryParseJSON(row.amenities, []), gallery_json: tryParseJSON(row.gallery_json, []) };
  await setCached(cache, cacheKey, area);
  return jsonResponse(area, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetGallery(env, cache, cors, url) {
  const category = url.searchParams.get('category') || '';
  const featured = url.searchParams.get('featured') || '';
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '24'), 100);
  const offset = parseInt(url.searchParams.get('offset') || '0');
  const cacheKey = `public:gallery:${category}:${featured}:${limit}:${offset}`;
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  let query = `SELECT id, title, category, image_url, alt_text, is_featured FROM gallery WHERE 1=1`;
  const params = [];
  if (category) { query += ` AND category = ?`; params.push(category); }
  if (featured === '1') { query += ` AND is_featured = 1`; }
  query += ` ORDER BY is_featured DESC, sort_order LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const rows = await env.DB.prepare(query).bind(...params).all();
  await setCached(cache, cacheKey, rows.results);
  return jsonResponse(rows.results, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetJournal(env, cache, cors, url) {
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '9'), 50);
  const offset = parseInt(url.searchParams.get('offset') || '0');
  const cacheKey = `public:journal:${limit}:${offset}`;
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  const rows = await env.DB.prepare(`
    SELECT id, slug, title, excerpt, cover_image, tags, published_at
    FROM journal_posts WHERE is_published = 1
    ORDER BY published_at DESC LIMIT ? OFFSET ?
  `).bind(limit, offset).all();
  const posts = rows.results.map(p => ({ ...p, tags: tryParseJSON(p.tags, []) }));
  await setCached(cache, cacheKey, posts);
  return jsonResponse(posts, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleGetJournalPost(env, cache, cors, slug) {
  const cacheKey = `public:journal:post:${slug}`;
  const cached = await getCached(cache, cacheKey);
  if (cached) return new Response(cached.body, { headers: { ...cors, 'Content-Type': 'application/json' } });

  const row = await env.DB.prepare(`
    SELECT id, slug, title, excerpt, body, cover_image, tags, published_at
    FROM journal_posts WHERE slug = ? AND is_published = 1
  `).bind(slug).first();
  if (!row) return errorResponse('Not found', 404, cors);
  const post = { ...row, tags: tryParseJSON(row.tags, []) };
  await setCached(cache, cacheKey, post);
  return jsonResponse(post, 200, { ...cors, 'Cache-Control': `public, max-age=${CACHE_TTL}` });
}

async function handleContact(request, env, cors, ip) {
  // Rate limit by IP
  const rl = await checkRateLimit(env, `contact:${ip}`);
  if (!rl.allowed) {
    return errorResponse('Too many requests. Please try again later.', 429, {
      ...cors, 'Retry-After': String(rl.retryAfter)
    });
  }

  let body;
  try { body = await parseBody(request); }
  catch { return errorResponse('Invalid request body', 400, cors); }

  const name    = sanitizeText(body.name, 100);
  const email   = sanitizeText(body.email, 100);
  const phone   = sanitizeText(body.phone, 30);
  const service = sanitizeText(body.service, 60);
  const branch  = sanitizeText(body.branch, 60);
  const message = sanitizeText(body.message, 2000);
  const turnstileToken = body['cf-turnstile-response'] || body.turnstile_token || '';

  if (!name) return errorResponse('Name is required', 400, cors);
  if (!message || message.length < 5) return errorResponse('Message is required', 400, cors);
  if (email && !isValidEmail(email)) return errorResponse('Invalid email address', 400, cors);
  if (phone && !isValidPhone(phone)) return errorResponse('Invalid phone number', 400, cors);

  if (env.TURNSTILE_SECRET) {
    const valid = await verifyTurnstile(turnstileToken, env.TURNSTILE_SECRET, ip);
    if (!valid) return errorResponse('Bot verification failed', 400, cors);
  }

  await env.DB.prepare(`
    INSERT INTO contact_submissions (name, email, phone, service, branch, message, ip_address)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(name, email || null, phone || null, service || null, branch || null, message, ip).run();

  return jsonResponse({ success: true, message: 'Your message has been received. We\'ll be in touch shortly.' }, 200, cors);
}

// ─── Admin Auth Handlers ───────────────────────────────────────────────────────

async function handleAdminLogin(request, env, cors, ip) {
  const rl = await checkRateLimit(env, `login:${ip}`);
  if (!rl.allowed) {
    return errorResponse('Too many login attempts. Try again later.', 429, {
      ...cors, 'Retry-After': String(rl.retryAfter)
    });
  }

  let body;
  try { body = await parseBody(request); }
  catch { return errorResponse('Invalid request', 400, cors); }

  const username = sanitizeText(body.username || '', 60);
  const password = body.password || '';
  const turnstileToken = body['cf-turnstile-response'] || '';

  if (!username || !password) return errorResponse('Username and password are required', 400, cors);

  if (env.TURNSTILE_SECRET) {
    const valid = await verifyTurnstile(turnstileToken, env.TURNSTILE_SECRET, ip);
    if (!valid) return errorResponse('Bot verification failed', 400, cors);
  }

  const user = await env.DB.prepare(
    `SELECT id, username, email, password_hash, password_salt, is_active FROM admin_users WHERE username = ? COLLATE NOCASE`
  ).bind(username).first();

  if (!user || !user.is_active) {
    return errorResponse('Invalid credentials', 401, cors);
  }

  const hash = await hashPassword(password, user.password_salt);
  if (hash !== user.password_hash) {
    return errorResponse('Invalid credentials', 401, cors);
  }

  await clearRateLimit(env, `login:${ip}`);
  await env.DB.prepare(`UPDATE admin_users SET last_login = datetime('now') WHERE id = ?`).bind(user.id).run();

  const token = await createJWT({ id: user.id, username: user.username, email: user.email }, env.JWT_SECRET);
  return jsonResponse({ success: true, token, user: { id: user.id, username: user.username } }, 200, cors);
}

async function handleAdminSetup(request, env, cors) {
  let body;
  try { body = await parseBody(request); }
  catch { return errorResponse('Invalid request', 400, cors); }

  const setupKey = body.setup_key || '';
  if (!env.ADMIN_SETUP_KEY || setupKey !== env.ADMIN_SETUP_KEY) {
    return errorResponse('Invalid setup key', 403, cors);
  }

  const existing = await env.DB.prepare(`SELECT id FROM admin_users LIMIT 1`).first();
  if (existing) return errorResponse('Admin already exists. Use the login endpoint.', 400, cors);

  const username = sanitizeText(body.username || '', 60);
  const email    = sanitizeText(body.email || '', 100);
  const password = body.password || '';

  if (!username || username.length < 3) return errorResponse('Username must be at least 3 characters', 400, cors);
  if (!email || !isValidEmail(email)) return errorResponse('Valid email required', 400, cors);
  if (!password || password.length < 12) return errorResponse('Password must be at least 12 characters', 400, cors);

  const salt = generateSalt();
  const hash = await hashPassword(password, salt);

  await env.DB.prepare(`
    INSERT INTO admin_users (username, email, password_hash, password_salt) VALUES (?, ?, ?, ?)
  `).bind(username, email, hash, salt).run();

  return jsonResponse({ success: true, message: 'Admin account created. You can now log in.' }, 201, cors);
}

// ─── Admin Route Dispatcher ────────────────────────────────────────────────────

async function handleAdminRoute(path, method, request, env, cache, cors, user) {
  // Dashboard
  if (path === '/api/admin/dashboard' && method === 'GET') {
    return await adminDashboard(env, cors);
  }

  // Settings
  if (path === '/api/admin/settings' && method === 'GET') {
    return await adminGetSettings(env, cors);
  }
  if (path === '/api/admin/settings' && method === 'PUT') {
    return await adminUpdateSettings(request, env, cache, cors);
  }

  // Services
  if (path === '/api/admin/services' && method === 'GET') {
    return await adminGetServices(env, cors);
  }
  if (path === '/api/admin/services' && method === 'POST') {
    return await adminCreateService(request, env, cache, cors);
  }
  if (path.match(/^\/api\/admin\/services\/\d+$/) && method === 'PUT') {
    return await adminUpdateService(request, env, cache, cors, path.split('/').pop());
  }
  if (path.match(/^\/api\/admin\/services\/\d+$/) && method === 'DELETE') {
    return await adminDeleteService(env, cache, cors, path.split('/').pop());
  }

  // Branches
  if (path === '/api/admin/branches' && method === 'GET') {
    return await adminGetBranches(env, cors);
  }
  if (path === '/api/admin/branches' && method === 'POST') {
    return await adminCreateBranch(request, env, cache, cors);
  }
  if (path.match(/^\/api\/admin\/branches\/\d+$/) && method === 'PUT') {
    return await adminUpdateBranch(request, env, cache, cors, path.split('/').pop());
  }

  // Areas
  if (path === '/api/admin/areas' && method === 'GET') {
    return await adminGetAreas(env, cors);
  }
  if (path === '/api/admin/areas' && method === 'POST') {
    return await adminCreateArea(request, env, cache, cors);
  }
  if (path.match(/^\/api\/admin\/areas\/\d+$/) && method === 'PUT') {
    return await adminUpdateArea(request, env, cache, cors, path.split('/').pop());
  }
  if (path.match(/^\/api\/admin\/areas\/\d+$/) && method === 'DELETE') {
    return await adminDeleteArea(env, cache, cors, path.split('/').pop());
  }

  // Gallery
  if (path === '/api/admin/gallery' && method === 'GET') {
    return await adminGetGallery(env, cors);
  }
  if (path === '/api/admin/gallery' && method === 'POST') {
    return await adminCreateGalleryItem(request, env, cache, cors);
  }
  if (path.match(/^\/api\/admin\/gallery\/\d+$/) && method === 'PUT') {
    return await adminUpdateGalleryItem(request, env, cache, cors, path.split('/').pop());
  }
  if (path.match(/^\/api\/admin\/gallery\/\d+$/) && method === 'DELETE') {
    return await adminDeleteGalleryItem(env, cache, cors, path.split('/').pop());
  }

  // Journal
  if (path === '/api/admin/journal' && method === 'GET') {
    return await adminGetJournal(env, cors);
  }
  if (path === '/api/admin/journal' && method === 'POST') {
    return await adminCreatePost(request, env, cache, cors);
  }
  if (path.match(/^\/api\/admin\/journal\/\d+$/) && method === 'PUT') {
    return await adminUpdatePost(request, env, cache, cors, path.split('/').pop());
  }
  if (path.match(/^\/api\/admin\/journal\/\d+$/) && method === 'DELETE') {
    return await adminDeletePost(env, cache, cors, path.split('/').pop());
  }

  // SEO
  if (path === '/api/admin/seo' && method === 'GET') {
    return await adminGetSEO(env, cors);
  }
  if (path.match(/^\/api\/admin\/seo\/[^/]+$/) && method === 'PUT') {
    return await adminUpdateSEO(request, env, cache, cors, path.split('/').pop());
  }

  // Submissions
  if (path === '/api/admin/submissions' && method === 'GET') {
    return await adminGetSubmissions(env, cors, new URL(request.url));
  }
  if (path.match(/^\/api\/admin\/submissions\/\d+$/) && method === 'DELETE') {
    return await adminDeleteSubmission(env, cors, path.split('/').pop());
  }
  if (path.match(/^\/api\/admin\/submissions\/\d+\/read$/) && method === 'PATCH') {
    return await adminMarkSubmissionRead(env, cors, path.split('/')[4]);
  }

  // Change password
  if (path === '/api/admin/auth/password' && method === 'PUT') {
    return await adminChangePassword(request, env, cors, user);
  }

  return errorResponse('Not found', 404, cors);
}

// ─── Admin CRUD Handlers ───────────────────────────────────────────────────────

async function adminDashboard(env, cors) {
  const [services, areas, gallery, posts, submissions, unread] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) as c FROM services WHERE is_active = 1`).first(),
    env.DB.prepare(`SELECT COUNT(*) as c FROM areas WHERE is_active = 1`).first(),
    env.DB.prepare(`SELECT COUNT(*) as c FROM gallery`).first(),
    env.DB.prepare(`SELECT COUNT(*) as c FROM journal_posts WHERE is_published = 1`).first(),
    env.DB.prepare(`SELECT COUNT(*) as c FROM contact_submissions`).first(),
    env.DB.prepare(`SELECT COUNT(*) as c FROM contact_submissions WHERE is_read = 0`).first(),
  ]);
  return jsonResponse({
    services: services?.c || 0,
    areas: areas?.c || 0,
    gallery: gallery?.c || 0,
    posts: posts?.c || 0,
    submissions: submissions?.c || 0,
    unread_submissions: unread?.c || 0,
  }, 200, cors);
}

async function adminGetSettings(env, cors) {
  const rows = await env.DB.prepare(
    `SELECT key, value, label, type, group_name, sort_order FROM settings ORDER BY group_name, sort_order`
  ).all();
  return jsonResponse(rows.results, 200, cors);
}

async function adminUpdateSettings(request, env, cache, cors) {
  const body = await parseBody(request);
  const updates = body.settings || {};
  const stmt = env.DB.prepare(
    `UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ?`
  );
  const batch = Object.entries(updates).map(([key, value]) =>
    stmt.bind(sanitizeText(String(value), 2000), sanitizeText(key, 100))
  );
  if (batch.length) await env.DB.batch(batch);
  await invalidateCache(cache, 'public:settings', ...Object.keys(updates).map(k => `public:seo:*`));
  return jsonResponse({ success: true }, 200, cors);
}

async function adminGetServices(env, cors) {
  const rows = await env.DB.prepare(
    `SELECT * FROM services ORDER BY sort_order`
  ).all();
  return jsonResponse(rows.results.map(s => ({ ...s, features: tryParseJSON(s.features, []) })), 200, cors);
}

async function adminCreateService(request, env, cache, cors) {
  const b = await parseBody(request);
  const slug     = sanitizeText(b.slug || generateSlug(b.name || ''), 80);
  const name     = sanitizeText(b.name || '', 100);
  const category = sanitizeText(b.category || '', 30);
  const desc     = sanitizeText(b.description || '', 1000);
  const features = JSON.stringify(Array.isArray(b.features) ? b.features.map(f => sanitizeText(f, 200)) : []);
  const imageUrl = sanitizeText(b.image_url || '', 500);

  if (!name || !category) return errorResponse('Name and category required', 400, cors);

  await env.DB.prepare(`
    INSERT INTO services (slug, category, name, description, features, image_url, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order),0)+1 FROM services))
  `).bind(slug, category, name, desc, features, imageUrl).run();

  await invalidateCache(cache, `public:services:`, `public:services:${category}`);
  return jsonResponse({ success: true }, 201, cors);
}

async function adminUpdateService(request, env, cache, cors, id) {
  const b = await parseBody(request);
  const row = await env.DB.prepare(`SELECT * FROM services WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);

  const name     = sanitizeText(b.name || row.name, 100);
  const category = sanitizeText(b.category || row.category, 30);
  const desc     = sanitizeText(b.description ?? row.description, 1000);
  const features = b.features !== undefined ? JSON.stringify(b.features.map(f => sanitizeText(f, 200))) : row.features;
  const imageUrl = sanitizeText(b.image_url ?? row.image_url, 500);
  const isActive = b.is_active !== undefined ? (b.is_active ? 1 : 0) : row.is_active;

  await env.DB.prepare(`
    UPDATE services SET name=?, category=?, description=?, features=?, image_url=?, is_active=?, updated_at=datetime('now') WHERE id=?
  `).bind(name, category, desc, features, imageUrl, isActive, id).run();

  await invalidateCache(cache, `public:services:`, `public:services:${category}`, `public:services:${row.category}`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminDeleteService(env, cache, cors, id) {
  const row = await env.DB.prepare(`SELECT category FROM services WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);
  await env.DB.prepare(`DELETE FROM services WHERE id = ?`).bind(id).run();
  await invalidateCache(cache, `public:services:`, `public:services:${row.category}`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminGetBranches(env, cors) {
  const rows = await env.DB.prepare(`SELECT * FROM branches ORDER BY sort_order`).all();
  return jsonResponse(rows.results, 200, cors);
}

async function adminCreateBranch(request, env, cache, cors) {
  const b = await parseBody(request);
  const slug    = sanitizeText(b.slug || generateSlug(b.name || ''), 80);
  const name    = sanitizeText(b.name || '', 100);
  const address = sanitizeText(b.address || '', 500);
  const phone   = sanitizeText(b.phone || '', 30);
  const wa      = sanitizeText(b.whatsapp || '', 30);
  if (!name) return errorResponse('Name required', 400, cors);
  await env.DB.prepare(`
    INSERT INTO branches (slug, name, address, phone, whatsapp, sort_order)
    VALUES (?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order),0)+1 FROM branches))
  `).bind(slug, name, address, phone, wa).run();
  await invalidateCache(cache, 'public:branches');
  return jsonResponse({ success: true }, 201, cors);
}

async function adminUpdateBranch(request, env, cache, cors, id) {
  const b = await parseBody(request);
  const row = await env.DB.prepare(`SELECT * FROM branches WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);
  await env.DB.prepare(`
    UPDATE branches SET name=?, address=?, phone=?, whatsapp=?, maps_url=?, is_active=?, updated_at=datetime('now') WHERE id=?
  `).bind(
    sanitizeText(b.name ?? row.name, 100),
    sanitizeText(b.address ?? row.address, 500),
    sanitizeText(b.phone ?? row.phone, 30),
    sanitizeText(b.whatsapp ?? row.whatsapp, 30),
    sanitizeText(b.maps_url ?? row.maps_url, 500),
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : row.is_active,
    id
  ).run();
  await invalidateCache(cache, 'public:branches');
  return jsonResponse({ success: true }, 200, cors);
}

async function adminGetAreas(env, cors) {
  const rows = await env.DB.prepare(`
    SELECT a.*, b.name as branch_name FROM areas a JOIN branches b ON b.id = a.branch_id ORDER BY a.sort_order
  `).all();
  return jsonResponse(rows.results.map(a => ({ ...a, amenities: tryParseJSON(a.amenities, []), gallery_json: tryParseJSON(a.gallery_json, []) })), 200, cors);
}

async function adminCreateArea(request, env, cache, cors) {
  const b = await parseBody(request);
  const slug    = sanitizeText(b.slug || generateSlug(b.name || ''), 80);
  const name    = sanitizeText(b.name || '', 100);
  const branchId = parseInt(b.branch_id) || 0;
  const desc    = sanitizeText(b.description || '', 1000);
  const amenities = JSON.stringify(Array.isArray(b.amenities) ? b.amenities.map(a => sanitizeText(a, 100)) : []);
  const gallery = JSON.stringify(Array.isArray(b.gallery_json) ? b.gallery_json.map(u => sanitizeText(u, 500)) : []);
  const imageUrl = sanitizeText(b.image_url || '', 500);
  const price = parseInt(b.price_egp_hr) || null;
  const size  = parseInt(b.size_sqm) || null;
  const crew  = parseInt(b.max_crew) || null;

  if (!name || !branchId) return errorResponse('Name and branch_id required', 400, cors);

  await env.DB.prepare(`
    INSERT INTO areas (branch_id, slug, name, description, size_sqm, max_crew, amenities, price_egp_hr, image_url, gallery_json, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order),0)+1 FROM areas))
  `).bind(branchId, slug, name, desc, size, crew, amenities, price, imageUrl, gallery).run();

  await invalidateCache(cache, 'public:areas:', `public:areas:`);
  return jsonResponse({ success: true }, 201, cors);
}

async function adminUpdateArea(request, env, cache, cors, id) {
  const b = await parseBody(request);
  const row = await env.DB.prepare(`SELECT * FROM areas WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);

  const amenities = b.amenities !== undefined ? JSON.stringify(b.amenities.map(a => sanitizeText(a, 100))) : row.amenities;
  const gallery   = b.gallery_json !== undefined ? JSON.stringify(b.gallery_json.map(u => sanitizeText(u, 500))) : row.gallery_json;

  await env.DB.prepare(`
    UPDATE areas SET name=?, description=?, size_sqm=?, max_crew=?, amenities=?, price_egp_hr=?,
    image_url=?, gallery_json=?, is_active=?, updated_at=datetime('now') WHERE id=?
  `).bind(
    sanitizeText(b.name ?? row.name, 100),
    sanitizeText(b.description ?? row.description, 1000),
    parseInt(b.size_sqm ?? row.size_sqm) || null,
    parseInt(b.max_crew ?? row.max_crew) || null,
    amenities,
    parseInt(b.price_egp_hr ?? row.price_egp_hr) || null,
    sanitizeText(b.image_url ?? row.image_url, 500),
    gallery,
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : row.is_active,
    id
  ).run();

  await invalidateCache(cache, 'public:areas:', `public:area:${row.slug}`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminDeleteArea(env, cache, cors, id) {
  const row = await env.DB.prepare(`SELECT slug FROM areas WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);
  await env.DB.prepare(`DELETE FROM areas WHERE id = ?`).bind(id).run();
  await invalidateCache(cache, 'public:areas:', `public:area:${row.slug}`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminGetGallery(env, cors) {
  const rows = await env.DB.prepare(`SELECT * FROM gallery ORDER BY sort_order`).all();
  return jsonResponse(rows.results, 200, cors);
}

async function adminCreateGalleryItem(request, env, cache, cors) {
  const b = await parseBody(request);
  const imageUrl = sanitizeText(b.image_url || '', 500);
  const category = sanitizeText(b.category || '', 60);
  const title    = sanitizeText(b.title || '', 200);
  const alt      = sanitizeText(b.alt_text || '', 200);
  const featured = b.is_featured ? 1 : 0;

  if (!imageUrl || !category) return errorResponse('image_url and category required', 400, cors);

  await env.DB.prepare(`
    INSERT INTO gallery (title, category, image_url, alt_text, is_featured, sort_order)
    VALUES (?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order),0)+1 FROM gallery))
  `).bind(title, category, imageUrl, alt, featured).run();

  await invalidateCache(cache, `public:gallery:`, `public:gallery:${category}`);
  return jsonResponse({ success: true }, 201, cors);
}

async function adminUpdateGalleryItem(request, env, cache, cors, id) {
  const b = await parseBody(request);
  const row = await env.DB.prepare(`SELECT * FROM gallery WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);

  await env.DB.prepare(`
    UPDATE gallery SET title=?, category=?, image_url=?, alt_text=?, is_featured=?, updated_at=datetime('now') WHERE id=?
  `).bind(
    sanitizeText(b.title ?? row.title, 200),
    sanitizeText(b.category ?? row.category, 60),
    sanitizeText(b.image_url ?? row.image_url, 500),
    sanitizeText(b.alt_text ?? row.alt_text, 200),
    b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : row.is_featured,
    id
  ).run();

  await invalidateCache(cache, `public:gallery:`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminDeleteGalleryItem(env, cache, cors, id) {
  await env.DB.prepare(`DELETE FROM gallery WHERE id = ?`).bind(id).run();
  await invalidateCache(cache, `public:gallery:`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminGetJournal(env, cors) {
  const rows = await env.DB.prepare(
    `SELECT id, slug, title, excerpt, cover_image, tags, is_published, published_at, created_at FROM journal_posts ORDER BY created_at DESC`
  ).all();
  return jsonResponse(rows.results.map(p => ({ ...p, tags: tryParseJSON(p.tags, []) })), 200, cors);
}

async function adminCreatePost(request, env, cache, cors) {
  const b = await parseBody(request);
  const slug      = sanitizeText(b.slug || generateSlug(b.title || ''), 200);
  const title     = sanitizeText(b.title || '', 200);
  const excerpt   = sanitizeText(b.excerpt || '', 500);
  const body_     = sanitizeHtml(b.body || '', 50000);
  const cover     = sanitizeText(b.cover_image || '', 500);
  const tags      = JSON.stringify(Array.isArray(b.tags) ? b.tags.map(t => sanitizeText(t, 60)) : []);
  const published = b.is_published ? 1 : 0;
  const pubAt     = published ? (b.published_at || new Date().toISOString()) : null;

  if (!title) return errorResponse('Title required', 400, cors);

  await env.DB.prepare(`
    INSERT INTO journal_posts (slug, title, excerpt, body, cover_image, tags, is_published, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(slug, title, excerpt, body_, cover, tags, published, pubAt).run();

  await invalidateCache(cache, `public:journal:`);
  return jsonResponse({ success: true }, 201, cors);
}

async function adminUpdatePost(request, env, cache, cors, id) {
  const b = await parseBody(request);
  const row = await env.DB.prepare(`SELECT * FROM journal_posts WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);

  const published = b.is_published !== undefined ? (b.is_published ? 1 : 0) : row.is_published;
  const pubAt = published && !row.published_at ? new Date().toISOString() : (b.published_at ?? row.published_at);
  const tags = b.tags !== undefined ? JSON.stringify(b.tags.map(t => sanitizeText(t, 60))) : row.tags;

  await env.DB.prepare(`
    UPDATE journal_posts SET slug=?, title=?, excerpt=?, body=?, cover_image=?, tags=?,
    is_published=?, published_at=?, updated_at=datetime('now') WHERE id=?
  `).bind(
    sanitizeText(b.slug ?? row.slug, 200),
    sanitizeText(b.title ?? row.title, 200),
    sanitizeText(b.excerpt ?? row.excerpt, 500),
    sanitizeHtml(b.body ?? row.body, 50000),
    sanitizeText(b.cover_image ?? row.cover_image, 500),
    tags, published, pubAt, id
  ).run();

  await invalidateCache(cache, `public:journal:`, `public:journal:post:${row.slug}`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminDeletePost(env, cache, cors, id) {
  const row = await env.DB.prepare(`SELECT slug FROM journal_posts WHERE id = ?`).bind(id).first();
  if (!row) return errorResponse('Not found', 404, cors);
  await env.DB.prepare(`DELETE FROM journal_posts WHERE id = ?`).bind(id).run();
  await invalidateCache(cache, `public:journal:`, `public:journal:post:${row.slug}`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminGetSEO(env, cors) {
  const rows = await env.DB.prepare(`SELECT * FROM seo ORDER BY page_slug`).all();
  return jsonResponse(rows.results, 200, cors);
}

async function adminUpdateSEO(request, env, cache, cors, slug) {
  const b = await parseBody(request);
  const row = await env.DB.prepare(`SELECT id FROM seo WHERE page_slug = ?`).bind(slug).first();
  const fields = {
    title: sanitizeText(b.title || '', 200),
    description: sanitizeText(b.description || '', 500),
    og_title: sanitizeText(b.og_title || '', 200),
    og_description: sanitizeText(b.og_description || '', 500),
    og_image: sanitizeText(b.og_image || '', 500),
    twitter_title: sanitizeText(b.twitter_title || '', 200),
    twitter_description: sanitizeText(b.twitter_description || '', 500),
    twitter_image: sanitizeText(b.twitter_image || '', 500),
    canonical_url: sanitizeText(b.canonical_url || '', 500),
    schema_json: b.schema_json ? sanitizeText(JSON.stringify(b.schema_json), 5000) : '',
  };

  if (row) {
    await env.DB.prepare(`
      UPDATE seo SET title=?,description=?,og_title=?,og_description=?,og_image=?,
      twitter_title=?,twitter_description=?,twitter_image=?,canonical_url=?,schema_json=?,
      updated_at=datetime('now') WHERE page_slug=?
    `).bind(...Object.values(fields), slug).run();
  } else {
    await env.DB.prepare(`
      INSERT INTO seo (page_slug,title,description,og_title,og_description,og_image,
      twitter_title,twitter_description,twitter_image,canonical_url,schema_json)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
    `).bind(slug, ...Object.values(fields)).run();
  }

  await invalidateCache(cache, `public:seo:${slug}`);
  return jsonResponse({ success: true }, 200, cors);
}

async function adminGetSubmissions(env, cors, url) {
  const limit  = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100);
  const offset = parseInt(url.searchParams.get('offset') || '0');
  const unread = url.searchParams.get('unread') === '1';

  let query = `SELECT * FROM contact_submissions`;
  if (unread) query += ` WHERE is_read = 0`;
  query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;

  const rows = await env.DB.prepare(query).bind(limit, offset).all();
  const total = await env.DB.prepare(
    `SELECT COUNT(*) as c FROM contact_submissions${unread ? ' WHERE is_read = 0' : ''}`
  ).first();

  return jsonResponse({ submissions: rows.results, total: total?.c || 0 }, 200, cors);
}

async function adminDeleteSubmission(env, cors, id) {
  await env.DB.prepare(`DELETE FROM contact_submissions WHERE id = ?`).bind(id).run();
  return jsonResponse({ success: true }, 200, cors);
}

async function adminMarkSubmissionRead(env, cors, id) {
  await env.DB.prepare(
    `UPDATE contact_submissions SET is_read = 1 WHERE id = ?`
  ).bind(id).run();
  return jsonResponse({ success: true }, 200, cors);
}

async function adminChangePassword(request, env, cors, user) {
  const b = await parseBody(request);
  const currentPass = b.current_password || '';
  const newPass     = b.new_password || '';

  if (!currentPass || !newPass) return errorResponse('Both current and new password required', 400, cors);
  if (newPass.length < 12) return errorResponse('New password must be at least 12 characters', 400, cors);

  const dbUser = await env.DB.prepare(
    `SELECT password_hash, password_salt FROM admin_users WHERE id = ?`
  ).bind(user.id).first();
  if (!dbUser) return errorResponse('User not found', 404, cors);

  const currentHash = await hashPassword(currentPass, dbUser.password_salt);
  if (currentHash !== dbUser.password_hash) return errorResponse('Current password incorrect', 401, cors);

  const salt = generateSalt();
  const hash = await hashPassword(newPass, salt);
  await env.DB.prepare(
    `UPDATE admin_users SET password_hash=?, password_salt=?, updated_at=datetime('now') WHERE id=?`
  ).bind(hash, salt, user.id).run();

  return jsonResponse({ success: true }, 200, cors);
}

// ─── Utilities ─────────────────────────────────────────────────────────────────

function tryParseJSON(str, fallback = null) {
  if (!str) return fallback;
  try { return JSON.parse(str); } catch { return fallback; }
}

function generateSlug(text) {
  return text.toLowerCase()
    .replace(/[éèêë]/g, 'e').replace(/[àâä]/g, 'a').replace(/[ùûü]/g, 'u')
    .replace(/[ôö]/g, 'o').replace(/[îï]/g, 'i').replace(/[ç]/g, 'c')
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-')
    .replace(/^-|-$/g, '').slice(0, 80) || `item-${Date.now()}`;
}
