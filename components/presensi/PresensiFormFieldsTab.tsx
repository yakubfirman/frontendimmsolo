'use client';

import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowDown, ArrowUp, ExternalLink, Info, ListChecks, Loader2, Lock, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { useConfirm } from '@/components/providers/ConfirmProvider';
import type { Presensi, PresensiFieldType, PresensiFormField } from '@/types';
import { DEFAULT_FORM_FIELDS, FIELD_TYPE_OPTIONS, apiErrorMessage, presensiFormUrl } from '@/components/presensi/presensiShared';

interface EditableField {
  uid: string;
  key: string | null; // null = kolom baru, kunci dibuat dari label saat disimpan
  label: string;
  type: PresensiFieldType;
  required: boolean;
  optionsText: string;
}

/** Kolom berkunci khusus ini disalin backend ke data peserta (nama/email/HP/asal). */
const STANDARD_FIELDS: { key: string; label: string; type: PresensiFieldType; hint: string }[] = [
  { key: 'email', label: 'Email', type: 'email', hint: 'Mencocokkan peserta terdaftar' },
  { key: 'phone', label: 'Nomor WhatsApp', type: 'phone', hint: 'Disimpan ke kontak peserta' },
  { key: 'asal', label: 'Komisariat / kampus', type: 'text', hint: 'Disimpan ke asal peserta' },
];

const MAX_FIELDS = 30;
let uidSeq = 0;
const newUid = () => `f${++uidSeq}`;

function toEditable(fields: PresensiFormField[]): EditableField[] {
  return fields.map((f) => ({
    uid: newUid(),
    key: f.key,
    label: f.label,
    type: f.type,
    required: !!f.required,
    optionsText: (f.options || []).join('\n'),
  }));
}

/** Kunci kolom sesuai aturan backend: ^[a-z][a-z0-9_]{0,39}$ dan unik. */
function makeKey(label: string, taken: Set<string>): string {
  let base = label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!/^[a-z]/.test(base)) base = `f_${base}`;
  base = base.slice(0, 36).replace(/_+$/, '') || 'kolom';
  let key = base;
  let i = 2;
  while (taken.has(key)) key = `${base}_${i++}`;
  taken.add(key);
  return key;
}

function parseOptions(text: string): string[] {
  return Array.from(new Set(text.split('\n').map((o) => o.trim()).filter(Boolean)));
}

export function PresensiFormFieldsTab({ presensi, onSaved }: { presensi: Presensi; onSaved: () => void }) {
  const { confirm } = useConfirm();
  const initial = presensi.form_fields?.length ? presensi.form_fields : DEFAULT_FORM_FIELDS;
  const [fields, setFields] = useState<EditableField[]>(() => toEditable(initial));
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const presentKeys = useMemo(() => new Set(fields.map((f) => f.key).filter(Boolean) as string[]), [fields]);
  const hasEmail = presentKeys.has('email');

  const update = (uid: string, patch: Partial<EditableField>) => {
    setFields((prev) => prev.map((f) => (f.uid === uid ? { ...f, ...patch } : f)));
    setDirty(true);
  };

  const move = (index: number, dir: -1 | 1) => {
    setFields((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setDirty(true);
  };

  const remove = (uid: string) => {
    setFields((prev) => prev.filter((f) => f.uid !== uid));
    setDirty(true);
  };

  const addField = (preset?: (typeof STANDARD_FIELDS)[number]) => {
    if (fields.length >= MAX_FIELDS) {
      toast.error(`Maksimal ${MAX_FIELDS} pertanyaan`);
      return;
    }
    setFields((prev) => [
      ...prev,
      preset
        ? { uid: newUid(), key: preset.key, label: preset.label, type: preset.type, required: false, optionsText: '' }
        : { uid: newUid(), key: null, label: '', type: 'text', required: false, optionsText: '' },
    ]);
    setDirty(true);
  };

  const resetDefault = async () => {
    if (!(await confirm({ message: 'Kembalikan form ke 4 kolom bawaan (nama, email, WhatsApp, asal)? Perubahan yang belum disimpan hilang.' }))) return;
    setFields(toEditable(DEFAULT_FORM_FIELDS));
    setDirty(true);
  };

  const handleSave = async () => {
    const taken = new Set(fields.map((f) => f.key).filter(Boolean) as string[]);
    const payload: PresensiFormField[] = [];
    for (const f of fields) {
      const label = f.label.trim();
      if (!label) {
        toast.error('Setiap pertanyaan harus punya judul');
        return;
      }
      const options = parseOptions(f.optionsText);
      if ((f.type === 'select' || f.type === 'checkbox') && options.length === 0) {
        toast.error(`Pertanyaan "${label}" butuh minimal satu opsi`);
        return;
      }
      payload.push({
        key: f.key ?? makeKey(label, taken),
        label: label.slice(0, 255),
        type: f.type,
        required: f.required,
        ...(f.type === 'select' || f.type === 'checkbox' ? { options } : {}),
      });
    }

    setIsSaving(true);
    try {
      await api.put(`/presensi/${presensi.id}`, { title: presensi.title, mode: presensi.mode, form_fields: payload });
      toast.success('Form isian disimpan');
      setFields(toEditable(payload));
      setDirty(false);
      onSaved();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal menyimpan form isian'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
      <div className="xl:col-span-2 bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
          <span className="text-xs font-bold text-slate-700">Pertanyaan Form Presensi ({fields.length}/{MAX_FIELDS})</span>
          <div className="flex items-center gap-2">
            <Button type="button" onClick={resetDefault} size="sm" variant="outline" className="border-slate-200 rounded-xl text-xs font-semibold shadow-2xs">
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Bawaan
            </Button>
            <Button type="button" onClick={() => addField()} size="sm" className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl text-xs font-bold shadow-xs">
              <Plus className="w-3.5 h-3.5 mr-1.5 stroke-[2.5]" /> Tambah Pertanyaan
            </Button>
          </div>
        </div>

        <div className="p-4 space-y-3 bg-slate-50/40">
          {fields.map((f, idx) => {
            const isNama = f.key === 'nama';
            const isStandard = f.key !== null && ['email', 'phone', 'asal'].includes(f.key);
            const needsOptions = f.type === 'select' || f.type === 'checkbox';
            return (
              <div key={f.uid} className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs">
                <div className="p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      value={f.label}
                      onChange={(e) => update(f.uid, { label: e.target.value })}
                      placeholder="Judul pertanyaan, mis. Jabatan di komisariat"
                      maxLength={255}
                      className="flex-1 bg-transparent border-b-2 border-slate-200 focus:border-[#c20000] py-2 text-sm font-semibold text-slate-900 focus:outline-none transition-colors placeholder:text-slate-400 placeholder:font-normal"
                    />
                    <select
                      value={f.type}
                      disabled={isNama}
                      onChange={(e) => update(f.uid, { type: e.target.value as PresensiFieldType })}
                      className="sm:w-48 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:border-[#c20000] disabled:bg-slate-50 disabled:text-slate-400"
                    >
                      {FIELD_TYPE_OPTIONS.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
                    </select>
                  </div>

                  {needsOptions && (
                    <div>
                      <textarea
                        value={f.optionsText}
                        onChange={(e) => update(f.uid, { optionsText: e.target.value })}
                        rows={3}
                        placeholder={'Satu opsi per baris\nContoh:\nKetua\nSekretaris'}
                        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs bg-white focus:outline-none focus:border-[#c20000] focus:ring-2 focus:ring-[#c20000]/20 resize-y"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">{parseOptions(f.optionsText).length} opsi (maks 50, duplikat diabaikan)</p>
                    </div>
                  )}

                  {(isNama || isStandard) && (
                    <p className="text-[10px] font-mono font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      {isNama ? <><Lock className="w-3 h-3" /> Kolom wajib sistem: tidak bisa dihapus</> : <>Kolom standar: disimpan ke data peserta</>}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-1 px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl">
                  <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} title="Naikkan" className="h-8 w-8 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-white rounded-xl transition-colors disabled:opacity-30">
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => move(idx, 1)} disabled={idx === fields.length - 1} title="Turunkan" className="h-8 w-8 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-white rounded-xl transition-colors disabled:opacity-30">
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {!isNama && (
                    <button type="button" onClick={() => remove(f.uid)} title="Hapus" className="h-8 w-8 inline-flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <span className="w-px h-4 bg-slate-200 mx-1.5" />
                  <span className="text-xs font-semibold text-slate-600 mr-1.5">Wajib</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={f.required}
                    disabled={isNama}
                    onClick={() => update(f.uid, { required: !f.required })}
                    className={`relative w-8 h-4.5 rounded-full transition-colors disabled:opacity-60 ${f.required ? 'bg-[#c20000]' : 'bg-slate-300'}`}
                  >
                    <span className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-all ${f.required ? 'left-[15px]' : 'left-0.5'}`} />
                  </button>
                </div>
              </div>
            );
          })}

          {STANDARD_FIELDS.some((s) => !presentKeys.has(s.key)) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold text-slate-500">Tambah kolom standar:</span>
              {STANDARD_FIELDS.filter((s) => !presentKeys.has(s.key)).map((s) => (
                <button key={s.key} type="button" onClick={() => addField(s)} title={s.hint} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:border-[#c20000] hover:text-[#c20000] transition-colors">
                  <Plus className="w-3 h-3" /> {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
          <span className={`text-[11px] font-semibold ${dirty ? 'text-amber-700' : 'text-slate-400'}`}>{dirty ? 'Ada perubahan yang belum disimpan' : 'Semua perubahan tersimpan'}</span>
          <Button type="button" onClick={handleSave} disabled={isSaving || !dirty} className="bg-[#c20000] hover:bg-[#a30000] text-white rounded-xl h-10 px-5 text-xs font-bold shadow-xs">
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />} Simpan Form
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {!hasEmail && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800 leading-relaxed flex gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Form tanpa kolom <strong>Email</strong>: setiap pengisian akan dibuat sebagai peserta baru, tidak dicocokkan dengan peserta hasil impor,
              dan peserta yang mengisi dua kali di sesi sama akan tercatat dua kali.
            </span>
          </div>
        )}
        <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 text-xs text-slate-600 leading-relaxed space-y-2">
          <p className="font-bold text-slate-800 flex items-center gap-1.5"><Info className="w-4 h-4 text-[#c20000]" /> Cara kerja</p>
          <p>Peserta mengisi form ini dari tautan atau QR kegiatan. Bila email cocok dengan peserta terdaftar, kehadirannya dicatat atas peserta tersebut. Bila belum terdaftar, peserta baru dibuat otomatis.</p>
          <p>Jawaban kolom tambahan disimpan per peserta dan ikut terekspor ke Excel.</p>
          <p>Mengganti judul pertanyaan aman. Menghapus pertanyaan tidak menghapus jawaban yang sudah masuk, tapi kolom itu tidak lagi ikut diekspor.</p>
        </div>
        {presensi.event_token && (
          <a
            href={presensiFormUrl(presensi)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 h-10 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs transition-all"
          >
            <ListChecks className="w-4 h-4 text-[#c20000]" /> Lihat Form Publik <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
        )}
      </div>
    </div>
  );
}
