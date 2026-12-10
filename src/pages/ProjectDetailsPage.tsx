import React, { useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, MapPin, Phone, X } from 'lucide-react';
import { EnquiryForm } from '../components/EnquiryForm';
import { FlatCard } from '../components/FlatCard';
import { PropertyImage } from '../components/PropertyImage';
import { useApp, useDocumentSeo } from '../context/AppContext';
import { toLocaleDigits, translateProjectStatus } from '../lib/i18n';
import type { Flat, Project } from '../types/database';

export function ProjectDetailsPage({ slug }: { slug: string }) {
  const { language, t, navigate, projects, flats } = useApp();
  const [project, setProject] = useState<Project | null>(null);
  const [projectFlats, setProjectFlats] = useState<Flat[]>([]);
  const [loading, setLoading] = useState(true);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/public/projects/${encodeURIComponent(slug)}`);
        if (res.ok) {
          const data = await res.json();
          if (active) {
            setProject(data.project);
            setProjectFlats(data.flats || []);
            setLoading(false);
            return;
          }
        }
      } catch {
        // fallback below
      }
      if (active) {
        const found = projects.find((p) => p.slug === slug) || null;
        setProject(found);
        setProjectFlats(
          found
            ? flats.filter((f) => f.project_id === found.id && f.availability_status === 'available')
            : [],
        );
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slug, projects, flats]);

  const name = project ? (language === 'bn' ? project.name_bn : project.name_en) : 'Project';
  const desc = project ? (language === 'bn' ? project.description_bn : project.description_en) : '';

  useDocumentSeo({
    title: `${name} | Dream Properties BD`,
    description: desc || name,
    image: project?.cover_image_url,
  });

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#475569]">
        {t.labels.loading}
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <p className="text-base text-[#475569] mb-4">Project not found.</p>
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="rounded-md bg-[#0B192C] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          {t.nav.projects}
        </button>
      </div>
    );
  }

  const location = language === 'bn' ? project.location_bn : project.location_en;
  const gallery =
    project.photos && project.photos.length > 0
      ? project.photos
      : project.cover_image_url
        ? [{ id: 'cover', image_url: project.cover_image_url, caption_en: name, caption_bn: name }]
        : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate('/projects')}
        className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-[#475569] hover:text-[#0B192C] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{t.nav.projects}</span>
      </button>

      {/* Header & Summary */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div
            className="aspect-[16/10] overflow-hidden rounded-lg border border-[#E5E2DC] bg-slate-100 cursor-pointer"
            onClick={() => setLightboxUrl(gallery[0]?.image_url || project.cover_image_url)}
          >
            <PropertyImage
              src={gallery[0]?.image_url || project.cover_image_url}
              alt={name}
              priority
              className="h-full w-full object-cover"
            />
          </div>

          {gallery.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {gallery.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxUrl(photo.image_url)}
                  className="aspect-[4/3] overflow-hidden rounded-md border border-[#E5E2DC] cursor-pointer"
                >
                  <PropertyImage
                    src={photo.image_url}
                    alt={language === 'bn' ? photo.caption_bn || name : photo.caption_en || name}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#B8860B] mb-1">
              {translateProjectStatus(project.completion_status, language)}
              {project.is_sample ? ` · ${t.sampleBadge}` : ''}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B192C]">
              {name}
            </h1>
            <div className="mt-2 flex items-start gap-1.5 text-sm text-[#475569]">
              <MapPin className="h-4 w-4 text-[#B8860B] shrink-0 mt-0.5" />
              <span>{project.full_address || location}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-y border-[#E5E2DC] py-4 text-sm">
            <div>
              <span className="block text-xs text-[#64748B]">{t.labels.developer}</span>
              <span className="font-semibold text-[#0B192C]">{project.developer_name}</span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B]">{t.labels.handover}</span>
              <span className="font-semibold text-[#0B192C]">
                {project.handover_date || '—'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B]">{t.labels.floors}</span>
              <span className="font-semibold text-[#0B192C] tabular-nums">
                {toLocaleDigits(project.total_floors, language)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B]">{t.labels.units}</span>
              <span className="font-semibold text-[#0B192C] tabular-nums">
                {toLocaleDigits(project.total_units, language)}
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#334155]">{desc}</p>

          <div className="flex flex-wrap gap-3">
            {project.contact_phone && (
              <a
                href={`tel:${project.contact_phone}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white"
              >
                <Phone className="h-4 w-4" />
                <span>{project.contact_phone}</span>
              </a>
            )}
            {project.google_maps_url && (
              <a
                href={project.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#CBD5E1] px-4 py-2 text-xs font-semibold text-[#0B192C] hover:bg-[#FAF9F6]"
              >
                <ExternalLink className="h-4 w-4" />
                <span>{t.labels.openMap}</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Facilities & Nearby */}
      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-[#E5E2DC] bg-white p-6">
          <h2 className="font-display text-xl font-semibold text-[#0B192C] mb-4">
            {t.labels.facilities}
          </h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-sm text-[#334155]">
            {project.facilities.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B8860B]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-[#E5E2DC] bg-white p-6">
          <h2 className="font-display text-xl font-semibold text-[#0B192C] mb-4">
            {t.labels.nearby}
          </h2>
          <ul className="space-y-2 text-sm text-[#334155]">
            {project.nearby_locations.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#B8860B] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Available Flats in Project */}
      <section className="mt-12 border-t border-[#E5E2DC] pt-10">
        <h2 className="font-display text-2xl font-semibold text-[#0B192C] mb-6">
          {t.labels.availableFlats} ({toLocaleDigits(projectFlats.length, language)})
        </h2>
        {projectFlats.length === 0 ? (
          <p className="text-sm text-[#64748B]">{t.labels.noResults}</p>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {projectFlats.map((flat) => (
              <FlatCard key={flat.id} flat={{ ...flat, project }} />
            ))}
          </div>
        )}
      </section>

      {/* Enquiry */}
      <section className="mt-12 rounded-lg border border-[#E5E2DC] bg-white p-6 sm:p-8">
        <h2 className="font-display text-xl font-semibold text-[#0B192C] mb-4">
          {t.sections.enquiryTitle}
        </h2>
        <EnquiryForm defaultProjectId={project.id} source={`project:${project.slug}`} />
      </section>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close viewer"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightboxUrl}
            alt={name}
            className="max-h-[90vh] max-w-full rounded object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
