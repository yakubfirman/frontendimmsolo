'use client';

import { useCallback } from 'react';
import { ScanLine } from 'lucide-react';
import api from '@/lib/api';
import { getDeviceFingerprint } from '@/lib/deviceFingerprint';
import type { Presensi, PresensiSesi } from '@/types';
import { SesiSelect } from '@/components/presensi/presensiShared';
import { QrScanner, toScanOutcome, type ScanOutcome } from '@/components/presensi/QrScanner';

interface Props {
  presensi: Presensi;
  sesis: PresensiSesi[];
  sesiId: number | null;
  onSesiChange: (id: number | null) => void;
  onChecked: () => void;
}

export function PresensiScanPanel({ presensi, sesis, sesiId, onSesiChange, onChecked }: Props) {
  const activeSesi = sesis.find((s) => s.id === sesiId) ?? null;

  const handleScan = useCallback(
    async (payload: string): Promise<ScanOutcome> => {
      try {
        const res = await api.post(`/presensi/${presensi.id}/scan`, {
          payload,
          device: getDeviceFingerprint(),
          sesi_id: sesiId ?? undefined,
        });
        const outcome = toScanOutcome(true, res.data);
        if (outcome.ok && !outcome.already) onChecked();
        return outcome;
      } catch (error) {
        const data = (error as { response?: { data?: unknown } })?.response?.data ?? null;
        return toScanOutcome(false, data);
      }
    },
    [presensi.id, sesiId, onChecked]
  );

  const closedReason = !presensi.is_open
    ? 'Presensi utama ditutup. Klik "Buka Presensi" di atas dulu.'
    : activeSesi && !activeSesi.is_open
      ? `${activeSesi.name} sedang ditutup. Buka sesinya di tab Sesi & Tautan.`
      : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
      <div className="lg:col-span-3 bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><ScanLine className="w-4 h-4 text-[#c20000]" /> Scan QR Peserta</h3>
            <p className="text-xs text-slate-500 mt-1">Arahkan kamera ke QR pribadi peserta. Kehadiran tercatat otomatis atas nama Anda.</p>
          </div>
          {sesis.length > 1 && <SesiSelect sesis={sesis} value={sesiId} onChange={onSesiChange} />}
        </div>
        <QrScanner onScan={handleScan} disabled={!!closedReason} disabledReason={closedReason} />
      </div>

      <div className="lg:col-span-2 bg-slate-50/70 border border-slate-200/80 rounded-2xl p-5 space-y-3 text-xs text-slate-600 leading-relaxed">
        <p className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">Tips</p>
        <p>
          Sesi yang dicatat: <strong className="text-slate-900">{activeSesi?.name ?? 'sesi utama'}</strong>. Ganti sesi lewat pilihan di atas sebelum
          memindai.
        </p>
        <p>QR yang sama diabaikan selama 4 detik, jadi aman bila QR tertahan di depan kamera.</p>
        <p>
          Butuh beberapa petugas sekaligus tanpa login? Pakai <strong>tautan kamera petugas</strong> per sesi di tab Sesi &amp; Tautan.
        </p>
        <p>Kamera hanya bisa dibuka lewat HTTPS (atau localhost saat pengembangan).</p>
      </div>
    </div>
  );
}
