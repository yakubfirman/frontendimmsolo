'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { useDebounce } from 'use-debounce';
import toast from 'react-hot-toast';
import { AlertTriangle, Download, Loader2, Plus, RefreshCw, Search, Trash2, Upload, UserPlus, Users } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { useConfirm } from '@/components/providers/ConfirmProvider';
import type { Presensi, PresensiKehadiranStatus, PresensiPeserta, PresensiSesi } from '@/types';
import {
  KEHADIRAN_STATUSES, METHOD_LABEL, PresensiModal, STATUS_LABEL, SesiSelect, StatusBadge,
  apiErrorMessage, formatDateTimeShort, inputClass, labelClass,
} from '@/components/presensi/presensiShared';
import { PresensiImportModal } from '@/components/presensi/PresensiImportModal';
import { PresensiExportModal } from '@/components/presensi/PresensiExportModal';

interface Props {
  presensi: Presensi;
  sesis: PresensiSesi[];
  sesiId: number | null;
  onSesiChange: (id: number | null) => void;
  onChanged: () => void;
}

const PER_PAGE = 25;

export function PresensiPesertaTab({ presensi, sesis, sesiId, onSesiChange, onChanged }: Props) {
  const { confirm } = useConfirm();
  const [items, setItems] = useState<PresensiPeserta[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebounce(search, 500);
  const [status, setStatus] = useState<'all' | 'hadir' | 'belum'>('all');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Pencarian/filter berubah → kembali ke halaman 1 pada render yang sama, agar
  // tidak terkirim dua request (halaman lama + halaman 1) yang saling menimpa.
  const filterKey = `${debouncedSearch}|${status}|${sesiId ?? ''}`;
  const [pageFilterKey, setPageFilterKey] = useState(filterKey);
  if (pageFilterKey !== filterKey) {
    setPageFilterKey(filterKey);
    setPage(1);
  }

  useEffect(() => {
    // Request lama dibatalkan saat filter/halaman berubah, sehingga hanya
    // jawaban terbaru yang ditampilkan (jawaban lambat tidak menimpa hasil).
    const controller = new AbortController();
    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const res = await api.get(`/presensi/${presensi.id}/peserta`, {
          signal: controller.signal,
          params: {
            page,
            per_page: PER_PAGE,
            search: debouncedSearch || undefined,
            status: status === 'all' ? undefined : status,
            sesi_id: sesiId ?? undefined,
          },
        });
        const payload = res.data.data;
        setItems(payload.data || []);
        setLastPage(payload.last_page || 1);
        setTotal(payload.total || 0);
      } catch (error) {
        if (axios.isCancel(error)) return;
        const message = apiErrorMessage(error, 'Gagal memuat daftar peserta. Periksa koneksi internet lalu coba lagi.');
        setLoadError(message);
        toast.error(message, { id: 'presensi-peserta-load' });
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [presensi.id, page, debouncedSearch, status, sesiId, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);
  const refresh = () => { reload(); onChanged(); };

  const handleMark = async (peserta: PresensiPeserta, newStatus: PresensiKehadiranStatus) => {
    setMarkingId(peserta.id);
    try {
      await api.post(`/presensi/${presensi.id}/peserta/${peserta.id}/mark`, { status: newStatus, sesi_id: sesiId ?? undefined });
      toast.success(`${peserta.nama}: ${STATUS_LABEL[newStatus]}`);
      refresh();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menandai kehadiran'));
    } finally {
      setMarkingId(null);
    }
  };

  const handleDelete = async (peserta: PresensiPeserta) => {
    if (!(await confirm({ message: `Hapus peserta "${peserta.nama}" beserta seluruh catatan kehadirannya di semua sesi?`, tone: 'danger' }))) return;
    try {
      await api.delete(`/presensi-peserta/${peserta.id}`);
      toast.success('Peserta dihapus');
      refresh();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menghapus peserta'));
    }
  };

  const activeSesi = sesis.find((s) => s.id === sesiId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setShowImport(true)} className="h-10 px-4 bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl text-xs font-bold shadow-xs">
            <Upload className="w-4 h-4 mr-1.5" /> Impor Peserta
          </Button>
          <Button onClick={() => setShowAdd(true)} variant="outline" className="h-10 px-4 rounded-xl text-xs font-semibold border-slate-200 shadow-2xs">
            <Plus className="w-4 h-4 mr-1.5" /> Tambah Peserta
          </Button>
          <Button onClick={() => setShowExport(true)} variant="outline" className="h-10 px-4 rounded-xl text-xs font-semibold border-slate-200 shadow-2xs">
            <Download className="w-4 h-4 mr-1.5" /> Ekspor Excel
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {sesis.length > 1 && <SesiSelect sesis={sesis} value={sesiId} onChange={onSesiChange} />}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            className="border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:border-[#c20000] shadow-2xs"
          >
            <option value="all">Semua status</option>
            <option value="hadir">Sudah hadir</option>
            <option value="belum">Belum hadir</option>
          </select>
          <div className="relative flex-1 lg:flex-none lg:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, kode, asal..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] shadow-2xs transition-all"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/50 text-[11px] text-slate-500 font-medium">
          Status kehadiran ditampilkan untuk <strong className="text-slate-700">{activeSesi?.name ?? 'sesi utama'}</strong>. Ubah status lewat menu di kolom Tandai.
        </div>
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 text-xs font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4 pl-6">Peserta</th>
                <th className="py-3.5 px-4">Kontak</th>
                <th className="py-3.5 px-4">Asal</th>
                <th className="py-3.5 px-4">Kehadiran</th>
                <th className="py-3.5 px-4">Tandai</th>
                <th className="py-3.5 px-4 pr-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#c20000] mb-2" />
                    <span className="text-sm font-medium text-slate-500">Memuat peserta...</span>
                  </td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center mb-3 text-amber-500">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700">{loadError}</p>
                      <Button onClick={reload} variant="outline" className="mt-3 h-9 px-4 rounded-xl text-xs font-semibold border-slate-200">
                        <RefreshCw className="w-4 h-4 mr-1.5" /> Coba lagi
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center justify-center text-slate-400">
                      <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-3 text-slate-300">
                        <Users className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700">{search || status !== 'all' ? 'Tidak ada peserta yang cocok' : 'Belum ada peserta'}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        {presensi.mode === 'self'
                          ? 'Peserta otomatis tercatat saat mengisi form presensi, atau impor daftar peserta lebih dulu.'
                          : 'Impor dari Excel/Formulir atau tambah peserta satu per satu.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 pl-6">
                    <div className="font-bold text-[#0f172a]">{p.nama}</div>
                    {p.kode && <div className="text-[11px] font-mono text-slate-400 mt-0.5">Kode {p.kode}</div>}
                  </td>
                  <td className="p-4 text-xs text-slate-600">
                    {p.email && <div className="break-all">{p.email}</div>}
                    {p.phone && <div>{p.phone}</div>}
                    {!p.email && !p.phone && <span className="text-slate-300">—</span>}
                  </td>
                  <td className="p-4 text-xs text-slate-600">{p.asal || <span className="text-slate-300">—</span>}</td>
                  <td className="p-4">
                    {p.kehadiran ? (
                      <div>
                        <StatusBadge status={p.kehadiran.status} />
                        <div className="text-[10px] text-slate-400 mt-1">
                          {METHOD_LABEL[p.kehadiran.method]} • {formatDateTimeShort(p.kehadiran.checked_at)}
                        </div>
                      </div>
                    ) : (
                      <StatusBadge status="belum" />
                    )}
                  </td>
                  <td className="p-4">
                    {markingId === p.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#c20000]" />
                    ) : (
                      <select
                        value=""
                        onChange={(e) => e.target.value && handleMark(p, e.target.value as PresensiKehadiranStatus)}
                        className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white text-slate-700 focus:outline-none focus:border-[#c20000] cursor-pointer"
                        title="Tandai kehadiran manual"
                      >
                        <option value="">Tandai...</option>
                        {KEHADIRAN_STATUSES.map((s) => (
                          <option key={s} value={s} disabled={p.kehadiran?.status === s}>{STATUS_LABEL[s]}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="p-4 pr-6">
                    <div className="flex items-center justify-end">
                      <button onClick={() => handleDelete(p)} title="Hapus peserta" className="h-9 w-9 inline-flex items-center justify-center text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-xl transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loadError && (
          <PaginationControls currentPage={page} totalPages={lastPage} totalItems={total} pageSize={PER_PAGE} unit="peserta" onPageChange={setPage} />
        )}
      </div>

      {showImport && (
        <PresensiImportModal
          isOpen
          presensiId={presensi.id}
          onClose={() => setShowImport(false)}
          onImported={() => { setShowImport(false); refresh(); }}
        />
      )}
      {showExport && <PresensiExportModal presensi={presensi} sesis={sesis} defaultSesiId={sesiId} onClose={() => setShowExport(false)} />}
      {showAdd && (
        <AddPesertaModal
          presensi={presensi}
          onClose={() => setShowAdd(false)}
          onAdded={() => { setShowAdd(false); refresh(); }}
        />
      )}
    </div>
  );
}

function AddPesertaModal({ presensi, onClose, onAdded }: { presensi: Presensi; onClose: () => void; onAdded: () => void }) {
  const [form, setForm] = useState({ nama: '', email: '', phone: '', asal: '', kode: '' });
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!form.nama.trim()) {
      toast.error('Nama peserta wajib diisi');
      return;
    }
    setIsSaving(true);
    try {
      await api.post(`/presensi/${presensi.id}/peserta`, {
        nama: form.nama.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        asal: form.asal.trim() || null,
        kode: form.kode.trim() || null,
      });
      toast.success('Peserta ditambahkan');
      onAdded();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menambah peserta'));
    } finally {
      setIsSaving(false);
    }
  };

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <PresensiModal
      title="Tambah Peserta"
      subtitle={presensi.allow_manual_add ? 'Tambahkan satu peserta ke daftar kegiatan ini' : 'Penambahan manual sedang dinonaktifkan di Pengaturan'}
      icon={<UserPlus className="w-5 h-5" />}
      onClose={onClose}
      onSubmit={handleSave}
      maxWidth="max-w-lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} className="rounded-xl h-10 px-4 text-xs font-semibold border-slate-200">Batal</Button>
          <Button type="submit" disabled={isSaving} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl h-10 px-5 text-xs font-bold shadow-xs">
            {isSaving && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Simpan Peserta
          </Button>
        </>
      }
    >
      {!presensi.allow_manual_add && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 text-xs">
          Opsi &quot;Izinkan tambah peserta manual&quot; nonaktif. Hanya super admin yang tetap bisa menambah. Aktifkan di tab Pengaturan bila perlu.
        </div>
      )}
      <div>
        <label className={labelClass}>Nama Lengkap <span className="text-red-500">*</span></label>
        <input className={inputClass} value={form.nama} onChange={(e) => set('nama', e.target.value)} maxLength={255} autoFocus required />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Email</label>
          <input type="email" className={inputClass} value={form.email} onChange={(e) => set('email', e.target.value)} maxLength={255} />
        </div>
        <div>
          <label className={labelClass}>No. HP / WhatsApp</label>
          <input type="tel" className={inputClass} value={form.phone} onChange={(e) => set('phone', e.target.value)} maxLength={30} />
        </div>
        <div>
          <label className={labelClass}>Asal / Komisariat</label>
          <input className={inputClass} value={form.asal} onChange={(e) => set('asal', e.target.value)} maxLength={255} />
        </div>
        <div>
          <label className={labelClass}>Kode Peserta</label>
          <input className={inputClass} value={form.kode} onChange={(e) => set('kode', e.target.value)} maxLength={50} placeholder="Opsional" />
        </div>
      </div>
      <p className="text-[11px] text-slate-500">Email dipakai untuk mengirim QR pribadi peserta (mode scan) dan mencegah data ganda.</p>
    </PresensiModal>
  );
}
