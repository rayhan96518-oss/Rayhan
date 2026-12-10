import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatBDT,
  formatNumber,
  toLocaleDigits,
  translateAvailability,
} from '../lib/i18n';
import type { Flat } from '../types/database';
import { PropertyImage } from './PropertyImage';

export function FlatCard({ flat }: { flat: Flat }) {
  const { language, t, navigate } = useApp();

  const title = language === 'bn' ? flat.title_bn : flat.title_en;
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

  const hasActiveOffer =
    flat.is_special_offer && flat.offer_price && flat.offer_price < flat.price;
  const displayPrice = hasActiveOffer && flat.offer_price ? flat.offer_price : flat.price;

  const statusColor =
    flat.availability_status === 'available'
      ? 'text-emerald-700'
      : flat.availability_status === 'hold'
        ? 'text-amber-700'
        : 'text-rose-700';

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-lg border border-[#E5E2DC] bg-white transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
      onClick={() => navigate(`/flats/${flat.slug}`)}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <PropertyImage
          src={flat.cover_image_url || flat.photos?.[0]?.image_url}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        {/* Quiet inline metadata without pill boxes */}
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
          <span className={`font-semibold ${statusColor}`}>
            {translateAvailability(flat.availability_status, language)}
          </span>
          {hasActiveOffer && (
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

        <h3 className="font-display text-lg font-semibold text-[#0B192C] leading-snug line-clamp-2 mb-1">
          {title}
        </h3>

        {projectName && (
          <p className="text-xs font-medium text-[#475569] mb-1 truncate">{projectName}</p>
        )}

        {location && (
          <div className="flex items-center gap-1.5 text-xs text-[#64748B] mb-4">
            <MapPin className="h-3.5 w-3.5 text-[#B8860B] shrink-0" />
            <span className="truncate">{location}</span>
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-[#E5E2DC] py-2.5 text-xs text-[#334155] tabular-nums">
          <span>
            <strong className="text-[#0B192C]">{formatNumber(flat.size_sqft, language)}</strong>{' '}
            {t.labels.sqft}
          </span>
          <span aria-hidden="true" className="text-[#CBD5E1]">
            ·
          </span>
          <span>
            <strong className="text-[#0B192C]">{toLocaleDigits(flat.bedrooms, language)}</strong>{' '}
            {t.labels.bedrooms}
          </span>
          <span aria-hidden="true" className="text-[#CBD5E1]">
            ·
          </span>
          <span>
            <strong className="text-[#0B192C]">{toLocaleDigits(flat.bathrooms, language)}</strong>{' '}
            {t.labels.bathrooms}
          </span>
          <span aria-hidden="true" className="text-[#CBD5E1]">
            ·
          </span>
          <span>
            {t.labels.floor} <strong className="text-[#0B192C]">{toLocaleDigits(flat.floor_number, language)}</strong>
          </span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3">
          <div>
            {hasActiveOffer && (
              <span className="block text-xs text-[#64748B] line-through tabular-nums">
                {formatBDT(flat.price, language)}
              </span>
            )}
            <span className="text-lg font-bold text-[#0B192C] tabular-nums">
              {formatBDT(displayPrice, language)}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/flats/${flat.slug}`);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B192C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162C46] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.labels.viewDetails}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
