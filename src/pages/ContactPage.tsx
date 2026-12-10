import React from 'react';
import { ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { EnquiryForm } from '../components/EnquiryForm';
import { useApp, useDocumentSeo } from '../context/AppContext';
import { buildWhatsAppUrl } from '../lib/i18n';

export function ContactPage() {
  const { language, t, settings } = useApp();

  useDocumentSeo({
    title: `${t.nav.contact} | ${language === 'bn' ? settings.company_name_bn : settings.company_name_en}`,
    description: t.contact.subtitle,
  });

  const address = language === 'bn' ? settings.office_address_bn : settings.office_address_en;
  const waHref = buildWhatsAppUrl(
    settings.whatsapp_number,
    language === 'bn'
      ? 'আসসালামু আলাইকুম, আমি ফ্ল্যাট ক্রয় সংক্রান্ত বিষয়ে কথা বলতে চাই।'
      : 'Hello, I would like to speak with the Dream Properties BD sales desk.',
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B192C]">
          {t.contact.title}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#475569]">{t.contact.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-lg border border-[#E5E2DC] bg-white p-6 space-y-5">
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#B8860B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xs font-semibold text-[#64748B]">{t.contact.office}</h2>
                <p className="mt-1 text-sm font-medium text-[#0B192C]">{address}</p>
                {settings.google_maps_url && (
                  <a
                    href={settings.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#B8860B] hover:underline"
                  >
                    <span>{t.labels.openMap}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#E5E2DC] pt-4">
              <Phone className="h-5 w-5 text-[#B8860B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xs font-semibold text-[#64748B]">{t.contact.phone}</h2>
                <a
                  href={`tel:${settings.phone}`}
                  className="mt-1 block text-sm font-semibold text-[#0B192C] tabular-nums hover:text-[#B8860B]"
                >
                  {settings.phone}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#E5E2DC] pt-4">
              <MessageCircle className="h-5 w-5 text-[#15803D] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xs font-semibold text-[#64748B]">{t.contact.whatsapp}</h2>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#15803D] hover:underline tabular-nums"
                >
                  <span>+{settings.whatsapp_number}</span>
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#E5E2DC] pt-4">
              <Mail className="h-5 w-5 text-[#B8860B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-xs font-semibold text-[#64748B]">{t.contact.email}</h2>
                <a
                  href={`mailto:${settings.email}`}
                  className="mt-1 block text-sm font-medium text-[#0B192C] hover:text-[#B8860B]"
                >
                  {settings.email}
                </a>
              </div>
            </div>

            <div className="border-t border-[#E5E2DC] pt-4">
              <h2 className="text-xs font-semibold text-[#64748B] mb-2">{t.contact.social}</h2>
              <div className="flex flex-wrap gap-3 text-xs font-medium text-[#0B192C]">
                {settings.facebook_url && (
                  <a
                    href={settings.facebook_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border border-[#E5E2DC] px-3 py-1.5 hover:bg-[#FAF9F6]"
                  >
                    Facebook
                  </a>
                )}
                {settings.youtube_url && (
                  <a
                    href={settings.youtube_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border border-[#E5E2DC] px-3 py-1.5 hover:bg-[#FAF9F6]"
                  >
                    YouTube
                  </a>
                )}
                {settings.instagram_url && (
                  <a
                    href={settings.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border border-[#E5E2DC] px-3 py-1.5 hover:bg-[#FAF9F6]"
                  >
                    Instagram
                  </a>
                )}
                {settings.linkedin_url && (
                  <a
                    href={settings.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border border-[#E5E2DC] px-3 py-1.5 hover:bg-[#FAF9F6]"
                  >
                    LinkedIn
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-[#E5E2DC] bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-[#0B192C] mb-5">
            {t.sections.enquiryTitle}
          </h2>
          <EnquiryForm source="contact_page" />
        </div>
      </div>
    </div>
  );
}
