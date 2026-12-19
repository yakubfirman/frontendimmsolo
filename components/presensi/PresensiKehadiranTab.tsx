'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { ClipboardCheck, Loader2, RefreshCw, Search, Trash2 } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/providers/ConfirmProvider';
import type { Presensi, PresensiKehadiran, PresensiKehadiranStatus, PresensiSesi } from '@/types';
import {
  KEHADIRAN_STATUSES, METHOD_LABEL, STATUS_BADGE, STATUS_LABEL, SesiSelect, apiErrorMessage, checkedByName, formatDateTimeShort,
} from '@/components/presensi/presensiShared';

interface Props {
  presensi: Presensi;
  sesis: PresensiSesi[];
  onChanged: () => void;
}

export function PresensiKehadiranTab({ presensi, sesis, onChanged }: Props) {
  const { confirm } = useConfirm();
  const [sesiId, setSesiId] = useState<number | null>(null);
  const [items, setItems] = useState<PresensiKehadiran[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/presensi/${presensi.id}/kehadiran`, { params: { sesi_id: sesiId ?? undefined } });
      setItems(res.data.data.items || []);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal memuat kehadiran'));
    } finally {
      setIsLoading(false);
    }
  }, [presensi.id, sesiId]);

  useEffect(() => { void fetchItems(); }, [fetchItems]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((k) => [k.peserta?.nama, k.peserta?.kode, k.peserta?.asal].some((v) => v?.toLowerCase().includes(needle)));
  }, [items, search]);

  const updateStatus = async (k: PresensiKehadiran, status: PresensiKehadiranStatus) => {
    setBusyId(k.id);
    try {
      await api.put(`/presensi-kehadiran/${k.id}`, { status, note: k.note });
      toast.success(`${k.peserta?.nama ?? 'Peserta'}: ${STATUS_LABEL[status]}`);
      await fetchItems();
      onChanged();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal memperbarui status'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (k: PresensiKehadiran) => {
    if (!(await confirm({ message: `Hapus catatan kehadiran ${k.peserta?.nama ?? 'peserta ini'}${k.sesi ? ` di ${k.sesi.name}` : ''}? Peserta akan kembali berstatus belum hadir.`, tone: 'danger' }))) return;
    setBusyId(k.id);
    try {
      await api.delete(`/presensi-kehadiran/${k.id}`);
      toast.success('Catatan kehadiran dihapus');
      await fetchItems();
      onChanged();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menghapus kehadiran'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          <strong className="text-slate-800">{filtered.length}</strong> catatan kehadiran{sesiId ? '' : ' dari semua sesi'}, terbaru di atas.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {sesis.length > 1 && <SesiSelect sesis={sesis} value={sesiId} onChange={setSesiId} allowAll />}
          <div className="relative w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / kode..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] shadow-2xs"
            />
          </div>
          <Button onClick={fetchItems} disabled={isLoading} variant="outline" className="h-10 px-3 rounded-xl border-slate-200 shadow-2xs" title="Muat ulang">
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 text-xs font-bold uppercase tracking-wider">
                <th className="py-3.5 px-4 pl-6">Peserta</th>
                {sesis.length > 1 && <th className="py-3.5 px-4">Sesi</th>}
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Metode</th>
                <th className="py-3.5 px-4">Waktu</th>
                <th className="py-3.5 px-4">Dicatat Oleh</th>
                <th className="py-3.5 px-4 pr-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading ? (
                <tr><td colSpan={7} className="py-16 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-[#c20000]" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <div className="flex flex-col items-center text-slate-400">
                      <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-3 text-slate-300">
                        <ClipboardCheck className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700">Belum ada kehadiran tercatat</p>
                    </div>
                  </td>
                </tr>
              ) : filtered.map((k) => (
                <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 pl-6">
                    <div className="font-bold text-[#0f172a]">{k.peserta?.nama ?? '—'}</div>
                    <div className="text-[11px] text-slate-400">{[k.peserta?.kode && `Kode ${k.peserta.kode}`, k.peserta?.asal].filter(Boolean).join(' • ')}</div>
                    {k.note && <div className="text-[11px] text-slate-500 italic mt-0.5">“{k.note}”</div>}
                  </td>
                  {sesis.length > 1 && <td className="p-4 text-xs text-slate-600">{k.sesi?.name ?? '—'}</td>}
                  <td className="p-4">
                    {busyId === k.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#c20000]" />
                    ) : (
                      <select
                        value={k.status}
                        onChange={(e) => updateStatus(k, e.target.value as PresensiKehadiranStatus)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer focus:outline-none ${STATUS_BADGE[k.status]}`}
                        title="Ubah status"
                      >
                        {KEHADIRAN_STATUSES.map((s) => (<option key={s} value={s}>{STATUS_LABEL[s]}</option>))}
                      </select>
                    )}
                  </td>
                  <td className="p-4 text-xs text-slate-600">{METHOD_LABEL[k.method] ?? k.method}</td>
                  <td className="p-4 text-xs text-slate-600 whitespace-nowrap">{formatDateTimeShort(k.checked_at)}</td>
                  <td className="p-4 text-xs text-slate-600">{checkedByName(k)}</td>
                  <td className="p-4 pr-6">
                    <div className="flex justify-end">
                      <button onClick={() => remove(k)} disabled={busyId === k.id} title="Hapus catatan" className="h-9 w-9 inline-flex items-center justify-center text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 rounded-xl transition-colors disabled:opacity-40">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
