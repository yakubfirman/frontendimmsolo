'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, Loader2, Mail, Printer, QrCode, RefreshCw, Search, Send } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import type { Presensi, PresensiPeserta } from '@/types';
import {
  PresensiModal, apiErrorMessage, downloadDataUrl, fetchAllPeserta, labelClass, pesertaQrPayload, qrCanvasId, readQrPng, safeFilename,
} from '@/components/presensi/presensiShared';

const EMAIL_BATCH = 10;

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

export function PresensiQrPesertaTab({ presensi }: { presensi: Presensi }) {
  const [peserta, setPeserta] = useState<PresensiPeserta[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showEmail, setShowEmail] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      setPeserta(await fetchAllPeserta(presensi.id));
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal memuat peserta'));
    } finally {
      setIsLoading(false);
    }
  }, [presensi.id]);

  useEffect(() => { void load(); }, [load]);

  const needle = search.trim().toLowerCase();
  const matches = useCallback(
    (p: PresensiPeserta) => !needle || [p.nama, p.kode, p.email, p.asal].some((v) => v?.toLowerCase().includes(needle)),
    [needle]
  );
  const visibleCount = useMemo(() => peserta.filter(matches).length, [peserta, matches]);

  const downloadOne = (p: PresensiPeserta) => {
    const png = readQrPng(p.id);
    if (png) downloadDataUrl(png, `qr-${safeFilename(p.nama)}${p.kode ? `-${safeFilename(p.kode)}` : ''}.png`);
  };

  const printCards = () => {
    const list = peserta.filter(matches);
    if (list.length === 0) return;
    const w = window.open('', '_blank');
    if (!w) {
      toast.error('Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini.');
      return;
    }
    const cards = list
      .map((p) => {
        const png = readQrPng(p.id) || '';
        return `<div class="card"><img src="${png}" alt=""><div class="nama">${escapeHtml(p.nama)}</div>${p.kode ? `<div class="kode">Kode ${escapeHtml(p.kode)}</div>` : ''}${p.asal ? `<div class="asal">${escapeHtml(p.asal)}</div>` : ''}</div>`;
      })
      .join('');
    w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Kartu QR — ${escapeHtml(presensi.title)}</title>
<style>
  *{box-sizing:border-box} body{font-family:Arial,sans-serif;margin:16px;color:#0f172a}
  h1{font-size:16px;margin:0 0 12px} .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
  .card{border:1px solid #cbd5e1;border-radius:10px;padding:10px;text-align:center;break-inside:avoid;page-break-inside:avoid}
  .card img{width:100%;max-width:150px;height:auto} .nama{font-weight:700;font-size:12px;margin-top:6px}
  .kode{font-size:10px;color:#475569;margin-top:2px} .asal{font-size:10px;color:#64748b;margin-top:2px}
  @media print{body{margin:8mm} h1{display:none}}
</style></head><body><h1>${escapeHtml(presensi.title)} — ${list.length} kartu QR peserta</h1><div class="grid">${cards}</div>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`);
    w.document.close();
  };

  const withEmail = peserta.filter((p) => p.email);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs p-5">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><QrCode className="w-4 h-4 text-[#c20000]" /> QR Pribadi Peserta</h3>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Setiap peserta punya QR unik. Bagikan lewat email atau cetak kartunya, lalu petugas memindainya di tab <strong>Scan</strong> atau lewat
          tautan kamera petugas di tab <strong>Sesi &amp; Tautan</strong>. QR berlaku untuk semua sesi kegiatan ini.
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <Button onClick={() => setShowEmail(true)} disabled={isLoading || withEmail.length === 0} className="h-10 px-4 bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl text-xs font-bold shadow-xs">
            <Mail className="w-4 h-4 mr-1.5" /> Kirim QR via Email ({withEmail.length})
          </Button>
          <Button onClick={printCards} disabled={isLoading || visibleCount === 0} variant="outline" className="h-10 px-4 rounded-xl text-xs font-semibold border-slate-200 shadow-2xs">
            <Printer className="w-4 h-4 mr-1.5" /> Cetak Kartu ({visibleCount})
          </Button>
          <Button onClick={load} disabled={isLoading} variant="outline" className="h-10 px-3 rounded-xl text-xs font-semibold border-slate-200 shadow-2xs" title="Muat ulang">
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
          <div className="relative ml-auto w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari peserta..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#c20000] focus:ring-1 focus:ring-[#c20000] shadow-2xs"
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-[#c20000]" /></div>
      ) : peserta.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs py-16 text-center">
          <p className="text-sm font-semibold text-slate-700">Belum ada peserta</p>
          <p className="text-xs text-slate-400 mt-1">Impor atau tambah peserta di tab Peserta, lalu QR-nya muncul di sini.</p>
        </div>
      ) : (
        <>
          {visibleCount === 0 && <p className="text-xs text-slate-400 text-center py-6">Tidak ada peserta yang cocok dengan pencarian.</p>}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
            {/* Kartu yang tidak cocok hanya disembunyikan, karena kanvas QR-nya tetap dibutuhkan untuk email & cetak. */}
            {peserta.map((p) => (
              <div key={p.id} className={`${matches(p) ? '' : 'hidden'} bg-white border border-slate-200/80 rounded-2xl p-3 text-center shadow-2xs hover:shadow-xs transition-shadow`}>
                <QRCodeCanvas
                  id={qrCanvasId(p.id)}
                  value={pesertaQrPayload(presensi.id, p.token)}
                  size={360}
                  level="M"
                  marginSize={2}
                  style={{ width: '100%', maxWidth: 132, height: 'auto' }}
                  className="mx-auto"
                />
                <p className="mt-2 text-xs font-bold text-slate-800 line-clamp-2 min-h-[2rem]">{p.nama}</p>
                <p className="text-[10px] text-slate-400 truncate">{p.kode ? `Kode ${p.kode}` : p.email || '—'}</p>
                <button onClick={() => downloadOne(p)} className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#c20000] hover:text-[#a30000]">
                  <Download className="w-3 h-3" /> PNG
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {showEmail && <SendQrEmailModal presensi={presensi} peserta={withEmail} totalPeserta={peserta.length} onClose={() => setShowEmail(false)} />}
    </div>
  );
}

function SendQrEmailModal({ presensi, peserta, totalPeserta, onClose }: { presensi: Presensi; peserta: PresensiPeserta[]; totalPeserta: number; onClose: () => void }) {
  const [pesan, setPesan] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [progress, setProgress] = useState({ done: 0, sent: 0, failed: [] as string[] });
  const [finished, setFinished] = useState(false);

  const handleSend = async () => {
    setIsSending(true);
    setFinished(false);
    let sent = 0;
    const failed: string[] = [];
    try {
      for (let i = 0; i < peserta.length; i += EMAIL_BATCH) {
        const batch = peserta.slice(i, i + EMAIL_BATCH);
        const items = batch
          .map((p) => ({ peserta_id: p.id, nama: p.nama, email: p.email, kode: p.kode, png: readQrPng(p.id), pesan: pesan.trim() || null }))
          .filter((it) => it.png);
        try {
          const res = await api.post(`/presensi/${presensi.id}/peserta/send-qr`, { items });
          sent += res.data.data?.sent ?? 0;
          failed.push(...(res.data.data?.failed_emails ?? []));
        } catch (error) {
          failed.push(...batch.map((p) => p.email || p.nama));
          toast.error(apiErrorMessage(error, 'Sebagian email gagal dikirim'));
        }
        setProgress({ done: Math.min(i + EMAIL_BATCH, peserta.length), sent, failed: [...failed] });
      }
      setFinished(true);
      if (sent > 0) toast.success(`${sent} email QR terkirim`);
    } finally {
      setIsSending(false);
    }
  };

  const percent = peserta.length ? Math.round((progress.done / peserta.length) * 100) : 0;

  return (
    <PresensiModal
      title="Kirim QR via Email"
      subtitle={`${peserta.length} peserta punya email${totalPeserta > peserta.length ? `, ${totalPeserta - peserta.length} tanpa email dilewati` : ''}`}
      icon={<Mail className="w-5 h-5" />}
      onClose={isSending ? () => {} : onClose}
      onSubmit={handleSend}
      maxWidth="max-w-lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSending} className="rounded-xl h-10 px-4 text-xs font-semibold border-slate-200">
            {finished ? 'Selesai' : 'Batal'}
          </Button>
          {!finished && (
            <Button type="submit" disabled={isSending || peserta.length === 0} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl h-10 px-5 text-xs font-bold shadow-xs">
              {isSending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />} Kirim {peserta.length} Email
            </Button>
          )}
        </>
      }
    >
      <div>
        <label className={labelClass}>Pesan Tambahan <span className="text-slate-400 font-normal normal-case">(opsional)</span></label>
        <textarea
          value={pesan}
          onChange={(e) => setPesan(e.target.value)}
          maxLength={500}
          rows={3}
          disabled={isSending}
          placeholder="Contoh: Tunjukkan QR ini ke petugas di meja registrasi. Datang 15 menit sebelum acara."
          className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-[#c20000] focus:ring-2 focus:ring-[#c20000]/20 resize-none"
        />
        <p className="text-[11px] text-slate-400 text-right mt-1">{pesan.length}/500</p>
      </div>

      {(isSending || finished) && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>{finished ? 'Pengiriman selesai' : 'Mengirim...'}</span>
            <span>{progress.done}/{peserta.length}</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-[#c20000] transition-all duration-300" style={{ width: `${percent}%` }} />
          </div>
          <p className="text-xs text-slate-600">
            <strong className="text-emerald-600">{progress.sent} terkirim</strong>
            {progress.failed.length > 0 && <>, <strong className="text-red-600">{progress.failed.length} gagal</strong></>}
          </p>
          {finished && progress.failed.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 max-h-28 overflow-y-auto">
              <p className="text-[11px] font-bold text-red-700 mb-1">Gagal dikirim:</p>
              <p className="text-[11px] text-red-700 break-all">{progress.failed.join(', ')}</p>
            </div>
          )}
        </div>
      )}

      {!isSending && !finished && (
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Email dikirim bertahap ({EMAIL_BATCH} per kiriman). Jangan tutup halaman sampai selesai. Mengirim ulang akan mengirim email yang sama lagi.
        </p>
      )}
    </PresensiModal>
  );
}
