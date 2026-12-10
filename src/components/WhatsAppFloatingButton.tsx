import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildWhatsAppUrl } from '../lib/i18n';

export function WhatsAppFloatingButton() {
  const { language, settings } = useApp();

  const defaultMsg =
    language === 'bn'
      ? 'আসসালামু আলাইকুম, আমি ড্রিম প্রপার্টিজ বিডি থেকে উপলব্ধ ফ্ল্যাট সম্পর্কে জানতে চাই।'
      : 'Hello Dream Properties BD, I would like to inquire about available apartments.';

  const href = buildWhatsAppUrl(settings.whatsapp_number, defaultMsg);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contact on WhatsApp"
      className="fixed bottom-4 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-[#15803D] px-4 text-xs font-semibold text-white shadow-lg transition-transform duration-200 hover:scale-105 hover:bg-[#166534]"
    >
      <MessageCircle className="h-5 w-5 shrink-0" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp</span>
    </a>
  );
}
