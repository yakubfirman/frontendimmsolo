'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { ClipboardList, Download, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { PresensiModal, apiErrorMessage, inputClass, labelClass } from '@/components/presensi/presensiShared';

interface Props {
  isOpen: boolean;
  presensiId: number;
  onClose: () => void;
  onImported: () => void;
}

interface FormOption {
  id: number;
  title: string;
  responses_count?: number;
}

type Source = 'excel' | 'form';

interface ParsedRow {
  nama: string;
  email?: string | null;
  phone?: string | null;
  asal?: string | null;
  kode?: string | null;
}

const TEMPLATE_SAMPLE = [
  ['nama', 'email', 'phone', 'asal', 'kode'],
  ['Budi Santoso', 'budi@example.com', '08123456789', 'Universitas Sebelas Maret', '001'],
  ['Siti Aminah', 'siti@example.com', '08987654321', 'UMS', '002'],
];

/** Nama kolom Excel yang dikenali untuk tiap isian (huruf kecil). */
const HEADER_ALIASES: Record<keyof ParsedRow, string[]> = {
  nama: ['nama', 'nama lengkap', 'name'],
  email: ['email', 'e-mail', 'alamat email'],
  phone: ['phone', 'hp', 'no hp', 'no. hp', 'nomor hp', 'whatsapp', 'wa', 'telepon'],
  asal: ['asal', 'komisariat', 'kampus', 'instansi'],
  kode: ['kode', 'kode peserta', 'id'],
};

export function PresensiImportModal({ isOpen, presensiId, onClose, onImported }: Props) {
  const [source, setSource] = useState<Source>('excel');
  const [isProcessing, setIsProcessing] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedRow[]>([]);
  const [forms, setForms] = useState<FormOption[]>([]);
  const [selectedForm, setSelectedForm] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    (async () => {
      try {
        const res = await api.get('/form-admin', { params: { per_page: 100 } });
        const payload = res.data.data;
        setForms(payload?.data || (Array.isArray(payload) ? payload : []));
      } catch {
        /* daftar formulir opsional */
      }
    })();
  }, [isOpen]);

  if (!isOpen) return null;

  const downloadTemplate = async () => {
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.aoa_to_sheet(TEMPLATE_SAMPLE);
    ws['!cols'] = [{ wch: 28 }, { wch: 28 }, { wch: 18 }, { wch: 30 }, { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Peserta');
    XLSX.writeFile(wb, 'template-import-peserta.xlsx');
  };

  const handleFile = async (f: File | null) => {
    setFile(f);
    setParsed([]);
    if (!f) return;
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      const rows: ParsedRow[] = json
        .map((r) => {
          const keys = Object.keys(r);
          const get = (field: keyof ParsedRow) => {
            const found = keys.find((k) => HEADER_ALIASES[field].includes(k.toLowerCase().trim()));
            const val = found ? r[found] : undefined;
            return val === undefined || val === null ? '' : String(val).trim();
          };
          return { nama: get('nama'), email: get('email') || null, phone: get('phone') || null, asal: get('asal') || null, kode: get('kode') || null };
        })
        .filter((r) => r.nama !== '');
      if (rows.length > 2000) {
        toast.error('Maksimal 2.000 baris sekali impor. Pecah file menjadi beberapa bagian.');
        return;
      }
      setParsed(rows);
      if (rows.length === 0) toast.error('Tidak ada baris valid. Pastikan ada kolom "nama".');
      else toast.success(`${rows.length} baris terbaca`);
    } catch {
      toast.error('Gagal membaca file Excel');
    }
  };

  const handleImport = async () => {
    if (source === 'excel' && parsed.length === 0) {
      toast.error('Belum ada data untuk diimpor');
      return;
    }
    if (source === 'form' && !selectedForm) {
      toast.error('Pilih formulir terlebih dahulu');
      return;
    }
    setIsProcessing(true);
    try {
      const body = source === 'excel' ? { source: 'excel', rows: parsed } : { source: 'form', form_id: Number(selectedForm) };
      const res = await api.post(`/presensi/${presensiId}/peserta/import`, body);
      toast.success(res.data.message || 'Impor berhasil');
      onImported();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Impor gagal'));
    } finally {
      setIsProcessing(false);
    }
  };

  const sourceBtn = (key: Source, icon: React.ReactNode, title: string, desc: string) => (
    <button
      type="button"
      onClick={() => setSource(key)}
      className={`flex items-center gap-3 p-4 rounded-2xl border text-left transition-all ${source === key ? 'bg-red-50/80 border-[#c20000] ring-1 ring-[#c20000]' : 'bg-white border-slate-200 hover:border-slate-300'}`}
    >
      <span className={source === key ? 'text-[#c20000]' : 'text-slate-400'}>{icon}</span>
      <span>
        <span className={`block text-sm font-bold ${source === key ? 'text-[#c20000]' : 'text-slate-800'}`}>{title}</span>
        <span className="block text-[11px] text-slate-500">{desc}</span>
      </span>
    </button>
  );

  return (
    <PresensiModal
      title="Impor Peserta"
      subtitle="Tambahkan banyak peserta sekaligus dari Excel atau jawaban formulir"
      icon={<Upload className="w-5 h-5" />}
      onClose={onClose}
      onSubmit={handleImport}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} className="rounded-xl h-10 px-4 text-xs font-semibold border-slate-200">Batal</Button>
          <Button type="submit" disabled={isProcessing} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl h-10 px-5 text-xs font-bold shadow-xs">
            {isProcessing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />} Impor Sekarang
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {sourceBtn('excel', <FileSpreadsheet className="w-6 h-6" />, 'Upload Excel', 'File .xlsx / .xls / .csv sesuai template')}
        {sourceBtn('form', <ClipboardList className="w-6 h-6" />, 'Dari Formulir', 'Ambil pendaftar dari Formulir Pendaftaran')}
      </div>

      {source === 'excel' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 bg-slate-50/70 border border-slate-200/80 rounded-2xl px-4 py-3">
            <p className="text-xs text-slate-600">
              Kolom: <code className="text-[#c20000] font-bold">nama</code> (wajib), <code>email</code>, <code>phone</code>, <code>asal</code>, <code>kode</code>
            </p>
            <Button type="button" onClick={downloadTemplate} variant="outline" size="sm" className="rounded-xl text-xs font-semibold border-slate-200 shrink-0">
              <Download className="w-3.5 h-3.5 mr-1.5" /> Template
            </Button>
          </div>

          <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-200 rounded-2xl cursor-pointer hover:border-[#c20000] hover:bg-red-50/20 transition-all text-center">
            <Upload className="w-8 h-8 text-slate-400 mb-2" />
            <span className="text-sm font-semibold text-slate-700">{file ? file.name : 'Pilih file Excel dari perangkat'}</span>
            <span className="text-xs text-slate-400 mt-1">Maksimal 2.000 baris. Peserta dengan email/nama yang sudah ada dilewati.</span>
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => handleFile(e.target.files?.[0] || null)} />
          </label>

          {parsed.length > 0 && (
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">Pratinjau ({parsed.length} baris)</div>
              <div className="max-h-52 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white border-b border-slate-100 text-slate-400">
                    <tr><th className="py-2 px-4">Nama</th><th className="py-2 px-4">Email</th><th className="py-2 px-4">Asal</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {parsed.slice(0, 30).map((r, i) => (
                      <tr key={i}>
                        <td className="py-2 px-4 font-semibold text-slate-700">{r.nama}</td>
                        <td className="py-2 px-4 text-slate-500">{r.email || '—'}</td>
                        <td className="py-2 px-4 text-slate-500">{r.asal || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.length > 30 && <p className="text-[11px] text-slate-400 text-center py-2">+{parsed.length - 30} baris lainnya</p>}
              </div>
            </div>
          )}
        </div>
      )}

      {source === 'form' && (
        <div className="space-y-3">
          <div>
            <label className={labelClass}>Pilih Formulir</label>
            <select value={selectedForm} onChange={(e) => setSelectedForm(e.target.value)} className={inputClass}>
              <option value="">— Pilih formulir —</option>
              {forms.map((f) => (
                <option key={f.id} value={f.id}>{f.title}{typeof f.responses_count === 'number' ? ` (${f.responses_count} pendaftar)` : ''}</option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Nama diambil dari kolom berlabel &quot;nama&quot;, nomor HP dari kolom berlabel HP/WhatsApp/telepon, dan asal dari kolom berlabel
            asal/komisariat/kampus/instansi. Pendaftar dengan email yang sudah terdaftar akan dilewati.
          </p>
        </div>
      )}
    </PresensiModal>
  );
}
