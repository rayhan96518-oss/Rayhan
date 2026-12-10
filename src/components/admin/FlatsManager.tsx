import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatBDT } from '../../lib/i18n';
import type {
  AdminRole,
  FacingDirection,
  Flat,
  FlatAvailability,
  Project,
} from '../../types/database';
import { adminFetch, uploadPropertyImage } from './AdminApi';
import { ConfirmDialog } from './ConfirmDialog';
import { PhotoManager } from './PhotoManager';

const FACING_OPTIONS: FacingDirection[] = [
  'North',
  'South',
  'East',
  'West',
  'North-East',
  'North-West',
  'South-East',
  'South-West',
];

export function FlatsManager({ role }: { role: AdminRole }) {
  const { t, language } = useApp();
  const [flats, setFlats] = useState<Flat[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Flat> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [flatsRes, projRes] = await Promise.all([
        adminFetch<{ flats: Flat[] }>('/api/admin/flats'),
        adminFetch<{ projects: Project[] }>('/api/admin/projects'),
      ]);
      setFlats(flatsRes.flats || []);
      setProjects(projRes.projects || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load flats');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openNew = () => {
    setError('');
    setEditing({
      project_id: projects[0]?.id || '',
      title_bn: '',
      title_en: '',
      flat_number: '',
      floor_number: 1,
      size_sqft: 1500,
      bedrooms: 3,
      bathrooms: 3,
      balconies: 2,
      facing_direction: 'South',
      parking_available: true,
      price: 15000000,
      price_per_sqft: 10000,
      price_per_sqft_overridden: false,
      description_bn: '',
      description_en: '',
      amenities: [],
      nearby_locations: [],
      availability_status: 'available',
      is_published: false,
      is_featured: false,
      is_special_offer: false,
      offer_price: null,
      offer_start_date: null,
      offer_end_date: null,
      floor_plan_url: '',
      cover_image_url: '',
    });
  };

  const handlePriceOrSizeChange = (nextPrice: number, nextSize: number) => {
    setEditing((prev) => {
      if (!prev) return prev;
      const auto = nextSize > 0 ? Math.max(1, Math.round(nextPrice / nextSize)) : prev.price_per_sqft;
      return {
        ...prev,
        price: nextPrice,
        size_sqft: nextSize,
        price_per_sqft: prev.price_per_sqft_overridden ? prev.price_per_sqft : auto,
      };
    });
  };

  const handleFileUpload = async (file: File, target: 'cover' | 'floor_plan') => {
    try {
      const uploaded = await uploadPropertyImage(
        file,
        target === 'floor_plan' ? 'floor-plans' : 'flats',
      );
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              ...(target === 'cover'
                ? { cover_image_url: uploaded.url }
                : { floor_plan_url: uploaded.url }),
            }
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
        await adminFetch(`/api/admin/flats/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(editing),
        });
        await loadData();
        setEditing(null);
      } else {
        const res = await adminFetch<{ flat: Flat }>('/api/admin/flats', {
          method: 'POST',
          body: JSON.stringify(editing),
        });
        await loadData();
        setEditing(res.flat);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save flat');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/flats/${deleteId}`, { method: 'DELETE' });
      setDeleteId(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    const activeFlat = flats.find((f) => f.id === editing.id) || editing;
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#0B192C]">
            {editing.id ? t.admin.edit : t.admin.addNew} — {t.admin.flats}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Project *</label>
              <select
                required
                value={editing.project_id || ''}
                onChange={(e) => setEditing({ ...editing, project_id: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Flat Title (Bangla) *</label>
              <input
                type="text"
                required
                value={editing.title_bn || ''}
                onChange={(e) => setEditing({ ...editing, title_bn: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Flat Title (English) *</label>
              <input
                type="text"
                required
                value={editing.title_en || ''}
                onChange={(e) => setEditing({ ...editing, title_en: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Flat Number *</label>
              <input
                type="text"
                required
                value={editing.flat_number || ''}
                onChange={(e) => setEditing({ ...editing, flat_number: e.target.value })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Floor Number *</label>
              <input
                type="number"
                required
                min={0}
                value={editing.floor_number ?? 1}
                onChange={(e) => setEditing({ ...editing, floor_number: Number(e.target.value) })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Size (Sq Ft) *</label>
              <input
                type="number"
                required
                min={100}
                value={editing.size_sqft || 1000}
                onChange={(e) =>
                  handlePriceOrSizeChange(editing.price || 0, Number(e.target.value))
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Bedrooms *</label>
              <input
                type="number"
                required
                min={0}
                value={editing.bedrooms ?? 3}
                onChange={(e) => setEditing({ ...editing, bedrooms: Number(e.target.value) })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Bathrooms *</label>
              <input
                type="number"
                required
                min={0}
                value={editing.bathrooms ?? 3}
                onChange={(e) => setEditing({ ...editing, bathrooms: Number(e.target.value) })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Balconies</label>
              <input
                type="number"
                min={0}
                value={editing.balconies ?? 2}
                onChange={(e) => setEditing({ ...editing, balconies: Number(e.target.value) })}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Facing Direction</label>
              <select
                value={editing.facing_direction || 'South'}
                onChange={(e) =>
                  setEditing({ ...editing, facing_direction: e.target.value as FacingDirection })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                {FACING_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Price (BDT) *</label>
              <input
                type="number"
                required
                min={100000}
                value={editing.price || 1000000}
                onChange={(e) =>
                  handlePriceOrSizeChange(Number(e.target.value), editing.size_sqft || 1)
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">
                Price / Sq Ft (Auto-calculated)
              </label>
              <input
                type="number"
                disabled={!(role === 'super_admin' && editing.price_per_sqft_overridden)}
                value={editing.price_per_sqft || 0}
                onChange={(e) =>
                  setEditing({ ...editing, price_per_sqft: Number(e.target.value) })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums disabled:bg-[#FAF9F6]"
              />
              {role === 'super_admin' && (
                <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#475569] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.price_per_sqft_overridden)}
                    onChange={(e) =>
                      setEditing({ ...editing, price_per_sqft_overridden: e.target.checked })
                    }
                  />
                  <span>Override Price/Sq Ft (Super Admin)</span>
                </label>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Availability Status</label>
              <select
                value={editing.availability_status || 'available'}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    availability_status: e.target.value as FlatAvailability,
                  })
                }
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm"
              >
                <option value="available">Available</option>
                <option value="hold">Hold</option>
                <option value="sold">Sold</option>
              </select>
            </div>
            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0B192C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.parking_available)}
                  onChange={(e) =>
                    setEditing({ ...editing, parking_available: e.target.checked })
                  }
                />
                <span>Parking Available</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                Amenities (comma-separated)
              </label>
              <input
                type="text"
                value={(editing.amenities || []).join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    amenities: e.target.value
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
          </div>

          {/* Special Offer Controls */}
          <div className="rounded-md border border-[#E5E2DC] bg-[#FAF9F6] p-4 space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B192C] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.is_special_offer)}
                onChange={(e) => setEditing({ ...editing, is_special_offer: e.target.checked })}
              />
              <span>Enable Special Offer Pricing</span>
            </label>
            {editing.is_special_offer && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Offer Price (BDT)</label>
                  <input
                    type="number"
                    min={100000}
                    value={editing.offer_price || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        offer_price: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Offer Start Date</label>
                  <input
                    type="date"
                    value={editing.offer_start_date || ''}
                    onChange={(e) =>
                      setEditing({ ...editing, offer_start_date: e.target.value || null })
                    }
                    className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Offer End Date</label>
                  <input
                    type="date"
                    value={editing.offer_end_date || ''}
                    onChange={(e) =>
                      setEditing({ ...editing, offer_end_date: e.target.value || null })
                    }
                    className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Cover & Floor Plan Uploads */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Cover Image Upload</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileUpload(f, 'cover');
                }}
                className="text-xs"
              />
              {editing.cover_image_url && (
                <img src={editing.cover_image_url} alt="Cover" className="mt-2 h-20 rounded border object-cover" />
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1">Floor Plan Upload</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFileUpload(f, 'floor_plan');
                }}
                className="text-xs"
              />
              {editing.floor_plan_url && (
                <img src={editing.floor_plan_url} alt="Floor plan" className="mt-2 h-20 rounded border object-contain bg-white" />
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0B192C] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.is_published)}
                onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
              />
              <span>Published</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0B192C] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.is_featured)}
                onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
              />
              <span>Featured Property</span>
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
            entityType="flat"
            entityId={editing.id}
            photos={(activeFlat as Flat).photos || []}
            onRefresh={loadData}
            categories={[
              'interior',
              'exterior',
              'living_room',
              'bedroom',
              'kitchen',
              'bathroom',
              'balcony',
              'floor_plan',
              'other',
            ]}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold text-[#0B192C]">{t.admin.flats}</h2>
        <button
          type="button"
          disabled={projects.length === 0}
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C46] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t.admin.addNew}</span>
        </button>
      </div>

      {projects.length === 0 && !loading && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-3">
          Create a project first before adding flats.
        </p>
      )}

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-40 animate-pulse rounded-lg border border-[#E5E2DC] bg-white" />
      ) : flats.length === 0 ? (
        <div className="rounded-lg border border-[#E5E2DC] bg-white p-8 text-center text-sm text-[#64748B]">
          No flats added yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#E5E2DC] bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-semibold">Flat</th>
                <th className="px-4 py-3 font-semibold">Project</th>
                <th className="px-4 py-3 font-semibold">Size</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {flats.map((f) => (
                <tr key={f.id} className="hover:bg-[#FAF9F6]/60">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#0B192C]">
                      {f.flat_number} — {language === 'bn' ? f.title_bn : f.title_en}
                    </div>
                    <div className="text-[#64748B]">
                      Floor {f.floor_number} · {f.bedrooms}B/{f.bathrooms}B
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#334155]">
                    {f.project ? (language === 'bn' ? f.project.name_bn : f.project.name_en) : '—'}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{f.size_sqft} sq ft</td>
                  <td className="px-4 py-3 tabular-nums font-medium">{formatBDT(f.price, language)}</td>
                  <td className="px-4 py-3 capitalize font-semibold">
                    <span
                      className={
                        f.availability_status === 'available'
                          ? 'text-emerald-700'
                          : f.availability_status === 'hold'
                            ? 'text-amber-700'
                            : 'text-rose-700'
                      }
                    >
                      {f.availability_status}
                    </span>
                    {!f.is_published && <span className="ml-2 text-[#64748B]">(Draft)</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(f)}
                        className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-medium text-[#0B192C] hover:bg-[#FAF9F6] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>{t.admin.edit}</span>
                      </button>
                      {role === 'super_admin' && (
                        <button
                          type="button"
                          onClick={() => setDeleteId(f.id)}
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
