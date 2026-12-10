import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
  X,
} from 'lucide-react';
import { BannerSlot } from '../components/BannerSlot';
import { EnquiryForm } from '../components/EnquiryForm';
import { FlatCard } from '../components/FlatCard';
import { PropertyImage } from '../components/PropertyImage';
import { useApp, useDocumentSeo } from '../context/AppContext';
import {
  buildWhatsAppUrl,
  formatBDT,
  formatNumber,
  getFlatWhatsAppMessage,
  toLocaleDigits,
  translateAvailability,
  translateFacing,
} from '../lib/i18n';
import type { Flat } from '../types/database';

export function FlatDetailsPage({ slug }: { slug: string }) {
  const { language, t, navigate, settings, flats } = useApp();
  const [flat, setFlat] = useState<Flat | null>(null);
  const [similar, setSimilar] = useState<Flat[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [photoFilter, setPhotoFilter] = useState<string>('all');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setActivePhotoIndex(0);
      setPhotoFilter('all');
      try {
        const res = await fetch(`/api/public/flats/${encodeURIComponent(slug)}`);
        if (res.ok) {
          const data = await res.json();
          if (active) {
            setFlat(data.flat);
            setSimilar(data.similar || []);
            setLoading(false);
            return;
          }
        }
      } catch {
        // fallback below
      }
      if (active) {
        const found = flats.find((f) => f.slug === slug && f.is_published) || null;
        setFlat(found);
        setSimilar(
          flats
            .filter(
              (f) =>
                f.id !== found?.id &&
                f.is_published &&
                f.availability_status === 'available',
            )
            .slice(0, 3),
        );
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug, flats]);

  const title = flat ? (language === 'bn' ? flat.title_bn : flat.title_en) : 'Flat Details';
  const desc = flat ? (language === 'bn' ? flat.description_bn : flat.description_en) : '';

  const listingSchema = useMemo(() => {
    if (!flat) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'RealEstateListing',
      name: flat.title_en,
      description: flat.description_en,
      url: window.location.href,
      offers: {
        '@type': 'Offer',
        price: flat.is_special_offer && flat.offer_price ? flat.offer_price : flat.price,
        priceCurrency: 'BDT',
        availability:
          flat.availability_status === 'available'
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    };
  }, [flat]);

  useDocumentSeo({
    title: `${title} | Dream Properties BD`,
    description: desc || title,
    image: flat?.cover_image_url,
    structuredData: listingSchema,
  });

  const allPhotos = useMemo(() => {
    if (!flat) return [];
    const list = flat.photos && flat.photos.length > 0 ? [...flat.photos] : [];
    if (list.length === 0 && flat.cover_image_url) {
      list.push({
        id: 'cover',
        flat_id: flat.id,
        image_url: flat.cover_image_url,
        storage_path: '',
        category: 'interior',
        caption_bn: flat.title_bn,
        caption_en: flat.title_en,
        sort_order: 0,
        is_cover: true,
        created_at: flat.created_at,
      });
    }
    if (
      flat.floor_plan_url &&
      !list.some((p) => p.image_url === flat.floor_plan_url)
    ) {
      list.push({
        id: 'floorplan',
        flat_id: flat.id,
        image_url: flat.floor_plan_url,
        storage_path: '',
        category: 'floor_plan',
        caption_bn: t.labels.floorPlan,
        caption_en: t.labels.floorPlan,
        sort_order: 99,
        is_cover: false,
        created_at: flat.created_at,
      });
    }
    return list.sort((a, b) => a.sort_order - b.sort_order);
  }, [flat, t.labels.floorPlan]);

  const filteredPhotos = useMemo(() => {
    if (photoFilter === 'all') return allPhotos;
    return allPhotos.filter((p) => p.category === photoFilter);
  }, [allPhotos, photoFilter]);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [photoFilter]);

  useEffect(() => {
    if (!fullscreenOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreenOpen(false);
      if (e.key === 'ArrowRight') {
        setActivePhotoIndex((i) => (i + 1) % Math.max(1, filteredPhotos.length));
      }
      if (e.key === 'ArrowLeft') {
        setActivePhotoIndex((i) =>
          (i - 1 + Math.max(1, filteredPhotos.length)) % Math.max(1, filteredPhotos.length),
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenOpen, filteredPhotos.length]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#475569]">
        {t.labels.loading}
      </div>
    );
  }

  if (!flat) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <p className="text-base text-[#475569] mb-4">Flat listing not found.</p>
        <button
          type="button"
          onClick={() => navigate('/flats')}
          className="rounded-md bg-[#0B192C] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          {t.nav.flats}
        </button>
      </div>
    );
  }

  const projectName = flat.project
    ? language === 'bn'
      ? flat.project.name_bn
      : flat.project.name_en
    : '';
  const location = flat.project
    ? language === 'bn'
      ? flat.project.location_bn
      : flat.project.location_en
    : '';

  const hasOffer = flat.is_special_offer && flat.offer_price && flat.offer_price < flat.price;
  const activePrice = hasOffer && flat.offer_price ? flat.offer_price : flat.price;

  const waMessage = getFlatWhatsAppMessage(flat, flat.project, language, window.location.href);
  const waHref = buildWhatsAppUrl(settings.whatsapp_number, waMessage);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const categories = Array.from(new Set(allPhotos.map((p) => p.category)));
  const currentPhoto = filteredPhotos[activePhotoIndex] || allPhotos[0];

  const statusColor =
    flat.availability_status === 'available'
      ? 'text-emerald-700'
      : flat.availability_status === 'hold'
        ? 'text-amber-700'
        : 'text-rose-700';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate('/flats')}
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-[#475569] hover:text-[#0B192C] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.nav.flats}</span>
      </button>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left: Gallery & Details */}
        <div className="lg:col-span-7 space-y-6">
          {/* Category Filter Tabs */}
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPhotoFilter('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  photoFilter === 'all'
                    ? 'bg-[#0B192C] text-white'
                    : 'border border-[#E5E2DC] bg-white text-[#475569]'
                }`}
              >
                {t.labels.allPhotos} ({allPhotos.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPhotoFilter(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    photoFilter === cat
                      ? 'bg-[#0B192C] text-white'
                      : 'border border-[#E5E2DC] bg-white text-[#475569]'
                  }`}
                >
                  {cat.replace('_', ' ')}
                </button>
              ))}
            </div>
          )}

          {/* Main Image Stage */}
          <div className="relative aspect-[16/10] overflow-hidden rounded-lg border border-[#E5E2DC] bg-slate-100">
            <PropertyImage
              src={currentPhoto?.image_url || flat.cover_image_url}
              alt={title}
              priority
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              aria-label={t.labels.openFullscreen}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-md bg-black/70 px-3 py-1.5 text-xs font-medium text-white hover:bg-black/85 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{t.labels.openFullscreen}</span>
            </button>

            {filteredPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    setActivePhotoIndex(
                      (i) => (i - 1 + filteredPhotos.length) % filteredPhotos.length,
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2 text-white hover:bg-black/75 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() =>
                    setActivePhotoIndex((i) => (i + 1) % filteredPhotos.length)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-2 text-white hover:bg-black/75 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {/* Thumbnails */}
          {filteredPhotos.length > 1 && (
            <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-6">
              {filteredPhotos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  className={`aspect-[4/3] overflow-hidden rounded-md border-2 transition-all cursor-pointer ${
                    idx === activePhotoIndex ? 'border-[#B8860B]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <PropertyImage
                    src={photo.image_url}
                    alt={language === 'bn' ? photo.caption_bn || title : photo.caption_en || title}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Description */}
          <div className="rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#0B192C]">
              {language === 'bn' ? 'ফ্ল্যাটের বিবরণ' : 'Property Overview'}
            </h2>
            <p className="text-sm leading-relaxed text-[#334155] whitespace-pre-line">{desc}</p>
          </div>

          {/* Floor Plan Section */}
          {flat.floor_plan_url && (
            <div className="rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#0B192C]">
                {t.labels.floorPlan}
              </h2>
              <div
                className="overflow-hidden rounded-md border border-[#E5E2DC] cursor-pointer"
                onClick={() => {
                  const idx = filteredPhotos.findIndex(
                    (p) => p.image_url === flat.floor_plan_url,
                  );
                  if (idx >= 0) setActivePhotoIndex(idx);
                  setFullscreenOpen(true);
                }}
              >
                <PropertyImage
                  src={flat.floor_plan_url}
                  alt={t.labels.floorPlan}
                  className="w-full object-contain max-h-[420px] bg-white"
                />
              </div>
            </div>
          )}

          {/* Amenities & Nearby */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E5E2DC] bg-white p-6">
              <h3 className="font-display text-lg font-semibold text-[#0B192C] mb-3">
                {t.labels.facilities}
              </h3>
              <ul className="space-y-2 text-sm text-[#334155]">
                {flat.amenities.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B8860B]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-[#E5E2DC] bg-white p-6">
              <h3 className="font-display text-lg font-semibold text-[#0B192C] mb-3">
                {t.labels.nearby}
              </h3>
              <ul className="space-y-2 text-sm text-[#334155]">
                {flat.nearby_locations.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#B8860B] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right: Pricing, Specs & Actions */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className={`font-semibold ${statusColor}`}>
                  {translateAvailability(flat.availability_status, language)}
                </span>
                {hasOffer && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#B8860B]">{t.labels.specialOffer}</span>
                  </>
                )}
                {flat.is_sample && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-amber-700">{t.sampleBadge}</span>
                  </>
                )}
              </div>

              <h1 className="font-display text-2xl font-semibold text-[#0B192C] leading-snug">
                {title}
              </h1>

              {flat.project && (
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${flat.project!.slug}`)}
                  className="text-sm font-medium text-[#B8860B] hover:underline cursor-pointer text-left"
                >
                  {projectName}
                </button>
              )}

              {location && (
                <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                  <MapPin className="h-3.5 w-3.5 text-[#B8860B]" />
                  <span>{location}</span>
                </div>
              )}
            </div>

            {/* Pricing */}
            <div className="border-y border-[#E5E2DC] py-4">
              {hasOffer && (
                <p className="text-xs text-[#64748B] line-through tabular-nums">
                  {t.labels.regularPrice}: {formatBDT(flat.price, language)}
                </p>
              )}
              <p className="text-2xl sm:text-3xl font-bold text-[#0B192C] tabular-nums">
                {formatBDT(activePrice, language)}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                {t.labels.perSqft}: ৳ {formatNumber(flat.price_per_sqft, language)} / {t.labels.sqft}
              </p>
            </div>

            {/* Full Specification Grid */}
            <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-xs sm:text-sm">
              <div>
                <dt className="text-[#64748B]">{t.labels.flatNo}</dt>
                <dd className="font-semibold text-[#0B192C] tabular-nums">{flat.flat_number}</dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t.labels.floor}</dt>
                <dd className="font-semibold text-[#0B192C] tabular-nums">
                  {toLocaleDigits(flat.floor_number, language)}
                  {flat.project ? ` / ${toLocaleDigits(flat.project.total_floors, language)}` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t.labels.sqft}</dt>
                <dd className="font-semibold text-[#0B192C] tabular-nums">
                  {formatNumber(flat.size_sqft, language)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t.labels.facing}</dt>
                <dd className="font-semibold text-[#0B192C]">
                  {translateFacing(flat.facing_direction, language)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t.labels.bedrooms}</dt>
                <dd className="font-semibold text-[#0B192C] tabular-nums">
                  {toLocaleDigits(flat.bedrooms, language)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t.labels.bathrooms}</dt>
                <dd className="font-semibold text-[#0B192C] tabular-nums">
                  {toLocaleDigits(flat.bathrooms, language)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t.labels.balconies}</dt>
                <dd className="font-semibold text-[#0B192C] tabular-nums">
                  {toLocaleDigits(flat.balconies, language)}
                </dd>
              </div>
              <div>
                <dt className="text-[#64748B]">{t.labels.parking}</dt>
                <dd className="font-semibold text-[#0B192C]">
                  {flat.parking_available ? t.labels.parkingYes : t.labels.parkingNo}
                </dd>
              </div>
              {flat.project && (
                <div className="col-span-2 pt-2 border-t border-[#E5E2DC]">
                  <dt className="text-[#64748B]">{t.labels.developer}</dt>
                  <dd className="font-semibold text-[#0B192C]">{flat.project.developer_name}</dd>
                </div>
              )}
            </dl>

            {/* Primary Inquiry Actions */}
            <div className="space-y-2.5 pt-2">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t.labels.whatsappInquiry}</span>
              </a>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`tel:${settings.phone}`}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162C46]"
                >
                  <Phone className="h-4 w-4" />
                  <span>{t.labels.callNow}</span>
                </a>
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{copied ? t.labels.copiedLink : t.labels.shareProperty}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Direct Enquiry Card */}
          <div className="rounded-lg border border-[#E5E2DC] bg-white p-6">
            <h2 className="font-display text-lg font-semibold text-[#0B192C] mb-4">
              {t.sections.enquiryTitle}
            </h2>
            <EnquiryForm
              defaultProjectId={flat.project_id}
              defaultFlatId={flat.id}
              source={`flat:${flat.slug}`}
            />
          </div>
        </div>
      </div>

      <BannerSlot placement="flat_details" />

      {/* Similar Flats */}
      {similar.length > 0 && (
        <section className="mt-14 border-t border-[#E5E2DC] pt-10">
          <h2 className="font-display text-2xl font-semibold text-[#0B192C] mb-6">
            {t.labels.similarFlats}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {similar.map((item) => (
              <FlatCard key={item.id} flat={item} />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Image Viewer */}
      {fullscreenOpen && currentPhoto && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-4"
          onClick={() => setFullscreenOpen(false)}
        >
          <button
            type="button"
            onClick={() => setFullscreenOpen(false)}
            aria-label="Close fullscreen gallery"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>

          <div
            className="relative flex max-h-[82vh] max-w-6xl items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={currentPhoto.image_url}
              alt={title}
              className="max-h-[82vh] max-w-full rounded object-contain"
            />
            {filteredPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActivePhotoIndex(
                      (i) => (i - 1 + filteredPhotos.length) % filteredPhotos.length,
                    )
                  }
                  className="absolute left-2 rounded-full bg-black/60 p-3 text-white hover:bg-black/80 cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActivePhotoIndex((i) => (i + 1) % filteredPhotos.length)
                  }
                  className="absolute right-2 rounded-full bg-black/60 p-3 text-white hover:bg-black/80 cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-300 tabular-nums">
            {activePhotoIndex + 1} / {filteredPhotos.length} —{' '}
            {language === 'bn' ? currentPhoto.caption_bn : currentPhoto.caption_en}
          </p>
        </div>
      )}
    </div>
  );
}
