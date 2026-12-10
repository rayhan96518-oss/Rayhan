import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { language, t, navigate, settings } = useApp();

  const brandName = language === 'bn' ? settings.company_name_bn : settings.company_name_en;
  const tagline = language === 'bn' ? settings.tagline_bn : settings.tagline_en;
  const address = language === 'bn' ? settings.office_address_bn : settings.office_address_en;
  const disclaimer = language === 'bn' ? settings.footer_text_bn : settings.footer_text_en;

  return (
    <footer className="border-t border-[#1D324D] bg-[#0B192C] text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand & Disclosure */}
          <div className="md:col-span-5 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">{brandName}</h2>
            <p className="text-sm leading-relaxed text-slate-300">{tagline}</p>
            <div className="border-t border-white/10 pt-4">
              <p className="text-xs font-semibold text-[#D4AF37] mb-1">
                {t.footer.disclaimerTitle}
              </p>
              <p className="text-xs leading-relaxed text-slate-400">{disclaimer}</p>
            </div>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">{t.footer.quickLinks}</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/');
                  }}
                  className="hover:text-[#D4AF37] transition-colors"
                >
                  {t.nav.home}
                </a>
              </li>
              <li>
                <a
                  href="/projects"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/projects');
                  }}
                  className="hover:text-[#D4AF37] transition-colors"
                >
                  {t.nav.projects}
                </a>
              </li>
              <li>
                <a
                  href="/flats"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/flats');
                  }}
                  className="hover:text-[#D4AF37] transition-colors"
                >
                  {t.nav.flats}
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/about');
                  }}
                  className="hover:text-[#D4AF37] transition-colors"
                >
                  {t.nav.about}
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/contact');
                  }}
                  className="hover:text-[#D4AF37] transition-colors"
                >
                  {t.nav.contact}
                </a>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">{t.footer.contactInfo}</h3>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <span>{address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#D4AF37] shrink-0" />
                <a href={`tel:${settings.phone}`} className="hover:text-white tabular-nums">
                  {settings.phone}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#D4AF37] shrink-0" />
                <a href={`mailto:${settings.email}`} className="hover:text-white">
                  {settings.email}
                </a>
              </li>
            </ul>

            <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-400">
              {settings.facebook_url && (
                <a
                  href={settings.facebook_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  Facebook
                </a>
              )}
              {settings.youtube_url && (
                <a
                  href={settings.youtube_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  YouTube
                </a>
              )}
              {settings.instagram_url && (
                <a
                  href={settings.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  Instagram
                </a>
              )}
              {settings.linkedin_url && (
                <a
                  href={settings.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  LinkedIn
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {brandName}. {t.footer.rights}
          </p>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              navigate('/admin');
            }}
            className="text-slate-400 hover:text-white transition-colors"
          >
            {t.nav.admin}
          </a>
        </div>
      </div>
    </footer>
  );
}
