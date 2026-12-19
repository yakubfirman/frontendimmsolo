'use client';

import { X } from 'lucide-react';
import api from '@/lib/api';
import type {
  Presensi,
  PresensiFormField,
  PresensiFieldType,
  PresensiKehadiran,
  PresensiKehadiranMethod,
  PresensiKehadiranStatus,
  PresensiMode,
  PresensiPeserta,
  PresensiSesi,
} from '@/types';

/** Gaya input yang sama dengan modul Formulir. */
export const inputClass =
  'w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm bg-white text-slate-800 focus:outline-none focus:border-[#c20000] focus:ring-2 focus:ring-[#c20000]/20 transition-all';

export const labelClass = 'block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5';

export const MODE_LABEL: Record<PresensiMode, string> = {
  self: 'Form Mandiri',
  scan: 'Scan QR Peserta',
  both: 'Form + Scan',
};

export const MODE_DESC: Record<'self' | 'scan', string> = {
  self: 'Peserta membuka tautan/QR kegiatan lalu mengisi form kehadiran sendiri.',
  scan: 'Tiap peserta punya QR pribadi, petugas memindainya dengan kamera.',
};

export const STATUS_LABEL: Record<PresensiKehadiranStatus | 'belum', string> = {
  hadir: 'Hadir',
  telat: 'Telat',
  izin: 'Izin',
  tidak_hadir: 'Tidak Hadir',
  belum: 'Belum Hadir',
};

export const STATUS_BADGE: Record<PresensiKehadiranStatus | 'belum', string> = {
  hadir: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  telat: 'bg-amber-50 text-amber-700 border-amber-200',
  izin: 'bg-blue-50 text-blue-700 border-blue-200',
  tidak_hadir: 'bg-slate-100 text-slate-600 border-slate-200',
  belum: 'bg-white text-slate-400 border-slate-200',
};

export const METHOD_LABEL: Record<PresensiKehadiranMethod, string> = {
  self: 'Form mandiri',
  scan: 'Scan QR',
  manual: 'Manual',
};

export const KEHADIRAN_STATUSES: PresensiKehadiranStatus[] = ['hadir', 'telat', 'izin', 'tidak_hadir'];

export const FIELD_TYPE_OPTIONS: { value: PresensiFieldType; label: string }[] = [
  { value: 'text', label: 'Teks Singkat' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'No. HP / WhatsApp' },
  { value: 'number', label: 'Angka' },
  { value: 'date', label: 'Tanggal' },
  { value: 'textarea', label: 'Teks Panjang' },
  { value: 'select', label: 'Pilihan Dropdown' },
  { value: 'checkbox', label: 'Centang Banyak' },
];

/** Sama dengan PresensiPublicController::defaultFormFields() di backend. */
export const DEFAULT_FORM_FIELDS: PresensiFormField[] = [
  { key: 'nama', label: 'Nama lengkap', type: 'text', required: true },
  { key: 'email', label: 'Email', type: 'email', required: false },
  { key: 'phone', label: 'Nomor WhatsApp', type: 'phone', required: false },
  { key: 'asal', label: 'Komisariat / kampus', type: 'text', required: false },
];

export function StatusBadge({ status }: { status: PresensiKehadiranStatus | 'belum' }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Cangkang modal bergaya sama dengan modal modul Formulir. */
export function PresensiModal({
  title,
  subtitle,
  icon,
  onClose,
  children,
  footer,
  maxWidth = 'max-w-2xl',
  onSubmit,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
  maxWidth?: string;
  onSubmit?: (e: React.FormEvent) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 animate-in fade-in duration-200" onClick={onClose}>
      <form
        onSubmit={(e) => { e.preventDefault(); onSubmit?.(e); }}
        className={`bg-white rounded-3xl shadow-2xl ${maxWidth} w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-100`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-100 text-[#c20000] flex items-center justify-center shrink-0 shadow-2xs">
              {icon}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{title}</h2>
              {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors" title="Tutup">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar flex-1">{children}</div>
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-3 shrink-0">{footer}</div>
      </form>
    </div>
  );
}

/** Pemilih sesi; allowAll menambah opsi "Semua sesi" (nilai null). */
export function SesiSelect({
  sesis,
  value,
  onChange,
  allowAll = false,
  className = '',
}: {
  sesis: PresensiSesi[];
  value: number | null;
  onChange: (id: number | null) => void;
  allowAll?: boolean;
  className?: string;
}) {
  return (
    <select
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      className={`border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] shadow-2xs ${className}`}
    >
      {allowAll && <option value="">Semua sesi</option>}
      {sesis.map((s) => (
        <option key={s.id} value={s.id}>{s.name}{s.is_open ? '' : ' (ditutup)'}</option>
      ))}
    </select>
  );
}

/** Pesan galat dari respons Laravel (message / errors pertama). */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const res = (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data;
  const firstError = res?.errors ? Object.values(res.errors)[0]?.[0] : undefined;
  return firstError || res?.message || fallback;
}

export function formatDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** ISO → nilai untuk <input type="datetime-local"> (zona waktu lokal). */
export function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return typeof window !== 'undefined' ? window.location.origin : '';
}

/** Tautan form presensi mandiri; sesiId opsional untuk mengunci ke satu sesi. */
export function presensiFormUrl(presensi: Pick<Presensi, 'event_token'>, sesiId?: number | null): string {
  const base = `${getSiteUrl()}/presensi/${presensi.event_token}`;
  return sesiId ? `${base}?sesi=${sesiId}` : base;
}

/** Tautan kamera publik petugas untuk satu sesi (tanpa login). */
export function cameraUrl(scanToken: string): string {
  return `${getSiteUrl()}/presensi/kamera/${scanToken}`;
}

/** Isi QR pribadi peserta, dicocokkan backend di recordScannedParticipant(). */
export function pesertaQrPayload(presensiId: number, token: string): string {
  return `presensi:${presensiId}:${token}`;
}

/** Nama petugas dari kehadiran (checked_by berisi objek bila relasi dimuat). */
export function checkedByName(k: Pick<PresensiKehadiran, 'checked_by' | 'method'>): string {
  if (k.checked_by && typeof k.checked_by === 'object') return k.checked_by.name;
  if (k.method === 'self') return 'Peserta (form)';
  if (k.method === 'scan') return 'Kamera publik';
  return '—';
}

/** Ambil semua peserta (backend membatasi per_page maksimal 100). */
export async function fetchAllPeserta(presensiId: number): Promise<PresensiPeserta[]> {
  const first = await api.get(`/presensi/${presensiId}/peserta`, { params: { per_page: 100, page: 1 } });
  let all: PresensiPeserta[] = first.data.data.data || [];
  const lastPage: number = first.data.data.last_page || 1;
  for (let p = 2; p <= lastPage; p++) {
    const r = await api.get(`/presensi/${presensiId}/peserta`, { params: { per_page: 100, page: p } });
    all = all.concat(r.data.data.data || []);
  }
  return all;
}

/** Id elemen <canvas> QR tersembunyi milik peserta (lihat PresensiQrCanvases). */
export function qrCanvasId(pesertaId: number): string {
  return `presensi-qr-canvas-${pesertaId}`;
}

export function readQrPng(pesertaId: number): string | null {
  const canvas = document.getElementById(qrCanvasId(pesertaId)) as HTMLCanvasElement | null;
  return canvas ? canvas.toDataURL('image/png') : null;
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

export function safeFilename(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'presensi';
}
