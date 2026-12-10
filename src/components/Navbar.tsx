import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Navbar() {
  const { language, setLanguage, t, currentPath, navigate, settings } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const pathOnly = currentPath.split('?')[0];
  const brandName = language === 'bn' ? settings.company_name_bn : settings.company_name_en;

  const links = [
    { href: '/projects', label: t.nav.projects },
    { href: '/flats', label: t.nav.flats },
    { href: '/about', label: t.nav.about },
    { href: '/contact', label: t.nav.contact },
    { href: '/admin', label: t.nav.admin },
  ];

  const handleLinkClick = (href: string) => {
    setMobileOpen(false);
    navigate(href);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E2DC] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('/');
          }}
          className="font-['Times_New_Roman',serif] not-italic font-bold no-underline text-[30px] leading-[40px] tracking-tight text-[#0B192C] whitespace-nowrap shrink-0"
        >
          {brandName}
        </a>

        {/* Zone 2: 5 Clean Single-Line Nav Links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#334155]">
          {links.map((item) => {
            const active =
              item.href === '/'
                ? pathOnly === '/'
                : pathOnly.startsWith(item.href);
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.href);
                }}
                className={`font-['Times_New_Roman',serif] whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'border-[#B8860B] text-[#0B192C] font-semibold'
                    : 'border-transparent hover:text-[#0B192C] hover:border-[#E5E2DC]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher + Primary Action / Mobile Drawer Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Language switcher"
            className="flex items-center rounded-md border border-[#E5E2DC] bg-[#FAF9F6] p-0.5"
          >
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                language === 'bn'
                  ? 'bg-[#0B192C] text-white'
                  : 'text-[#475569] hover:text-[#0B192C]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                language === 'en'
                  ? 'bg-[#0B192C] text-white'
                  : 'text-[#475569] hover:text-[#0B192C]'
              }`}
            >
              English
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleLinkClick('/contact')}
            className="hidden sm:inline-flex items-center justify-center rounded-md bg-[#0B192C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162C46] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.enquire}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#E5E2DC] text-[#0B192C] lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E5E2DC] bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-1">
            {links.map((item) => {
              const active =
                item.href === '/'
                  ? pathOnly === '/'
                  : pathOnly.startsWith(item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLinkClick(item.href);
                  }}
                  className={`flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium ${
                    active
                      ? 'bg-[#FAF9F6] text-[#0B192C] font-semibold'
                      : 'text-[#334155] hover:bg-[#FAF9F6]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('/contact');
              }}
              className="mt-2 flex min-h-[44px] items-center justify-center rounded-md bg-[#0B192C] px-4 text-sm font-semibold text-white"
            >
              {t.nav.enquire}
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
