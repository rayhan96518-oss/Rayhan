import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AdminRole, Project, ProjectStatus } from '../../types/database';
import { adminFetch, uploadPropertyImage } from './AdminApi';
import { ConfirmDialog } from './ConfirmDialog';
import { PhotoManager } from './PhotoManager';

export function ProjectsManager({ role }: { role: AdminRole }) {
  const { t, language } = useApp();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Project> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await adminFetch<{ projects: Project[] }>('/api/admin/projects');
      setProjects(data.projects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProjects();
  }, []);

  const openNew = () => {
    setError('');
    setEditing({
      name_bn: '',
      name_en: '',
      developer_name: '',
      location_bn: '',
      location_en: '',
      full_address: '',
      description_bn: '',
      description_en: '',
      total_floors: 10,
      total_units: 20,
      completion_status: 'ongoing',
      handover_date: '',
      facilities: ['24/7 Security', 'Lift', 'Backup Generator'],
      nearby_locations: [],
      cover_image_url: '',
      google_maps_url: '',
      contact_phone: '',
      is_published: false,
      is_featured: false,
    });
  };

  const handleCoverUpload = async (file: File) => {
    try {
      const uploaded = await uploadPropertyImage(file, 'projects');
      setEditing((prev) => (prev ? { ...prev, cover_image_url: uploaded.url } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover upload failed');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');

    try {
      if (editing.id) {
        await adminFetch(`/api/admin/projects/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(editing),
        });
      } else {
        const res = await adminFetch<{ project: Project }>('/api/admin/projects', {
          method: 'POST',
          body: JSON.stringify(editing),
        });
        setEditing(res.project);
      }
      await loadProjects();
      if (editing.id) setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save project');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/projects/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    const activeProject = projects.find((p) => p.id === editing.id) || editing;
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#0B192C]">
            {editing.id ? t.admin.edit : t.admin.addNew} — {t.admin.projects}
          </h2>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="rounded-md border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#334155] cursor-pointer"
          >
            {t.admin.cancel}
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4 rounded-lg border border-[#E5E2DC] bg-white p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Project Name (Bangla) *</label>
              <input
                type="text"
                required
                value={editing.name_bn || ''}
                onChange={(e) => setEditing({ ...editing, name_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Project Name (English) *</label>
              <input
                type="text"
                required
                value={editing.name_en || ''}
                onChange={(e) => setEditing({ ...editing, name_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Developer Name *</label>
              <input
                type="text"
                required
                value={editing.developer_name || ''}
                onChange={(e) => setEditing({ ...editing, developer_name: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Contact Phone</label>
              <input
                type="text"
                value={editing.contact_phone || ''}
                onChange={(e) => setEditing({ ...editing, contact_phone: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Location (Bangla) *</label>
              <input
                type="text"
                required
                value={editing.location_bn || ''}
                onChange={(e) => setEditing({ ...editing, location_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Location (English) *</label>
              <input
                type="text"
                required
                value={editing.location_en || ''}
                onChange={(e) => setEditing({ ...editing, location_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334155] mb-1">Full Address *</label>
              <input
                type="text"
                required
                value={editing.full_address || ''}
                onChange={(e) => setEditing({ ...editing, full_address: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Total Floors *</label>
              <input
                type="number"
                required
                min={1}
                value={editing.total_floors || 1}
                onChange={(e) => setEditing({ ...editing, total_floors: Number(e.target.value) })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Total Units *</label>
              <input
                type="number"
                required
                min={1}
                value={editing.total_units || 1}
                onChange={(e) => setEditing({ ...editing, total_units: Number(e.target.value) })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Completion Status</label>
              <select
                value={editing.completion_status || 'ongoing'}
                onChange={(e) =>
                  setEditing({ ...editing, completion_status: e.target.value as ProjectStatus })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="ready">Ready</option>
                <option value="ongoing">Ongoing</option>
                <option value="upcoming">Upcoming</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Handover Date</label>
              <input
                type="text"
                value={editing.handover_date || ''}
                onChange={(e) => setEditing({ ...editing, handover_date: e.target.value })}
                placeholder="e.g. Ready / December 2027"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334155] mb-1">Google Maps URL</label>
              <input
                type="url"
                value={editing.google_maps_url || ''}
                onChange={(e) => setEditing({ ...editing, google_maps_url: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Description (Bangla)</label>
              <textarea
                rows={3}
                value={editing.description_bn || ''}
                onChange={(e) => setEditing({ ...editing, description_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Description (English)</label>
              <textarea
                rows={3}
                value={editing.description_en || ''}
                onChange={(e) => setEditing({ ...editing, description_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Facilities (comma-separated)
              </label>
              <input
                type="text"
                value={(editing.facilities || []).join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    facilities: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Nearby Locations (comma-separated)
              </label>
              <input
                type="text"
                value={(editing.nearby_locations || []).join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    nearby_locations: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334155] mb-1">Cover Image Upload</label>
              <div className="flex flex-wrap items-center gap-4">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleCoverUpload(f);
                  }}
                  className="text-xs"
                />
                {editing.cover_image_url && (
                  <img
                    src={editing.cover_image_url}
                    alt="Cover"
                    className="h-16 w-24 rounded border object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0B192C] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.is_published)}
                onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
              />
              <span>Published (Visible on Public Website)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0B192C] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.is_featured)}
                onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
              />
              <span>Featured on Homepage</span>
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#0B192C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#162C46] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : t.admin.save}
            </button>
          </div>
        </form>

        {editing.id && (
          <PhotoManager
            entityType="project"
            entityId={editing.id}
            photos={(activeProject as Project).photos || []}
            onRefresh={loadProjects}
            categories={['exterior', 'lobby', 'amenities', 'view', 'other']}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.projects}</h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C46] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t.admin.addNew}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-40 animate-pulse rounded-lg border border-[#E5E2DC] bg-white" />
      ) : projects.length === 0 ? (
        <div className="rounded-lg border border-[#E5E2DC] bg-white p-8 text-center text-sm text-[#64748B]">
          No projects added yet. Click &ldquo;{t.admin.addNew}&rdquo; to create your first residential project.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E5E2DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-semibold">Project</th>
                <th className="px-4 py-3 font-semibold">Developer</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Published</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {projects.map((p) => (
                <tr key={p.id} className="hover:bg-[#FAF9F6]/60">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#0B192C]">
                      {language === 'bn' ? p.name_bn : p.name_en}
                    </div>
                    <div className="text-[#64748B]">
                      {language === 'bn' ? p.location_bn : p.location_en}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#334155]">{p.developer_name}</td>
                  <td className="px-4 py-3 capitalize text-[#334155]">{p.completion_status}</td>
                  <td className="px-4 py-3">
                    <span className={p.is_published ? 'text-emerald-700 font-semibold' : 'text-[#64748B]'}>
                      {p.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(p)}
                        className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-medium text-[#0B192C] hover:bg-[#FAF9F6] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>{t.admin.edit}</span>
                      </button>
                      {role === 'super_admin' && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(p.id)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{t.admin.delete}</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
