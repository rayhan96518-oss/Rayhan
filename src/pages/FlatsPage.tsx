import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { BannerSlot } from '../components/BannerSlot';
import { FlatCard } from '../components/FlatCard';
import { useApp, useDocumentSeo } from '../context/AppContext';
import type { FacingDirection } from '../types/database';

const PAGE_SIZE = 9;
const FACINGS: FacingDirection[] = [
  'North',
  'South',
  'East',
  'West',
  'North-East',
  'North-West',
  'South-East',
  'South-West',
];

export function FlatsPage() {
  const { language, t, flats, projects, currentPath, loading } = useApp();

  const searchParams = useMemo(() => {
    const idx = currentPath.indexOf('?');
    return new URLSearchParams(idx >= 0 ? currentPath.slice(idx) : '');
  }, [currentPath]);

  const [area, setArea] = useState(() => searchParams.get('area') || '');
  const [minBudget, setMinBudget] = useState('');
  const [maxBudget, setMaxBudget] = useState(() => searchParams.get('maxBudget') || '');
  const [bedrooms, setBedrooms] = useState(() => searchParams.get('bedrooms') || '');
  const [bathrooms, setBathrooms] = useState('');
  const [minSqft, setMinSqft] = useState('');
  const [maxSqft, setMaxSqft] = useState('');
  const [projectId, setProjectId] = useState('');
  const [floor, setFloor] = useState('');
  const [facing, setFacing] = useState('');
  const [offerOnly, setOfferOnly] = useState(() => searchParams.get('offer') === '1');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setArea(searchParams.get('area') || '');
    setMaxBudget(searchParams.get('maxBudget') || '');
    setBedrooms(searchParams.get('bedrooms') || '');
    setOfferOnly(searchParams.get('offer') === '1');
  }, [searchParams]);

  useDocumentSeo({
    title: `${t.nav.flats} | ${language === 'bn' ? 'ড্রিম প্রপার্টিজ বিডি' : 'Dream Properties BD'}`,
    description: t.sections.featuredFlatsSub,
  });

  const filtered = useMemo(() => {
    const q = area.trim().toLowerCase();
    return flats.filter((f) => {
      // Strictly show published & available flats on public available flats listing
      if (!f.is_published || f.availability_status !== 'available') return false;

      const effectivePrice = f.is_special_offer && f.offer_price ? f.offer_price : f.price;
      if (q) {
        const matchText = [
          f.title_en,
          f.title_bn,
          f.project?.name_en || '',
          f.project?.name_bn || '',
          f.project?.location_en || '',
          f.project?.location_bn || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!matchText.includes(q)) return false;
      }
      if (minBudget && effectivePrice < Number(minBudget)) return false;
      if (maxBudget && effectivePrice > Number(maxBudget)) return false;
      if (bedrooms && f.bedrooms < Number(bedrooms)) return false;
      if (bathrooms && f.bathrooms < Number(bathrooms)) return false;
      if (minSqft && f.size_sqft < Number(minSqft)) return false;
      if (maxSqft && f.size_sqft > Number(maxSqft)) return false;
      if (projectId && f.project_id !== projectId) return false;
      if (floor !== '' && f.floor_number !== Number(floor)) return false;
      if (facing && f.facing_direction !== facing) return false;
      if (offerOnly && !f.is_special_offer) return false;
      return true;
    });
  }, [
    flats,
    area,
    minBudget,
    maxBudget,
    bedrooms,
    bathrooms,
    minSqft,
    maxSqft,
    projectId,
    floor,
    facing,
    offerOnly,
  ]);

  const resetFilters = () => {
    setArea('');
    setMinBudget('');
    setMaxBudget('');
    setBedrooms('');
    setBathrooms('');
    setMinSqft('');
    setMaxSqft('');
    setProjectId('');
    setFloor('');
    setFacing('');
    setOfferOnly(false);
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B192C]">
          {t.nav.flats}
        </h1>
        <p className="mt-2 text-sm text-[#475569]">{t.sections.featuredFlatsSub}</p>
      </div>

      <BannerSlot placement="flat_listing" />

      {/* Comprehensive Filter Bar */}
      <div className="mb-8 rounded-lg border border-[#E5E2DC] bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0B192C]">
            <SlidersHorizontal className="h-4 w-4 text-[#B8860B]" />
            <span>{t.filters.onlyAvailable}</span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-[#64748B] hover:text-[#0B192C] cursor-pointer"
          >
            {t.labels.resetFilters}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            value={area}
            onChange={(e) => {
              setArea(e.target.value);
              setPage(1);
            }}
            placeholder={t.filters.searchArea}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          />

          <select
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          >
            <option value="">{t.filters.allProjects}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {language === 'bn' ? p.name_bn : p.name_en}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={0}
            value={minBudget}
            onChange={(e) => {
              setMinBudget(e.target.value);
              setPage(1);
            }}
            placeholder={t.filters.minBudget}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] tabular-nums focus:border-[#0B192C] focus:outline-none"
          />

          <input
            type="number"
            min={0}
            value={maxBudget}
            onChange={(e) => {
              setMaxBudget(e.target.value);
              setPage(1);
            }}
            placeholder={t.filters.maxBudget}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] tabular-nums focus:border-[#0B192C] focus:outline-none"
          />

          <select
            value={bedrooms}
            onChange={(e) => {
              setBedrooms(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          >
            <option value="">{t.filters.bedrooms}: {t.filters.any}</option>
            <option value="2">2+ {t.labels.bedrooms}</option>
            <option value="3">3+ {t.labels.bedrooms}</option>
            <option value="4">4+ {t.labels.bedrooms}</option>
          </select>

          <select
            value={bathrooms}
            onChange={(e) => {
              setBathrooms(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          >
            <option value="">{t.filters.bathrooms}: {t.filters.any}</option>
            <option value="2">2+ {t.labels.bathrooms}</option>
            <option value="3">3+ {t.labels.bathrooms}</option>
            <option value="4">4+ {t.labels.bathrooms}</option>
          </select>

          <input
            type="number"
            min={0}
            value={minSqft}
            onChange={(e) => {
              setMinSqft(e.target.value);
              setPage(1);
            }}
            placeholder={t.filters.minSqft}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] tabular-nums focus:border-[#0B192C] focus:outline-none"
          />

          <input
            type="number"
            min={0}
            value={maxSqft}
            onChange={(e) => {
              setMaxSqft(e.target.value);
              setPage(1);
            }}
            placeholder={t.filters.maxSqft}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] tabular-nums focus:border-[#0B192C] focus:outline-none"
          />

          <input
            type="number"
            min={0}
            value={floor}
            onChange={(e) => {
              setFloor(e.target.value);
              setPage(1);
            }}
            placeholder={t.filters.floor}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] tabular-nums focus:border-[#0B192C] focus:outline-none"
          />

          <select
            value={facing}
            onChange={(e) => {
              setFacing(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2 text-xs text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          >
            <option value="">{t.filters.allFacing}</option>
            {FACINGS.map((dir) => (
              <option key={dir} value={dir}>
                {dir}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={offerOnly}
              onChange={(e) => {
                setOfferOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-[#CBD5E1] text-[#0B192C]"
            />
            <span>{t.filters.offerOnly}</span>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-96 animate-pulse rounded-lg border border-[#E5E2DC] bg-white" />
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="rounded-lg border border-[#E5E2DC] bg-white p-12 text-center">
          <p className="text-sm text-[#475569] mb-4">{t.labels.noResults}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {t.labels.resetFilters}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paginated.map((flat) => (
              <FlatCard key={flat.id} flat={flat} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0B192C] disabled:opacity-40 cursor-pointer"
              >
                {t.labels.prev}
              </button>
              <span className="text-xs text-[#475569] tabular-nums">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0B192C] disabled:opacity-40 cursor-pointer"
              >
                {t.labels.next}
              </button>
            </div>
          )}
        </>
      )}

      <BannerSlot placement="sidebar_ad" />
    </div>
  );
}
