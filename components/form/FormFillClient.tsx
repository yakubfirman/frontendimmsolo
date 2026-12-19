'use client';

import { useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { Button } from '@/components/ui/Button';
import { Loader2, CheckCircle2, Lock, ArrowLeft, ArrowRight, RotateCcw, AlertCircle, FileUp, Mail, ShieldCheck, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiBase } from '@/lib/settings';
import { resolveMediaUrl } from '@/lib/imageUtils';
import { defaultSuccessLinkLabel, isWhatsAppUrl } from '@/components/form/SuccessPageFields';

/** Ubah URL http(s) di teks biasa menjadi tautan yang bisa diklik (tanpa HTML mentah). */
function linkifyText(text: string) {
  const parts = text.split(/(https?:\/\/[^\s<>"']+)/gi);
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const trailing = part.match(/[.,;:!?)\]]+$/)?.[0] ?? '';
    const url = trailing ? part.slice(0, -trailing.length) : part;
    return (
      <span key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-[#c20000] font-semibold underline break-all hover:text-[#a30000]">
          {url}
        </a>
        {trailing}
      </span>
    );
  });
}

const isEmptyAnswer = (v: unknown) =>
  v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

/** Batas ukuran berkas per kolom; sama dengan default backend (10 MB) bila admin tidak mengatur. */
const maxFileMb = (field: any): number => {
  const n = Number(field?.settings?.max_file_size_mb);
  return Number.isFinite(n) && n > 0 ? n : 10;
};

const acceptFor = (field: any): string | undefined => {
  const exts: string[] = Array.isArray(field?.options) ? field.options : [];
  return exts.length ? exts.map((e) => `.${String(e).replace(/^\./, '')}`).join(',') : undefined;
};

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.47 9.48-9.47a9.4 9.4 0 0 1 6.7 2.78 9.41 9.41 0 0 1 2.77 6.7c0 5.22-4.25 9.46-9.47 9.46zm8.06-17.53A11.33 11.33 0 0 0 12.04.63C5.76.63.65 5.74.65 12.02c0 2.01.52 3.97 1.52 5.69L.55 23.6l6.03-1.58a11.36 11.36 0 0 0 5.45 1.39h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.33-8.05z" />
    </svg>
  );
}

export default function FormFillClient({ form, preview = false }: { form: any; preview?: boolean }) {
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [respondentEmail, setRespondentEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [sectionIdx, setSectionIdx] = useState(0);
  const [focusedField, setFocusedField] = useState<number | string | null>(null);

  const sections = (() => {
    const list: { title: string; description?: string; fields: any[] }[] = [];
    let current = { title: '', description: '', fields: [] as any[] };
    for (const f of form.fields || []) {
      if (f.type === 'section') {
        if (current.fields.length > 0 || current.title) list.push(current);
        current = { title: f.label, description: f.description || '', fields: [] };
      } else {
        current.fields.push(f);
      }
    }
    list.push(current);
    return list.filter((s, i) => s.fields.length > 0 || i === 0);
  })();

  const hasSections = (form.fields || []).some((f: any) => f.type === 'section');
  const activeSection = sections[Math.min(sectionIdx, sections.length - 1)] || { title: '', fields: [] };

  const setAnswer = (id: number | string, value: any) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  const toggleCheckbox = (id: number | string, option: string) => {
    const current: string[] = answers[id] || [];
    setAnswers((prev) => ({
      ...prev,
      [id]: current.includes(option) ? current.filter((o) => o !== option) : [...current, option],
    }));
  };

  const focusFieldCard = (sectionIndex: number, fieldId: number | string) => {
    setSectionIdx(sectionIndex);
    setFocusedField(fieldId);
    // Tunggu render bagian yang baru sebelum menggulir ke kartunya.
    setTimeout(() => {
      document.getElementById(`form-card-${fieldId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  /** Cek kolom wajib & ukuran berkas pada satu bagian. */
  const validateSection = (index: number): boolean => {
    for (const field of sections[index]?.fields || []) {
      const v = answers[field.id];
      if (field.required && isEmptyAnswer(v)) {
        toast.error(`Kolom "${field.label}" wajib diisi`);
        focusFieldCard(index, field.id);
        return false;
      }
      if (v instanceof File && v.size > maxFileMb(field) * 1024 * 1024) {
        toast.error(`Berkas "${field.label}" maksimal ${maxFileMb(field)} MB`);
        focusFieldCard(index, field.id);
        return false;
      }
    }
    return true;
  };

  const goToNextSection = () => {
    if (!preview && !validateSection(sectionIdx)) return;
    setSectionIdx((idx) => Math.min(sections.length - 1, idx + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearForm = () => {
    if (window.confirm('Kosongkan semua jawaban yang sudah diisi?')) {
      setAnswers({});
      setRespondentEmail('');
      setSectionIdx(0);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview) {
      toast.success('Ini pratinjau — data tidak dikirim');
      return;
    }

    // Validasi email wajib jika require_email aktif
    if (form.require_email) {
      const cleanEmail = respondentEmail.trim();
      if (!cleanEmail) {
        toast.error('Alamat email wajib diisi untuk verifikasi');
        setFocusedField('email');
        const el = document.getElementById('form-card-email');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        toast.error('Format alamat email tidak valid');
        setFocusedField('email');
        return;
      }
    }

    // Validasi kolom wajib & ukuran berkas di semua bagian. Bila kolom ada di bagian lain,
    // pindah ke bagian itu dulu agar kartu yang bermasalah benar-benar terlihat.
    for (let i = 0; i < sections.length; i++) {
      if (!validateSection(i)) return;
    }

    setIsLoading(true);
    try {
      const base = getApiBase();
      const hasFile = Object.values(answers).some((v) => v instanceof File);

      if (hasFile) {
        const fd = new FormData();
        const data: Record<string, any> = {};
        for (const [k, v] of Object.entries(answers)) {
          if (v instanceof File) {
            fd.append(`file_${k}`, v);
          } else {
            data[k] = v;
          }
        }
        fd.append('data', JSON.stringify(data));
        if (respondentEmail) {
          fd.append('email', respondentEmail.trim().toLowerCase());
        }
        if (honeypot) {
          fd.append('_hp', honeypot);
        }
        await axios.post(`${base}/forms/${form.slug}/submit`, fd);
      } else {
        await axios.post(`${base}/forms/${form.slug}/submit`, {
          data: answers,
          email: respondentEmail ? respondentEmail.trim().toLowerCase() : undefined,
          _hp: honeypot || undefined,
        });
      }
      setIsSuccess(true);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengirim pendaftaran');
    } finally {
      setIsLoading(false);
    }
  };

  /** Tebak atribut autocomplete dari tipe & label kolom agar autofill browser/HP berfungsi. */
  const guessAutocomplete = (field: any): string | undefined => {
    if (field.type === 'email') return 'email';
    if (field.type === 'phone') return 'tel';
    if (field.type === 'date' || field.type === 'time') return undefined;
    const label = String(field.label || '').toLowerCase();
    if (label.includes('nama')) return 'name';
    if (label.includes('email')) return 'email';
    if (label.includes('tel') || label.includes('hp') || label.includes('whatsapp') || label.includes('ponsel')) return 'tel';
    if (label.includes('alamat')) return 'street-address';
    if (label.includes('kampus') || label.includes('universitas') || label.includes('sekolah')) return 'organization';
    return undefined;
  };

  if (isSuccess) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-white rounded-2xl border-t-8 border-t-[#c20000] border-x border-b border-slate-200/90 p-8 sm:p-10 shadow-sm text-left">
          <div className="flex items-center gap-3.5 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7 text-emerald-600" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Berhasil Dikirim
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0f172a] mt-1" style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
                {form.title}
              </h1>
            </div>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed mb-6 whitespace-pre-line break-words">
            {linkifyText(form.success_message || 'Jawaban Anda telah berhasil dicatat. Terima kasih atas partisipasi Anda.')}
          </p>
          {typeof form.success_link_url === 'string' && /^https?:\/\//i.test(form.success_link_url) && (
            <a
              href={form.success_link_url}
              target="_blank"
              rel="noopener noreferrer"
              className={`mb-6 inline-flex w-full sm:w-auto items-center justify-center gap-2 px-6 py-3 rounded-xl text-white text-sm font-bold shadow-sm transition-all ${
                isWhatsAppUrl(form.success_link_url) ? 'bg-[#25D366] hover:bg-[#1ebe5b]' : 'bg-[#c20000] hover:bg-[#a30000]'
              }`}
            >
              {isWhatsAppUrl(form.success_link_url) ? <WhatsAppIcon className="w-5 h-5" /> : <ExternalLink className="w-4 h-4" />}
              <span>{form.success_link_label || defaultSuccessLinkLabel(form.success_link_url)}</span>
            </a>
          )}
          <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center gap-4">
            <button
              onClick={() => {
                setAnswers({});
                setRespondentEmail('');
                setIsSuccess(false);
                setSectionIdx(0);
              }}
              className="text-xs font-bold text-[#c20000] hover:text-[#a30000] hover:underline"
            >
              Kirim jawaban lain
            </button>
            <span className="text-slate-300">•</span>
            <Link href="/" className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors">
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!form.is_open) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border-t-8 border-t-slate-400 border-x border-b border-slate-200/90 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-400">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[#0f172a] mb-2">{form.title}</h1>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed max-w-md mx-auto">
            Formulir ini tidak lagi menerima tanggapan. Silakan hubungi pengurus jika menurut Anda ini adalah sebuah kesalahan.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-all shadow-xs"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-4">
      {/* Honeypot field tersembunyi untuk anti-bot */}
      <input
        type="text"
        name="_hp"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />

      {/* ── HEADER IMAGE (Banner Gambar Google Form Sesuai Template) ── */}
      {form.header_image && (() => {
        const size = form.header_image_size || 'banner';
        const styles = (() => {
          switch (size) {
            case 'medium':
              return {
                wrapper: 'w-full aspect-[21/9] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100 flex items-center justify-center',
                img: 'w-full h-full object-cover object-center',
              };
            case 'wide':
              return {
                wrapper: 'w-full aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100 flex items-center justify-center',
                img: 'w-full h-full object-cover object-center',
              };
            case 'natural':
              return {
                wrapper: 'w-full rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100 flex items-center justify-center',
                img: 'w-full h-auto max-h-[520px] object-contain sm:object-cover object-center',
              };
            case 'banner':
            default:
              return {
                wrapper: 'w-full aspect-[4/1] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100 flex items-center justify-center',
                img: 'w-full h-full object-cover object-center',
              };
          }
        })();

        return (
          <div className={styles.wrapper}>
            <img
              src={resolveMediaUrl(form.header_image)}
              alt={form.title}
              className={styles.img}
              onError={(e) => {
                if (typeof form.header_image === 'string' && !form.header_image.startsWith('blob:')) {
                  (e.target as HTMLImageElement).src = form.header_image;
                }
              }}
            />
          </div>
        );
      })()}

      {/* ── HEADER CARD (Google Form Style Top Card) ── */}
      <div className="bg-white rounded-2xl border-t-8 border-t-[#c20000] border-x border-b border-slate-200 p-6 sm:p-8 shadow-sm">
        <h1
          className="text-2xl sm:text-3xl font-bold text-[#0f172a] tracking-tight leading-snug"
          style={{ fontFamily: 'var(--font-poppins), sans-serif' }}
        >
          {form.title}
        </h1>

        {form.description && (
          <p className="text-sm text-slate-600 mt-3 whitespace-pre-wrap leading-relaxed border-t border-slate-100 pt-3">
            {form.description}
          </p>
        )}

        <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-red-500 font-semibold">* Menunjukkan pertanyaan yang wajib diisi</span>
          <div className="flex items-center gap-2">
            {preview && (
              <span className="px-2.5 py-0.5 bg-amber-100 text-amber-800 font-bold rounded-full">MODE PRATINJAU</span>
            )}
          </div>
        </div>
      </div>

      {/* ── EMAIL VERIFICATION / ANTI-SPAM CARD (Google Form Collect Email) ── */}
      {form.require_email && (
        <div
          id="form-card-email"
          onFocus={() => setFocusedField('email')}
          className={`bg-white rounded-2xl border p-6 transition-all duration-200 shadow-sm ${
            focusedField === 'email'
              ? 'border-l-4 border-l-[#c20000] border-slate-300 ring-1 ring-[#c20000]/10'
              : 'border-slate-200'
          }`}
        >
          <div className="flex items-start justify-between gap-3 mb-2">
            <div>
              <label htmlFor="form-email-input" className="block text-base font-medium text-[#0f172a] cursor-pointer">
                Email <span className="text-red-500 font-bold">*</span>
              </label>
              <p className="text-xs text-slate-500 mt-1">
                Alamat email aktif untuk verifikasi identitas pendaftar & mencegah spam.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shrink-0">
              <ShieldCheck className="w-3 h-3 text-emerald-600" /> Wajib Email
            </span>
          </div>

          <div className="mt-3">
            <input
              id="form-email-input"
              type="email"
              required
              autoComplete="email"
              value={respondentEmail}
              onChange={(e) => setRespondentEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full sm:max-w-md bg-transparent border-b-2 border-slate-200 focus:border-[#c20000] py-2 text-sm text-slate-800 focus:outline-none transition-colors placeholder:text-slate-400"
            />
          </div>

          <p className="text-[11px] text-slate-400 mt-2 italic">
            {form.limit_one_response
              ? '● Formulir ini dibatasi 1 kali pengisian untuk setiap alamat email.'
              : '● Tanggapan formulir ini akan tercatat atas nama email Anda.'}
          </p>
        </div>
      )}

      {/* Progress Bar Multi Section */}
      {hasSections && sections.length > 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center gap-4">
          <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#c20000] h-full transition-all duration-300"
              style={{
                width: `${((Math.min(sectionIdx, sections.length - 1) + 1) / sections.length) * 100}%`,
              }}
            />
          </div>
          <span className="text-xs font-bold text-slate-600 whitespace-nowrap">
            Bagian {Math.min(sectionIdx, sections.length - 1) + 1} dari {sections.length}
          </span>
        </div>
      )}

      {/* Section Title Banner jika ada */}
      {activeSection.title && (
        <div className="bg-white rounded-2xl border-l-8 border-l-[#0f172a] border-y border-r border-slate-200 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#0f172a]">{activeSection.title}</h2>
          {activeSection.description && (
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{activeSection.description}</p>
          )}
        </div>
      )}

      {/* ── QUESTION CARDS (1 Card Per Field) ── */}
      {activeSection.fields.map((field: any) => {
        const isFocused = focusedField === field.id;
        return (
          <div
            id={`form-card-${field.id}`}
            key={field.id}
            onFocus={() => setFocusedField(field.id)}
            className={`bg-white rounded-2xl border p-6 transition-all duration-200 shadow-sm ${
              isFocused
                ? 'border-l-4 border-l-[#c20000] border-slate-300 ring-1 ring-[#c20000]/10'
                : 'border-slate-200'
            }`}
          >
            {/* Question Label */}
            <label
              htmlFor={`form-field-${field.id}`}
              className="block text-base font-medium text-[#0f172a] mb-1 leading-snug cursor-pointer"
            >
              {field.label} {field.required && <span className="text-red-500 font-bold">*</span>}
            </label>

            {field.description && (
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">{field.description}</p>
            )}

            {/* Input types */}
            <div className="mt-3">
              {/* Short Text */}
              {(field.type === 'text' || field.type === 'email' || field.type === 'number' || field.type === 'phone') && (
                <div className="relative">
                  <input
                    id={`form-field-${field.id}`}
                    type={field.type === 'phone' ? 'tel' : field.type}
                    inputMode={field.type === 'phone' || field.type === 'number' ? 'numeric' : undefined}
                    autoComplete={guessAutocomplete(field)}
                    value={answers[field.id] || ''}
                    onChange={(e) => setAnswer(field.id, e.target.value)}
                    required={field.required}
                    placeholder="Jawaban Anda"
                    className="w-full sm:max-w-md bg-transparent border-b-2 border-slate-200 focus:border-[#c20000] py-2 text-sm text-slate-800 focus:outline-none transition-colors placeholder:text-slate-400"
                  />
                </div>
              )}

              {/* Long Text (Textarea) */}
              {field.type === 'textarea' && (
                <textarea
                  id={`form-field-${field.id}`}
                  value={answers[field.id] || ''}
                  onChange={(e) => setAnswer(field.id, e.target.value)}
                  required={field.required}
                  rows={3}
                  placeholder="Jawaban Anda"
                  className="w-full bg-transparent border-b-2 border-slate-200 focus:border-[#c20000] py-2 text-sm text-slate-800 focus:outline-none transition-colors resize-y placeholder:text-slate-400"
                />
              )}

              {/* Date */}
              {field.type === 'date' && (
                <input
                  id={`form-field-${field.id}`}
                  type="date"
                  value={answers[field.id] || ''}
                  onChange={(e) => setAnswer(field.id, e.target.value)}
                  required={field.required}
                  className="w-full sm:max-w-xs border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#c20000]"
                />
              )}

              {/* Time */}
              {field.type === 'time' && (
                <input
                  id={`form-field-${field.id}`}
                  type="time"
                  value={answers[field.id] || ''}
                  onChange={(e) => setAnswer(field.id, e.target.value)}
                  required={field.required}
                  className="w-full sm:max-w-xs border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#c20000]"
                />
              )}

              {/* Select (Dropdown) */}
              {field.type === 'select' && (() => {
                const options: string[] = Array.from(
                  new Set<string>(
                    (field.options || [])
                      .map((opt: any) => (typeof opt === 'string' ? opt.trim() : String(opt)))
                      .filter((opt: string) => opt.length > 0)
                  )
                );
                return (
                  <select
                    value={answers[field.id] || ''}
                    onChange={(e) => setAnswer(field.id, e.target.value)}
                    required={field.required}
                    className="w-full sm:max-w-md border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#c20000] bg-white cursor-pointer"
                  >
                    <option value="">Pilih opsi</option>
                    {options.map((opt: string, i: number) => (
                      <option key={`field_${field.id}_sel_${i}`} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                );
              })()}

              {/* Radio (Pilihan Ganda ala Google Form) */}
              {field.type === 'radio' && (() => {
                const options: string[] = Array.from(
                  new Set<string>(
                    (field.options || [])
                      .map((opt: any) => (typeof opt === 'string' ? opt.trim() : String(opt)))
                      .filter((opt: string) => opt.length > 0)
                  )
                );
                return (
                  <div className="space-y-1.5 pt-1" role="radiogroup">
                    {options.map((opt: string, i: number) => {
                      const checked = answers[field.id] === opt;
                      const inputId = `field_${field.id}_opt_${i}`;
                      return (
                        <label
                          key={inputId}
                          htmlFor={inputId}
                          className={`flex items-center gap-3 cursor-pointer group px-3.5 py-2.5 rounded-xl border transition-all text-sm select-none ${
                            checked
                              ? 'bg-red-50/60 border-[#c20000]/40 text-slate-900 shadow-2xs font-medium'
                              : 'border-transparent hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <input
                            id={inputId}
                            type="radio"
                            name={`field_${field.id}`}
                            value={opt}
                            checked={checked}
                            onChange={() => setAnswer(field.id, opt)}
                            required={field.required && !answers[field.id]}
                            className="w-4.5 h-4.5 accent-[#c20000] text-[#c20000] cursor-pointer"
                          />
                          <span className="leading-snug">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Checkboxes (Centang Banyak) */}
              {field.type === 'checkbox' && (() => {
                const options: string[] = Array.from(
                  new Set<string>(
                    (field.options || [])
                      .map((opt: any) => (typeof opt === 'string' ? opt.trim() : String(opt)))
                      .filter((opt: string) => opt.length > 0)
                  )
                );
                return (
                  <div className="space-y-1.5 pt-1">
                    {options.map((opt: string, i: number) => {
                      const checked = (answers[field.id] || []).includes(opt);
                      const inputId = `field_${field.id}_chk_${i}`;
                      return (
                        <label
                          key={inputId}
                          htmlFor={inputId}
                          className={`flex items-center gap-3 cursor-pointer group px-3.5 py-2.5 rounded-xl border transition-all text-sm select-none ${
                            checked
                              ? 'bg-red-50/60 border-[#c20000]/40 text-slate-900 shadow-2xs font-medium'
                              : 'border-transparent hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <input
                            id={inputId}
                            type="checkbox"
                            value={opt}
                            checked={checked}
                            onChange={() => toggleCheckbox(field.id, opt)}
                            className="w-4.5 h-4.5 rounded accent-[#c20000] text-[#c20000] cursor-pointer"
                          />
                          <span className="leading-snug">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Linear Scale (Skala 1-5 / 1-10) */}
              {field.type === 'linear_scale' && (
                <div className="pt-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2 font-medium">
                    <span>{field.settings?.minLabel || `Nilai ${field.settings?.min ?? 1}`}</span>
                    <span>{field.settings?.maxLabel || `Nilai ${field.settings?.max ?? 5}`}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                    {Array.from({ length: Math.max(0, (field.settings?.max ?? 5) - (field.settings?.min ?? 1) + 1) }).map((_, idx) => {
                      const val = (field.settings?.min ?? 1) + idx;
                      const selected = answers[field.id] === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setAnswer(field.id, val)}
                          className={`flex-1 py-3 text-center rounded-xl text-sm font-bold border transition-all ${
                            selected
                              ? 'bg-[#c20000] text-white border-[#c20000] shadow-sm'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* File Upload (Unggah Dokumen / Foto) */}
              {field.type === 'file' && (
                <div className="pt-1">
                  {answers[field.id] instanceof File ? (
                    <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                      <div className="flex items-center gap-2 text-xs text-slate-700 truncate">
                        <FileUp className="w-4 h-4 text-[#c20000] shrink-0" />
                        <span className="font-semibold truncate">{answers[field.id].name}</span>
                        <span className="text-slate-400">
                          ({(answers[field.id].size / (1024 * 1024)).toFixed(1)} MB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAnswer(field.id, null)}
                        className="text-xs text-red-600 hover:underline font-semibold ml-2"
                      >
                        Ganti Berkas
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-200 rounded-2xl cursor-pointer hover:border-[#c20000] hover:bg-red-50/20 transition-all text-center">
                      <FileUp className="w-8 h-8 text-slate-400 mb-2" />
                      <span className="text-sm font-semibold text-slate-700">Pilih berkas dari perangkat Anda</span>
                      <span className="text-xs text-slate-400 mt-1">
                        Format didukung: {(field.options || []).join(', ') || 'gambar & dokumen'} (maks {maxFileMb(field)} MB)
                      </span>
                      <input
                        id={`form-field-${field.id}`}
                        type="file"
                        accept={acceptFor(field)}
                        required={field.required && !answers[field.id]}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          if (f.size > maxFileMb(field) * 1024 * 1024) {
                            toast.error(`Berkas "${field.label}" maksimal ${maxFileMb(field)} MB`);
                            e.target.value = '';
                            return;
                          }
                          setAnswer(field.id, f);
                        }}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* ── FOOTER ACTIONS (Navigasi Section, Kirim & Reset) ── */}
      <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {hasSections && sectionIdx > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setSectionIdx((idx) => Math.max(0, idx - 1))}
              className="h-11 px-5 rounded-xl border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Sebelumnya
            </Button>
          )}

          {hasSections && sectionIdx < sections.length - 1 ? (
            <Button
              type="button"
              onClick={goToNextSection}
              className="h-11 px-6 rounded-xl bg-[#c20000] hover:bg-[#a30000] text-white font-bold text-xs shadow-xs transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              Berikutnya <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          ) : (
            <Button
              type="submit"
              disabled={isLoading}
              className="h-11 px-7 rounded-xl bg-[#c20000] hover:bg-[#a30000] text-white font-bold text-xs shadow-xs transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Mengirimkan...
                </>
              ) : (
                'Kirim Tanggapan'
              )}
            </Button>
          )}
        </div>

        <button
          type="button"
          onClick={clearForm}
          className="text-xs font-semibold text-slate-400 hover:text-red-600 px-3 py-2 rounded-lg hover:bg-red-50 transition-colors inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Kosongkan formulir
        </button>
      </div>

      <p className="text-center text-[11px] text-slate-400 pt-6">
        Formulir resmi ini dibuat dan dikelola oleh PC IMM Kota Surakarta.
      </p>
    </form>
  );
}

