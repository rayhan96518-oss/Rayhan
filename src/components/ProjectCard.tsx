import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { toLocaleDigits, translateProjectStatus } from '../lib/i18n';
import type { Project } from '../types/database';
import { PropertyImage } from './PropertyImage';

export function ProjectCard({ project }: { project: Project }) {
  const { language, t, navigate } = useApp();

  const name = language === 'bn' ? project.name_bn : project.name_en;
  const location = language === 'bn' ? project.location_bn : project.location_en;
  const statusLabel = translateProjectStatus(project.completion_status, language);
  const availCount = project.available_flats_count ?? 0;

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-lg border border-[#E5E2DC] bg-white transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
      onClick={() => navigate(`/projects/${project.slug}`)}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <PropertyImage
          src={project.cover_image_url}
          alt={name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        {/* Unboxed metadata row (zero-pill discipline) */}
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
          <span className="font-semibold text-[#B8860B]">{statusLabel}</span>
          {project.is_sample && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-amber-700">{t.sampleBadge}</span>
            </>
          )}
        </div>

        <h3 className="font-display text-xl font-semibold text-[#0B192C] leading-snug mb-1.5">
          {name}
        </h3>

        <div className="flex items-center gap-1.5 text-sm text-[#475569] mb-4">
          <MapPin className="h-3.5 w-3.5 text-[#B8860B] shrink-0" />
          <span className="truncate">{location}</span>
        </div>

        <p className="text-xs text-[#64748B] mb-4">
          {t.labels.developer}: <span className="font-medium text-[#0B192C]">{project.developer_name}</span>
        </p>

        <div className="mt-auto grid grid-cols-3 gap-2 border-t border-[#E5E2DC] pt-3 text-xs">
          <div>
            <span className="block text-[#64748B]">{t.labels.floors}</span>
            <span className="font-semibold text-[#0B192C] tabular-nums">
              {toLocaleDigits(project.total_floors, language)}
            </span>
          </div>
          <div>
            <span className="block text-[#64748B]">{t.labels.units}</span>
            <span className="font-semibold text-[#0B192C] tabular-nums">
              {toLocaleDigits(project.total_units, language)}
            </span>
          </div>
          <div>
            <span className="block text-[#64748B]">{t.labels.availableFlats}</span>
            <span className="font-semibold text-[#B8860B] tabular-nums">
              {toLocaleDigits(availCount, language)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/projects/${project.slug}`);
          }}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#0B192C] px-4 py-2.5 text-xs font-semibold text-[#0B192C] transition-colors group-hover:bg-[#0B192C] group-hover:text-white cursor-pointer"
        >
          <span>{t.labels.viewDetails}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}
