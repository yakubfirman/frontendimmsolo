'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import type { Presensi, PresensiExportRow, PresensiKehadiranStatus, PresensiSesi } from '@/types';
import {
  DEFAULT_FORM_FIELDS, METHOD_LABEL, PresensiModal, STATUS_LABEL, SesiSelect, apiErrorMessage, labelClass, safeFilename,
} from '@/components/presensi/presensiShared';

type ExportStatus = PresensiKehadiranStatus | 'belum';
const ALL_STATUSES: ExportStatus[] = ['hadir', 'telat', 'izin', 'tidak_hadir', 'belum'];
const BASE_KEYS = ['nama', 'email', 'phone', 'asal'];

interface Props {
  presensi: Presensi;
  sesis: PresensiSesi[];
  defaultSesiId: number | null;
  onClose: () => void;
}

function formValue(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.join(', ');
  return String(v);
}

export function PresensiExportModal({ presensi, sesis, defaultSesiId, onClose }: Props) {
  const [sesiId, setSesiId] = useState<number | null>(sesis.length > 1 ? null : defaultSesiId);
  const [statuses, setStatuses] = useState<ExportStatus[]>([]);
  const [isExporting, setIsExporting] = useState(false);

  const toggle = (s: ExportStatus) => setStatuses((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const XLSX = await import('xlsx');
      const extraFields = (presensi.form_fields?.length ? presensi.form_fields : DEFAULT_FORM_FIELDS).filter((f) => !BASE_KEYS.includes(f.key));
      const header = ['No', 'Kode', 'Nama', 'Email', 'No. HP', 'Asal', ...extraFields.map((f) => f.label), 'Sesi', 'Status', 'Metode', 'Waktu Hadir', 'Dicatat Oleh', 'Catatan'];

      // Satu sheet per sesi agar status tiap sesi tidak tercampur.
      const targets = sesiId === null && sesis.length > 0 ? sesis : sesis.filter((s) => s.id === sesiId);
      const wb = XLSX.utils.book_new();
      let truncated = false;
      let totalRows = 0;

      for (const sesi of targets.length ? targets : [null]) {
        const res = await api.get(`/presensi/${presensi.id}/export`, {
          params: { sesi_id: sesi?.id ?? undefined, status: statuses.length ? statuses : undefined },
        });
        const data = res.data.data;
        truncated = truncated || !!data.is_truncated;
        const rows: PresensiExportRow[] = data.rows || [];
        totalRows += rows.length;
        const aoa = [
          header,
          ...rows.map((r, i) => [
            i + 1,
            r.kode || '',
            r.nama,
            r.email || '',
            r.phone || '',
            r.asal || '',
            ...extraFields.map((f) => formValue(r.form_data?.[f.key])),
            r.sesi || sesi?.name || '',
            STATUS_LABEL[r.status] ?? r.status,
            r.method ? METHOD_LABEL[r.method] : '',
            r.checked_at ? new Date(r.checked_at).toLocaleString('id-ID') : '',
            r.checked_by || '',
            r.note || '',
          ]),
        ];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = header.map((h) => ({ wch: Math.min(Math.max(h.length + 4, 10), 32) }));
        // Nama sheet maks 31 karakter dan tanpa karakter khusus.
        const sheetName = (sesi?.name || 'Presensi').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet';
        const unique = wb.SheetNames.includes(sheetName) ? `${sheetName.slice(0, 27)} (${wb.SheetNames.length + 1})` : sheetName;
        XLSX.utils.book_append_sheet(wb, ws, unique);
      }

      const suffix = sesiId ? `-${safeFilename(sesis.find((s) => s.id === sesiId)?.name || 'sesi')}` : '';
      XLSX.writeFile(wb, `presensi-${safeFilename(presensi.slug || presensi.title)}${suffix}.xlsx`);
      if (truncated) {
        toast('Data lebih dari 5.000 peserta; hanya 5.000 pertama yang diekspor.', { icon: '⚠️' });
      } else {
        toast.success(`Excel diunduh (${totalRows} baris)`);
      }
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal mengekspor Excel'));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <PresensiModal
      title="Ekspor Data Presensi"
      subtitle="Unduh daftar peserta beserta status kehadiran ke Excel"
      icon={<FileSpreadsheet className="w-5 h-5" />}
      onClose={onClose}
      onSubmit={handleExport}
      maxWidth="max-w-lg"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} className="rounded-xl h-10 px-4 text-xs font-semibold border-slate-200">Batal</Button>
          <Button type="submit" disabled={isExporting} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl h-10 px-5 text-xs font-bold shadow-xs">
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <FileSpreadsheet className="w-4 h-4 mr-2" />} Unduh Excel
          </Button>
        </>
      }
    >
      {sesis.length > 1 && (
        <div>
          <label className={labelClass}>Sesi</label>
          <SesiSelect sesis={sesis} value={sesiId} onChange={setSesiId} allowAll className="w-full" />
          <p className="text-[11px] text-slate-500 mt-1.5">
            {sesiId === null ? 'Setiap sesi menjadi satu sheet terpisah di file Excel.' : 'Hanya sesi ini yang diekspor.'}
          </p>
        </div>
      )}
      <div>
        <label className={labelClass}>Filter Status <span className="text-slate-400 font-normal normal-case">(kosongkan = semua)</span></label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ALL_STATUSES.map((s) => (
            <label key={s} className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${statuses.includes(s) ? 'bg-red-50/70 border-[#c20000] text-[#c20000]' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'}`}>
              <input type="checkbox" checked={statuses.includes(s)} onChange={() => toggle(s)} className="w-4 h-4 accent-[#c20000]" />
              {STATUS_LABEL[s]}
            </label>
          ))}
        </div>
      </div>
    </PresensiModal>
  );
}
