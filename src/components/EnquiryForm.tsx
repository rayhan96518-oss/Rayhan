import React, { useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface EnquiryFormProps {
  defaultProjectId?: string;
  defaultFlatId?: string;
  source?: string;
}

export function EnquiryForm({
  defaultProjectId = '',
  defaultFlatId = '',
  source = 'website',
}: EnquiryFormProps) {
  const { language, t, projects, flats } = useApp();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [flatId, setFlatId] = useState(defaultFlatId);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus('idle');
    setErrorMsg('');

    try {
      const res = await fetch('/api/public/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          project_id: projectId || null,
          flat_id: flatId || null,
          message: message.trim(),
          source,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setStatus('error');
        setErrorMsg(data.error || t.enquiryForm.error);
        return;
      }

      setStatus('success');
      setCustomerName('');
      setPhone('');
      setEmail('');
      setMessage('');
    } catch {
      setStatus('error');
      setErrorMsg(t.enquiryForm.error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            {t.enquiryForm.name} *
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            {t.enquiryForm.phone} *
          </label>
          <input
            type="tel"
            required
            minLength={6}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+880 17XX-XXXXXX"
            className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            {t.enquiryForm.email}
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            {t.enquiryForm.project}
          </label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          >
            <option value="">{t.filters.allProjects}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {language === 'bn' ? p.name_bn : p.name_en}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            {t.enquiryForm.flat}
          </label>
          <select
            value={flatId}
            onChange={(e) => setFlatId(e.target.value)}
            className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
          >
            <option value="">{t.filters.any}</option>
            {flats
              .filter((f) => !projectId || f.project_id === projectId)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.flat_number} — {language === 'bn' ? f.title_bn : f.title_en}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#334155] mb-1.5">
          {t.enquiryForm.message}
        </label>
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
        />
      </div>

      {status === 'success' && (
        <div className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>{t.enquiryForm.success}</span>
        </div>
      )}

      {status === 'error' && (
        <div className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
          <AlertCircle className="h-4 w-4 text-rose-700 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#0B192C] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#162C46] disabled:opacity-60 cursor-pointer"
      >
        {submitting ? t.enquiryForm.submitting : t.enquiryForm.submit}
      </button>
    </form>
  );
}
