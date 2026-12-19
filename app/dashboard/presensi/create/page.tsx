'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, Calendar, ClipboardList, Loader2, Save, ScanLine, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import type { Event } from '@/types';
import { MODE_DESC, MODE_LABEL, apiErrorMessage, inputClass, labelClass } from '@/components/presensi/presensiShared';

export default function PresensiCreatePage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
  const [form, setForm] = useState({
    title: '',
    location: '',
    description: '',
    starts_at: '',
    ends_at: '',
    mode: 'self' as 'self' | 'scan',
    event_id: '',
    late_after_minutes: '',
    allow_manual_add: true,
    enforce_device_limit: true,
    is_open: false,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Judul kegiatan wajib diisi');
      return;
    }
    if (form.starts_at && form.ends_at && form.ends_at < form.starts_at) {
      toast.error('Waktu selesai harus setelah waktu mulai');
      return;
    }
    setIsSaving(true);
    try {
      const res = await api.post('/presensi', {
        title: form.title.trim(),
        location: form.location.trim() || null,
        description: form.description.trim() || null,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
        mode: form.mode,
        event_id: form.event_id ? Number(form.event_id) : null,
        late_after_minutes: form.late_after_minutes === '' ? null : Number(form.late_after_minutes),
        allow_manual_add: form.allow_manual_add,
        enforce_device_limit: form.enforce_device_limit,
        is_open: form.is_open,
      });
      toast.success('Presensi berhasil dibuat');
      router.push(`/dashboard/presensi/${res.data.data.id}`);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal membuat presensi'));
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <PageHeader title="Buat Presensi Kegiatan" description="Atur detail kegiatan, jadwal, dan cara peserta mencatat kehadiran" badge="Presensi">
        <Link href="/dashboard/presensi">
          <Button variant="outline" size="sm" className="h-10 px-3.5 rounded-xl border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Kembali
          </Button>
        </Link>
      </PageHeader>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5 sm:p-6 space-y-4">
            <div>
              <label className={labelClass}>Judul Kegiatan <span className="text-red-500">*</span></label>
              <input className={inputClass} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Contoh: Darul Arqam Dasar 2026" maxLength={255} required autoFocus />
            </div>
            <div>
              <label className={labelClass}>Lokasi</label>
              <input className={inputClass} value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Aula / Gedung / Online" maxLength={255} />
            </div>
            <div>
              <label className={labelClass}>Deskripsi / Catatan Internal</label>
              <textarea className={`${inputClass} resize-none`} rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Keterangan tambahan (opsional, tidak tampil ke peserta)" maxLength={10000} />
            </div>
            <div>
              <label className={labelClass}>Kaitkan ke Agenda <span className="text-slate-400 font-normal normal-case">(opsional)</span></label>
              <select className={inputClass} value={form.event_id} onChange={(e) => set('event_id', e.target.value)}>
                <option value="">— Tidak dikaitkan —</option>
                {events.map((ev) => (<option key={ev.id} value={ev.id}>{ev.title}</option>))}
              </select>
            </div>
          </div>

          <div className="p-5 sm:p-6 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-4">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#c20000]" /> Jadwal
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
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Jadwal ini dipakai untuk &quot;Sesi 1&quot; yang dibuat otomatis. Sesi lain (hari 2, penutupan, dll.) bisa ditambah setelah presensi dibuat.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Cara Presensi</h3>
            {(['self', 'scan'] as const).map((m) => (
              <label
                key={m}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${form.mode === m ? 'bg-red-50/80 border-[#c20000] ring-1 ring-[#c20000]' : 'bg-white border-slate-200 hover:border-slate-300'}`}
              >
                <input type="radio" name="mode" checked={form.mode === m} onChange={() => set('mode', m)} className="mt-0.5 w-4 h-4 accent-[#c20000]" />
                <span>
                  <span className={`flex items-center gap-1.5 text-xs font-bold ${form.mode === m ? 'text-[#c20000]' : 'text-slate-800'}`}>
                    {m === 'self' ? <ClipboardList className="w-3.5 h-3.5" /> : <ScanLine className="w-3.5 h-3.5" />} {MODE_LABEL[m]}
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5 leading-relaxed">{MODE_DESC[m]}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Opsi
            </h3>
            {([
              ['enforce_device_limit', 'Batasi 1 perangkat = 1 peserta', 'Mencegah titip absen lewat form.'],
              ['allow_manual_add', 'Izinkan tambah peserta manual', 'Panitia bisa menambah peserta satu per satu.'],
              ['is_open', 'Buka presensi sekarang', 'Bisa juga dibuka nanti saat kegiatan dimulai.'],
            ] as const).map(([key, title, desc]) => (
              <label key={key} className="flex items-start gap-3 cursor-pointer p-3 bg-white border border-slate-200/80 rounded-xl hover:border-slate-300 transition-colors">
                <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} className="w-4 h-4 mt-0.5 accent-[#c20000] cursor-pointer" />
                <div>
                  <span className="font-bold text-slate-800 block text-xs">{title}</span>
                  <p className="text-slate-500 mt-0.5 text-[11px]">{desc}</p>
                </div>
              </label>
            ))}
          </div>

          <Button type="submit" disabled={isSaving} className="w-full h-11 bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl text-xs font-bold shadow-xs transition-all hover:scale-[1.01] active:scale-[0.98]">
            {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />} Buat Presensi
          </Button>
        </div>
      </form>
    </div>
  );
}
