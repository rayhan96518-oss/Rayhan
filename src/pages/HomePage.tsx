import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Search, Tag } from 'lucide-react';
import { BannerSlot } from '../components/BannerSlot';
import { EnquiryForm } from '../components/EnquiryForm';
import { FlatCard } from '../components/FlatCard';
import { ProjectCard } from '../components/ProjectCard';
import { PropertyImage } from '../components/PropertyImage';
import { useApp, useDocumentSeo } from '../context/AppContext';

export function HomePage() {
  const { language, t, navigate, mode, settings, projects, flats } = useApp();

  const [searchArea, setSearchArea] = useState('');
  const [maxBudget, setMaxBudget] = useState('');
  const [bedrooms, setBedrooms] = useState('');

  const seoTitle = language === 'bn' ? settings.seo_title_bn : settings.seo_title_en;
  const seoDesc = language === 'bn' ? settings.seo_description_bn : settings.seo_description_en;

  const orgSchema = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'RealEstateAgent',
      name: settings.company_name_en,
      description: settings.seo_description_en,
      telephone: settings.phone,
      email: settings.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: settings.office_address_en,
        addressCountry: 'BD',
      },
    }),
    [settings],
  );

  useDocumentSeo({
    title: seoTitle,
    description: seoDesc,
    image: settings.hero_image_url,
    structuredData: orgSchema,
  });

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchArea.trim()) params.set('area', searchArea.trim());
    if (maxBudget.trim()) params.set('maxBudget', maxBudget.trim());
    if (bedrooms) params.set('bedrooms', bedrooms);
    navigate(`/flats${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const featuredProjects = projects.filter((p) => p.is_featured).slice(0, 3);
  const displayProjects = featuredProjects.length > 0 ? featuredProjects : projects.slice(0, 3);

  const availableFlats = flats.filter((f) => f.availability_status === 'available');
  const featuredFlats = availableFlats.filter((f) => f.is_featured).slice(0, 3);
  const displayFeaturedFlats = featuredFlats.length > 0 ? featuredFlats : availableFlats.slice(0, 3);

  const recentFlats = [...availableFlats]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 3);

  const specialOfferFlats = availableFlats.filter((f) => f.is_special_offer).slice(0, 3);

  const developers = Array.from(new Set(projects.map((p) => p.developer_name))).filter(Boolean);

  const heroTitle = language === 'bn' ? settings.hero_title_bn : settings.hero_title_en;
  const heroSubtitle = language === 'bn' ? settings.hero_subtitle_bn : settings.hero_subtitle_en;

  return (
    <div>
      {mode === 'sample_preview' && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center font-['Times_New_Roman',serif] text-[6px] leading-[2px] font-bold text-[#000000]">
          {t.sampleNotice}
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0B192C] text-white">
        <div className="absolute inset-0">
          <PropertyImage
            src={settings.hero_image_url}
            alt={heroTitle}
            priority
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B192C]/95 via-[#0B192C]/65 to-[#0B192C]/40" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-3xl space-y-5">
            <p className="text-xs font-semibold tracking-wider text-[#D4AF37]">
              {language === 'bn' ? settings.company_name_bn : settings.company_name_en}
            </p>
            <h1 className="font-display text-3xl font-semibold leading-tight text-white sm:text-5xl text-balance">
              {heroTitle}
            </h1>
            <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-slate-200">
              {heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/flats')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#B8860B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9E7208] cursor-pointer"
              >
                <span>{t.hero.ctaPrimary}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-white/30 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 cursor-pointer"
              >
                <span>{t.hero.ctaSecondary}</span>
              </button>
            </div>
          </div>

          {/* Search Flats Strip */}
          <form
            onSubmit={handleHeroSearch}
            className="mt-10 rounded-lg border border-white/15 bg-white p-4 sm:p-5 text-[#0B192C] shadow-xl"
          >
            <p className="text-xs font-semibold text-[#475569] mb-3">{t.hero.searchTitle}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={searchArea}
                  onChange={(e) => setSearchArea(e.target.value)}
                  placeholder={t.hero.areaPlaceholder}
                  className="w-full rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <input
                  type="number"
                  min={0}
                  step={500000}
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                  placeholder={t.hero.budgetPlaceholder}
                  className="w-full rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <select
                  value={bedrooms}
                  onChange={(e) => setBedrooms(e.target.value)}
                  aria-label={t.hero.bedsPlaceholder}
                  className="w-full rounded-md border border-[#CBD5E1] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  <option value="">{t.hero.anyBeds}</option>
                  <option value="2">2+</option>
                  <option value="3">3+</option>
                  <option value="4">4+</option>
                  <option value="5">5+</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-md bg-[#0B192C] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#162C46] cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                  <span>{t.hero.searchBtn}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <BannerSlot placement="hero_banner" />

        {/* Featured Projects */}
        <section className="py-14">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C]">
                {t.sections.featuredProjects}
              </h2>
              <p className="mt-1 text-sm text-[#475569]">{t.sections.featuredProjectsSub}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B192C] hover:text-[#B8860B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.sections.viewAllProjects}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {displayProjects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        </section>

        {/* Featured Available Flats */}
        <section className="border-t border-[#E5E2DC] py-14">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C]">
                {t.sections.featuredFlats}
              </h2>
              <p className="mt-1 text-sm text-[#475569]">{t.sections.featuredFlatsSub}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/flats')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B192C] hover:text-[#B8860B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.sections.viewAllFlats}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {displayFeaturedFlats.map((flat) => (
              <FlatCard key={flat.id} flat={flat} />
            ))}
          </div>
        </section>

        <BannerSlot placement="homepage_middle" />

        {/* Special Offers */}
        {specialOfferFlats.length > 0 && (
          <section className="border-t border-[#E5E2DC] py-14">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-[#B8860B]">
                  <Tag className="h-3.5 w-3.5" />
                  <span>{t.labels.specialOffer}</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C]">
                  {t.sections.specialOffers}
                </h2>
                <p className="mt-1 text-sm text-[#475569]">{t.sections.specialOffersSub}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/flats?offer=1')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B192C] hover:text-[#B8860B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.sections.viewAllFlats}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {specialOfferFlats.map((flat) => (
                <FlatCard key={flat.id} flat={flat} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Added */}
        <section className="border-t border-[#E5E2DC] py-14">
          <div className="mb-8 flex items-end justify-between">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C]">
              {t.sections.recentFlats}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {recentFlats.map((flat) => (
              <FlatCard key={flat.id} flat={flat} />
            ))}
          </div>
        </section>

        {/* Why Choose Dream Properties BD */}
        <section className="border-t border-[#E5E2DC] py-14">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C] text-balance">
                {t.sections.whyChooseTitle}
              </h2>
              <p className="text-sm leading-relaxed text-[#475569]">{t.sections.whyChooseSub}</p>
            </div>
            <div className="lg:col-span-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
              {t.whyItems.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-[#E5E2DC] bg-white p-6"
                >
                  <h3 className="text-base font-semibold text-[#0B192C] mb-2">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475569]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How We Work */}
        <section className="border-t border-[#E5E2DC] py-14">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C] mb-8">
            {t.sections.howWeWorkTitle}
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {t.howItems.map((item) => (
              <div
                key={item.step}
                className="rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-2"
              >
                <span className="font-mono-tabular text-xs font-semibold text-[#B8860B]">
                  {item.step}
                </span>
                <h3 className="text-base font-semibold text-[#0B192C]">{item.title}</h3>
                <p className="text-sm leading-relaxed text-[#475569]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Developer / Project Partners */}
        {developers.length > 0 && (
          <section className="border-t border-[#E5E2DC] py-12">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B192C] mb-6">
              {t.sections.partnersTitle}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {developers.map((dev) => (
                <div
                  key={dev}
                  className="flex items-center gap-3 rounded-lg border border-[#E5E2DC] bg-white px-5 py-4"
                >
                  <Building2 className="h-5 w-5 text-[#B8860B] shrink-0" />
                  <span className="text-sm font-semibold text-[#0B192C]">{dev}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Customer Enquiry Section */}
        <section className="border-t border-[#E5E2DC] py-14">
          <div className="rounded-lg border border-[#E5E2DC] bg-white p-6 sm:p-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-3">
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C] text-balance">
                  {t.sections.enquiryTitle}
                </h2>
                <p className="text-sm leading-relaxed text-[#475569]">
                  {t.sections.enquirySub}
                </p>
              </div>
              <div className="lg:col-span-7">
                <EnquiryForm source="homepage" />
              </div>
            </div>
          </div>
        </section>

        <BannerSlot placement="footer_ad" />
      </div>
    </div>
  );
}
