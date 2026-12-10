import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getSupabaseClient } from '../../lib/supabase';
import type { AdminRole, SiteSettings } from '../../types/database';
import { adminFetch, uploadPropertyImage } from './AdminApi';

export function SettingsAndSecurityManager({
  role,
  onMfaUpdated,
}: {
  role: AdminRole;
  onMfaUpdated: () => Promise<void>;
}) {
  const { t, refreshCatalog } = useApp();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  // TOTP MFA Enrollment State
  const [qrSvg, setQrSvg] = useState('');
  const [factorId, setFactorId] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaMsg, setMfaMsg] = useState('');

  useEffect(() => {
    if (role === 'super_admin') {
      adminFetch<{ settings: SiteSettings }>('/api/admin/settings')
        .then((res) => setSettings(res.settings))
        .catch((err) => setErrMsg(err instanceof Error ? err.message : 'Failed to load settings'));
    }
  }, [role]);

  const startTotpEnroll = async () => {
    setMfaMsg('');
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Dream Properties BD Admin',
    });
    if (error || !data) {
      setMfaMsg(error?.message || 'Unable to start MFA enrollment');
      return;
    }
    setFactorId(data.id);
    setQrSvg(data.totp.qr_code);
  };

  const verifyTotpEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !factorId) return;
    const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({ factorId });
    if (chErr || !challenge) {
      setMfaMsg(chErr?.message || 'Challenge failed');
      return;
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: totpCode.trim(),
    });
    if (verErr) {
      setMfaMsg(verErr.message);
      return;
    }
    setQrSvg('');
    setTotpCode('');
    setMfaMsg('TOTP Two-Factor Authentication is now active and verified.');
    await onMfaUpdated();
  };

  const handleUpload = async (file: File, field: 'company_logo_url' | 'hero_image_url') => {
    try {
      const uploaded = await uploadPropertyImage(file, 'branding');
      setSettings((prev) => (prev ? { ...prev, [field]: uploaded.url } : prev));
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMsg('');
    setErrMsg('');
    try {
      const res = await adminFetch<{ settings: SiteSettings }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      setMsg('Settings updated successfully.');
      await refreshCatalog();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <h2 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.settings}</h2>

      {/* Personal TOTP MFA Enrollment (Supabase Auth Mode) */}
      {getSupabaseClient() && (
        <section className="rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#B8860B]" />
            <h3 className="text-base font-semibold text-[#0B192C]">{t.admin.mfaTitle}</h3>
          </div>
          <p className="text-xs text-[#475569]">
            Protect your administrator account with an authenticator app (Google Authenticator, Authy, 1Password).
          </p>

          {!qrSvg ? (
            <button
              type="button"
              onClick={startTotpEnroll}
              className="rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {t.admin.mfaEnrollBtn}
            </button>
          ) : (
            <form onSubmit={verifyTotpEnroll} className="space-y-4 max-w-sm">
              <img src={qrSvg} alt="TOTP QR Code" className="h-44 w-44 rounded border p-2 bg-white" />
              <input
                type="text"
                required
                pattern="\d{6}"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="6-digit code"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
              <button
                type="submit"
                className="rounded-md bg-[#15803D] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                {t.admin.mfaVerifyBtn}
              </button>
            </form>
          )}

          {mfaMsg && <p className="text-xs font-medium text-[#0B192C]">{mfaMsg}</p>}
        </section>
      )}

      {/* Global Site Settings (Super Admin Only) */}
      {role === 'super_admin' && settings && (
        <form onSubmit={handleSave} className="rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-5">
          <h3 className="text-base font-semibold text-[#0B192C]">
            Site Branding, Contact, Hero & Security Configuration
          </h3>

          {errMsg && <p className="text-xs text-rose-700 font-medium">{errMsg}</p>}
          {msg && <p className="text-xs text-emerald-700 font-medium">{msg}</p>}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Company Name (Bangla)</label>
              <input
                type="text"
                value={settings.company_name_bn}
                onChange={(e) => setSettings({ ...settings, company_name_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Company Name (English)</label>
              <input
                type="text"
                value={settings.company_name_en}
                onChange={(e) => setSettings({ ...settings, company_name_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Phone</label>
              <input
                type="text"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">WhatsApp Number (digits with country code)</label>
              <input
                type="text"
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Email</label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Default Language</label>
              <select
                value={settings.default_language}
                onChange={(e) =>
                  setSettings({ ...settings, default_language: e.target.value as 'bn' | 'en' })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="bn">Bangla (বাংলা)</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Office Address (Bangla)</label>
              <input
                type="text"
                value={settings.office_address_bn}
                onChange={(e) => setSettings({ ...settings, office_address_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Office Address (English)</label>
              <input
                type="text"
                value={settings.office_address_en}
                onChange={(e) => setSettings({ ...settings, office_address_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Hero Title (Bangla)</label>
              <input
                type="text"
                value={settings.hero_title_bn}
                onChange={(e) => setSettings({ ...settings, hero_title_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Hero Title (English)</label>
              <input
                type="text"
                value={settings.hero_title_en}
                onChange={(e) => setSettings({ ...settings, hero_title_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Hero Subtitle (Bangla)</label>
              <textarea
                rows={2}
                value={settings.hero_subtitle_bn}
                onChange={(e) => setSettings({ ...settings, hero_subtitle_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Hero Subtitle (English)</label>
              <textarea
                rows={2}
                value={settings.hero_subtitle_en}
                onChange={(e) => setSettings({ ...settings, hero_subtitle_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">SEO Title (English)</label>
              <input
                type="text"
                value={settings.seo_title_en}
                onChange={(e) => setSettings({ ...settings, seo_title_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">SEO Title (Bangla)</label>
              <input
                type="text"
                value={settings.seo_title_bn}
                onChange={(e) => setSettings({ ...settings, seo_title_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Facebook URL</label>
              <input
                type="url"
                value={settings.facebook_url}
                onChange={(e) => setSettings({ ...settings, facebook_url: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Google Maps URL</label>
              <input
                type="url"
                value={settings.google_maps_url}
                onChange={(e) => setSettings({ ...settings, google_maps_url: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Company Logo Upload</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f, 'company_logo_url');
                }}
                className="text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Hero Background Upload</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f, 'hero_image_url');
                }}
                className="text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t border-[#E5E2DC] pt-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B192C] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enforce_mfa}
                onChange={(e) => setSettings({ ...settings, enforce_mfa: e.target.checked })}
              />
              <span>Enforce TOTP MFA on Sensitive Admin Operations</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-[#0B192C] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : t.admin.save}
          </button>
        </form>
      )}
    </div>
  );
}
