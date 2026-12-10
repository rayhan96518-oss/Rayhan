import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { translatePlacement } from '../../lib/i18n';
import type { Banner, BannerPlacement } from '../../types/database';
import { adminFetch, uploadPropertyImage } from './AdminApi';
import { ConfirmDialog } from './ConfirmDialog';

const PLACEMENTS: BannerPlacement[] = [
  'hero_banner',
  'homepage_middle',
  'project_listing',
  'flat_listing',
  'flat_details',
  'sidebar_ad',
  'footer_ad',
];

export function BannersManager() {
  const { t, language } = useApp();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Banner> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadBanners = async () => {
    setLoading(true);
    try {
      const data = await adminFetch<{ banners: Banner[] }>('/api/admin/banners');
      setBanners(data.banners || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load banners');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBanners();
  }, []);

  const handleImageUpload = async (file: File) => {
    try {
      const uploaded = await uploadPropertyImage(file, 'banners');
      setEditing((prev) =>
        prev
          ? { ...prev, image_url: uploaded.url, storage_path: uploaded.storage_path }
          : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    try {
      if (editing.id) {
        await adminFetch(`/api/admin/banners/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(editing),
        });
      } else {
        await adminFetch('/api/admin/banners', {
          method: 'POST',
          body: JSON.stringify(editing),
        });
      }
      setEditing(null);
      await loadBanners();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/banners/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await loadBanners();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.banners}</h2>
        <button
          type="button"
          onClick={() =>
            setEditing({
              title_bn: '',
              title_en: '',
              description_bn: '',
              description_en: '',
              image_url: '',
              target_url: '/flats',
              placement: 'homepage_middle',
              start_date: null,
              end_date: null,
              is_active: true,
              sort_order: 0,
            })
          }
          className="inline-flex items-center gap-2 rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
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

      {editing && (
        <form onSubmit={handleSave} className="space-y-4 rounded-lg border border-[#E5E2DC] bg-white p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Title (Bangla) *</label>
              <input
                type="text"
                required
                value={editing.title_bn || ''}
                onChange={(e) => setEditing({ ...editing, title_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Title (English) *</label>
              <input
                type="text"
                required
                value={editing.title_en || ''}
                onChange={(e) => setEditing({ ...editing, title_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Description (Bangla)</label>
              <input
                type="text"
                value={editing.description_bn || ''}
                onChange={(e) => setEditing({ ...editing, description_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Description (English)</label>
              <input
                type="text"
                value={editing.description_en || ''}
                onChange={(e) => setEditing({ ...editing, description_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Placement</label>
              <select
                value={editing.placement || 'homepage_middle'}
                onChange={(e) =>
                  setEditing({ ...editing, placement: e.target.value as BannerPlacement })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                {PLACEMENTS.map((pl) => (
                  <option key={pl} value={pl}>
                    {translatePlacement(pl, language)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Target URL</label>
              <input
                type="text"
                value={editing.target_url || ''}
                onChange={(e) => setEditing({ ...editing, target_url: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Start Date</label>
              <input
                type="date"
                value={editing.start_date ? editing.start_date.slice(0, 10) : ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    start_date: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">End Date</label>
              <input
                type="date"
                value={editing.end_date ? editing.end_date.slice(0, 10) : ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    end_date: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#334155] mb-1">Banner Image *</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImageUpload(f);
                }}
                className="text-xs"
              />
              {editing.image_url && (
                <img src={editing.image_url} alt="Banner" className="mt-2 h-24 rounded border object-cover" />
              )}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(editing.is_active)}
              onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
            />
            <span>Active</span>
          </label>

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#0B192C] px-5 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              {saving ? 'Saving...' : t.admin.save}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-md border border-[#CBD5E1] px-5 py-2 text-xs font-semibold text-[#334155] cursor-pointer"
            >
              {t.admin.cancel}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-32 animate-pulse rounded-lg border border-[#E5E2DC] bg-white" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {banners.map((b) => (
            <div key={b.id} className="rounded-lg border border-[#E5E2DC] bg-white p-4 space-y-3">
              <img src={b.image_url} alt={b.title_en} className="h-36 w-full rounded object-cover" />
              <div>
                <p className="text-xs font-semibold text-[#B8860B]">
                  {translatePlacement(b.placement, language)} · {b.is_active ? 'Active' : 'Inactive'}
                </p>
                <h3 className="text-sm font-semibold text-[#0B192C] mt-1">
                  {language === 'bn' ? b.title_bn : b.title_en}
                </h3>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(b)}
                  className="rounded border border-[#CBD5E1] px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  {t.admin.edit}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteId(b.id)}
                  className="inline-flex items-center gap-1 rounded border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>{t.admin.delete}</span>
                </button>
              </div>
            </div>
          ))}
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
