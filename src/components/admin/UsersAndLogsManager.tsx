import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isSupabaseClientConfigured } from '../../lib/supabase';
import type { ActivityLog, AdminProfile } from '../../types/database';
import { adminFetch } from './AdminApi';
import { ConfirmDialog } from './ConfirmDialog';

export function UsersManager() {
  const { t } = useApp();
  const isSupabase = isSupabaseClientConfigured();
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [toggleTarget, setToggleTarget] = useState<AdminProfile | null>(null);

  const loadAdmins = async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ admins: AdminProfile[] }>('/api/admin/users');
      setAdmins(res.admins || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load administrators');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdmins();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setError('');
    setSuccess('');
    try {
      await adminFetch('/api/admin/users/invite', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          full_name: fullName.trim(),
          ...(password ? { password } : {}),
        }),
      });
      setSuccess(
        isSupabase
          ? `Invitation email sent to ${email} as Normal Admin.`
          : `Normal Admin account created for ${email}.`,
      );
      setEmail('');
      setFullName('');
      setPassword('');
      await loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invite failed');
    } finally {
      setInviting(false);
    }
  };

  const confirmToggleActive = async () => {
    if (!toggleTarget) return;
    try {
      await adminFetch(`/api/admin/users/${toggleTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !toggleTarget.is_active }),
      });
      setToggleTarget(null);
      await loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
      setToggleTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.users}</h2>

      <form
        onSubmit={handleInvite}
        className="rounded-lg border border-[#E5E2DC] bg-white p-5 space-y-4"
      >
        <h3 className="text-sm font-semibold text-[#0B192C]">
          Invite Normal Admin (Super Admin Only · MFA Required)
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@dreampropertiesbd.com"
            className="rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
          />
          {!isSupabase && (
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Initial Password (8+ chars)"
              className="rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
            />
          )}
          <button
            type="submit"
            disabled={inviting}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            <span>{inviting ? 'Creating...' : isSupabase ? 'Invite Normal Admin' : 'Create Normal Admin'}</span>
          </button>
        </div>
        {error && <p className="text-xs text-rose-700 font-medium">{error}</p>}
        {success && <p className="text-xs text-emerald-700 font-medium">{success}</p>}
      </form>

      {loading ? (
        <div className="h-32 animate-pulse rounded-lg border border-[#E5E2DC] bg-white" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E5E2DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {admins.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3 font-semibold text-[#0B192C]">{a.full_name}</td>
                  <td className="px-4 py-3 text-[#334155]">{a.email}</td>
                  <td className="px-4 py-3 font-medium">
                    {a.role === 'super_admin' ? t.admin.superAdminBadge : t.admin.normalAdminBadge}
                  </td>
                  <td className="px-4 py-3">
                    <span className={a.is_active ? 'text-emerald-700 font-semibold' : 'text-rose-700'}>
                      {a.is_active ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {a.role === 'normal_admin' && (
                      <button
                        type="button"
                        onClick={() => setToggleTarget(a)}
                        className="rounded border border-[#CBD5E1] px-3 py-1 text-xs font-medium cursor-pointer hover:bg-[#FAF9F6]"
                      >
                        {a.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title="Confirm Account Status Change"
        message={`Are you sure you want to ${
          toggleTarget?.is_active ? 'deactivate' : 'activate'
        } ${toggleTarget?.email}?`}
        confirmLabel="Confirm"
        onConfirm={confirmToggleActive}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}

export function ActivityLogsViewer() {
  const { t } = useApp();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminFetch<{ logs: ActivityLog[] }>('/api/admin/activity-logs')
      .then((res) => setLogs(res.logs || []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load logs'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <h2 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.logs}</h2>
      {error && <p className="text-xs text-rose-700">{error}</p>}
      {loading ? (
        <div className="h-40 animate-pulse rounded-lg border border-[#E5E2DC] bg-white" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E5E2DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-semibold">Time</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-[#64748B] tabular-nums whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-[#0B192C]">
                    {log.actor_email} ({log.actor_role})
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-[#475569]">{log.action}</td>
                  <td className="px-4 py-2.5 text-[#334155]">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
