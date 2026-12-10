import React, { useEffect, useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { translateEnquiryStatus } from '../../lib/i18n';
import type { AdminRole, Enquiry, EnquiryStatus, Project } from '../../types/database';
import { adminFetch } from './AdminApi';
import { ConfirmDialog } from './ConfirmDialog';

const STATUSES: EnquiryStatus[] = [
  'new',
  'contacted',
  'visit_scheduled',
  'negotiating',
  'closed',
  'archived',
];

export function EnquiriesManager({ role }: { role: AdminRole }) {
  const { t, language } = useApp();
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadEnquiries = async () => {
    setLoading(true);
    try {
      const [enqRes, projRes] = await Promise.all([
        adminFetch<{ enquiries: Enquiry[] }>('/api/admin/enquiries'),
        adminFetch<{ projects: Project[] }>('/api/admin/projects'),
      ]);
      setEnquiries(enqRes.enquiries || []);
      setProjects(projRes.projects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load enquiries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEnquiries();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (projectFilter && e.project_id !== projectFilter) return false;
      if (dateFilter && !e.created_at.startsWith(dateFilter)) return false;
      if (!q) return true;
      return (
        e.customer_name.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q) ||
        e.message.toLowerCase().includes(q)
      );
    });
  }, [enquiries, search, projectFilter, dateFilter]);

  const handleUpdate = async (id: string, patch: Partial<Enquiry>) => {
    try {
      await adminFetch(`/api/admin/enquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await loadEnquiries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await adminFetch(`/api/admin/enquiries/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await loadEnquiries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.enquiries}</h2>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E5E2DC] bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, message..."
            className="w-full rounded-md border border-[#CBD5E1] py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-md border border-[#CBD5E1] px-3 py-2 text-xs"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name_en}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-md border border-[#CBD5E1] px-3 py-2 text-xs"
        />
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-lg border border-[#E5E2DC] bg-white" />
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-[#E5E2DC] bg-white p-8 text-center text-sm text-[#64748B]">
          No enquiries found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((enq) => (
            <div key={enq.id} className="rounded-lg border border-[#E5E2DC] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0B192C]">{enq.customer_name}</h3>
                  <p className="text-xs text-[#475569] tabular-nums">
                    {enq.phone}
                    {enq.email ? ` · ${enq.email}` : ''} · {new Date(enq.created_at).toLocaleString()}
                  </p>
                  {(enq.project || enq.flat) && (
                    <p className="mt-1 text-xs font-medium text-[#B8860B]">
                      {enq.project ? enq.project.name_en : ''}
                      {enq.flat ? ` · Flat ${enq.flat.flat_number}` : ''}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={enq.status}
                    onChange={(e) =>
                      void handleUpdate(enq.id, { status: e.target.value as EnquiryStatus })
                    }
                    className="rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-medium"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {translateEnquiryStatus(st, language)}
                      </option>
                    ))}
                  </select>

                  {role === 'super_admin' && (
                    <button
                      type="button"
                      onClick={() => setDeleteId(enq.id)}
                      className="rounded border border-rose-200 p-1.5 text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {enq.message && (
                <p className="rounded bg-[#FAF9F6] p-3 text-xs text-[#334155]">{enq.message}</p>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={notesDraft[enq.id] ?? enq.internal_notes ?? ''}
                  onChange={(e) =>
                    setNotesDraft((prev) => ({ ...prev, [enq.id]: e.target.value }))
                  }
                  placeholder="Internal advisor notes..."
                  className="flex-1 rounded border border-[#CBD5E1] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    void handleUpdate(enq.id, {
                      internal_notes: notesDraft[enq.id] ?? enq.internal_notes ?? '',
                    })
                  }
                  className="rounded bg-[#0B192C] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
