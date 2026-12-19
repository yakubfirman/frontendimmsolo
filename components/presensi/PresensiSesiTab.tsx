'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { QRCodeCanvas } from 'qrcode.react';
import {
  CalendarDays, Camera, Check, Copy, Download, Edit, ExternalLink, Layers, Link2, Loader2, Lock, Plus, QrCode, Trash2, Unlock,
} from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/providers/ConfirmProvider';
import type { Presensi, PresensiSesi } from '@/types';
import {
  PresensiModal, apiErrorMessage, cameraUrl, downloadDataUrl, formatDateTimeShort, inputClass, labelClass, presensiFormUrl, safeFilename, toLocalInput,
} from '@/components/presensi/presensiShared';

interface Props {
  presensi: Presensi;
  sesis: PresensiSesi[];
  totalPeserta: number;
  onChanged: () => void;
}

interface QrTarget {
  title: string;
  subtitle: string;
  url: string;
  filename: string;
}

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      toast.success('Tautan disalin');
      setTimeout(() => setCopied(null), 1500);
    } catch {
      toast.error('Gagal menyalin tautan');
    }
  };
  return { copied, copy };
}

export function PresensiSesiTab({ presensi, sesis, totalPeserta, onChanged }: Props) {
  const { confirm } = useConfirm();
  const { copied, copy } = useCopy();
  const [editing, setEditing] = useState<PresensiSesi | 'new' | null>(null);
  const [qrTarget, setQrTarget] = useState<QrTarget | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const canSelf = presensi.mode === 'self' || presensi.mode === 'both';
  const canScan = presensi.mode === 'scan' || presensi.mode === 'both';
  const mainUrl = presensi.event_token ? presensiFormUrl(presensi) : '';

  const toggleSesi = async (sesi: PresensiSesi) => {
    setBusyId(sesi.id);
    try {
      await api.put(`/presensi-sesi/${sesi.id}/toggle-open`, { is_open: !sesi.is_open });
      toast.success(sesi.is_open ? `${sesi.name} ditutup` : `${sesi.name} dibuka`);
      onChanged();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal mengubah status sesi'));
    } finally {
      setBusyId(null);
    }
  };

  const deleteSesi = async (sesi: PresensiSesi) => {
    if (sesis.length <= 1) {
      toast.error('Kegiatan harus punya minimal satu sesi.');
      return;
    }
    if (!(await confirm({ message: `Hapus "${sesi.name}"? Semua catatan kehadiran di sesi ini ikut terhapus.`, tone: 'danger' }))) return;
    setBusyId(sesi.id);
    try {
      await api.delete(`/presensi-sesi/${sesi.id}`);
      toast.success('Sesi dihapus');
      onChanged();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menghapus sesi'));
    } finally {
      setBusyId(null);
    }
  };

  const linkRow = (icon: React.ReactNode, label: string, url: string, qr: QrTarget, openLabel: string) => (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-50/70 border border-slate-200/80 rounded-xl px-3 py-2">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="text-slate-400 shrink-0">{icon}</span>
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</p>
          <code className="text-[11px] text-slate-700 block truncate">{url}</code>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button type="button" onClick={() => copy(url)} title="Salin tautan" className="h-8 w-8 inline-flex items-center justify-center text-slate-500 hover:text-[#c20000] hover:bg-white rounded-lg transition-colors">
          {copied === url ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <button type="button" onClick={() => setQrTarget(qr)} title="Tampilkan QR" className="h-8 w-8 inline-flex items-center justify-center text-slate-500 hover:text-[#c20000] hover:bg-white rounded-lg transition-colors">
          <QrCode className="w-3.5 h-3.5" />
        </button>
        <a href={url} target="_blank" rel="noopener noreferrer" title={openLabel} className="h-8 w-8 inline-flex items-center justify-center text-slate-500 hover:text-[#c20000] hover:bg-white rounded-lg transition-colors">
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {canSelf && mainUrl && (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5 sm:p-6 flex flex-col md:flex-row gap-6 items-start">
          <div className="bg-white p-3 border-2 border-slate-100 rounded-2xl shadow-2xs shrink-0 mx-auto md:mx-0">
            <QRCodeCanvas value={mainUrl} size={176} level="M" marginSize={1} />
          </div>
          <div className="flex-1 min-w-0 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Link2 className="w-4 h-4 text-[#c20000]" /> Tautan & QR Form Presensi</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Tampilkan QR ini di lokasi atau bagikan tautannya. Peserta mengisi form isian lalu kehadirannya langsung tercatat.
                {sesis.length > 1 && ' Bila ada beberapa sesi, peserta memilih sesi yang sedang dibuka. Pakai tautan per sesi di bawah agar peserta tidak salah sesi.'}
              </p>
            </div>
            {linkRow(<Link2 className="w-4 h-4" />, 'Tautan utama', mainUrl, {
              title: 'QR Form Presensi',
              subtitle: presensi.title,
              url: mainUrl,
              filename: `qr-presensi-${safeFilename(presensi.slug || presensi.title)}`,
            }, 'Buka form')}
            {presensi.enforce_device_limit !== false && (
              <p className="text-[11px] text-emerald-700 font-medium">Anti titip absen aktif: satu perangkat hanya bisa dipakai satu peserta per sesi.</p>
            )}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <span className="text-xs font-bold text-slate-700">Daftar Sesi</span>
            <p className="text-[11px] text-slate-500">Satu kegiatan bisa punya banyak sesi (mis. hari 1, hari 2, penutupan) dengan peserta yang sama.</p>
          </div>
          <Button onClick={() => setEditing('new')} size="sm" className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl text-xs font-bold shadow-xs shrink-0">
            <Plus className="w-3.5 h-3.5 mr-1.5 stroke-[2.5]" /> Tambah Sesi
          </Button>
        </div>

        <div className="p-4 space-y-3 bg-slate-50/40">
          {sesis.map((s) => {
            const receiving = s.is_open && presensi.is_open;
            return (
              <div key={s.id} className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-slate-900 text-sm">{s.name}</p>
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${receiving ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                        {s.is_open ? (presensi.is_open ? 'Dibuka' : 'Dibuka (presensi ditutup)') : 'Ditutup'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="w-3 h-3" />
                        {s.starts_at ? `${formatDateTimeShort(s.starts_at)}${s.ends_at ? ` – ${formatDateTimeShort(s.ends_at)}` : ''}` : 'Tanpa jadwal (ikuti buka/tutup manual)'}
                      </span>
                      <span className="font-semibold text-slate-700">{s.hadir_count ?? 0}/{totalPeserta} hadir</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => toggleSesi(s)}
                      disabled={busyId === s.id}
                      className={`h-9 px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-bold transition-colors ${s.is_open ? 'text-amber-700 bg-amber-50 hover:bg-amber-100' : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'}`}
                    >
                      {busyId === s.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : s.is_open ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      {s.is_open ? 'Tutup' : 'Buka'}
                    </button>
                    <button onClick={() => setEditing(s)} title="Edit sesi" className="h-9 w-9 inline-flex items-center justify-center text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => deleteSesi(s)} disabled={busyId === s.id} title="Hapus sesi" className="h-9 w-9 inline-flex items-center justify-center text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-xl transition-colors disabled:opacity-40">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {(canSelf || canScan) && (
                  <div className="px-4 pb-4 space-y-2">
                    {canSelf && presensi.event_token && sesis.length > 1 && linkRow(
                      <Link2 className="w-4 h-4" />,
                      'Form khusus sesi ini',
                      presensiFormUrl(presensi, s.id),
                      { title: `QR Form — ${s.name}`, subtitle: presensi.title, url: presensiFormUrl(presensi, s.id), filename: `qr-presensi-${safeFilename(s.name)}` },
                      'Buka form sesi'
                    )}
                    {canScan && linkRow(
                      <Camera className="w-4 h-4" />,
                      'Kamera petugas (tanpa login, khusus panitia)',
                      cameraUrl(s.scan_token),
                      { title: `Kamera Petugas — ${s.name}`, subtitle: 'Pindai dengan HP panitia untuk membuka kamera presensi', url: cameraUrl(s.scan_token), filename: `kamera-presensi-${safeFilename(s.name)}` },
                      'Buka kamera'
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {canScan && (
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Tautan kamera petugas bisa dibuka siapa saja yang memegangnya tanpa login, jadi bagikan hanya ke panitia.
          Tutup sesi setelah selesai agar tautan itu tidak bisa dipakai mencatat kehadiran lagi.
        </p>
      )}

      {editing && (
        <SesiModal presensi={presensi} sesi={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }} />
      )}
      {qrTarget && <LinkQrModal target={qrTarget} onClose={() => setQrTarget(null)} />}
    </div>
  );
}

function SesiModal({ presensi, sesi, onClose, onSaved }: { presensi: Presensi; sesi: PresensiSesi | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: sesi?.name ?? '',
    starts_at: toLocalInput(sesi?.starts_at),
    ends_at: toLocalInput(sesi?.ends_at),
    is_open: sesi?.is_open ?? false,
  });
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Nama sesi wajib diisi');
      return;
    }
    if (form.starts_at && form.ends_at && form.ends_at < form.starts_at) {
      toast.error('Waktu selesai harus setelah waktu mulai');
      return;
    }
    setIsSaving(true);
    try {
      const body = { name: form.name.trim(), starts_at: form.starts_at || null, ends_at: form.ends_at || null, is_open: form.is_open };
      if (sesi) await api.put(`/presensi-sesi/${sesi.id}`, body);
      else await api.post(`/presensi/${presensi.id}/sesi`, body);
      toast.success(sesi ? 'Sesi diperbarui' : 'Sesi ditambahkan');
      onSaved();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menyimpan sesi'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PresensiModal
      title={sesi ? 'Edit Sesi' : 'Tambah Sesi'}
      subtitle="Atur nama dan jadwal sesi. Peserta sama untuk semua sesi."
      icon={<Layers className="w-5 h-5" />}
      onClose={onClose}
      onSubmit={handleSave}
      maxWidth="max-w-lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} className="rounded-xl h-10 px-4 text-xs font-semibold border-slate-200">Batal</Button>
          <Button type="submit" disabled={isSaving} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl h-10 px-5 text-xs font-bold shadow-xs">
            {isSaving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} {sesi ? 'Simpan Sesi' : 'Tambah Sesi'}
          </Button>
        </>
      }
    >
      <div>
        <label className={labelClass}>Nama Sesi <span className="text-red-500">*</span></label>
        <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: Hari 1 — Pembukaan" maxLength={255} autoFocus />
      </div>
      <div className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mulai <span className="text-slate-400 font-normal">(opsional)</span></label>
            <input type="datetime-local" className={inputClass} value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Selesai <span className="text-slate-400 font-normal">(opsional)</span></label>
            <input type="datetime-local" className={inputClass} value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
          </div>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Bila diisi, check-in diterima mulai 30 menit sebelum waktu mulai sampai waktu selesai. Status &quot;telat&quot; dihitung dari waktu mulai sesi
          {presensi.late_after_minutes !== null ? ` + ${presensi.late_after_minutes} menit toleransi` : ' (atur toleransi telat di Pengaturan)'}.
        </p>
      </div>
      <label className="flex items-start gap-3 text-xs cursor-pointer p-3 bg-white border border-slate-200/80 rounded-xl hover:border-slate-300 transition-colors shadow-2xs">
        <input type="checkbox" checked={form.is_open} onChange={(e) => setForm({ ...form, is_open: e.target.checked })} className="w-4 h-4 mt-0.5 accent-[#c20000] cursor-pointer" />
        <div>
          <span className="font-bold text-slate-800 block text-xs">Buka sesi ini</span>
          <p className="text-slate-500 mt-0.5 text-[11px]">Sesi hanya menerima check-in bila sesi ini dan presensi utamanya sama-sama dibuka.</p>
        </div>
      </label>
    </PresensiModal>
  );
}

export function LinkQrModal({ target, onClose }: { target: QrTarget; onClose: () => void }) {
  const canvasId = 'presensi-link-qr-canvas';
  const download = () => {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null;
    if (canvas) downloadDataUrl(canvas.toDataURL('image/png'), `${target.filename}.png`);
  };

  return (
    <PresensiModal
      title={target.title}
      subtitle={target.subtitle}
      icon={<QrCode className="w-5 h-5" />}
      onClose={onClose}
      maxWidth="max-w-md"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} className="rounded-xl h-10 px-4 text-xs font-semibold border-slate-200">Tutup</Button>
          <Button type="button" onClick={download} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl h-10 px-5 text-xs font-bold shadow-xs">
            <Download className="w-4 h-4 mr-2" /> Unduh PNG
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-3">
        <div className="bg-white p-4 border-2 border-slate-100 rounded-2xl shadow-2xs">
          <QRCodeCanvas id={canvasId} value={target.url} size={720} level="M" marginSize={2} style={{ width: 260, height: 260 }} />
        </div>
        <code className="text-[11px] text-slate-600 break-all text-center bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 w-full">{target.url}</code>
      </div>
    </PresensiModal>
  );
}
