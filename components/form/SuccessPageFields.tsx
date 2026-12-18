'use client';

import { Link2 } from 'lucide-react';

export type SuccessPageValue = {
  success_message: string;
  success_link_url: string;
  success_link_label: string;
};

const inputClass =
  'w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-[#c20000] focus:ring-2 focus:ring-[#c20000]/20 transition-all';

/** Isian admin untuk halaman "Berhasil Dikirim": pesan + tombol tautan (mis. grup WhatsApp). */
export default function SuccessPageFields({
  value,
  onChange,
}: {
  value: SuccessPageValue;
  onChange: (next: SuccessPageValue) => void;
}) {
  const set = (patch: Partial<SuccessPageValue>) => onChange({ ...value, ...patch });
  const url = value.success_link_url.trim();
  const urlInvalid = url !== '' && !/^https?:\/\/\S+$/i.test(url);

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
          Pesan Sukses Setelah Pengiriman <span className="text-slate-400 font-normal lowercase">(opsional)</span>
        </label>
        <textarea
          value={value.success_message}
          onChange={(e) => set({ success_message: e.target.value })}
          rows={3}
          maxLength={1000}
          placeholder="Default: Jawaban Anda telah berhasil dicatat. Terima kasih atas partisipasi Anda."
          className={`${inputClass} resize-y`}
        />
        <p className="text-[11px] text-slate-500 mt-1">
          Tautan (https://...) yang ditulis di pesan otomatis bisa diklik.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        <div className="sm:col-span-3">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            <Link2 className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
            Tautan Tombol <span className="text-slate-400 font-normal lowercase">(opsional)</span>
          </label>
          <input
            type="url"
            value={value.success_link_url}
            onChange={(e) => set({ success_link_url: e.target.value })}
            maxLength={500}
            placeholder="https://chat.whatsapp.com/..."
            className={`${inputClass} ${urlInvalid ? 'border-red-400' : ''}`}
          />
          {urlInvalid && (
            <p className="text-[11px] text-red-600 mt-1">Tautan harus diawali https:// atau http://</p>
          )}
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Teks Tombol
          </label>
          <input
            type="text"
            value={value.success_link_label}
            onChange={(e) => set({ success_link_label: e.target.value })}
            maxLength={100}
            placeholder={defaultSuccessLinkLabel(url)}
            className={inputClass}
          />
        </div>
      </div>
      <p className="text-[11px] text-slate-500 -mt-1">
        Tombol ini muncul setelah peserta mengirim formulir. Contohnya untuk link grup WhatsApp, supaya peserta tinggal klik untuk bergabung.
      </p>
    </div>
  );
}

export function isWhatsAppUrl(url: string): boolean {
  return /^https?:\/\/(chat\.whatsapp\.com|wa\.me|api\.whatsapp\.com|(www\.)?whatsapp\.com)\b/i.test(url.trim());
}

export function defaultSuccessLinkLabel(url: string): string {
  return isWhatsAppUrl(url) ? 'Gabung Grup WhatsApp' : 'Buka Tautan';
}
