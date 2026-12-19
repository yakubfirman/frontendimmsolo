'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, ScanLine, ShieldAlert } from 'lucide-react';
import { getApiBase } from '@/lib/settings';
import { getDeviceFingerprint } from '@/lib/deviceFingerprint';
import { QrScanner, toScanOutcome, type ScanOutcome } from '@/components/presensi/QrScanner';

interface CameraInfo {
  presensi_title: string;
  sesi_name: string;
  is_receiving: boolean;
}

export function KameraPresensiClient({ scanToken }: { scanToken: string }) {
  const base = getApiBase();
  const [info, setInfo] = useState<CameraInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadInfo = useCallback(async () => {
    try {
      const res = await fetch(`${base}/presensi-camera/${encodeURIComponent(scanToken)}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const json = await res.json().catch(() => null);
      if (res.status === 404) throw new Error('Tautan kamera tidak ditemukan atau sesi sudah dihapus. Minta tautan baru ke admin presensi.');
      if (!res.ok || !json?.success) throw new Error(json?.message || 'Kamera presensi tidak dapat dibuka.');
      setInfo(json.data);
      setLoadError('');
    } catch (e) {
      setLoadError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [base, scanToken]);

  useEffect(() => { void loadInfo(); }, [loadInfo]);

  const handleScan = useCallback(
    async (payload: string): Promise<ScanOutcome> => {
      try {
        const res = await fetch(`${base}/presensi-camera/${encodeURIComponent(scanToken)}/scan`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ payload, device: getDeviceFingerprint() }),
        });
        if (res.status === 429) {
          return { ok: false, nama: 'Terlalu cepat', message: 'Terlalu banyak scan dalam semenit. Tunggu sebentar.' };
        }
        const json = await res.json().catch(() => null);
        // Bila sesi ditutup admin di tengah jalan, perbarui status halaman.
        if (res.status === 422) void loadInfo();
        return toScanOutcome(res.ok, json);
      } catch {
        return { ok: false, nama: 'Koneksi bermasalah', message: 'Periksa internet perangkat ini lalu scan ulang.' };
      }
    },
    [base, scanToken, loadInfo]
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-[#c20000]" />
      </div>
    );
  }

  if (loadError || !info) {
    return (
      <div className="max-w-md mx-auto">
        <div className="bg-white rounded-2xl border-t-8 border-t-slate-400 border-x border-b border-slate-200/90 p-8 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4 text-slate-400">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-bold text-[#0f172a] mb-2">Kamera Tidak Tersedia</h1>
          <p className="text-sm text-slate-600 leading-relaxed">{loadError}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="bg-white rounded-2xl border-t-8 border-t-[#c20000] border-x border-b border-slate-200 p-5 sm:p-6 shadow-sm">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-red-50 text-[#c20000] border border-red-200/60 uppercase tracking-wider">
          <ScanLine className="w-3.5 h-3.5" /> Kamera Petugas
        </span>
        <h1 className="text-xl font-bold text-[#0f172a] tracking-tight mt-3" style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>
          {info.presensi_title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-full px-2.5 py-0.5">{info.sesi_name}</span>
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${info.is_receiving ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
            {info.is_receiving ? 'Dibuka' : 'Ditutup'}
          </span>
          <button onClick={() => void loadInfo()} className="ml-auto text-slate-400 hover:text-[#c20000] p-1" title="Muat ulang status sesi">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
          Pindai QR pribadi peserta. Kehadiran otomatis tercatat ke sesi ini. Jangan bagikan tautan halaman ini ke peserta.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <QrScanner
          onScan={handleScan}
          disabled={!info.is_receiving}
          disabledReason="Sesi sedang ditutup. Minta admin membuka sesi ini dulu."
        />
      </div>
    </div>
  );
}
