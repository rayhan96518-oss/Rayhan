import React from 'react';
import { ArrowRight } from 'lucide-react';
import { PropertyImage } from '../components/PropertyImage';
import { useApp, useDocumentSeo } from '../context/AppContext';

export function AboutPage() {
  const { language, t, navigate, settings } = useApp();

  useDocumentSeo({
    title: `${t.nav.about} | ${language === 'bn' ? settings.company_name_bn : settings.company_name_en}`,
    description: t.about.subtitle,
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-4 mb-10">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B192C] text-balance">
          {t.about.title}
        </h1>
        <p className="text-base text-[#475569] max-w-2xl">{t.about.subtitle}</p>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#E5E2DC] bg-white mb-10">
        <div className="aspect-[16/8]">
          <PropertyImage
            src={settings.hero_image_url}
            alt={t.about.title}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="p-6 sm:p-10 space-y-5 text-sm sm:text-base leading-relaxed text-[#334155]">
          <p className="font-medium text-[#0B192C]">{t.about.p1}</p>
          <p>{t.about.p2}</p>
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="font-display text-2xl font-semibold text-[#0B192C]">
          {t.about.valuesTitle}
        </h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {t.whyItems.map((item) => (
            <div key={item.title} className="rounded-lg border border-[#E5E2DC] bg-white p-6">
              <h3 className="text-base font-semibold text-[#0B192C] mb-2">{item.title}</h3>
              <p className="text-sm text-[#475569] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-4">
        <button
          type="button"
          onClick={() => navigate('/flats')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#0B192C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#162C46] cursor-pointer"
        >
          <span>{t.hero.ctaPrimary}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/contact')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-6 py-2.5 text-sm font-semibold text-[#0B192C] hover:bg-[#FAF9F6] cursor-pointer"
        >
          <span>{t.nav.contact}</span>
        </button>
      </div>
    </div>
  );
}
