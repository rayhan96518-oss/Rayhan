import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_SITE_SETTINGS,
  SAMPLE_BANNERS,
  SAMPLE_FLATS,
  SAMPLE_PROJECTS,
} from '../src/data/sampleCatalog';
import type {
  ActivityLog,
  AdminProfile,
  AdminRole,
  Banner,
  Enquiry,
  Flat,
  FlatPhoto,
  Project,
  ProjectPhoto,
  SiteSettings,
} from '../src/types/database';

export interface LocalAdminRecord extends AdminProfile {
  password_salt: string;
  password_hash: string;
}

export interface LocalStoreData {
  admins: LocalAdminRecord[];
  settings: SiteSettings;
  projects: Project[];
  flats: Flat[];
  banners: Banner[];
  enquiries: Enquiry[];
  activity_logs: ActivityLog[];
}

const STORE_PATH = path.resolve(process.cwd(), '.dpbd-store.json');
export const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), '.dpbd-uploads');

const SIGNING_KEY = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

function createDefaultStore(): LocalStoreData {
  return {
    admins: [],
    settings: { ...DEFAULT_SITE_SETTINGS },
    projects: structuredClone(SAMPLE_PROJECTS),
    flats: structuredClone(SAMPLE_FLATS).map((f) => {
      const { project: _p, ...rest } = f;
      return rest;
    }),
    banners: structuredClone(SAMPLE_BANNERS),
    enquiries: [],
    activity_logs: [],
  };
}

let memoryStore: LocalStoreData | null = null;

export function readLocalStore(): LocalStoreData {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as LocalStoreData;
      memoryStore = parsed;
      return memoryStore;
    }
  } catch (err) {
    console.error('Failed to read local store, initializing fresh store:', err);
  }
  memoryStore = createDefaultStore();
  writeLocalStore(memoryStore);
  return memoryStore;
}

export function writeLocalStore(data: LocalStoreData): void {
  memoryStore = data;
  try {
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    // In read-only serverless environments (e.g., Vercel without external DB), keep in memory
    console.warn('Local disk store write skipped:', err instanceof Error ? err.message : err);
  }
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signLocalSessionToken(adminId: string, role: AdminRole, ttlMinutes = 120): string {
  const payload = {
    sub: adminId,
    role,
    iat: Date.now(),
    exp: Date.now() + ttlMinutes * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_KEY).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifyLocalSessionToken(
  token: string,
): { sub: string; role: AdminRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SIGNING_KEY)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: AdminRole;
      exp?: number;
    };
    if (!payload.sub || !payload.role || !payload.exp || payload.exp < Date.now()) {
      return null;
    }
    return { sub: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

export function stripSecrets(admin: LocalAdminRecord): AdminProfile {
  const { password_hash: _h, password_salt: _s, ...profile } = admin;
  return profile;
}

export function hydrateLocalFlats(store: LocalStoreData): Flat[] {
  const projectMap = new Map(store.projects.map((p) => [p.id, p]));
  return store.flats.map((f) => ({
    ...f,
    project: projectMap.get(f.project_id),
    photos: (f.photos || []) as FlatPhoto[],
  }));
}

export function hydrateLocalProjects(store: LocalStoreData): Project[] {
  const counts = new Map<string, number>();
  for (const f of store.flats) {
    if (f.is_published && f.availability_status === 'available') {
      counts.set(f.project_id, (counts.get(f.project_id) || 0) + 1);
    }
  }
  return store.projects.map((p) => ({
    ...p,
    photos: (p.photos || []) as ProjectPhoto[],
    available_flats_count: counts.get(p.id) || 0,
  }));
}
