import { getSupabaseClient, isSupabaseClientConfigured } from '../../lib/supabase';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

// Held strictly in JS memory (never stored in localStorage or sessionStorage)
let inMemoryAdminToken: string | null = null;

export function setMemoryAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getMemoryAdminToken(): string | null {
  return inMemoryAdminToken;
}

export async function getAccessToken(): Promise<string> {
  if (isSupabaseClientConfigured()) {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase client is not configured');
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error('Not authenticated');
    return token;
  }

  if (!inMemoryAdminToken) {
    throw new Error('Not authenticated');
  }
  return inMemoryAdminToken;
}

export async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function uploadPropertyImage(
  file: File,
  folder: 'projects' | 'flats' | 'banners' | 'floor-plans' | 'branding',
): Promise<{ url: string; storage_path: string }> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Only JPG, PNG, and WebP images are allowed.');
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Image file size must be 5 MB or less.');
  }

  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  return adminFetch<{ url: string; storage_path: string }>('/api/admin/upload', {
    method: 'POST',
    body: JSON.stringify({
      fileName: file.name,
      folder,
      base64Data,
    }),
  });
}
