import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { BannerPlacement } from '../types/database';
import { PropertyImage } from './PropertyImage';

export function BannerSlot({ placement }: { placement: BannerPlacement }) {
  const { banners, language, navigate } = useApp();

  const now = new Date().toISOString();
  const activeForSlot = banners.filter((b) => {
    if (b.placement !== placement || !b.is_active) return false;
    if (b.start_date && b.start_date > now) return false;
    if (b.end_date && b.end_date < now) return false;
    return true;
  });

  if (activeForSlot.length === 0) return null;

  const banner = activeForSlot[0];
  const title = language === 'bn' ? banner.title_bn : banner.title_en;
  const desc = language === 'bn' ? banner.description_bn : banner.description_en;

  const handleAction = () => {
    if (!banner.target_url) return;
    if (banner.target_url.startsWith('/')) {
      navigate(banner.target_url);
    } else if (banner.target_url.startsWith('http')) {
      window.open(banner.target_url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <section className="my-8 overflow-hidden rounded-lg border border-[#E5E2DC] bg-[#0B192C] text-white">
      <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-5 aspect-[16/9] md:aspect-auto">
          <PropertyImage
            src={banner.image_url}
            alt={title}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="md:col-span-7 flex flex-col justify-center p-6 sm:p-8">
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-white mb-2 text-balance">
            {title}
          </h3>
          {desc && <p className="text-sm text-slate-300 leading-relaxed mb-5 max-w-xl">{desc}</p>}
          {banner.target_url && (
            <div>
              <button
                type="button"
                onClick={handleAction}
                className="inline-flex items-center gap-2 rounded-md bg-[#B8860B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E7208] cursor-pointer"
              >
                <span>{language === 'bn' ? 'বিস্তারিত দেখুন' : 'Explore Offer'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
