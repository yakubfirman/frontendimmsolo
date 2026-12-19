'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowRight, History, Loader2, RefreshCw } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import type { Presensi, PresensiKehadiranLog, PresensiSesi } from '@/types';
import { METHOD_LABEL, SesiSelect, StatusBadge, apiErrorMessage, formatDateTimeShort } from '@/components/presensi/presensiShared';

const ACTION_LABEL: Record<PresensiKehadiranLog['action'], { text: string; cls: string }> = {
  created: { text: 'Dicatat', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  updated: { text: 'Diubah', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  deleted: { text: 'Dihapus', cls: 'bg-red-50 text-red-700 border-red-200' },
};

function actorName(log: PresensiKehadiranLog): string {
  if (log.changed_by_name) return log.changed_by_name;
  if (log.method === 'self') return 'Peserta (form)';
  if (log.method === 'scan') return 'Kamera publik';
  return 'Sistem';
}

export function PresensiRiwayatTab({ presensi, sesis }: { presensi: Presensi; sesis: PresensiSesi[] }) {
  const [sesiId, setSesiId] = useState<number | null>(null);
  const [items, setItems] = useState<PresensiKehadiranLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/presensi/${presensi.id}/kehadiran-logs`, { params: { sesi_id: sesiId ?? undefined, per_page: 300 } });
      setItems(res.data.data.items || []);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal memuat riwayat'));
    } finally {
      setIsLoading(false);
    }
  }, [presensi.id, sesiId]);

  useEffect(() => { void fetchLogs(); }, [fetchLogs]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 max-w-xl">
          Jejak setiap perubahan kehadiran: siapa yang mencatat atau mengubah, kapan, dan dari status apa ke status apa. Menampilkan maksimal 300 kejadian terbaru.
        </p>
        <div className="flex items-center gap-2">
          {sesis.length > 1 && <SesiSelect sesis={sesis} value={sesiId} onChange={setSesiId} allowAll />}
          <Button onClick={fetchLogs} disabled={isLoading} variant="outline" className="h-10 px-3 rounded-xl border-slate-200 shadow-2xs" title="Muat ulang">
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-[#c20000]" /></div>
        ) : items.length === 0 ? (
          <div className="py-16 flex flex-col items-center text-slate-400">
            <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mb-3 text-slate-300">
              <History className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">Belum ada riwayat</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((log) => (
              <li key={log.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 hover:bg-slate-50/60">
                <div className="w-36 shrink-0 text-[11px] text-slate-500 font-medium">{formatDateTimeShort(log.created_at)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${ACTION_LABEL[log.action].cls}`}>{ACTION_LABEL[log.action].text}</span>
                    <span className="text-sm font-bold text-slate-900">{log.peserta?.nama ?? 'Peserta terhapus'}</span>
                    {log.sesi && sesis.length > 1 && <span className="text-[11px] text-slate-500">• {log.sesi.name}</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    {log.status_before && <StatusBadge status={log.status_before} />}
                    {log.status_before && (log.status_after || log.action === 'deleted') && <ArrowRight className="w-3 h-3" />}
                    {log.status_after ? <StatusBadge status={log.status_after} /> : log.action === 'deleted' ? <span className="font-semibold text-red-600">dihapus</span> : null}
                    {log.method && <span className="ml-1">lewat {METHOD_LABEL[log.method] ?? log.method}</span>}
                    {log.note && <span className="italic">“{log.note}”</span>}
                  </div>
                </div>
                <div className="text-[11px] text-slate-600 sm:text-right shrink-0">
                  oleh <strong className="text-slate-800">{actorName(log)}</strong>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
