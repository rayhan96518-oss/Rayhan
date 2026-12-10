# Dream Properties BD

Bilingual (Bangla & English) real estate marketing and apartment listing platform built for the Bangladesh property market.

> **Business Model:** Dream Properties BD does **not** construct buildings. It markets and facilitates the sale of verified flats and apartments developed by independent property developers and private building owners.

---

## Key Features

- **Bilingual Experience (`বাংলা | English`):** Bangla default (`bn`) with persistent language selection across all public pages and the admin dashboard.
- **Public Property Discovery:**
  - Homepage with hero search bar, featured projects, featured flats, recent listings, special offers, promotional banners, developer partners, and customer enquiry form.
  - Projects directory & dedicated Project Details pages with exterior gallery, facilities, Google Maps link, and available units.
  - Multi-filter Available Flats directory (area, budget range, bedrooms, bathrooms, sq ft range, project, floor, facing direction, special offers) showing only published & available units.
  - Dedicated Flat Details pages with category-filtered photo gallery, fullscreen lightbox, floor plan viewer, BDT + per-sq-ft pricing, dynamic WhatsApp inquiry message, Call Now, Share link, and `RealEstateListing` JSON-LD structured data.
- **Role-Based Admin Dashboard (`/admin`):**
  - Strictly two roles: **Super Admin** (`super_admin`) and **Normal Admin** (`normal_admin`), enforced at both the Express API layer and Supabase PostgreSQL RLS policies.
  - **Super Admin** controls projects, flats, deletions, `price_per_sqft` overrides, banners/ads across 7 placements, site settings & security policies, Normal Admin invitations/activation, and read-only activity logs.
  - **Normal Admin** can create/edit projects and flats, upload/manage property images, update flat prices & availability (`available` / `hold` / `sold`), and manage customer enquiries—without access to deletions, admin user management, banners, or security configuration.
- **Dynamic SEO:** Unique page titles/descriptions, OpenGraph tags, canonical URLs, `/sitemap.xml`, and `/robots.txt`.

---

## 1. Environment Variables

Copy `.env.example` to `.env` (or configure in AI Studio Secrets / Vercel Environment Variables):

```env
APP_URL=https://your-domain.com

# Public Browser Keys (safe for client bundle)
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# Server-Only Credentials (NEVER prefix with VITE_ or expose in browser)
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
ADMIN_BOOTSTRAP_SECRET=replace-with-a-long-random-secret-min-16-chars
```

---

## 2. Supabase Database & Storage Setup

1. Create a new project in [Supabase](https://supabase.com).
2. Open **SQL Editor** and run the full migration script:
   - `supabase/migrations/001_initial_schema.sql`
   This creates all 9 tables (`admin_profiles`, `site_settings`, `projects`, `project_photos`, `flats`, `flat_photos`, `banners`, `enquiries`, `activity_logs`), constraints, indexes, triggers (including role-escalation guards), Row Level Security (RLS) policies, and the `property-media` Storage bucket with 5MB / JPG-PNG-WebP restrictions.
3. *(Optional for testing only)* If you want sample listings in your database, run `supabase/seed_sample_data.sql`. All sample rows are flagged `is_sample = true` so they can be cleanly removed before live launch:
   ```sql
   DELETE FROM public.flats WHERE is_sample = true;
   DELETE FROM public.projects WHERE is_sample = true;
   ```
4. In Supabase Dashboard → **Authentication → Providers → Email**, ensure **Confirm email** is enabled and set a strong minimum password policy (12+ chars).
5. In Supabase Dashboard → **Authentication → Multi-Factor Authentication**, ensure **TOTP** is enabled.

---

## 3. Provisioning the First Super Admin

There is **no** public admin registration and **no** default admin password.

1. Set `ADMIN_BOOTSTRAP_SECRET` in your server environment (minimum 16 characters).
2. Navigate to `/admin` and click **"First-time setup? Provision Super Admin"**.
3. Enter your name, email, strong password (12+ characters with uppercase, lowercase, number, and symbol), and the `ADMIN_BOOTSTRAP_SECRET`.
4. This endpoint locks itself permanently once one `super_admin` exists.
5. After signing in, open **Settings & Security** in `/admin` and click **Enroll TOTP 2FA** to bind your authenticator app.
6. Remove `ADMIN_BOOTSTRAP_SECRET` from your production environment after provisioning.

---

## 4. Local Development

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`.
Without Supabase environment variables, the public site runs in **Sample Preview Mode** with clearly marked sample listings, and `/admin` displays the configuration checklist.

---

## 5. Vercel Deployment

1. Push this repository to GitHub/GitLab/Bitbucket and import it into Vercel.
2. `vercel.json` is preconfigured to build the Vite SPA (`dist/`) and route `/api/*`, `/sitemap.xml`, and `/robots.txt` to `api/index.ts`.
3. Add all environment variables from `.env.example` in **Vercel → Project Settings → Environment Variables**.
4. Deploy.

---

## 6. Security Measures & Operational Responsibilities

Implemented safeguards:
- Server-verified Supabase JWT authentication on every `/api/admin/*` route (`supabase.auth.getUser`) plus PostgreSQL RLS enforcement.
- Email confirmation check and active-status verification against `admin_profiles`.
- Database trigger preventing role self-escalation and protecting the last active Super Admin.
- TOTP Multi-Factor Authentication (`aal2`) enforced on destructive deletions, admin invitations/updates, and security settings updates when `enforce_mfa` is enabled.
- Rate limiting on `/api/public/enquiries` and `/api/admin/*`.
- Strict Zod input validation, safe URL scheme checks (`http:`/`https:`/relative only), XML escaping in `sitemap.xml`, and server-side magic-byte inspection (`JPEG`, `PNG`, `WebP`, max 5 MB) on media uploads.
- Immutable `activity_logs` audit trail.

Remaining deployment responsibilities for your team:
- Protect `SUPABASE_SERVICE_ROLE_KEY` and rotate `ADMIN_BOOTSTRAP_SECRET` immediately after initial Super Admin setup.
- Configure custom domain HTTPS, Supabase Auth SMTP rate limits, and automated database backups in your Supabase project settings.
- Review and remove any sample records (`is_sample = true`) before publishing live marketing campaigns.
