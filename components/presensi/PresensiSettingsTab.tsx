'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Calendar, Loader2, Save, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import type { Event, Presensi, PresensiMode, PresensiSesi } from '@/types';
import { MODE_DESC, MODE_LABEL, apiErrorMessage, inputClass, labelClass, toLocalInput } from '@/components/presensi/presensiShared';

export function PresensiSettingsTab({ presensi, sesis, onSaved }: { presensi: Presensi; sesis: PresensiSesi[]; onSaved: () => void }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState({
    title: presensi.title,
    slug: presensi.slug,
    location: presensi.location ?? '',
    description: presensi.description ?? '',
    starts_at: toLocalInput(presensi.starts_at),
    ends_at: toLocalInput(presensi.ends_at),
    mode: presensi.mode as PresensiMode,
    event_id: presensi.event_id ? String(presensi.event_id) : '',
    late_after_minutes: presensi.late_after_minutes === null ? '' : String(presensi.late_after_minutes),
    allow_manual_add: presensi.allow_manual_add,
    enforce_device_limit: presensi.enforce_device_limit !== false,
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/events', { params: { per_page: 100 } });
        const payload = res.data.data;
        setEvents(payload?.data || (Array.isArray(payload) ? payload : []));
      } catch {
        /* daftar agenda opsional */
      }
    })();
  }, []);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Judul wajib diisi');
      return;
    }
    if (form.starts_at && form.ends_at && form.ends_at < form.starts_at) {
      toast.error('Waktu selesai harus setelah waktu mulai');
      return;
    }
    setIsSaving(true);
    try {
      await api.put(`/presensi/${presensi.id}`, {
        title: form.title.trim(),
        // Slug kosong tidak dikirim: backend akan menyimpan null bila judul tidak berubah.
        ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
        location: form.location.trim() || null,
        description: form.description.trim() || null,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        mode: form.mode,
        event_id: form.event_id ? Number(form.event_id) : null,
        late_after_minutes: form.late_after_minutes === '' ? null : Number(form.late_after_minutes),
        allow_manual_add: form.allow_manual_add,
        enforce_device_limit: form.enforce_device_limit,
      });
      toast.success('Pengaturan disimpan');
      onSaved();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menyimpan pengaturan'));
    } finally {
      setIsSaving(false);
    }
  };

  const modeOptions: PresensiMode[] = presensi.mode === 'both' ? ['self', 'scan', 'both'] : ['self', 'scan'];

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      <div className="lg:col-span-2 space-y-5">
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5 sm:p-6 space-y-4">
          <div>
            <label className={labelClass}>Judul Kegiatan <span className="text-red-500">*</span></label>
            <input className={inputClass} value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={255} required />
          </div>
          <div>
            <label className={labelClass}>Slug <span className="text-slate-400 font-normal normal-case">(dipakai di nama file ekspor)</span></label>
            <input
              className={`${inputClass} font-mono`}
              value={form.slug}
              onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              maxLength={255}
            />
          </div>
          <div>
            <label className={labelClass}>Lokasi</label>
            <input className={inputClass} value={form.location} onChange={(e) => set('location', e.target.value)} maxLength={255} placeholder="Aula / Gedung / Online" />
          </div>
          <div>
            <label className={labelClass}>Deskripsi / Catatan Internal</label>
            <textarea className={`${inputClass} resize-none`} rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={10000} />
          </div>
          <div>
            <label className={labelClass}>Kaitkan ke Agenda</label>
            <select className={inputClass} value={form.event_id} onChange={(e) => set('event_id', e.target.value)}>
              <option value="">— Tidak dikaitkan —</option>
              {events.map((ev) => (<option key={ev.id} value={ev.id}>{ev.title}</option>))}
            </select>
          </div>
        </div>

        <div className="p-5 sm:p-6 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-4">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#c20000]" /> Jadwal & Keterlambatan
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mulai <span className="text-slate-400 font-normal">(opsional)</span></label>
              <input type="datetime-local" className={inputClass} value={form.starts_at} onChange={(e) => set('starts_at', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selesai <span className="text-slate-400 font-normal">(opsional)</span></label>
              <input type="datetime-local" className={inputClass} value={form.ends_at} onChange={(e) => set('ends_at', e.target.value)} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Toleransi Telat (menit)</label>
            <input type="number" min={0} max={1440} className={inputClass} value={form.late_after_minutes} onChange={(e) => set('late_after_minutes', e.target.value)} placeholder="Kosongkan = tidak ada status telat" />
            <p className="text-[11px] text-slate-500 mt-1.5">
              Check-in setelah waktu mulai <strong>sesi</strong> + toleransi ini dicatat &quot;Telat&quot;.
            </p>
          </div>
          <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-xl px-3 py-2.5">
            {sesis.length > 1 ? (
              <>Kegiatan ini punya <strong>{sesis.length} sesi</strong>. Scan dan check-in mengikuti jadwal <strong>masing-masing sesi</strong>, jadi atur jam tiap sesi di tab Sesi &amp; Tautan. Jadwal di sini hanya sebagai keterangan kegiatan.</>
            ) : (
              <>Jadwal ini otomatis dipakai juga untuk <strong>{sesis[0]?.name ?? 'Sesi 1'}</strong>. Scan dan check-in dibuka 30 menit sebelum waktu mulai dan ditutup setelah waktu selesai.</>
            )}
          </p>
        </div>
      </div>

      <div className="space-y-5">
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5 space-y-3">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-[#c20000]" /> Mode Presensi
          </h3>
          {modeOptions.map((m) => (
            <label
              key={m}
              className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${form.mode === m ? 'bg-red-50/80 border-[#c20000] ring-1 ring-[#c20000]' : 'bg-white border-slate-200 hover:border-slate-300'}`}
            >
              <input type="radio" name="mode" checked={form.mode === m} onChange={() => set('mode', m)} className="mt-0.5 w-4 h-4 accent-[#c20000]" />
              <span>
                <span className={`block text-xs font-bold ${form.mode === m ? 'text-[#c20000]' : 'text-slate-800'}`}>{MODE_LABEL[m]}</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  {m === 'both' ? 'Mode lama: form mandiri dan scan sekaligus. Tidak bisa dipilih lagi setelah diganti.' : MODE_DESC[m]}
                </span>
              </span>
            </label>
          ))}
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5 space-y-3">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Keamanan
          </h3>
          <label className="flex items-start gap-3 cursor-pointer p-3 bg-white border border-slate-200/80 rounded-xl hover:border-slate-300 transition-colors">
            <input type="checkbox" checked={form.enforce_device_limit} onChange={(e) => set('enforce_device_limit', e.target.checked)} className="w-4 h-4 mt-0.5 accent-[#c20000] cursor-pointer" />
            <div>
              <span className="font-bold text-slate-800 block text-xs">Batasi 1 perangkat = 1 peserta</span>
              <p className="text-slate-500 mt-0.5 text-[11px]">Mencegah titip absen lewat form: satu HP tidak bisa mengisi untuk dua orang di sesi yang sama.</p>
            </div>
          </label>
          <label className="flex items-start gap-3 cursor-pointer p-3 bg-white border border-slate-200/80 rounded-xl hover:border-slate-300 transition-colors">
            <input type="checkbox" checked={form.allow_manual_add} onChange={(e) => set('allow_manual_add', e.target.checked)} className="w-4 h-4 mt-0.5 accent-[#c20000] cursor-pointer" />
            <div>
              <span className="font-bold text-slate-800 block text-xs">Izinkan tambah peserta manual</span>
              <p className="text-slate-500 mt-0.5 text-[11px]">Bila dimatikan, hanya super admin yang bisa menambah peserta satu per satu.</p>
            </div>
          </label>
        </div>

        <Button type="submit" disabled={isSaving} className="w-full h-11 bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl text-xs font-bold shadow-xs">
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />} Simpan Pengaturan
        </Button>
      </div>
    </form>
  );
}
