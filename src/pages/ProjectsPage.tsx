import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BannerSlot } from '../components/BannerSlot';
import { ProjectCard } from '../components/ProjectCard';
import { useApp, useDocumentSeo } from '../context/AppContext';
import type { ProjectStatus } from '../types/database';

const PAGE_SIZE = 9;

export function ProjectsPage() {
  const { language, t, projects, loading } = useApp();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [page, setPage] = useState(1);

  useDocumentSeo({
    title: `${t.nav.projects} | ${language === 'bn' ? 'ড্রিম প্রপার্টিজ বিডি' : 'Dream Properties BD'}`,
    description: t.sections.featuredProjectsSub,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.completion_status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name_en.toLowerCase().includes(q) ||
        p.name_bn.toLowerCase().includes(q) ||
        p.location_en.toLowerCase().includes(q) ||
        p.location_bn.toLowerCase().includes(q) ||
        p.developer_name.toLowerCase().includes(q)
      );
    });
  }, [projects, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B192C]">
          {t.nav.projects}
        </h1>
        <p className="mt-2 text-sm text-[#475569]">{t.sections.featuredProjectsSub}</p>
      </div>

      <BannerSlot placement="project_listing" />

      {/* Search & Status Filter */}
      <div className="mb-8 flex flex-col gap-4 rounded-lg border border-[#E5E2DC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={t.filters.searchArea}
            className="w-full rounded-md border border-[#CBD5E1] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#FAF9F6] p-1 border border-[#E5E2DC]">
          {(
            [
              { key: 'all', label: t.filters.any },
              { key: 'ready', label: language === 'bn' ? 'রেডি' : 'Ready' },
              { key: 'ongoing', label: language === 'bn' ? 'চলমান' : 'Ongoing' },
              { key: 'upcoming', label: language === 'bn' ? 'আসন্ন' : 'Upcoming' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setStatusFilter(item.key);
                setPage(1);
              }}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === item.key
                  ? 'bg-[#0B192C] text-white'
                  : 'text-[#475569] hover:text-[#0B192C]'
              }`}
            >
              {item.label}
            </button>
          ))}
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
            onClick={() => {
              setQuery('');
              setStatusFilter('all');
            }}
            className="rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            {t.labels.resetFilters}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paginated.map((project) => (
              <ProjectCard key={project.id} project={project} />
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
    </div>
  );
}
