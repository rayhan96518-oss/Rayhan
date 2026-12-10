import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Megaphone,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useApp, useDocumentSeo } from '../context/AppContext';
import { formatBDT } from '../lib/i18n';
import { getSupabaseClient, isSupabaseClientConfigured } from '../lib/supabase';
import type { AdminOverview, AdminProfile } from '../types/database';
import {
  adminFetch,
  getMemoryAdminToken,
  setMemoryAdminToken,
} from '../components/admin/AdminApi';
import { BannersManager } from '../components/admin/BannersManager';
import { EnquiriesManager } from '../components/admin/EnquiriesManager';
import { FlatsManager } from '../components/admin/FlatsManager';
import { ProjectsManager } from '../components/admin/ProjectsManager';
import { SettingsAndSecurityManager } from '../components/admin/SettingsAndSecurityManager';
import { ActivityLogsViewer, UsersManager } from '../components/admin/UsersAndLogsManager';

type AdminTab =
  | 'overview'
  | 'projects'
  | 'flats'
  | 'banners'
  | 'enquiries'
  | 'users'
  | 'logs'
  | 'settings';

export function AdminPage() {
  const { t, language, setLanguage, navigate } = useApp();
  const isSupabaseMode = isSupabaseClientConfigured();

  const [localClaimed, setLocalClaimed] = useState<boolean>(true);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [aal, setAal] = useState<string>('aal1');
  const [enforceMfa, setEnforceMfa] = useState<boolean>(false);
  const [hasMfaFactor, setHasMfaFactor] = useState<boolean>(false);
  const [totpFactorId, setTotpFactorId] = useState<string>('');
  const [mfaCode, setMfaCode] = useState('');
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  // Login / Claim / Bootstrap form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapMode, setBootstrapMode] = useState(false);
  const [bootstrapName, setBootstrapName] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  useDocumentSeo({
    title: `${t.admin.title} | Dream Properties BD`,
    description: t.admin.signInSubtitle,
  });

  const loadAdminSession = useCallback(async () => {
    setAuthLoading(true);
    setAuthError('');

    if (!isSupabaseMode) {
      try {
        const statusRes = await fetch('/api/admin/local-status');
        const statusData = await statusRes.json();
        setLocalClaimed(Boolean(statusData.claimed));
      } catch {
        setLocalClaimed(true);
      }

      const memToken = getMemoryAdminToken();
      setSessionToken(memToken);
      if (!memToken) {
        setProfile(null);
        setAuthLoading(false);
        return;
      }

      try {
        const me = await adminFetch<{
          profile: AdminProfile;
          aal: string;
          enforce_mfa: boolean;
        }>('/api/admin/me');
        setProfile(me.profile);
        setAal(me.aal);
        setEnforceMfa(false);
      } catch (err) {
        setMemoryAdminToken(null);
        setSessionToken(null);
        setProfile(null);
        setAuthError(err instanceof Error ? err.message : 'Session expired');
      } finally {
        setAuthLoading(false);
      }
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token || null;
      setSessionToken(token);
      if (!token) {
        setProfile(null);
        setAuthLoading(false);
        return;
      }

      const me = await adminFetch<{
        profile: AdminProfile;
        aal: string;
        enforce_mfa: boolean;
        mfa_factors: { id: string; status: string; factor_type: string }[];
      }>('/api/admin/me');

      setProfile(me.profile);
      setAal(me.aal);
      setEnforceMfa(me.enforce_mfa);
      const verified = (me.mfa_factors || []).find(
        (f) => f.status === 'verified' && f.factor_type === 'totp',
      );
      setHasMfaFactor(Boolean(verified));
      setTotpFactorId(verified?.id || '');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to verify admin session');
      setProfile(null);
    } finally {
      setAuthLoading(false);
    }
  }, [isSupabaseMode]);

  useEffect(() => {
    void loadAdminSession();
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadAdminSession();
    });
    return () => subscription.unsubscribe();
  }, [loadAdminSession]);

  useEffect(() => {
    if (profile && activeTab === 'overview') {
      adminFetch<AdminOverview>('/api/admin/overview')
        .then(setOverview)
        .catch(() => {});
    }
  }, [profile, activeTab]);

  const handleLocalClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/local-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: bootstrapName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Unable to create Super Admin account');
        setAuthLoading(false);
        return;
      }
      setMemoryAdminToken(data.token);
      setSessionToken(data.token);
      setProfile(data.profile);
      setLocalClaimed(true);
      setPassword('');
    } catch {
      setAuthError('Failed to connect to authentication service');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    if (!isSupabaseMode) {
      try {
        const res = await fetch('/api/admin/local-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAuthError(data.error || 'Invalid email or password');
          setAuthLoading(false);
          return;
        }
        setMemoryAdminToken(data.token);
        setSessionToken(data.token);
        setProfile(data.profile);
        setPassword('');
      } catch {
        setAuthError('Sign in failed');
      } finally {
        setAuthLoading(false);
      }
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setAuthError(error.message);
      setAuthLoading(false);
    } else {
      await loadAdminSession();
    }
  };

  const handleSupabaseBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/bootstrap-super-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          full_name: bootstrapName.trim(),
          bootstrapSecret,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Bootstrap failed');
        setAuthLoading(false);
        return;
      }
      setBootstrapMode(false);
      await handleLogin(e);
    } catch {
      setAuthError('Failed to provision Super Admin');
      setAuthLoading(false);
    }
  };

  const handleMfaChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase || !totpFactorId) return;
    setAuthError('');
    const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({
      factorId: totpFactorId,
    });
    if (chErr || !challenge) {
      setAuthError(chErr?.message || 'MFA challenge failed');
      return;
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId: totpFactorId,
      challengeId: challenge.id,
      code: mfaCode.trim(),
    });
    if (verErr) {
      setAuthError(verErr.message);
      return;
    }
    setMfaCode('');
    await loadAdminSession();
  };

  const handleSignOut = async () => {
    setMemoryAdminToken(null);
    const supabase = getSupabaseClient();
    if (supabase) await supabase.auth.signOut();
    setProfile(null);
    setSessionToken(null);
  };

  // 1. LOADING AUTH
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#475569]">
        {t.labels.loading}
      </div>
    );
  }

  // 2. NOT SIGNED IN -> FIRST-RUN SUPER ADMIN CLAIM OR SIGN IN FORM
  if (!sessionToken || !profile) {
    const showLocalFirstRunClaim = !isSupabaseMode && !localClaimed;
    const isClaimOrBootstrap = showLocalFirstRunClaim || (isSupabaseMode && bootstrapMode);

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-[#E5E2DC] bg-white p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#0B192C]">
                {showLocalFirstRunClaim
                  ? language === 'bn'
                    ? 'প্রথম সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন'
                    : 'Create First Super Admin Account'
                  : isClaimOrBootstrap
                    ? 'Initial Super Admin Setup'
                    : t.admin.signInTitle}
              </h1>
              <p className="mt-1 text-xs text-[#64748B]">
                {showLocalFirstRunClaim
                  ? language === 'bn'
                    ? 'প্রথমবার অ্যাডমিন অ্যাক্সেস চালু করতে আপনার ইমেইল ও শক্তিশালী পাসওয়ার্ড নির্ধারণ করুন। এটি একবারই ব্যবহার করা যাবে।'
                    : 'Set your Super Admin email and strong password to claim administrative access. This setup locks automatically once created.'
                  : t.admin.signInSubtitle}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
                className="rounded border border-[#CBD5E1] px-2.5 py-1 text-xs font-medium text-[#0B192C] cursor-pointer"
              >
                {language === 'bn' ? 'EN' : 'বাংলা'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="text-xs font-semibold text-[#B8860B] hover:underline whitespace-nowrap cursor-pointer"
              >
                {t.admin.backToSite}
              </button>
            </div>
          </div>

          {authError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {authError}
            </div>
          )}

          <form
            onSubmit={
              showLocalFirstRunClaim
                ? handleLocalClaim
                : isSupabaseMode && bootstrapMode
                  ? handleSupabaseBootstrap
                  : handleLogin
            }
            className="space-y-4"
          >
            {isClaimOrBootstrap && (
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  {language === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={bootstrapName}
                  onChange={(e) => setBootstrapName(e.target.value)}
                  placeholder="Md. Rayhan"
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
            )}

            {isSupabaseMode && bootstrapMode && (
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Server Bootstrap Secret (ADMIN_BOOTSTRAP_SECRET)
                </label>
                <input
                  type="password"
                  required
                  value={bootstrapSecret}
                  onChange={(e) => setBootstrapSecret(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                {t.admin.emailLabel}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@dreampropertiesbd.com"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                {t.admin.passwordLabel}
              </label>
              <input
                type="password"
                required
                minLength={isClaimOrBootstrap ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isClaimOrBootstrap ? 'Min 8 chars (letters + numbers)' : '••••••••'}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-md bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#162C46] cursor-pointer"
            >
              {showLocalFirstRunClaim
                ? language === 'bn'
                  ? 'সুপার অ্যাডমিন তৈরি করুন ও প্রবেশ করুন'
                  : 'Create Super Admin & Sign In'
                : isSupabaseMode && bootstrapMode
                  ? 'Provision Super Admin'
                  : t.admin.signInBtn}
            </button>
          </form>

          {isSupabaseMode && (
            <div className="border-t border-[#E5E2DC] pt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setBootstrapMode((v) => !v);
                  setAuthError('');
                }}
                className="text-xs font-medium text-[#475569] hover:text-[#0B192C] cursor-pointer"
              >
                {bootstrapMode
                  ? 'Already provisioned? Back to Sign In'
                  : 'First-time setup? Provision Super Admin'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. TOTP MFA CHALLENGE IF ENROLLED & SESSION IS AAL1 (SUPABASE MODE)
  if (isSupabaseMode && enforceMfa && hasMfaFactor && aal !== 'aal2') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4 py-12">
        <div className="w-full max-w-md rounded-lg border border-[#E5E2DC] bg-white p-8 space-y-5">
          <h1 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.mfaTitle}</h1>
          <p className="text-xs text-[#475569]">{t.admin.mfaPrompt}</p>
          {authError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {authError}
            </div>
          )}
          <form onSubmit={handleMfaChallenge} className="space-y-4">
            <input
              type="text"
              required
              pattern="\d{6}"
              maxLength={6}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              placeholder="000000"
              className="w-full rounded-md border border-[#CBD5E1] px-4 py-2.5 text-center text-lg font-mono tracking-widest"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-md bg-[#0B192C] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              {t.admin.mfaVerifyBtn}
            </button>
          </form>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full text-xs text-[#64748B] hover:text-[#0B192C] cursor-pointer"
          >
            {t.admin.signOut}
          </button>
        </div>
      </div>
    );
  }

  // 4. AUTHENTICATED ADMIN DASHBOARD
  const isSuper = profile.role === 'super_admin';
  const navItems: { key: AdminTab; label: string; icon: React.ReactNode; superOnly?: boolean }[] = [
    { key: 'overview', label: t.admin.overview, icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'projects', label: t.admin.projects, icon: <Building2 className="h-4 w-4" /> },
    { key: 'flats', label: t.admin.flats, icon: <Home className="h-4 w-4" /> },
    { key: 'enquiries', label: t.admin.enquiries, icon: <MessageSquare className="h-4 w-4" /> },
    { key: 'banners', label: t.admin.banners, icon: <Megaphone className="h-4 w-4" />, superOnly: true },
    { key: 'users', label: t.admin.users, icon: <Users className="h-4 w-4" />, superOnly: true },
    { key: 'logs', label: t.admin.logs, icon: <Activity className="h-4 w-4" />, superOnly: true },
    { key: 'settings', label: t.admin.settings, icon: <Settings className="h-4 w-4" /> },
  ];

  const visibleNav = navItems.filter((item) => !item.superOnly || isSuper);

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-[#E5E2DC] bg-[#0B192C] text-slate-200 transition-transform lg:static lg:translate-x-0 flex flex-col ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <span className="font-display text-base font-semibold text-white truncate">
            {t.admin.title}
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="text-slate-300 lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 border-b border-white/10 text-xs">
          <p className="font-semibold text-white truncate">{profile.full_name}</p>
          <p className="text-slate-400 truncate">{profile.email}</p>
          <p className="mt-1 font-semibold text-[#D4AF37]">
            {isSuper ? t.admin.superAdminBadge : t.admin.normalAdminBadge}
          </p>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {visibleNav.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveTab(item.key);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                activeTab === item.key
                  ? 'bg-white/15 text-white font-semibold'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            <span>{t.admin.backToSite}</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-xs text-rose-300 hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.admin.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[#E5E2DC] bg-white px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#E5E2DC] lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5 text-[#0B192C]" />
          </button>

          <span className="text-xs font-medium text-[#64748B] hidden sm:inline">
            {visibleNav.find((n) => n.key === activeTab)?.label}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
              className="rounded border border-[#CBD5E1] px-3 py-1.5 text-xs font-medium text-[#0B192C] cursor-pointer"
            >
              {language === 'bn' ? 'English' : 'বাংলা'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {!isSupabaseMode && (
            <div className="rounded-md border border-slate-200 bg-white p-3.5 text-xs text-[#475569]">
              Running on the built-in server store (`.dpbd-store.json`) with server-hashed credentials. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in Secrets to connect Supabase PostgreSQL and TOTP MFA.
            </div>
          )}

          {isSupabaseMode && enforceMfa && !hasMfaFactor && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
              <span>
                TOTP Two-Factor Authentication is required for destructive or security-sensitive actions. Enroll your authenticator in Settings.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="rounded bg-[#0B192C] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Enroll 2FA
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-semibold text-[#0B192C]">
                {t.admin.overview}
              </h1>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Total Projects', value: overview?.totalProjects ?? 0 },
                  { label: 'Total Flats', value: overview?.totalFlats ?? 0 },
                  { label: 'Available', value: overview?.availableFlats ?? 0 },
                  { label: 'On Hold', value: overview?.holdFlats ?? 0 },
                  { label: 'Sold', value: overview?.soldFlats ?? 0 },
                  { label: 'Enquiries', value: overview?.totalEnquiries ?? 0 },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-lg border border-[#E5E2DC] bg-white p-4"
                  >
                    <p className="text-xs text-[#64748B]">{kpi.label}</p>
                    <p className="mt-1 text-2xl font-bold text-[#0B192C] tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-lg border border-[#E5E2DC] bg-white p-5">
                  <h2 className="text-sm font-semibold text-[#0B192C] mb-3">
                    Recently Added Flats
                  </h2>
                  <div className="divide-y divide-[#E5E2DC] text-xs">
                    {(overview?.recentFlats || []).map((f) => (
                      <div key={f.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0B192C]">
                            {f.flat_number} — {f.title_en}
                          </p>
                          <p className="text-[#64748B]">{f.project?.name_en}</p>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {formatBDT(f.price, language)}
                        </span>
                      </div>
                    ))}
                    {(overview?.recentFlats || []).length === 0 && (
                      <p className="py-4 text-[#64748B]">No flats added yet.</p>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-[#E5E2DC] bg-white p-5">
                  <h2 className="text-sm font-semibold text-[#0B192C] mb-3">
                    Recent Activities
                  </h2>
                  <div className="divide-y divide-[#E5E2DC] text-xs">
                    {(overview?.recentActivities || []).map((act) => (
                      <div key={act.id} className="py-2.5">
                        <p className="font-medium text-[#0B192C]">{act.summary}</p>
                        <p className="text-[#64748B] tabular-nums">
                          {act.actor_email} · {new Date(act.created_at).toLocaleString()}
                        </p>
                      </div>
                    ))}
                    {(overview?.recentActivities || []).length === 0 && (
                      <p className="py-4 text-[#64748B]">No recent activities recorded.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'projects' && <ProjectsManager role={profile.role} />}
          {activeTab === 'flats' && <FlatsManager role={profile.role} />}
          {activeTab === 'enquiries' && <EnquiriesManager role={profile.role} />}
          {activeTab === 'banners' && isSuper && <BannersManager />}
          {activeTab === 'users' && isSuper && <UsersManager />}
          {activeTab === 'logs' && isSuper && <ActivityLogsViewer />}
          {activeTab === 'settings' && (
            <SettingsAndSecurityManager role={profile.role} onMfaUpdated={loadAdminSession} />
          )}
        </main>
      </div>
    </div>
  );
}
