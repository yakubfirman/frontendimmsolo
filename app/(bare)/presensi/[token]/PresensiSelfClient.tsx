'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { getApiBase } from '@/lib/settings';
import { getDeviceFingerprint } from '@/lib/deviceFingerprint';
import { Button } from '@/components/ui/Button';
import { AlertCircle, CalendarDays, CheckCircle2, Clock, Loader2, Lock, MapPin, RotateCcw, ShieldCheck, UserCheck } from 'lucide-react';
import type { PresensiFormField, PresensiKehadiranStatus } from '@/types';
import { DEFAULT_FORM_FIELDS, STATUS_LABEL } from '@/components/presensi/presensiShared';

interface PublicSesi {
  id: number;
  name: string;
  starts_at: string | null;
  ends_at: string | null;
  is_open: boolean;
  is_receiving: boolean;
}

interface PublicInfo {
  id: number;
  title: string;
  slug: string;
  location: string | null;
  starts_at: string | null;
  ends_at: string | null;
  is_receiving: boolean;
  is_open: boolean;
  form_fields: PresensiFormField[];
  total_peserta: number;
  sesis: PublicSesi[];
  active_sesi_id: number | null;
  active_sesi_name: string | null;
}

interface CheckInResult {
  nama: string;
  status: PresensiKehadiranStatus;
  already: boolean;
  checked_at: string | null;
  sesi_name: string | null;
}

type Answers = Record<string, string | string[]>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatJadwal(starts: string | null, ends: string | null): string | null {
  if (!starts) return null;
  const s = new Date(starts);
  const opts: Intl.DateTimeFormatOptions = { dateStyle: 'full', timeStyle: 'short' };
  const text = s.toLocaleString('id-ID', opts);
  if (!ends) return text;
  const e = new Date(ends);
  const sameDay = s.toDateString() === e.toDateString();
  return `${text} – ${sameDay ? e.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : e.toLocaleString('id-ID', opts)}`;
}

function isEmpty(v: string | string[] | undefined): boolean {
  return v === undefined || (Array.isArray(v) ? v.length === 0 : v.trim() === '');
}

export function PresensiSelfClient({ token }: { token: string }) {
  const base = getApiBase();
  const searchParams = useSearchParams();
  const lockedSesiParam = Number(searchParams.get('sesi')) || null;

  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [sesiId, setSesiId] = useState<number | null>(null);

  const [answers, setAnswers] = useState<Answers>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const url = `${base}/presensi-public/${encodeURIComponent(token)}${lockedSesiParam ? `?sesi_id=${lockedSesiParam}` : ''}`;
        const res = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
        const json = await res.json().catch(() => null);
        if (res.status === 404) throw new Error('Tautan presensi tidak ditemukan. Pastikan Anda memindai QR atau membuka tautan resmi dari panitia.');
        if (!res.ok || !json?.success) throw new Error(json?.message || 'Presensi tidak dapat dibuka saat ini.');
        const data: PublicInfo = json.data;
        setInfo(data);

        // Tautan khusus sesi mengunci pilihan; selain itu pilih sesi yang
        // sedang menerima presensi agar peserta tidak salah sesi.
        const locked = lockedSesiParam && data.sesis.some((s) => s.id === lockedSesiParam) ? lockedSesiParam : null;
        const receiving = data.sesis.find((s) => s.is_receiving);
        setSesiId(locked ?? receiving?.id ?? data.active_sesi_id ?? data.sesis[0]?.id ?? null);
      } catch (e) {
        setLoadError((e as Error).message || 'Presensi tidak ditemukan.');
      } finally {
        setIsLoading(false);
      }
    })();
  }, [base, token, lockedSesiParam]);

  const fields = useMemo(() => (info?.form_fields?.length ? info.form_fields : DEFAULT_FORM_FIELDS), [info]);
  const isLocked = !!lockedSesiParam && !!info?.sesis.some((s) => s.id === lockedSesiParam);
  const activeSesi = info?.sesis.find((s) => s.id === sesiId) ?? null;
  const isReceiving = activeSesi ? activeSesi.is_receiving : !!info?.is_receiving;
  const jadwal = formatJadwal(activeSesi?.starts_at ?? info?.starts_at ?? null, activeSesi?.ends_at ?? info?.ends_at ?? null);

  const setAnswer = (key: string, value: string | string[]) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleOption = (key: string, option: string) => {
    const current = Array.isArray(answers[key]) ? (answers[key] as string[]) : [];
    setAnswer(key, current.includes(option) ? current.filter((o) => o !== option) : [...current, option]);
  };

  const scrollToField = (key: string) => {
    setFocusedField(key);
    document.getElementById(`presensi-card-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const validate = useCallback((): Record<string, string> => {
    const errors: Record<string, string> = {};
    for (const f of fields) {
      const v = answers[f.key];
      if (f.required && isEmpty(v)) {
        errors[f.key] = 'Wajib diisi.';
      } else if (f.type === 'email' && typeof v === 'string' && v.trim() !== '' && !EMAIL_RE.test(v.trim())) {
        errors[f.key] = 'Format email tidak valid.';
      }
    }
    return errors;
  }, [answers, fields]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const errors = validate();
    setFieldErrors(errors);
    const firstKey = fields.find((f) => errors[f.key])?.key;
    if (firstKey) {
      scrollToField(firstKey);
      return;
    }

    // Kirim hanya kolom yang dikenal & terisi (kolom kosong opsional
    // dilewati agar tidak ditolak validasi backend).
    const data: Record<string, string | string[]> = {};
    for (const f of fields) {
      const v = answers[f.key];
      if (isEmpty(v)) continue;
      data[f.key] = typeof v === 'string' ? v.trim() : v;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${base}/presensi-public/${encodeURIComponent(token)}/check-in`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ data, device: getDeviceFingerprint(), sesi_id: sesiId }),
      });
      const json = await res.json().catch(() => null);

      if (res.status === 429) {
        setFormError('Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
        return;
      }
      if (!res.ok || !json?.success) {
        const serverErrors: Record<string, string[]> = json?.errors || {};
        const mapped: Record<string, string> = {};
        for (const [k, msgs] of Object.entries(serverErrors)) {
          const key = k.replace(/^data\./, '').split('.')[0];
          if (fields.some((f) => f.key === key)) mapped[key] = msgs[0];
        }
        setFieldErrors(mapped);
        const firstServerKey = fields.find((f) => mapped[f.key])?.key;
        if (firstServerKey) scrollToField(firstServerKey);
        setFormError(json?.message || 'Kehadiran gagal dicatat. Coba lagi.');
        return;
      }

      setResult({
        nama: json.data.peserta?.nama || (typeof data.nama === 'string' ? data.nama : ''),
        status: json.data.status,
        already: !!json.data.already,
        checked_at: json.data.checked_at ?? null,
        sesi_name: json.data.sesi_name ?? null,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setFormError('Koneksi bermasalah. Periksa internet Anda lalu coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-[#c20000]" />
      </div>
    );
  }

  if (loadError || !info) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border-t-8 border-t-slate-400 border-x border-b border-slate-200/90 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-400">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[#0f172a] mb-2">Presensi Tidak Tersedia</h1>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed max-w-md mx-auto">{loadError}</p>
          <Link href="/" className="inline-flex items-center px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-all shadow-xs">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const otherSesis = info.sesis.filter((s) => s.id !== sesiId && s.is_receiving);

  if (result) {
    const telat = result.status === 'telat';
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-white rounded-2xl border-t-8 border-t-[#c20000] border-x border-b border-slate-200/90 p-8 sm:p-10 shadow-sm">
          <div className="flex items-center gap-3.5 mb-5">
            <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${result.already ? 'bg-blue-50 border-blue-200/80' : 'bg-emerald-50 border-emerald-200/80'}`}>
              <CheckCircle2 className={`w-7 h-7 ${result.already ? 'text-blue-600' : 'text-emerald-600'}`} />
            </div>
            <div>
              <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${result.already ? 'text-blue-700 bg-blue-50 border-blue-200' : 'text-emerald-700 bg-emerald-50 border-emerald-200'}`}>
                {result.already ? 'Sudah Tercatat Sebelumnya' : 'Kehadiran Tercatat'}
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0f172a] mt-1" style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
                {info.title}
              </h1>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <dt className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Nama</dt>
              <dd className="text-sm font-semibold text-slate-900 mt-0.5 break-words">{result.nama || '—'}</dd>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <dt className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Status</dt>
              <dd className={`text-sm font-bold mt-0.5 ${telat ? 'text-amber-600' : 'text-emerald-600'}`}>{STATUS_LABEL[result.status] ?? result.status}</dd>
            </div>
            {result.sesi_name && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <dt className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Sesi</dt>
                <dd className="text-sm font-semibold text-slate-900 mt-0.5">{result.sesi_name}</dd>
              </div>
            )}
            {result.checked_at && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <dt className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Waktu</dt>
                <dd className="text-sm font-semibold text-slate-900 mt-0.5">
                  {new Date(result.checked_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                </dd>
              </div>
            )}
          </dl>

          <p className="text-sm text-slate-600 leading-relaxed">
            Terima kasih telah melakukan presensi. Anda boleh menutup halaman ini.
          </p>

          <div className="pt-5 mt-5 border-t border-slate-100 flex flex-wrap items-center gap-4">
            {!isLocked && otherSesis.length > 0 && (
              <button
                onClick={() => {
                  setResult(null);
                  setSesiId(otherSesis[0].id);
                }}
                className="text-xs font-bold text-[#c20000] hover:text-[#a30000] hover:underline"
              >
                Presensi sesi lain ({otherSesis.map((s) => s.name).join(', ')})
              </button>
            )}
            <Link href="/" className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors">
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-2xl mx-auto space-y-4">
      {/* Kartu judul */}
      <div className="bg-white rounded-2xl border-t-8 border-t-[#c20000] border-x border-b border-slate-200 p-6 sm:p-8 shadow-sm">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-50 text-[#c20000] border border-red-200/60 uppercase tracking-wider">
          <UserCheck className="w-3.5 h-3.5" /> Presensi Kegiatan
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0f172a] tracking-tight leading-snug mt-3" style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
          {info.title}
        </h1>
        <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-sm text-slate-600">
          {info.location && (
            <div className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" /> {info.location}</div>
          )}
          {jadwal && (
            <div className="flex items-start gap-2"><CalendarDays className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" /> {jadwal}</div>
          )}
        </div>
        <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-red-500 font-semibold">* Menunjukkan pertanyaan yang wajib diisi</span>
          <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Satu perangkat untuk satu peserta
          </span>
        </div>
      </div>

      {/* Pilih sesi */}
      {info.sesis.length > 1 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <p className="block text-base font-medium text-[#0f172a] mb-1">Sesi Kegiatan</p>
          <p className="text-xs text-slate-500 mb-4">
            {isLocked ? 'Tautan ini khusus untuk sesi berikut.' : 'Pilih sesi yang sedang Anda ikuti.'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(isLocked ? info.sesis.filter((s) => s.id === sesiId) : info.sesis).map((s) => {
              const selected = s.id === sesiId;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={isLocked}
                  onClick={() => { setSesiId(s.id); setFormError(''); }}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    selected ? 'bg-red-50/70 border-[#c20000] ring-1 ring-[#c20000]' : 'bg-white border-slate-200 hover:border-slate-300'
                  } disabled:cursor-default`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-bold ${selected ? 'text-[#c20000]' : 'text-slate-800'}`}>{s.name}</span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${s.is_receiving ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                      {s.is_receiving ? 'Dibuka' : 'Ditutup'}
                    </span>
                  </div>
                  {s.starts_at && (
                    <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(s.starts_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!isReceiving ? (
        <div className="bg-white rounded-2xl border-t-8 border-t-slate-400 border-x border-b border-slate-200/90 p-8 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-400">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-[#0f172a] mb-2">Presensi Sedang Ditutup</h2>
          <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
            {activeSesi ? `Sesi "${activeSesi.name}" belum dibuka atau sudah berakhir.` : 'Presensi belum dibuka atau sudah berakhir.'}{' '}
            Silakan hubungi panitia untuk mencatat kehadiran Anda.
          </p>
        </div>
      ) : (
        <>
          {fields.map((field) => {
            const isFocused = focusedField === field.key;
            const err = fieldErrors[field.key];
            const value = answers[field.key];
            const inputId = `presensi-field-${field.key}`;
            const lineInput = 'w-full sm:max-w-md bg-transparent border-b-2 border-slate-200 focus:border-[#c20000] py-2 text-sm text-slate-800 focus:outline-none transition-colors placeholder:text-slate-400';
            return (
              <div
                id={`presensi-card-${field.key}`}
                key={field.key}
                onFocus={() => setFocusedField(field.key)}
                className={`bg-white rounded-2xl border p-6 transition-all duration-200 shadow-sm ${
                  err
                    ? 'border-l-4 border-l-red-500 border-red-200'
                    : isFocused
                      ? 'border-l-4 border-l-[#c20000] border-slate-300 ring-1 ring-[#c20000]/10'
                      : 'border-slate-200'
                }`}
              >
                <label htmlFor={inputId} className="block text-base font-medium text-[#0f172a] mb-1 leading-snug cursor-pointer">
                  {field.label} {field.required && <span className="text-red-500 font-bold">*</span>}
                </label>

                <div className="mt-3">
                  {(field.type === 'text' || field.type === 'email' || field.type === 'phone' || field.type === 'number') && (
                    <input
                      id={inputId}
                      type={field.type === 'phone' ? 'tel' : field.type}
                      inputMode={field.type === 'phone' ? 'tel' : field.type === 'number' ? 'decimal' : undefined}
                      autoComplete={field.key === 'nama' ? 'name' : field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : undefined}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(e) => setAnswer(field.key, e.target.value)}
                      placeholder="Jawaban Anda"
                      maxLength={field.type === 'number' ? undefined : 255}
                      className={lineInput}
                    />
                  )}

                  {field.type === 'textarea' && (
                    <textarea
                      id={inputId}
                      rows={3}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(e) => setAnswer(field.key, e.target.value)}
                      placeholder="Jawaban Anda"
                      maxLength={5000}
                      className="w-full bg-transparent border-b-2 border-slate-200 focus:border-[#c20000] py-2 text-sm text-slate-800 focus:outline-none transition-colors resize-y placeholder:text-slate-400"
                    />
                  )}

                  {field.type === 'date' && (
                    <input
                      id={inputId}
                      type="date"
                      value={typeof value === 'string' ? value : ''}
                      onChange={(e) => setAnswer(field.key, e.target.value)}
                      className="w-full sm:max-w-xs border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#c20000]"
                    />
                  )}

                  {field.type === 'select' && (
                    <select
                      id={inputId}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(e) => setAnswer(field.key, e.target.value)}
                      className="w-full sm:max-w-md border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-[#c20000] bg-white cursor-pointer"
                    >
                      <option value="">Pilih opsi</option>
                      {(field.options || []).map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  )}

                  {field.type === 'checkbox' && (
                    <div className="space-y-1.5 pt-1">
                      {(field.options || []).map((opt, i) => {
                        const checked = Array.isArray(value) && value.includes(opt);
                        const optId = `${inputId}-${i}`;
                        return (
                          <label
                            key={opt}
                            htmlFor={optId}
                            className={`flex items-center gap-3 cursor-pointer px-3.5 py-2.5 rounded-xl border transition-all text-sm select-none ${
                              checked ? 'bg-red-50/60 border-[#c20000]/40 text-slate-900 shadow-2xs font-medium' : 'border-transparent hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <input
                              id={optId}
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOption(field.key, opt)}
                              className="w-4.5 h-4.5 rounded accent-[#c20000] cursor-pointer"
                            />
                            <span className="leading-snug">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {err && (
                  <p className="mt-2 text-xs font-semibold text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {err}
                  </p>
                )}
              </div>
            );
          })}

          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl px-5 py-4 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-11 px-7 rounded-xl bg-[#c20000] hover:bg-[#a30000] text-white font-bold text-xs shadow-xs transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Mencatat...</>
              ) : (
                <><CheckCircle2 className="w-4 h-4 mr-2" /> Catat Kehadiran</>
              )}
            </Button>
            <button
              type="button"
              onClick={() => { setAnswers({}); setFieldErrors({}); setFormError(''); }}
              className="text-xs font-semibold text-slate-400 hover:text-red-600 px-3 py-2 rounded-lg hover:bg-red-50 transition-colors inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Kosongkan isian
            </button>
          </div>
        </>
      )}
    </form>
  );
}
