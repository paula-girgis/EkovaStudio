# ékovâ studios — Deployment Guide

Complete step-by-step instructions to deploy the website on Cloudflare's free tier.

---

## Architecture Overview

| Layer | Service | Notes |
|-------|---------|-------|
| Frontend | Cloudflare Pages | Static HTML/CSS/JS |
| API Backend | Cloudflare Workers | All API logic |
| Database | Cloudflare D1 | SQLite at the edge |
| Cache | Cloudflare Cache API | Public API responses (5 min TTL) |
| Bot protection | Cloudflare Turnstile | Forms + admin login (optional) |
| Media storage | Image URLs / Cloudflare R2 | Admin enters image URLs; R2 optional |

---

## Prerequisites

1. A [Cloudflare account](https://dash.cloudflare.com/sign-up) (free tier is sufficient)
2. [Node.js](https://nodejs.org/) v18+ installed locally
3. [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) — installed via `npm install`

---

## Step 1 — Install dependencies

```bash
cd ekova-studios
npm install
```

---

## Step 2 — Authenticate Wrangler

```bash
npx wrangler login
```

Follow the browser prompt to authorize your Cloudflare account.

---

## Step 3 — Create the D1 Database

```bash
npm run db:create
```

This outputs a `database_id`. Copy it and replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` in `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "ekova-studios-db"
database_id = "paste-your-id-here"
```

---

## Step 4 — Create the KV Namespace (cache)

```bash
npm run kv:create
```

Copy the `id` from the output and replace `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` in `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "CACHE"
id = "paste-your-id-here"
```

---

## Step 5 — Run Database Migrations

Apply the schema:
```bash
npm run db:migrate
```

Apply seed data:
```bash
npm run db:seed
```

---

## Step 6 — Set Secrets

Set the required secrets (do NOT commit these to git):

```bash
# Required: JWT signing key — use a long random string (64+ chars)
npx wrangler secret put JWT_SECRET

# Required: One-time key to create the first admin account
npx wrangler secret put ADMIN_SETUP_KEY

# Optional: Cloudflare Turnstile secret (get from Cloudflare dashboard)
npx wrangler secret put TURNSTILE_SECRET
```

---

## Step 7 — Update wrangler.toml CORS Origin

Edit `wrangler.toml` and set `CORS_ORIGIN` to your actual Pages URL:

```toml
[vars]
CORS_ORIGIN = "https://ekova-studios.pages.dev"
```

After you know your custom domain, update this to the real domain.

---

## Step 8 — Deploy the Worker

```bash
npm run deploy
```

The Worker URL will be shown — note it (e.g. `https://ekova-studios-api.YOUR_SUBDOMAIN.workers.dev`).

---

## Step 9 — Update API URL in Frontend

Edit `public/index.html`, `public/areas/index.html`, `public/services/index.html`, `public/journal/index.html`, `public/contact/index.html`, and all `public/admin/*.html` files.

Find and replace:
```
window.EKOVA_API = 'https://ekova-studios-api.workers.dev';
```
with your actual Worker URL:
```
window.EKOVA_API = 'https://ekova-studios-api.YOUR_SUBDOMAIN.workers.dev';
```

---

## Step 10 — Deploy the Frontend (Cloudflare Pages)

```bash
npm run pages:deploy
```

Or connect via the Cloudflare dashboard:
1. Go to **Cloudflare Dashboard → Pages → Create a project**
2. Connect your Git repository, or upload the `public/` folder directly
3. Build command: *(leave empty — static site)*
4. Output directory: `public`

---

## Step 11 — Create the First Admin Account

Once the Worker is deployed, call the setup endpoint **once** to create your admin user:

```bash
curl -X POST https://YOUR-WORKER-URL/api/admin/setup \
  -H "Content-Type: application/json" \
  -d '{
    "setup_key": "your-ADMIN_SETUP_KEY-value",
    "username": "admin",
    "email": "your@email.com",
    "password": "a-strong-password-12chars-minimum"
  }'
```

After success, **remove or disable** `ADMIN_SETUP_KEY` — the endpoint will reject all future calls if any admin already exists, but removing the secret is cleaner.

---

## Step 12 — Add a Custom Domain (Optional)

1. Cloudflare Pages: Go to your Pages project → **Custom domains** → Add domain
2. Workers: Go to your Worker → **Triggers** → Custom domain

---

## Step 13 — Add Cloudflare Turnstile (Optional, Recommended)

1. Go to **Cloudflare Dashboard → Turnstile → Add Site**
2. Choose "Invisible" or "Managed" widget type
3. Copy the **Site Key** and set it in `wrangler.toml`:
   ```toml
   [vars]
   TURNSTILE_SITE_KEY = "your-site-key"
   ```
4. Copy the **Secret Key** and run:
   ```bash
   npx wrangler secret put TURNSTILE_SECRET
   ```
5. Redeploy the Worker: `npm run deploy`

The contact form and admin login will now verify Turnstile tokens automatically.

---

## Local Development

### Worker (API)

Create a `.dev.vars` file (copy from `.env.example`):
```
JWT_SECRET=local-dev-secret-at-least-64-characters-long-for-testing-only
ADMIN_SETUP_KEY=local-setup-key
```

Run locally:
```bash
npm run dev
```

The API runs at `http://localhost:8787`.

Run local DB migrations:
```bash
npm run db:migrate:local
npm run db:seed:local
```

### Frontend

Serve the `public/` folder with any static server:
```bash
# Option 1: Node
npx serve public

# Option 2: Python
python -m http.server -d public 3000

# Option 3: VS Code Live Server
# Right-click index.html → Open with Live Server
```

Update the `window.EKOVA_API` in your pages to `http://localhost:8787` for local testing.

---

## Environment Variables Reference

| Variable | Where | Required | Description |
|----------|-------|----------|-------------|
| `JWT_SECRET` | Secret | Yes | Signs JWT tokens. Min 64 chars. |
| `ADMIN_SETUP_KEY` | Secret | Setup only | One-time key to create first admin. Remove after. |
| `TURNSTILE_SECRET` | Secret | Optional | Cloudflare Turnstile secret key. |
| `CORS_ORIGIN` | wrangler.toml vars | Yes | Your Pages URL (e.g. `https://ekova-studios.pages.dev`) |
| `ENVIRONMENT` | wrangler.toml vars | No | `production` or `development` |
| `TURNSTILE_SITE_KEY` | wrangler.toml vars | Optional | Cloudflare Turnstile site key (public). |

---

## Adding Images

The gallery, areas, and services reference image URLs. You have two options:

### Option A: External image host
Upload images to any CDN (Cloudinary, imgbb, etc.) and paste the URL into the admin panel.

### Option B: Cloudflare R2 (optional)
1. Create an R2 bucket in Cloudflare Dashboard
2. Uncomment the R2 binding in `wrangler.toml`
3. Upload images via the Cloudflare dashboard or API
4. Set R2 public bucket URL as image base

---

## Admin Panel Usage

1. Navigate to `https://your-site.com/admin/`
2. Log in with the credentials created in Step 11
3. Use the sidebar to manage:
   - **Services** — Add/edit/remove photography & videography services
   - **Areas** — Manage studio areas, pricing, amenities
   - **Gallery** — Add/remove portfolio images
   - **Journal** — Write and publish posts
   - **Submissions** — Read and manage contact form enquiries
   - **SEO** — Edit page titles, descriptions, and Open Graph data
   - **Settings** — Update all site content (hero text, testimonial, contact info, social links)

---

## Security Notes

- All admin routes require a valid JWT (24h expiry)
- Passwords are hashed with PBKDF2-SHA256 (100,000 iterations)
- Login rate-limited to 10 attempts per 15-minute window per IP
- All SQL uses prepared statements (no injection possible)
- Admin routes return `401` for any unauthenticated request
- Public API routes never expose admin data
- `Cache-Control: no-store` on all admin API responses
- Security headers applied via `_headers` file

---

## Updating the Site

After making changes to Worker code:
```bash
npm run deploy
```

After making changes to frontend HTML/CSS/JS:
```bash
npm run pages:deploy
```

After schema changes (new migration file):
```bash
npx wrangler d1 execute ekova-studios-db --file=database/migrations/YOUR_NEW_FILE.sql
```
