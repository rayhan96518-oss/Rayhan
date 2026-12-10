import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import {
  hashPassword,
  hydrateLocalFlats,
  hydrateLocalProjects,
  LOCAL_UPLOADS_DIR,
  readLocalStore,
  signLocalSessionToken,
  stripSecrets,
  verifyLocalSessionToken,
  verifyPassword,
  writeLocalStore,
} from './localStore';
import type {
  AdminProfile,
  AdminRole,
  Banner,
  Enquiry,
  Flat,
  FlatPhoto,
  Project,
  ProjectPhoto,
} from '../src/types/database';

interface AuthenticatedRequest extends Request {
  adminProfile?: AdminProfile;
  authAal?: string;
  userEmail?: string;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

function getSupabaseEnv() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || '';
  return { url, serviceKey, anonKey };
}

export function isSupabaseServerConfigured(): boolean {
  const { url, serviceKey } = getSupabaseEnv();
  return Boolean(url && serviceKey && url.startsWith('https://'));
}

function getSupabaseAdminClient(): SupabaseClient | null {
  const { url, serviceKey } = getSupabaseEnv();
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function isSafeUrl(val: string | undefined | null): boolean {
  if (!val || val.trim() === '') return true;
  const trimmed = val.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return {};
    const payload = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function detectImageTypeFromBuffer(buf: Buffer): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const safeUrlField = z.string().max(1000).refine(isSafeUrl, 'Invalid or unsafe URL');

const enquirySchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30),
  email: z.string().trim().email().max(160).optional().or(z.literal('')),
  project_id: z.string().uuid().optional().nullable(),
  flat_id: z.string().uuid().optional().nullable(),
  message: z.string().trim().max(2000).default(''),
  source: z.string().trim().max(50).default('website'),
});

const projectSchema = z.object({
  slug: z.string().trim().min(2).max(160).optional(),
  name_bn: z.string().trim().min(2).max(200),
  name_en: z.string().trim().min(2).max(200),
  developer_name: z.string().trim().min(2).max(200),
  location_bn: z.string().trim().min(2).max(200),
  location_en: z.string().trim().min(2).max(200),
  full_address: z.string().trim().min(3).max(400),
  description_bn: z.string().trim().max(5000).default(''),
  description_en: z.string().trim().max(5000).default(''),
  total_floors: z.coerce.number().int().min(1).max(150),
  total_units: z.coerce.number().int().min(1).max(2000),
  completion_status: z.enum(['ongoing', 'ready', 'upcoming']),
  handover_date: z.string().trim().max(100).default(''),
  facilities: z.array(z.string().trim().max(120)).max(50).default([]),
  nearby_locations: z.array(z.string().trim().max(160)).max(50).default([]),
  cover_image_url: safeUrlField.default(''),
  google_maps_url: safeUrlField.default(''),
  contact_phone: z.string().trim().max(40).default(''),
  is_published: z.boolean().default(false),
  is_featured: z.boolean().default(false),
});

const flatSchema = z.object({
  project_id: z.string().uuid(),
  slug: z.string().trim().min(2).max(180).optional(),
  title_bn: z.string().trim().min(2).max(220),
  title_en: z.string().trim().min(2).max(220),
  flat_number: z.string().trim().min(1).max(40),
  floor_number: z.coerce.number().int().min(0).max(150),
  size_sqft: z.coerce.number().int().min(100).max(50000),
  bedrooms: z.coerce.number().int().min(0).max(20),
  bathrooms: z.coerce.number().int().min(0).max(20),
  balconies: z.coerce.number().int().min(0).max(20).default(0),
  facing_direction: z.enum([
    'North',
    'South',
    'East',
    'West',
    'North-East',
    'North-West',
    'South-East',
    'South-West',
  ]),
  parking_available: z.boolean().default(true),
  price: z.coerce.number().int().min(100000),
  price_per_sqft: z.coerce.number().int().min(100).optional(),
  price_per_sqft_overridden: z.boolean().default(false),
  description_bn: z.string().trim().max(6000).default(''),
  description_en: z.string().trim().max(6000).default(''),
  amenities: z.array(z.string().trim().max(120)).max(50).default([]),
  nearby_locations: z.array(z.string().trim().max(160)).max(50).default([]),
  availability_status: z.enum(['available', 'hold', 'sold']).default('available'),
  is_published: z.boolean().default(false),
  is_featured: z.boolean().default(false),
  is_special_offer: z.boolean().default(false),
  offer_price: z.coerce.number().int().min(100000).nullable().optional(),
  offer_start_date: z.string().nullable().optional(),
  offer_end_date: z.string().nullable().optional(),
  floor_plan_url: safeUrlField.default(''),
  cover_image_url: safeUrlField.default(''),
});

const bannerSchema = z.object({
  title_bn: z.string().trim().min(2).max(200),
  title_en: z.string().trim().min(2).max(200),
  description_bn: z.string().trim().max(600).default(''),
  description_en: z.string().trim().max(600).default(''),
  image_url: safeUrlField.refine((v) => v.length > 0, 'Image URL is required'),
  storage_path: z.string().max(400).default(''),
  target_url: safeUrlField.default(''),
  placement: z.enum([
    'hero_banner',
    'homepage_middle',
    'project_listing',
    'flat_listing',
    'flat_details',
    'sidebar_ad',
    'footer_ad',
  ]),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

const settingsSchema = z.object({
  company_name_bn: z.string().trim().min(2).max(160),
  company_name_en: z.string().trim().min(2).max(160),
  company_logo_url: safeUrlField.default(''),
  tagline_bn: z.string().trim().min(2).max(300),
  tagline_en: z.string().trim().min(2).max(300),
  hero_title_bn: z.string().trim().min(2).max(300),
  hero_title_en: z.string().trim().min(2).max(300),
  hero_subtitle_bn: z.string().trim().max(800),
  hero_subtitle_en: z.string().trim().max(800),
  hero_image_url: safeUrlField.default(''),
  phone: z.string().trim().min(6).max(40),
  whatsapp_number: z.string().trim().min(6).max(30),
  email: z.string().trim().email().max(160),
  office_address_bn: z.string().trim().min(3).max(400),
  office_address_en: z.string().trim().min(3).max(400),
  google_maps_url: safeUrlField.default(''),
  facebook_url: safeUrlField.default(''),
  youtube_url: safeUrlField.default(''),
  instagram_url: safeUrlField.default(''),
  linkedin_url: safeUrlField.default(''),
  default_language: z.enum(['bn', 'en']),
  seo_title_bn: z.string().trim().min(2).max(200),
  seo_title_en: z.string().trim().min(2).max(200),
  seo_description_bn: z.string().trim().max(400),
  seo_description_en: z.string().trim().max(400),
  footer_text_bn: z.string().trim().max(1000),
  footer_text_en: z.string().trim().max(1000),
  enforce_mfa: z.boolean(),
  session_timeout_minutes: z.coerce.number().int().min(15).max(1440),
});

const photoCreateSchema = z.object({
  entity_type: z.enum(['project', 'flat']),
  entity_id: z.string().uuid(),
  image_url: safeUrlField.refine((v) => v.length > 0, 'Image URL is required'),
  storage_path: z.string().max(400).default(''),
  category: z.string().trim().max(40).default('interior'),
  caption_bn: z.string().trim().max(240).default(''),
  caption_en: z.string().trim().max(240).default(''),
  sort_order: z.coerce.number().int().min(0).max(500).default(0),
  is_cover: z.boolean().default(false),
});

const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  folder: z.enum(['projects', 'flats', 'banners', 'floor-plans', 'branding']).default('flats'),
  base64Data: z.string().min(16),
});

const inviteAdminSchema = z.object({
  email: z.string().trim().email().max(160),
  full_name: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128).optional(),
});

const updateAdminSchema = z.object({
  is_active: z.boolean().optional(),
  mfa_required: z.boolean().optional(),
  full_name: z.string().trim().min(2).max(120).optional(),
});

const localClaimSchema = z.object({
  email: z.string().trim().email().max(160),
  full_name: z.string().trim().min(2).max(120),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

const localLoginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(128),
});

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '8mb' }));

  // Serve locally uploaded property images with strict path confinement
  app.get('/uploads/:folder/:file', (req, res) => {
    const safeFolder = path.basename(req.params.folder);
    const safeFile = path.basename(req.params.file);
    const resolvedPath = path.resolve(LOCAL_UPLOADS_DIR, safeFolder, safeFile);
    if (!resolvedPath.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
      res.status(403).end();
      return;
    }
    if (!fs.existsSync(resolvedPath)) {
      res.status(404).end();
      return;
    }
    res.sendFile(resolvedPath);
  });

  const enquiryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many enquiries submitted. Please wait 15 minutes and try again.' },
  });

  const adminAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again later.' },
  });

  async function writeActivityLog(
    supabase: SupabaseClient | null,
    req: AuthenticatedRequest,
    action: string,
    entity_type: string,
    entity_id: string,
    summary: string,
    metadata: Record<string, unknown> = {},
  ) {
    if (!req.adminProfile) return;
    if (supabase) {
      await supabase.from('activity_logs').insert({
        actor_id: req.adminProfile.id,
        actor_email: req.adminProfile.email,
        actor_role: req.adminProfile.role,
        action,
        entity_type,
        entity_id,
        summary,
        metadata,
        ip_address: req.ip || '',
      });
      return;
    }

    const store = readLocalStore();
    store.activity_logs.unshift({
      id: crypto.randomUUID(),
      actor_id: req.adminProfile.id,
      actor_email: req.adminProfile.email,
      actor_role: req.adminProfile.role,
      action,
      entity_type,
      entity_id,
      summary,
      metadata,
      ip_address: req.ip || '',
      created_at: new Date().toISOString(),
    });
    if (store.activity_logs.length > 500) {
      store.activity_logs = store.activity_logs.slice(0, 500);
    }
    writeLocalStore(store);
  }

  function requireAdmin(options: { superAdminOnly?: boolean; requireMfa?: boolean } = {}) {
    return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        // Standalone Local Server Auth verification (scrypt + HMAC-SHA256)
        const verified = verifyLocalSessionToken(token);
        if (!verified) {
          res.status(401).json({ error: 'Invalid or expired admin session' });
          return;
        }
        const store = readLocalStore();
        const admin = store.admins.find((a) => a.id === verified.sub);
        if (!admin || !admin.is_active) {
          res.status(403).json({ error: 'Account is not an active administrator' });
          return;
        }
        if (options.superAdminOnly && admin.role !== 'super_admin') {
          res.status(403).json({ error: 'Super Admin privileges required for this action' });
          return;
        }
        req.adminProfile = stripSecrets(admin);
        req.authAal = 'aal1';
        req.userEmail = admin.email;
        next();
        return;
      }

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser(token);

        if (userError || !user) {
          res.status(401).json({ error: 'Invalid or expired session token' });
          return;
        }

        if (!user.email_confirmed_at) {
          res.status(403).json({ error: 'Email verification is required before accessing admin tools' });
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from('admin_profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (profileError || !profile || !profile.is_active) {
          res.status(403).json({ error: 'Account is not an active administrator' });
          return;
        }

        if (options.superAdminOnly && profile.role !== 'super_admin') {
          res.status(403).json({ error: 'Super Admin privileges required for this action' });
          return;
        }

        const payload = decodeJwtPayload(token);
        const aal = typeof payload.aal === 'string' ? payload.aal : 'aal1';

        if (options.requireMfa) {
          const { data: settingsRow } = await supabase
            .from('site_settings')
            .select('enforce_mfa')
            .eq('id', 1)
            .single();

          const mfaEnforced = settingsRow?.enforce_mfa ?? true;
          if (mfaEnforced && profile.mfa_required) {
            const { data: factorsData } = await supabase.auth.admin.mfa.listFactors({
              userId: user.id,
            });
            const verifiedFactors = (factorsData?.factors || []).filter(
              (f) => f.status === 'verified',
            );

            if (verifiedFactors.length === 0) {
              res.status(403).json({
                error: 'TOTP Two-Factor Authentication must be enrolled in Security Settings before performing sensitive actions.',
                code: 'MFA_ENROLL_REQUIRED',
              });
              return;
            }

            if (aal !== 'aal2') {
              res.status(403).json({
                error: 'TOTP Multi-Factor verification required for this operation.',
                code: 'MFA_REQUIRED',
              });
              return;
            }
          }
        }

        req.adminProfile = profile as AdminProfile;
        req.authAal = aal;
        req.userEmail = user.email || profile.email;
        next();
      } catch (err) {
        console.error('Admin auth error:', err);
        res.status(500).json({ error: 'Authentication verification failed' });
      }
    };
  }

  // --------------------------------------------------------------------------
  // HEALTH CHECK
  // --------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    const { url, anonKey } = getSupabaseEnv();
    const supabaseReady = isSupabaseServerConfigured() && Boolean(url && anonKey);
    res.json({
      ok: true,
      supabaseConfigured: supabaseReady,
      mode: supabaseReady ? 'supabase' : 'sample_preview',
      timestamp: new Date().toISOString(),
    });
  });

  // --------------------------------------------------------------------------
  // SEO: SITEMAP.XML & ROBOTS.TXT
  // --------------------------------------------------------------------------
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\n\nSitemap: ${baseUrl}/sitemap.xml\n`,
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const supabase = getSupabaseAdminClient();

    let projectSlugs: { slug: string; updated_at: string }[] = [];
    let flatSlugs: { slug: string; updated_at: string }[] = [];

    if (supabase) {
      const [{ data: pData }, { data: fData }] = await Promise.all([
        supabase.from('projects').select('slug, updated_at').eq('is_published', true),
        supabase.from('flats').select('slug, updated_at').eq('is_published', true),
      ]);
      projectSlugs = pData || [];
      flatSlugs = fData || [];
    } else {
      const store = readLocalStore();
      projectSlugs = store.projects
        .filter((p) => p.is_published)
        .map((p) => ({ slug: p.slug, updated_at: p.updated_at }));
      flatSlugs = store.flats
        .filter((f) => f.is_published)
        .map((f) => ({ slug: f.slug, updated_at: f.updated_at }));
    }

    const staticPaths = ['/', '/projects', '/flats', '/about', '/contact'];
    const urls = [
      ...staticPaths.map((p) => ({
        loc: `${baseUrl}${p}`,
        lastmod: new Date().toISOString().split('T')[0],
      })),
      ...projectSlugs.map((p) => ({
        loc: `${baseUrl}/projects/${encodeURIComponent(p.slug)}`,
        lastmod: (p.updated_at || new Date().toISOString()).split('T')[0],
      })),
      ...flatSlugs.map((f) => ({
        loc: `${baseUrl}/flats/${encodeURIComponent(f.slug)}`,
        lastmod: (f.updated_at || new Date().toISOString()).split('T')[0],
      })),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n  </url>`,
      )
      .join('\n')}\n</urlset>`;

    res.type('application/xml').send(xml);
  });

  // --------------------------------------------------------------------------
  // PUBLIC ENDPOINTS
  // --------------------------------------------------------------------------
  app.get('/api/public/bootstrap', async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    if (!supabase) {
      const store = readLocalStore();
      const activeBanners = store.banners.filter((b) => {
        if (!b.is_active) return false;
        if (b.start_date && b.start_date > nowIso) return false;
        if (b.end_date && b.end_date < nowIso) return false;
        return true;
      });
      const publishedProjects = hydrateLocalProjects(store).filter((p) => p.is_published);
      const pubProjIds = new Set(publishedProjects.map((p) => p.id));
      const availableFlats = hydrateLocalFlats(store).filter(
        (f) => f.is_published && f.availability_status === 'available' && pubProjIds.has(f.project_id),
      );
      const hasRealListings = publishedProjects.some((p) => !p.is_sample) || availableFlats.some((f) => !f.is_sample);

      res.json({
        mode: hasRealListings ? 'local_store' : 'sample_preview',
        settings: store.settings,
        banners: activeBanners,
        projects: publishedProjects,
        flats: availableFlats,
      });
      return;
    }

    try {
      const [settingsRes, bannersRes, projectsRes, flatsRes] = await Promise.all([
        supabase.from('site_settings').select('*').eq('id', 1).single(),
        supabase
          .from('banners')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('projects')
          .select('*, photos:project_photos(*)')
          .eq('is_published', true)
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('flats')
          .select('*, project:projects(*), photos:flat_photos(*)')
          .eq('is_published', true)
          .eq('availability_status', 'available')
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      const activeBanners = ((bannersRes.data || []) as Banner[]).filter((b) => {
        if (b.start_date && b.start_date > nowIso) return false;
        if (b.end_date && b.end_date < nowIso) return false;
        return true;
      });

      const availableFlats = ((flatsRes.data || []) as Flat[]).filter(
        (f) => f.project && f.project.is_published,
      );

      const countByProject = new Map<string, number>();
      for (const f of availableFlats) {
        countByProject.set(f.project_id, (countByProject.get(f.project_id) || 0) + 1);
      }

      const projectsWithCounts = ((projectsRes.data || []) as Project[]).map((p) => ({
        ...p,
        available_flats_count: countByProject.get(p.id) || 0,
      }));

      res.json({
        mode: 'supabase',
        settings: settingsRes.data,
        banners: activeBanners,
        projects: projectsWithCounts,
        flats: availableFlats,
      });
    } catch (err) {
      console.error('Bootstrap error:', err);
      res.status(500).json({ error: 'Failed to load public property catalog' });
    }
  });

  app.get('/api/public/projects/:slug', async (req, res) => {
    const { slug } = req.params;
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const project = hydrateLocalProjects(store).find((p) => p.slug === slug && p.is_published);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      const flats = hydrateLocalFlats(store).filter(
        (f) => f.project_id === project.id && f.is_published && f.availability_status === 'available',
      );
      res.json({ mode: 'local_store', project, flats });
      return;
    }

    try {
      const { data: project, error } = await supabase
        .from('projects')
        .select('*, photos:project_photos(*)')
        .eq('slug', slug)
        .eq('is_published', true)
        .single();

      if (error || !project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      const { data: flats } = await supabase
        .from('flats')
        .select('*, photos:flat_photos(*)')
        .eq('project_id', project.id)
        .eq('is_published', true)
        .eq('availability_status', 'available')
        .order('floor_number', { ascending: true });

      res.json({
        mode: 'supabase',
        project: {
          ...project,
          available_flats_count: (flats || []).length,
        },
        flats: flats || [],
      });
    } catch (err) {
      console.error('Project detail error:', err);
      res.status(500).json({ error: 'Failed to load project details' });
    }
  });

  app.get('/api/public/flats/:slug', async (req, res) => {
    const { slug } = req.params;
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const all = hydrateLocalFlats(store);
      const flat = all.find((f) => f.slug === slug && f.is_published && f.project?.is_published);
      if (!flat) {
        res.status(404).json({ error: 'Flat not found' });
        return;
      }
      const similar = all
        .filter(
          (f) =>
            f.id !== flat.id &&
            f.is_published &&
            f.availability_status === 'available' &&
            f.project?.is_published,
        )
        .slice(0, 3);
      res.json({ mode: 'local_store', flat, similar });
      return;
    }

    try {
      const { data: flat, error } = await supabase
        .from('flats')
        .select('*, project:projects(*), photos:flat_photos(*)')
        .eq('slug', slug)
        .eq('is_published', true)
        .single();

      if (error || !flat || !flat.project?.is_published) {
        res.status(404).json({ error: 'Flat not found' });
        return;
      }

      const { data: similar } = await supabase
        .from('flats')
        .select('*, project:projects(*), photos:flat_photos(*)')
        .eq('is_published', true)
        .eq('availability_status', 'available')
        .neq('id', flat.id)
        .limit(3);

      res.json({ mode: 'supabase', flat, similar: similar || [] });
    } catch (err) {
      console.error('Flat detail error:', err);
      res.status(500).json({ error: 'Failed to load flat details' });
    }
  });

  app.post('/api/public/enquiries', enquiryLimiter, async (req, res) => {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid enquiry details', details: parsed.error.flatten() });
      return;
    }

    const input = parsed.data;
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const record: Enquiry = {
        id: crypto.randomUUID(),
        customer_name: input.customer_name,
        phone: input.phone,
        email: input.email || '',
        project_id: input.project_id || null,
        flat_id: input.flat_id || null,
        message: input.message,
        status: 'new',
        internal_notes: '',
        source: input.source,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      store.enquiries.unshift(record);
      writeLocalStore(store);
      res.status(201).json({ ok: true, mode: 'local_store', id: record.id });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('enquiries')
        .insert({
          customer_name: input.customer_name,
          phone: input.phone,
          email: input.email || '',
          project_id: input.project_id || null,
          flat_id: input.flat_id || null,
          message: input.message,
          status: 'new',
          internal_notes: '',
          source: input.source,
        })
        .select('id, created_at')
        .single();

      if (error) {
        res.status(400).json({ error: 'Could not save enquiry' });
        return;
      }

      res.status(201).json({ ok: true, mode: 'supabase', id: data.id });
    } catch (err) {
      console.error('Enquiry error:', err);
      res.status(500).json({ error: 'Failed to submit enquiry' });
    }
  });

  // --------------------------------------------------------------------------
  // LOCAL SERVER AUTH ROUTES (USED WHEN SUPABASE IS NOT CONFIGURED YET)
  // --------------------------------------------------------------------------
  app.get('/api/admin/local-status', adminAuthLimiter, (_req, res) => {
    if (isSupabaseServerConfigured()) {
      res.json({ mode: 'supabase', claimed: true });
      return;
    }
    const store = readLocalStore();
    const hasSuper = store.admins.some((a) => a.role === 'super_admin' && a.is_active);
    res.json({ mode: 'local', claimed: hasSuper });
  });

  app.post('/api/admin/local-claim', adminAuthLimiter, (req, res) => {
    if (isSupabaseServerConfigured()) {
      res.status(400).json({ error: 'Use Supabase authentication when Supabase is configured.' });
      return;
    }

    const store = readLocalStore();
    if (store.admins.some((a) => a.role === 'super_admin')) {
      res.status(409).json({
        error: 'A Super Admin account has already been claimed. Please sign in with your email and password.',
      });
      return;
    }

    const parsed = localClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Valid email, name, and password (min 8 chars with letters & numbers) are required.',
      });
      return;
    }

    const { salt, hash } = hashPassword(parsed.data.password);
    const now = new Date().toISOString();
    const newAdmin = {
      id: crypto.randomUUID(),
      email: parsed.data.email.toLowerCase(),
      full_name: parsed.data.full_name,
      role: 'super_admin' as AdminRole,
      is_active: true,
      mfa_required: false,
      invited_by: null,
      last_login_at: now,
      created_at: now,
      updated_at: now,
      password_salt: salt,
      password_hash: hash,
    };

    store.admins.push(newAdmin);
    store.activity_logs.unshift({
      id: crypto.randomUUID(),
      actor_id: newAdmin.id,
      actor_email: newAdmin.email,
      actor_role: newAdmin.role,
      action: 'claim_super_admin',
      entity_type: 'admin_profile',
      entity_id: newAdmin.id,
      summary: `Initial Super Admin claimed by ${newAdmin.email}`,
      metadata: {},
      ip_address: req.ip || '',
      created_at: now,
    });
    writeLocalStore(store);

    const token = signLocalSessionToken(
      newAdmin.id,
      newAdmin.role,
      store.settings.session_timeout_minutes,
    );
    res.status(201).json({ token, profile: stripSecrets(newAdmin) });
  });

  app.post('/api/admin/local-login', adminAuthLimiter, (req, res) => {
    if (isSupabaseServerConfigured()) {
      res.status(400).json({ error: 'Use Supabase login when Supabase is configured.' });
      return;
    }

    const parsed = localLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const store = readLocalStore();
    const admin = store.admins.find(
      (a) => a.email.toLowerCase() === parsed.data.email.toLowerCase(),
    );

    if (!admin || !verifyPassword(parsed.data.password, admin.password_salt, admin.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!admin.is_active) {
      res.status(403).json({ error: 'This administrator account has been deactivated.' });
      return;
    }

    const now = new Date().toISOString();
    admin.last_login_at = now;
    store.activity_logs.unshift({
      id: crypto.randomUUID(),
      actor_id: admin.id,
      actor_email: admin.email,
      actor_role: admin.role,
      action: 'admin_login',
      entity_type: 'admin_profile',
      entity_id: admin.id,
      summary: `${admin.email} signed in`,
      metadata: {},
      ip_address: req.ip || '',
      created_at: now,
    });
    writeLocalStore(store);

    const token = signLocalSessionToken(
      admin.id,
      admin.role,
      store.settings.session_timeout_minutes,
    );
    res.json({ token, profile: stripSecrets(admin) });
  });

  // --------------------------------------------------------------------------
  // PROTECTED FIRST-RUN SUPER ADMIN BOOTSTRAP (SUPABASE MODE)
  // --------------------------------------------------------------------------
  app.post('/api/admin/bootstrap-super-admin', adminAuthLimiter, async (req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(503).json({ error: 'Supabase is not configured' });
      return;
    }

    const configuredSecret = process.env.ADMIN_BOOTSTRAP_SECRET || '';
    const providedSecret = typeof req.body?.bootstrapSecret === 'string' ? req.body.bootstrapSecret : '';

    if (!configuredSecret || configuredSecret.length < 16) {
      res.status(403).json({
        error: 'ADMIN_BOOTSTRAP_SECRET (min 16 chars) must be set in server environment to run first-time provisioning.',
      });
      return;
    }

    const a = Buffer.from(configuredSecret);
    const b = Buffer.from(providedSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'Invalid bootstrap secret' });
      return;
    }

    const bootstrapSchema = z.object({
      email: z.string().trim().email(),
      password: z
        .string()
        .min(12)
        .regex(/[A-Z]/, 'Must contain uppercase')
        .regex(/[a-z]/, 'Must contain lowercase')
        .regex(/[0-9]/, 'Must contain digit')
        .regex(/[^A-Za-z0-9]/, 'Must contain special character'),
      full_name: z.string().trim().min(2).max(120),
    });

    const parsed = bootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Password must be >=12 chars with upper, lower, number, and symbol.' });
      return;
    }

    const { count } = await supabase
      .from('admin_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'super_admin');

    if ((count || 0) > 0) {
      res.status(409).json({ error: 'A Super Admin account has already been provisioned.' });
      return;
    }

    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.full_name },
    });

    if (createErr || !created.user) {
      res.status(400).json({ error: createErr?.message || 'Could not create Super Admin user' });
      return;
    }

    const { error: profileErr } = await supabase.from('admin_profiles').insert({
      id: created.user.id,
      email: parsed.data.email,
      full_name: parsed.data.full_name,
      role: 'super_admin',
      is_active: true,
      mfa_required: true,
    });

    if (profileErr) {
      res.status(500).json({ error: 'Failed to initialize Super Admin profile' });
      return;
    }

    res.status(201).json({ ok: true, email: parsed.data.email });
  });

  // --------------------------------------------------------------------------
  // PROTECTED ADMIN ROUTES (SUPABASE OR LOCAL SERVER AUTH)
  // --------------------------------------------------------------------------
  app.use('/api/admin', adminAuthLimiter);

  app.get('/api/admin/me', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.json({
        mode: 'local',
        profile: req.adminProfile,
        aal: 'aal1',
        enforce_mfa: false,
        mfa_factors: [],
      });
      return;
    }

    const { data: factorsData } = await supabase.auth.admin.mfa.listFactors({
      userId: req.adminProfile!.id,
    });
    const { data: settingsRow } = await supabase
      .from('site_settings')
      .select('enforce_mfa')
      .eq('id', 1)
      .single();

    await supabase
      .from('admin_profiles')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', req.adminProfile!.id);

    res.json({
      mode: 'supabase',
      profile: req.adminProfile,
      aal: req.authAal || 'aal1',
      enforce_mfa: settingsRow?.enforce_mfa ?? true,
      mfa_factors: factorsData?.factors || [],
    });
  });

  app.get('/api/admin/overview', requireAdmin(), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const hydratedFlats = hydrateLocalFlats(store);
      res.json({
        totalProjects: store.projects.length,
        totalFlats: store.flats.length,
        availableFlats: store.flats.filter((f) => f.availability_status === 'available').length,
        holdFlats: store.flats.filter((f) => f.availability_status === 'hold').length,
        soldFlats: store.flats.filter((f) => f.availability_status === 'sold').length,
        totalEnquiries: store.enquiries.length,
        recentActivities: store.activity_logs.slice(0, 10),
        recentFlats: [...hydratedFlats]
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, 6),
      });
      return;
    }

    try {
      const [projectsRes, flatsRes, enquiriesRes, logsRes] = await Promise.all([
        supabase.from('projects').select('id', { count: 'exact', head: true }),
        supabase.from('flats').select('id, availability_status, created_at'),
        supabase.from('enquiries').select('id', { count: 'exact', head: true }),
        supabase
          .from('activity_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      const { data: recentFlats } = await supabase
        .from('flats')
        .select('*, project:projects(id, name_bn, name_en)')
        .order('created_at', { ascending: false })
        .limit(6);

      const flats = flatsRes.data || [];
      res.json({
        totalProjects: projectsRes.count || 0,
        totalFlats: flats.length,
        availableFlats: flats.filter((f) => f.availability_status === 'available').length,
        holdFlats: flats.filter((f) => f.availability_status === 'hold').length,
        soldFlats: flats.filter((f) => f.availability_status === 'sold').length,
        totalEnquiries: enquiriesRes.count || 0,
        recentActivities: logsRes.data || [],
        recentFlats: recentFlats || [],
      });
    } catch (err) {
      console.error('Overview error:', err);
      res.status(500).json({ error: 'Failed to load dashboard overview' });
    }
  });

  // PROJECTS CRUD
  app.get('/api/admin/projects', requireAdmin(), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      res.json({ projects: hydrateLocalProjects(store) });
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .select('*, photos:project_photos(*)')
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: 'Failed to fetch projects' });
      return;
    }
    res.json({ projects: data || [] });
  });

  app.post('/api/admin/projects', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid project payload', details: parsed.error.flatten() });
      return;
    }

    const input = parsed.data;
    const baseSlug = slugify(input.slug || input.name_en) || `project-${Date.now()}`;
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    const supabase = getSupabaseAdminClient();

    if (!supabase) {
      const store = readLocalStore();
      const now = new Date().toISOString();
      const newProject: Project = {
        id: crypto.randomUUID(),
        slug,
        name_bn: input.name_bn,
        name_en: input.name_en,
        developer_name: input.developer_name,
        location_bn: input.location_bn,
        location_en: input.location_en,
        full_address: input.full_address,
        description_bn: input.description_bn,
        description_en: input.description_en,
        total_floors: input.total_floors,
        total_units: input.total_units,
        completion_status: input.completion_status,
        handover_date: input.handover_date,
        facilities: input.facilities,
        nearby_locations: input.nearby_locations,
        cover_image_url: input.cover_image_url,
        google_maps_url: input.google_maps_url,
        contact_phone: input.contact_phone,
        is_published: input.is_published,
        is_featured: input.is_featured,
        is_sample: false,
        created_at: now,
        updated_at: now,
        photos: [],
      };
      store.projects.unshift(newProject);
      writeLocalStore(store);
      await writeActivityLog(null, req, 'create_project', 'project', newProject.id, `Created project "${newProject.name_en}"`);
      res.status(201).json({ project: newProject });
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .insert({
        ...input,
        slug,
        created_by: req.adminProfile!.id,
      })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await writeActivityLog(
      supabase,
      req,
      'create_project',
      'project',
      data.id,
      `Created project "${data.name_en}"`,
    );

    res.status(201).json({ project: data });
  });

  app.patch('/api/admin/projects/:id', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const parsed = projectSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid project update', details: parsed.error.flatten() });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const idx = store.projects.findIndex((p) => p.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      store.projects[idx] = {
        ...store.projects[idx],
        ...parsed.data,
        updated_at: new Date().toISOString(),
      };
      writeLocalStore(store);
      await writeActivityLog(null, req, 'update_project', 'project', id, `Updated project "${store.projects[idx].name_en}"`);
      res.json({ project: store.projects[idx] });
      return;
    }

    const { data, error } = await supabase
      .from('projects')
      .update(parsed.data)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await writeActivityLog(
      supabase,
      req,
      'update_project',
      'project',
      id,
      `Updated project "${data.name_en}"`,
    );

    res.json({ project: data });
  });

  app.delete(
    '/api/admin/projects/:id',
    requireAdmin({ superAdminOnly: true, requireMfa: true }),
    async (req: AuthenticatedRequest, res) => {
      const { id } = req.params;
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        const store = readLocalStore();
        const existing = store.projects.find((p) => p.id === id);
        if (!existing) {
          res.status(404).json({ error: 'Project not found' });
          return;
        }
        store.projects = store.projects.filter((p) => p.id !== id);
        store.flats = store.flats.filter((f) => f.project_id !== id);
        writeLocalStore(store);
        await writeActivityLog(null, req, 'delete_project', 'project', id, `Deleted project "${existing.name_en}"`);
        res.json({ ok: true });
        return;
      }

      const { data: existing } = await supabase
        .from('projects')
        .select('name_en')
        .eq('id', id)
        .single();

      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      await writeActivityLog(
        supabase,
        req,
        'delete_project',
        'project',
        id,
        `Deleted project "${existing?.name_en || id}"`,
      );

      res.json({ ok: true });
    },
  );

  // FLATS CRUD
  app.get('/api/admin/flats', requireAdmin(), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      res.json({ flats: hydrateLocalFlats(store) });
      return;
    }

    const { data, error } = await supabase
      .from('flats')
      .select('*, project:projects(id, name_bn, name_en, location_en), photos:flat_photos(*)')
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: 'Failed to fetch flats' });
      return;
    }
    res.json({ flats: data || [] });
  });

  app.post('/api/admin/flats', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const parsed = flatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid flat payload', details: parsed.error.flatten() });
      return;
    }

    const input = parsed.data;
    const isSuper = req.adminProfile!.role === 'super_admin';
    const autoPricePerSqft = Math.max(1, Math.round(input.price / input.size_sqft));
    const useOverride = Boolean(isSuper && input.price_per_sqft_overridden && input.price_per_sqft);
    const finalPricePerSqft = useOverride ? input.price_per_sqft! : autoPricePerSqft;

    const baseSlug =
      slugify(input.slug || `${input.title_en}-${input.flat_number}-${input.size_sqft}-sqft`) ||
      `flat-${Date.now()}`;
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const now = new Date().toISOString();
      const newFlat: Flat = {
        id: crypto.randomUUID(),
        project_id: input.project_id,
        slug,
        title_bn: input.title_bn,
        title_en: input.title_en,
        flat_number: input.flat_number,
        floor_number: input.floor_number,
        size_sqft: input.size_sqft,
        bedrooms: input.bedrooms,
        bathrooms: input.bathrooms,
        balconies: input.balconies,
        facing_direction: input.facing_direction,
        parking_available: input.parking_available,
        price: input.price,
        price_per_sqft: finalPricePerSqft,
        price_per_sqft_overridden: useOverride,
        description_bn: input.description_bn,
        description_en: input.description_en,
        amenities: input.amenities,
        nearby_locations: input.nearby_locations,
        availability_status: input.availability_status,
        is_published: input.is_published,
        is_featured: input.is_featured,
        is_special_offer: input.is_special_offer,
        offer_price: input.offer_price ?? null,
        offer_start_date: input.offer_start_date ?? null,
        offer_end_date: input.offer_end_date ?? null,
        floor_plan_url: input.floor_plan_url,
        cover_image_url: input.cover_image_url,
        is_sample: false,
        created_at: now,
        updated_at: now,
        photos: [],
      };
      store.flats.unshift(newFlat);
      writeLocalStore(store);
      await writeActivityLog(null, req, 'create_flat', 'flat', newFlat.id, `Added flat ${newFlat.flat_number} (${newFlat.title_en})`);
      res.status(201).json({ flat: newFlat });
      return;
    }

    const { data, error } = await supabase
      .from('flats')
      .insert({
        ...input,
        slug,
        price_per_sqft: finalPricePerSqft,
        price_per_sqft_overridden: useOverride,
        created_by: req.adminProfile!.id,
      })
      .select('*, project:projects(id, name_bn, name_en)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await writeActivityLog(
      supabase,
      req,
      'create_flat',
      'flat',
      data.id,
      `Added flat ${data.flat_number} (${data.title_en})`,
    );

    res.status(201).json({ flat: data });
  });

  app.patch('/api/admin/flats/:id', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const parsed = flatSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid flat update', details: parsed.error.flatten() });
      return;
    }

    const input = parsed.data;
    const isSuper = req.adminProfile!.role === 'super_admin';
    const supabase = getSupabaseAdminClient();

    if (!supabase) {
      const store = readLocalStore();
      const idx = store.flats.findIndex((f) => f.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Flat not found' });
        return;
      }
      const existing = store.flats[idx];
      const nextPrice = input.price ?? existing.price;
      const nextSize = input.size_sqft ?? existing.size_sqft;
      const wantOverride = input.price_per_sqft_overridden ?? existing.price_per_sqft_overridden;

      let nextPricePerSqft = Math.max(1, Math.round(nextPrice / nextSize));
      let finalOverridden = false;
      if (wantOverride && isSuper) {
        nextPricePerSqft = input.price_per_sqft ?? existing.price_per_sqft;
        finalOverridden = true;
      } else if (wantOverride && !isSuper && input.price_per_sqft !== undefined) {
        res.status(403).json({ error: 'Only Super Admin can manually override price per sq ft' });
        return;
      }

      store.flats[idx] = {
        ...existing,
        ...input,
        price_per_sqft: nextPricePerSqft,
        price_per_sqft_overridden: finalOverridden,
        updated_at: new Date().toISOString(),
      };
      writeLocalStore(store);
      await writeActivityLog(null, req, 'update_flat', 'flat', id, `Updated flat ${store.flats[idx].flat_number}`);
      res.json({ flat: store.flats[idx] });
      return;
    }

    const { data: existing, error: fetchErr } = await supabase
      .from('flats')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !existing) {
      res.status(404).json({ error: 'Flat not found' });
      return;
    }

    const nextPrice = input.price ?? existing.price;
    const nextSize = input.size_sqft ?? existing.size_sqft;
    const wantOverride = input.price_per_sqft_overridden ?? existing.price_per_sqft_overridden;

    let nextPricePerSqft = Math.max(1, Math.round(nextPrice / nextSize));
    let finalOverridden = false;

    if (wantOverride && isSuper) {
      nextPricePerSqft = input.price_per_sqft ?? existing.price_per_sqft;
      finalOverridden = true;
    } else if (wantOverride && !isSuper && input.price_per_sqft !== undefined) {
      res.status(403).json({ error: 'Only Super Admin can manually override price per sq ft' });
      return;
    }

    const { data, error } = await supabase
      .from('flats')
      .update({
        ...input,
        price_per_sqft: nextPricePerSqft,
        price_per_sqft_overridden: finalOverridden,
      })
      .eq('id', id)
      .select('*, project:projects(id, name_bn, name_en)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await writeActivityLog(supabase, req, 'update_flat', 'flat', id, `Updated flat ${data.flat_number}`);
    res.json({ flat: data });
  });

  app.delete(
    '/api/admin/flats/:id',
    requireAdmin({ superAdminOnly: true, requireMfa: true }),
    async (req: AuthenticatedRequest, res) => {
      const { id } = req.params;
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        const store = readLocalStore();
        const existing = store.flats.find((f) => f.id === id);
        if (!existing) {
          res.status(404).json({ error: 'Flat not found' });
          return;
        }
        store.flats = store.flats.filter((f) => f.id !== id);
        writeLocalStore(store);
        await writeActivityLog(null, req, 'delete_flat', 'flat', id, `Deleted flat ${existing.flat_number}`);
        res.json({ ok: true });
        return;
      }

      const { data: existing } = await supabase
        .from('flats')
        .select('flat_number, title_en')
        .eq('id', id)
        .single();

      const { error } = await supabase.from('flats').delete().eq('id', id);
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      await writeActivityLog(
        supabase,
        req,
        'delete_flat',
        'flat',
        id,
        `Deleted flat ${existing?.flat_number || id}`,
      );

      res.json({ ok: true });
    },
  );

  // SECURE FILE UPLOAD (SUPABASE STORAGE OR CONFINED LOCAL UPLOADS DIR)
  app.post('/api/admin/upload', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid upload request' });
      return;
    }

    const rawBase64 = parsed.data.base64Data.includes(',')
      ? parsed.data.base64Data.split(',')[1]
      : parsed.data.base64Data;

    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Image must be between 1 byte and 5 MB' });
      return;
    }

    const detected = detectImageTypeFromBuffer(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Unsupported file format. Only JPEG, PNG, and WebP images are allowed.' });
      return;
    }

    const fileUuid = `${crypto.randomUUID()}.${detected.ext}`;
    const safeFileName = `${parsed.data.folder}/${fileUuid}`;
    const supabase = getSupabaseAdminClient();

    if (!supabase) {
      const folderDir = path.resolve(LOCAL_UPLOADS_DIR, parsed.data.folder);
      const resolvedDest = path.resolve(folderDir, fileUuid);
      if (!resolvedDest.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
        res.status(403).json({ error: 'Invalid upload path' });
        return;
      }
      fs.mkdirSync(folderDir, { recursive: true });
      fs.writeFileSync(resolvedDest, buffer);
      const url = `/uploads/${parsed.data.folder}/${fileUuid}`;
      await writeActivityLog(null, req, 'upload_media', 'storage', safeFileName, `Uploaded ${detected.mime} image`);
      res.status(201).json({ url, storage_path: safeFileName, mime: detected.mime });
      return;
    }

    const { error: uploadErr } = await supabase.storage
      .from('property-media')
      .upload(safeFileName, buffer, {
        contentType: detected.mime,
        upsert: false,
      });

    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message });
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('property-media').getPublicUrl(safeFileName);

    await writeActivityLog(
      supabase,
      req,
      'upload_media',
      'storage',
      safeFileName,
      `Uploaded ${detected.mime} image to ${parsed.data.folder}`,
    );

    res.status(201).json({
      url: publicUrl,
      storage_path: safeFileName,
      mime: detected.mime,
    });
  });

  // PHOTO GALLERY MANAGEMENT
  app.post('/api/admin/photos', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const parsed = photoCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid photo metadata' });
      return;
    }

    const input = parsed.data;
    const supabase = getSupabaseAdminClient();

    if (!supabase) {
      const store = readLocalStore();
      const now = new Date().toISOString();
      if (input.entity_type === 'project') {
        const proj = store.projects.find((p) => p.id === input.entity_id);
        if (!proj) {
          res.status(404).json({ error: 'Project not found' });
          return;
        }
        proj.photos = proj.photos || [];
        if (input.is_cover) {
          proj.photos.forEach((p) => (p.is_cover = false));
          proj.cover_image_url = input.image_url;
        }
        const photo: ProjectPhoto = {
          id: crypto.randomUUID(),
          project_id: input.entity_id,
          image_url: input.image_url,
          storage_path: input.storage_path,
          category: (input.category as ProjectPhoto['category']) || 'exterior',
          caption_bn: input.caption_bn,
          caption_en: input.caption_en,
          sort_order: input.sort_order,
          is_cover: input.is_cover,
          created_at: now,
        };
        proj.photos.push(photo);
        writeLocalStore(store);
        res.status(201).json({ photo });
        return;
      }

      const flat = store.flats.find((f) => f.id === input.entity_id);
      if (!flat) {
        res.status(404).json({ error: 'Flat not found' });
        return;
      }
      flat.photos = flat.photos || [];
      if (input.is_cover) {
        flat.photos.forEach((p) => (p.is_cover = false));
        flat.cover_image_url = input.image_url;
      }
      const photo: FlatPhoto = {
        id: crypto.randomUUID(),
        flat_id: input.entity_id,
        image_url: input.image_url,
        storage_path: input.storage_path,
        category: (input.category as FlatPhoto['category']) || 'interior',
        caption_bn: input.caption_bn,
        caption_en: input.caption_en,
        sort_order: input.sort_order,
        is_cover: input.is_cover,
        created_at: now,
      };
      flat.photos.push(photo);
      writeLocalStore(store);
      res.status(201).json({ photo });
      return;
    }

    const table = input.entity_type === 'project' ? 'project_photos' : 'flat_photos';
    const fkCol = input.entity_type === 'project' ? 'project_id' : 'flat_id';

    if (input.is_cover) {
      await supabase.from(table).update({ is_cover: false }).eq(fkCol, input.entity_id);
      const parentTable = input.entity_type === 'project' ? 'projects' : 'flats';
      await supabase
        .from(parentTable)
        .update({ cover_image_url: input.image_url })
        .eq('id', input.entity_id);
    }

    const { data, error } = await supabase
      .from(table)
      .insert({
        [fkCol]: input.entity_id,
        image_url: input.image_url,
        storage_path: input.storage_path,
        category: input.category,
        caption_bn: input.caption_bn,
        caption_en: input.caption_en,
        sort_order: input.sort_order,
        is_cover: input.is_cover,
      })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ photo: data });
  });

  app.patch('/api/admin/photos/:type/:id', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const { type, id } = req.params;
    if (type !== 'project' && type !== 'flat') {
      res.status(400).json({ error: 'Invalid photo type' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const list = type === 'project' ? store.projects : store.flats;
      for (const entity of list) {
        const photos = entity.photos || [];
        const idx = photos.findIndex((p) => p.id === id);
        if (idx >= 0) {
          if (typeof req.body.sort_order === 'number') photos[idx].sort_order = req.body.sort_order;
          if (typeof req.body.is_cover === 'boolean') {
            if (req.body.is_cover) {
              photos.forEach((p) => (p.is_cover = false));
              entity.cover_image_url =
                typeof req.body.image_url === 'string' && isSafeUrl(req.body.image_url)
                  ? req.body.image_url
                  : photos[idx].image_url;
            }
            photos[idx].is_cover = req.body.is_cover;
          }
          if (typeof req.body.image_url === 'string' && isSafeUrl(req.body.image_url)) {
            photos[idx].image_url = req.body.image_url;
          }
          writeLocalStore(store);
          res.json({ photo: photos[idx] });
          return;
        }
      }
      res.status(404).json({ error: 'Photo not found' });
      return;
    }

    const table = type === 'project' ? 'project_photos' : 'flat_photos';
    const fkCol = type === 'project' ? 'project_id' : 'flat_id';
    const parentTable = type === 'project' ? 'projects' : 'flats';

    const { data: current } = await supabase.from(table).select('*').eq('id', id).single();
    if (!current) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (typeof req.body.sort_order === 'number') updates.sort_order = req.body.sort_order;
    if (typeof req.body.category === 'string') updates.category = req.body.category;
    if (typeof req.body.is_cover === 'boolean') updates.is_cover = req.body.is_cover;
    if (typeof req.body.image_url === 'string' && isSafeUrl(req.body.image_url)) {
      updates.image_url = req.body.image_url;
    }

    if (updates.is_cover === true) {
      await supabase.from(table).update({ is_cover: false }).eq(fkCol, current[fkCol]);
      await supabase
        .from(parentTable)
        .update({ cover_image_url: (updates.image_url as string) || current.image_url })
        .eq('id', current[fkCol]);
    }

    const { data, error } = await supabase
      .from(table)
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ photo: data });
  });

  app.delete('/api/admin/photos/:type/:id', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const { type, id } = req.params;
    if (type !== 'project' && type !== 'flat') {
      res.status(400).json({ error: 'Invalid photo type' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      if (type === 'project') {
        for (const p of store.projects) {
          if (p.photos) p.photos = p.photos.filter((ph) => ph.id !== id);
        }
      } else {
        for (const f of store.flats) {
          if (f.photos) f.photos = f.photos.filter((ph) => ph.id !== id);
        }
      }
      writeLocalStore(store);
      res.json({ ok: true });
      return;
    }

    const table = type === 'project' ? 'project_photos' : 'flat_photos';
    const { data: photo } = await supabase.from(table).select('*').eq('id', id).single();

    if (photo?.storage_path) {
      await supabase.storage.from('property-media').remove([photo.storage_path]);
    }

    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.json({ ok: true });
  });

  // BANNERS (SUPER ADMIN ONLY)
  app.get('/api/admin/banners', requireAdmin({ superAdminOnly: true }), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      res.json({ banners: store.banners });
      return;
    }

    const { data, error } = await supabase
      .from('banners')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: 'Failed to load banners' });
      return;
    }
    res.json({ banners: data || [] });
  });

  app.post('/api/admin/banners', requireAdmin({ superAdminOnly: true }), async (req: AuthenticatedRequest, res) => {
    const parsed = bannerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid banner payload', details: parsed.error.flatten() });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const now = new Date().toISOString();
      const banner: Banner = {
        id: crypto.randomUUID(),
        title_bn: parsed.data.title_bn,
        title_en: parsed.data.title_en,
        description_bn: parsed.data.description_bn,
        description_en: parsed.data.description_en,
        image_url: parsed.data.image_url,
        storage_path: parsed.data.storage_path,
        target_url: parsed.data.target_url,
        placement: parsed.data.placement,
        start_date: parsed.data.start_date ?? null,
        end_date: parsed.data.end_date ?? null,
        is_active: parsed.data.is_active,
        sort_order: parsed.data.sort_order,
        created_at: now,
        updated_at: now,
      };
      store.banners.unshift(banner);
      writeLocalStore(store);
      await writeActivityLog(null, req, 'create_banner', 'banner', banner.id, `Created banner "${banner.title_en}"`);
      res.status(201).json({ banner });
      return;
    }

    const { data, error } = await supabase
      .from('banners')
      .insert({ ...parsed.data, created_by: req.adminProfile!.id })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await writeActivityLog(supabase, req, 'create_banner', 'banner', data.id, `Created banner "${data.title_en}"`);
    res.status(201).json({ banner: data });
  });

  app.patch('/api/admin/banners/:id', requireAdmin({ superAdminOnly: true }), async (req: AuthenticatedRequest, res) => {
    const parsed = bannerSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid banner update' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const idx = store.banners.findIndex((b) => b.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Banner not found' });
        return;
      }
      store.banners[idx] = {
        ...store.banners[idx],
        ...parsed.data,
        updated_at: new Date().toISOString(),
      };
      writeLocalStore(store);
      await writeActivityLog(null, req, 'update_banner', 'banner', req.params.id, `Updated banner "${store.banners[idx].title_en}"`);
      res.json({ banner: store.banners[idx] });
      return;
    }

    const { data, error } = await supabase
      .from('banners')
      .update(parsed.data)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    await writeActivityLog(supabase, req, 'update_banner', 'banner', req.params.id, `Updated banner "${data.title_en}"`);
    res.json({ banner: data });
  });

  app.delete(
    '/api/admin/banners/:id',
    requireAdmin({ superAdminOnly: true, requireMfa: true }),
    async (req: AuthenticatedRequest, res) => {
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        const store = readLocalStore();
        store.banners = store.banners.filter((b) => b.id !== req.params.id);
        writeLocalStore(store);
        await writeActivityLog(null, req, 'delete_banner', 'banner', req.params.id, `Deleted banner ${req.params.id}`);
        res.json({ ok: true });
        return;
      }

      const { error } = await supabase.from('banners').delete().eq('id', req.params.id);
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      await writeActivityLog(supabase, req, 'delete_banner', 'banner', req.params.id, `Deleted banner ${req.params.id}`);
      res.json({ ok: true });
    },
  );

  // ENQUIRIES
  app.get('/api/admin/enquiries', requireAdmin(), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const projMap = new Map(store.projects.map((p) => [p.id, p]));
      const flatMap = new Map(store.flats.map((f) => [f.id, f]));
      const hydrated = store.enquiries.map((e) => ({
        ...e,
        project: e.project_id ? projMap.get(e.project_id) || null : null,
        flat: e.flat_id ? flatMap.get(e.flat_id) || null : null,
      }));
      res.json({ enquiries: hydrated });
      return;
    }

    const { data, error } = await supabase
      .from('enquiries')
      .select('*, project:projects(id, name_bn, name_en, slug), flat:flats(id, title_bn, title_en, flat_number, slug)')
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: 'Failed to load enquiries' });
      return;
    }
    res.json({ enquiries: data || [] });
  });

  app.patch('/api/admin/enquiries/:id', requireAdmin(), async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      status: z.enum(['new', 'contacted', 'visit_scheduled', 'negotiating', 'closed', 'archived']).optional(),
      internal_notes: z.string().max(2000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid enquiry update' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      const idx = store.enquiries.findIndex((e) => e.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Enquiry not found' });
        return;
      }
      store.enquiries[idx] = {
        ...store.enquiries[idx],
        ...parsed.data,
        updated_at: new Date().toISOString(),
      };
      writeLocalStore(store);
      await writeActivityLog(null, req, 'update_enquiry', 'enquiry', req.params.id, `Updated enquiry status to ${store.enquiries[idx].status}`);
      res.json({ enquiry: store.enquiries[idx] });
      return;
    }

    const { data, error } = await supabase
      .from('enquiries')
      .update(parsed.data)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await writeActivityLog(
      supabase,
      req,
      'update_enquiry',
      'enquiry',
      req.params.id,
      `Updated enquiry status to ${data.status}`,
    );

    res.json({ enquiry: data });
  });

  app.delete(
    '/api/admin/enquiries/:id',
    requireAdmin({ superAdminOnly: true, requireMfa: true }),
    async (req: AuthenticatedRequest, res) => {
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        const store = readLocalStore();
        store.enquiries = store.enquiries.filter((e) => e.id !== req.params.id);
        writeLocalStore(store);
        await writeActivityLog(null, req, 'delete_enquiry', 'enquiry', req.params.id, `Deleted enquiry ${req.params.id}`);
        res.json({ ok: true });
        return;
      }

      const { error } = await supabase.from('enquiries').delete().eq('id', req.params.id);
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      await writeActivityLog(supabase, req, 'delete_enquiry', 'enquiry', req.params.id, `Deleted enquiry ${req.params.id}`);
      res.json({ ok: true });
    },
  );

  // ACTIVITY LOGS (SUPER ADMIN READ-ONLY)
  app.get('/api/admin/activity-logs', requireAdmin({ superAdminOnly: true }), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      res.json({ logs: store.activity_logs.slice(0, 200) });
      return;
    }

    const { data, error } = await supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      res.status(500).json({ error: 'Failed to load activity logs' });
      return;
    }
    res.json({ logs: data || [] });
  });

  // SITE SETTINGS & SECURITY (SUPER ADMIN ONLY)
  app.get('/api/admin/settings', requireAdmin({ superAdminOnly: true }), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      res.json({ settings: store.settings });
      return;
    }

    const { data, error } = await supabase.from('site_settings').select('*').eq('id', 1).single();
    if (error) {
      res.status(500).json({ error: 'Failed to fetch settings' });
      return;
    }
    res.json({ settings: data });
  });

  app.patch(
    '/api/admin/settings',
    requireAdmin({ superAdminOnly: true, requireMfa: true }),
    async (req: AuthenticatedRequest, res) => {
      const parsed = settingsSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid settings update', details: parsed.error.flatten() });
        return;
      }

      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        const store = readLocalStore();
        store.settings = {
          ...store.settings,
          ...parsed.data,
          updated_at: new Date().toISOString(),
        };
        writeLocalStore(store);
        await writeActivityLog(null, req, 'update_settings', 'site_settings', '1', 'Updated site settings');
        res.json({ settings: store.settings });
        return;
      }

      const { data, error } = await supabase
        .from('site_settings')
        .update(parsed.data)
        .eq('id', 1)
        .select('*')
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      await writeActivityLog(
        supabase,
        req,
        'update_settings',
        'site_settings',
        '1',
        'Updated site settings and security configuration',
      );

      res.json({ settings: data });
    },
  );

  // ADMIN USER MANAGEMENT (SUPER ADMIN ONLY)
  app.get('/api/admin/users', requireAdmin({ superAdminOnly: true }), async (_req, res) => {
    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      const store = readLocalStore();
      res.json({ admins: store.admins.map(stripSecrets) });
      return;
    }

    const { data, error } = await supabase
      .from('admin_profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: 'Failed to fetch admin accounts' });
      return;
    }
    res.json({ admins: data || [] });
  });

  app.post(
    '/api/admin/users/invite',
    requireAdmin({ superAdminOnly: true, requireMfa: true }),
    async (req: AuthenticatedRequest, res) => {
      const parsed = inviteAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Valid email and full name are required' });
        return;
      }

      const { email, full_name, password } = parsed.data;
      const supabase = getSupabaseAdminClient();

      if (!supabase) {
        if (!password || password.length < 8) {
          res.status(400).json({
            error: 'Please set an initial password (min 8 characters) for the new Normal Admin account.',
          });
          return;
        }
        const store = readLocalStore();
        if (store.admins.some((a) => a.email.toLowerCase() === email.toLowerCase())) {
          res.status(409).json({ error: 'An administrator with this email already exists.' });
          return;
        }
        const { salt, hash } = hashPassword(password);
        const now = new Date().toISOString();
        const newAdmin = {
          id: crypto.randomUUID(),
          email: email.toLowerCase(),
          full_name,
          role: 'normal_admin' as AdminRole,
          is_active: true,
          mfa_required: false,
          invited_by: req.adminProfile!.id,
          last_login_at: null,
          created_at: now,
          updated_at: now,
          password_salt: salt,
          password_hash: hash,
        };
        store.admins.push(newAdmin);
        writeLocalStore(store);
        await writeActivityLog(null, req, 'create_normal_admin', 'admin_profile', newAdmin.id, `Created Normal Admin ${email}`);
        res.status(201).json({ admin: stripSecrets(newAdmin) });
        return;
      }

      const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const { data: inviteData, error: inviteErr } = await supabase.auth.admin.inviteUserByEmail(
        email,
        {
          redirectTo: `${appUrl}/admin`,
          data: { full_name },
        },
      );

      if (inviteErr || !inviteData.user) {
        res.status(400).json({ error: inviteErr?.message || 'Failed to send invitation' });
        return;
      }

      const assignedRole: AdminRole = 'normal_admin';
      const { data: profile, error: profErr } = await supabase
        .from('admin_profiles')
        .insert({
          id: inviteData.user.id,
          email,
          full_name,
          role: assignedRole,
          is_active: true,
          mfa_required: true,
          invited_by: req.adminProfile!.id,
        })
        .select('*')
        .single();

      if (profErr) {
        res.status(400).json({ error: profErr.message });
        return;
      }

      await writeActivityLog(
        supabase,
        req,
        'invite_normal_admin',
        'admin_profile',
        profile.id,
        `Invited Normal Admin ${email}`,
      );

      res.status(201).json({ admin: profile });
    },
  );

  app.patch(
    '/api/admin/users/:id',
    requireAdmin({ superAdminOnly: true, requireMfa: true }),
    async (req: AuthenticatedRequest, res) => {
      const { id } = req.params;
      if (id === req.adminProfile!.id) {
        res.status(400).json({ error: 'You cannot modify your own administrator status' });
        return;
      }

      const parsed = updateAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid admin update' });
        return;
      }

      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        const store = readLocalStore();
        const target = store.admins.find((a) => a.id === id);
        if (!target) {
          res.status(404).json({ error: 'Administrator not found' });
          return;
        }
        if (target.role === 'super_admin') {
          res.status(403).json({ error: 'Super Admin accounts cannot be altered from this endpoint' });
          return;
        }
        if (parsed.data.is_active !== undefined) target.is_active = parsed.data.is_active;
        if (parsed.data.full_name !== undefined) target.full_name = parsed.data.full_name;
        if (parsed.data.mfa_required !== undefined) target.mfa_required = parsed.data.mfa_required;
        target.updated_at = new Date().toISOString();
        writeLocalStore(store);
        await writeActivityLog(null, req, 'update_normal_admin', 'admin_profile', id, `Updated Normal Admin ${target.email}`);
        res.json({ admin: stripSecrets(target) });
        return;
      }

      const { data: target } = await supabase
        .from('admin_profiles')
        .select('*')
        .eq('id', id)
        .single();

      if (!target) {
        res.status(404).json({ error: 'Administrator not found' });
        return;
      }

      if (target.role === 'super_admin') {
        res.status(403).json({ error: 'Super Admin accounts cannot be altered from this endpoint' });
        return;
      }

      const { data, error } = await supabase
        .from('admin_profiles')
        .update(parsed.data)
        .eq('id', id)
        .select('*')
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      await writeActivityLog(
        supabase,
        req,
        'update_normal_admin',
        'admin_profile',
        id,
        `Updated Normal Admin ${target.email}`,
      );

      res.json({ admin: data });
    },
  );

  return app;
}
