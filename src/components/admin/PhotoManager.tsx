import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2, Upload } from 'lucide-react';
import { adminFetch, uploadPropertyImage } from './AdminApi';
import { ConfirmDialog } from './ConfirmDialog';

export interface ManagedPhoto {
  id: string;
  image_url: string;
  storage_path: string;
  category: string;
  caption_bn: string;
  caption_en: string;
  sort_order: number;
  is_cover: boolean;
}

interface PhotoManagerProps {
  entityType: 'project' | 'flat';
  entityId: string;
  photos: ManagedPhoto[];
  onRefresh: () => Promise<void>;
  categories: string[];
}

export function PhotoManager({
  entityType,
  entityId,
  photos,
  onRefresh,
  categories,
}: PhotoManagerProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [category, setCategory] = useState<string>(categories[0] || 'interior');
  const [captionEn, setCaptionEn] = useState('');
  const [captionBn, setCaptionBn] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const sorted = [...photos].sort((a, b) => a.sort_order - b.sort_order);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPG, PNG, and WebP files are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5MB limit.');
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setError('');
    try {
      const folder = entityType === 'project' ? 'projects' : category === 'floor_plan' ? 'floor-plans' : 'flats';
      const uploaded = await uploadPropertyImage(selectedFile, folder);
      await adminFetch('/api/admin/photos', {
        method: 'POST',
        body: JSON.stringify({
          entity_type: entityType,
          entity_id: entityId,
          image_url: uploaded.url,
          storage_path: uploaded.storage_path,
          category,
          caption_bn: captionBn,
          caption_en: captionEn,
          sort_order: sorted.length,
          is_cover: sorted.length === 0,
        }),
      });
      setSelectedFile(null);
      setPreviewUrl('');
      setCaptionBn('');
      setCaptionEn('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSetCover = async (photoId: string) => {
    await adminFetch(`/api/admin/photos/${entityType}/${photoId}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_cover: true }),
    });
    await onRefresh();
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = sorted[index];
    const swap = sorted[index + delta];
    if (!target || !swap) return;
    await Promise.all([
      adminFetch(`/api/admin/photos/${entityType}/${target.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ sort_order: swap.sort_order }),
      }),
      adminFetch(`/api/admin/photos/${entityType}/${swap.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ sort_order: target.sort_order }),
      }),
    ]);
    await onRefresh();
  };

  const handleReplace = async (photoId: string, file: File) => {
    setError('');
    try {
      const folder = entityType === 'project' ? 'projects' : 'flats';
      const uploaded = await uploadPropertyImage(file, folder);
      await adminFetch(`/api/admin/photos/${entityType}/${photoId}`, {
        method: 'PATCH',
        body: JSON.stringify({ image_url: uploaded.url }),
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Replace failed');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await adminFetch(`/api/admin/photos/${entityType}/${deleteTarget}`, {
      method: 'DELETE',
    });
    setDeleteTarget(null);
    await onRefresh();
  };

  return (
    <div className="space-y-4 rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-4">
      <h4 className="text-sm font-semibold text-[#0B192C]">Gallery & Media Manager</h4>

      {/* Upload Box with Preview */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end bg-white p-3 rounded-md border border-[#E5E2DC]">
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-[#475569] mb-1">Select Image (Max 5MB)</label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="block w-full text-xs text-[#334155]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#475569] mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded border border-[#CBD5E1] px-2 py-1.5 text-xs"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-[#475569] mb-1">Caption (EN)</label>
          <input
            type="text"
            value={captionEn}
            onChange={(e) => setCaptionEn(e.target.value)}
            className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#475569] mb-1">Caption (BN)</label>
          <input
            type="text"
            value={captionBn}
            onChange={(e) => setCaptionBn(e.target.value)}
            className="w-full rounded border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="button"
            disabled={!selectedFile || uploading}
            onClick={handleUpload}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          </button>
        </div>

        {previewUrl && (
          <div className="sm:col-span-12 pt-2">
            <p className="text-xs text-[#475569] mb-1">Preview before saving:</p>
            <img src={previewUrl} alt="Preview" className="h-28 rounded border object-cover" />
          </div>
        )}
      </div>

      {error && <p className="text-xs text-rose-700 font-medium">{error}</p>}

      {/* Existing Photos Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((photo, idx) => (
          <div
            key={photo.id}
            className="flex flex-col overflow-hidden rounded-md border border-[#E5E2DC] bg-white"
          >
            <div className="relative aspect-[4/3] bg-slate-100">
              <img src={photo.image_url} alt={photo.caption_en || 'Property'} className="h-full w-full object-cover" />
              {photo.is_cover && (
                <span className="absolute left-2 top-2 rounded bg-[#B8860B] px-2 py-0.5 text-[10px] font-semibold text-white">
                  Cover
                </span>
              )}
            </div>
            <div className="p-2.5 text-xs space-y-2">
              <div className="flex items-center justify-between text-[#64748B]">
                <span className="capitalize font-medium text-[#0B192C]">{photo.category.replace('_', ' ')}</span>
                <span className="tabular-nums">#{idx + 1}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {!photo.is_cover && (
                  <button
                    type="button"
                    onClick={() => handleSetCover(photo.id)}
                    title="Set as cover image"
                    className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2 py-1 text-[11px] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <Star className="h-3 w-3 text-[#B8860B]" />
                    <span>Cover</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleMove(idx, -1)}
                  title="Move up"
                  className="rounded border border-[#CBD5E1] p-1 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === sorted.length - 1}
                  onClick={() => handleMove(idx, 1)}
                  title="Move down"
                  className="rounded border border-[#CBD5E1] p-1 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <label className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2 py-1 text-[11px] hover:bg-[#FAF9F6] cursor-pointer">
                  <Upload className="h-3 w-3" />
                  <span>Replace</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleReplace(photo.id, f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(photo.id)}
                  title="Delete image"
                  className="ml-auto rounded border border-rose-200 p-1 text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
