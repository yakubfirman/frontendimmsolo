'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { STATUS_LABEL } from '@/components/presensi/presensiShared';

export interface ScanOutcome {
  ok: boolean;
  already?: boolean;
  nama: string;
  kode?: string | null;
  status?: string;
  message?: string;
}

export interface ScanLogItem extends ScanOutcome {
  at: number;
}

interface Props {
  /** Kirim isi QR ke backend dan kembalikan hasilnya (jangan melempar galat). */
  onScan: (payload: string) => Promise<ScanOutcome>;
  disabled?: boolean;
  disabledReason?: string;
}

let scannerSeq = 0;
/** Ukuran minimum qrbox yang diterima html5-qrcode. */
const MIN_QRBOX = 50;

/**
 * Pemindai QR berbasis kamera belakang. Satu QR yang sama diabaikan selama
 * 4 detik dan hanya satu permintaan berjalan dalam satu waktu, agar satu
 * peserta tidak tercatat berulang saat QR masih di depan kamera.
 */
export function QrScanner({ onScan, disabled, disabledReason }: Props) {
  const [elementId] = useState(() => `presensi-qr-reader-${++scannerSeq}`);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const busyRef = useRef(false);
  const lastRef = useRef<{ payload: string; at: number }>({ payload: '', at: 0 });
  const [isScanning, setIsScanning] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [log, setLog] = useState<ScanLogItem[]>([]);

  const handleDecoded = useCallback(
    async (payload: string) => {
      const now = Date.now();
      if (busyRef.current) return;
      if (lastRef.current.payload === payload && now - lastRef.current.at < 4000) return;
      lastRef.current = { payload, at: now };
      busyRef.current = true;
      try {
        const outcome = await onScan(payload);
        setLog((prev) => [{ ...outcome, at: Date.now() }, ...prev].slice(0, 30));
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(outcome.ok && !outcome.already ? 120 : [60, 60, 60]);
        }
      } finally {
        busyRef.current = false;
      }
    },
    [onScan]
  );

  const stop = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setIsScanning(false);
    if (!scanner) return;
    try {
      await scanner.stop();
      scanner.clear();
    } catch {
      /* kamera sudah berhenti */
    }
  }, []);

  const start = useCallback(async () => {
    if (scannerRef.current) return;
    setCameraError('');
    setIsStarting(true);
    try {
      const scanner = new Html5Qrcode(elementId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          // html5-qrcode melempar galat bila qrbox < 50px (mis. video belum
          // selesai diukur sehingga w/h masih 0), jadi beri batas bawah.
          qrbox: (w, h) => {
            const size = Math.max(MIN_QRBOX, Math.floor(Math.min(w, h) * 0.7));
            return { width: size, height: size };
          },
        },
        (text) => { void handleDecoded(text); },
        () => { /* abaikan galat baca per-frame */ }
      );
      setIsScanning(true);
    } catch (error) {
      scannerRef.current = null;
      const name = (error as { name?: string })?.name || String(error);
      setCameraError(
        /NotAllowed|Permission/i.test(name)
          ? 'Izin kamera ditolak. Izinkan akses kamera di pengaturan browser lalu muat ulang halaman. Bila dibuka dari WhatsApp/Instagram, buka tautan lewat Chrome atau Safari.'
          : /NotFound|Devices/i.test(name)
            ? 'Kamera tidak ditemukan di perangkat ini.'
            : 'Kamera tidak dapat dibuka. Pastikan halaman dibuka lewat HTTPS dan kamera tidak dipakai aplikasi lain.'
      );
    } finally {
      setIsStarting(false);
    }
  }, [elementId, handleDecoded]);

  useEffect(() => {
    if (disabled && scannerRef.current) void stop();
  }, [disabled, stop]);

  useEffect(() => () => {
    const scanner = scannerRef.current;
    if (scanner) scanner.stop().then(() => scanner.clear()).catch(() => {});
  }, []);

  const last = log[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {!isScanning ? (
          <Button
            type="button"
            onClick={start}
            disabled={isStarting || disabled}
            className="h-11 px-6 bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl text-xs font-bold shadow-xs"
          >
            {isStarting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Camera className="w-4 h-4 mr-2" />}
            Mulai Scan
          </Button>
        ) : (
          <Button type="button" onClick={stop} variant="outline" className="h-11 px-6 rounded-xl text-xs font-bold border-slate-200">
            <CameraOff className="w-4 h-4 mr-2" /> Hentikan Kamera
          </Button>
        )}
        {disabled && disabledReason && <span className="text-xs font-semibold text-amber-700">{disabledReason}</span>}
      </div>

      {cameraError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-xs font-medium">{cameraError}</div>
      )}

      <div
        className={`relative w-full max-w-md mx-auto rounded-2xl overflow-hidden bg-slate-900/5 border border-slate-200/80 ${isScanning ? '' : 'min-h-[220px]'}`}
      >
        {/* Wadah milik html5-qrcode: pustaka itu mengosongkan isinya
            (innerHTML = ""), jadi React tidak boleh menaruh anak apa pun di
            sini. Bila ada, React gagal removeChild dan halaman crash. */}
        <div id={elementId} className="w-full" />
        {!isScanning && (
          <div className="absolute inset-0 flex items-center justify-center text-center text-slate-400 p-6 pointer-events-none">
            <div>
              <Camera className="w-10 h-10 mx-auto mb-2 text-slate-300" />
              <p className="text-xs font-medium">{isStarting ? 'Membuka kamera...' : 'Kamera belum aktif'}</p>
            </div>
          </div>
        )}
      </div>

      {last && (
        <div
          className={`max-w-md mx-auto rounded-2xl border px-4 py-3 flex items-center gap-3 ${
            !last.ok ? 'bg-red-50 border-red-200' : last.already ? 'bg-blue-50 border-blue-200' : 'bg-emerald-50 border-emerald-200'
          }`}
        >
          {!last.ok ? <XCircle className="w-7 h-7 text-red-500 shrink-0" /> : last.already ? <Info className="w-7 h-7 text-blue-500 shrink-0" /> : <CheckCircle2 className="w-7 h-7 text-emerald-500 shrink-0" />}
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">{last.nama}</p>
            <p className="text-xs text-slate-600">{last.message}</p>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700">Riwayat Scan Perangkat Ini</span>
          <span className="text-[11px] font-semibold text-slate-400">{log.length} scan</span>
        </div>
        {log.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">Belum ada QR yang dipindai.</p>
        ) : (
          <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {log.map((r, i) => (
              <li key={`${r.at}-${i}`} className="flex items-center gap-3 px-4 py-2.5">
                {!r.ok ? <XCircle className="w-4.5 h-4.5 text-red-500 shrink-0" /> : r.already ? <Info className="w-4.5 h-4.5 text-blue-500 shrink-0" /> : <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{r.nama}</p>
                  {r.kode && <p className="text-[11px] text-slate-400">Kode {r.kode}</p>}
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-[11px] font-bold uppercase ${!r.ok ? 'text-red-600' : r.already ? 'text-blue-600' : 'text-emerald-600'}`}>
                    {!r.ok ? 'Gagal' : r.already ? 'Sudah' : (STATUS_LABEL[r.status as keyof typeof STATUS_LABEL] ?? r.status)}
                  </p>
                  <p className="text-[10px] text-slate-400">{new Date(r.at).toLocaleTimeString('id-ID')}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Ubah respons JSON scan backend menjadi ScanOutcome. */
export function toScanOutcome(httpOk: boolean, json: unknown): ScanOutcome {
  const j = json as { success?: boolean; message?: string; data?: { peserta?: { nama?: string; kode?: string | null }; status?: string; already?: boolean } } | null;
  if (!httpOk || !j?.success || !j.data) {
    return { ok: false, nama: 'QR tidak tercatat', message: j?.message || 'QR tidak dikenali untuk sesi ini.' };
  }
  return {
    ok: true,
    already: !!j.data.already,
    nama: j.data.peserta?.nama || 'Peserta',
    kode: j.data.peserta?.kode ?? null,
    status: j.data.status,
    message: j.message,
  };
}
