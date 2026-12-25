'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  ArrowLeft, ClipboardCheck, ExternalLink, History, Layers, ListChecks, Loader2, Lock, QrCode, ScanLine, Settings, Unlock, Users,
} from 'lucide-react';
import type { Presensi, PresensiSesi, PresensiStats } from '@/types';
import { MODE_LABEL, apiErrorMessage, presensiFormUrl } from '@/components/presensi/presensiShared';
import { PresensiPesertaTab } from '@/components/presensi/PresensiPesertaTab';
import { PresensiSesiTab } from '@/components/presensi/PresensiSesiTab';
import { PresensiQrPesertaTab } from '@/components/presensi/PresensiQrPesertaTab';
import { PresensiScanPanel } from '@/components/presensi/PresensiScanPanel';
import { PresensiKehadiranTab } from '@/components/presensi/PresensiKehadiranTab';
import { PresensiRiwayatTab } from '@/components/presensi/PresensiRiwayatTab';
import { PresensiFormFieldsTab } from '@/components/presensi/PresensiFormFieldsTab';
import { PresensiSettingsTab } from '@/components/presensi/PresensiSettingsTab';

type Tab = 'peserta' | 'sesi' | 'qr' | 'scan' | 'kehadiran' | 'riwayat' | 'form' | 'settings';

export default function PresensiDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [tab, setTab] = useState<Tab>('peserta');
  const [presensi, setPresensi] = useState<Presensi | null>(null);
  const [sesis, setSesis] = useState<PresensiSesi[]>([]);
  const [stats, setStats] = useState<PresensiStats | null>(null);
  const [sesiStats, setSesiStats] = useState<PresensiStats | null>(null);
  const [sesiId, setSesiId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isToggling, setIsToggling] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await api.get(`/presensi/${id}`, { params: { sesi_id: sesiId ?? undefined } });
      const data = res.data.data;
      setPresensi(data.presensi);
      setSesis(data.sesis || []);
      setStats(data.stats);
      setSesiStats(data.sesi_stats);
      // Sesi terpilih harus tetap ada (bisa saja baru dihapus).
      const list: PresensiSesi[] = data.sesis || [];
      if (!list.some((s) => s.id === sesiId)) setSesiId(list[0]?.id ?? null);
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal memuat detail presensi'));
      router.push('/dashboard/presensi');
    } finally {
      setIsLoading(false);
    }
  }, [id, sesiId, router]);

  useEffect(() => { void fetchDetail(); }, [fetchDetail]);

  const handleToggleOpen = async () => {
    if (!presensi) return;
    setIsToggling(true);
    try {
      await api.put(`/presensi/${id}/toggle-open`, { is_open: !presensi.is_open });
      toast.success(presensi.is_open ? 'Presensi ditutup' : 'Presensi dibuka');
      await fetchDetail();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Gagal mengubah status'));
    } finally {
      setIsToggling(false);
    }
  };

  if (isLoading || !presensi) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-[#c20000]" />
      </div>
    );
  }

  const canSelf = presensi.mode === 'self' || presensi.mode === 'both';
  const canScan = presensi.mode === 'scan' || presensi.mode === 'both';
  const activeSesi = sesis.find((s) => s.id === sesiId) ?? null;
  const shownStats = sesiStats ?? stats;

  const tabs: { key: Tab; label: string; icon: React.ReactNode; show: boolean }[] = [
    { key: 'peserta', label: 'Peserta', icon: <Users className="w-3.5 h-3.5" />, show: true },
    { key: 'sesi', label: `Sesi & Tautan (${sesis.length})`, icon: <Layers className="w-3.5 h-3.5" />, show: true },
    { key: 'qr', label: 'QR Peserta', icon: <QrCode className="w-3.5 h-3.5" />, show: canScan },
    { key: 'scan', label: 'Scan', icon: <ScanLine className="w-3.5 h-3.5" />, show: canScan },
    { key: 'kehadiran', label: 'Kehadiran', icon: <ClipboardCheck className="w-3.5 h-3.5" />, show: true },
    { key: 'riwayat', label: 'Riwayat', icon: <History className="w-3.5 h-3.5" />, show: true },
    { key: 'form', label: 'Form Isian', icon: <ListChecks className="w-3.5 h-3.5" />, show: canSelf },
    { key: 'settings', label: 'Pengaturan', icon: <Settings className="w-3.5 h-3.5" />, show: true },
  ];
  const visibleTabs = tabs.filter((t) => t.show);
  const currentTab = visibleTabs.some((t) => t.key === tab) ? tab : 'peserta';

  return (
    <div className="space-y-6 w-full">
      <PageHeader
        title={presensi.title}
        description={[presensi.location, MODE_LABEL[presensi.mode]].filter(Boolean).join(' • ')}
        badge={presensi.is_open ? 'Dibuka' : 'Ditutup'}
      >
        <Link href="/dashboard/presensi">
          <Button variant="outline" size="sm" className="h-10 px-3.5 rounded-xl border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Kembali
          </Button>
        </Link>
        {canSelf && presensi.event_token && (
          <a
            href={presensiFormUrl(presensi)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs transition-all"
          >
            Buka Form <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
        )}
        <Button
          onClick={handleToggleOpen}
          disabled={isToggling}
          className={`h-10 px-4 rounded-xl text-xs font-bold shadow-xs ${presensi.is_open ? 'bg-slate-900 hover:bg-slate-800 text-white' : 'bg-[#c20000] hover:bg-[#a30000] text-white'}`}
        >
          {isToggling ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : presensi.is_open ? <Lock className="w-4 h-4 mr-1.5" /> : <Unlock className="w-4 h-4 mr-1.5" />}
          {presensi.is_open ? 'Tutup Presensi' : 'Buka Presensi'}
        </Button>
      </PageHeader>

      {!presensi.is_open && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl px-5 py-3.5 text-xs font-medium flex items-start gap-2.5">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Presensi sedang <strong>ditutup</strong>: semua sesi tidak menerima check-in maupun scan, walaupun sesinya dibuka.
            Klik <strong>Buka Presensi</strong> saat kegiatan dimulai.
          </span>
        </div>
      )}
      {presensi.is_open && sesis.length > 0 && sesis.every((s) => !s.is_open) && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl px-5 py-3.5 text-xs font-medium flex items-start gap-2.5">
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Presensi sudah dibuka, tetapi <strong>semua sesi masih ditutup</strong> sehingga scan dan check-in tetap ditolak.
            Buka sesi yang sedang berlangsung di tab <strong>Sesi &amp; Tautan</strong>.
          </span>
        </div>
      )}

      {/* Statistik */}
      {shownStats && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Statistik {activeSesi ? `— ${activeSesi.name}` : ''}
            </p>
            {sesis.length > 1 && (
              <select
                value={sesiId ?? ''}
                onChange={(e) => setSesiId(Number(e.target.value) || null)}
                className="border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:border-[#c20000]"
              >
                {sesis.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
              </select>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {([
              ['Total Peserta', shownStats.total_peserta, 'text-slate-800'],
              ['Hadir', shownStats.hadir, 'text-emerald-600'],
              ['Telat', shownStats.telat, 'text-amber-600'],
              ['Izin', shownStats.izin, 'text-blue-600'],
              ['Belum Hadir', shownStats.belum_hadir, 'text-slate-500'],
              ['Kehadiran', `${shownStats.persen_hadir}%`, 'text-[#c20000]'],
            ] as const).map(([label, value, color]) => (
              <div key={label} className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs px-4 py-3.5">
                <div className={`text-2xl font-bold ${color}`} style={{ fontFamily: 'var(--font-poppins), sans-serif' }}>{value}</div>
                <div className="text-[11px] font-semibold text-slate-500 mt-0.5">{label}</div>
              </div>
            ))}
          </div>
          {stats && sesis.length > 1 && (
            <p className="text-[11px] text-slate-500">
              Keseluruhan kegiatan: <strong>{stats.hadir + stats.telat}</strong> dari {stats.total_peserta} peserta hadir minimal di satu sesi ({stats.persen_hadir}%).
            </p>
          )}
        </div>
      )}

      {/* Tab */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-2xl border border-slate-200/80 w-fit max-w-full overflow-x-auto">
        {visibleTabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              currentTab === t.key ? 'bg-white text-[#c20000] shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {currentTab === 'peserta' && (
        <PresensiPesertaTab presensi={presensi} sesis={sesis} sesiId={sesiId} onSesiChange={setSesiId} onChanged={fetchDetail} />
      )}
      {currentTab === 'sesi' && (
        <PresensiSesiTab presensi={presensi} sesis={sesis} totalPeserta={stats?.total_peserta ?? 0} onChanged={fetchDetail} />
      )}
      {currentTab === 'qr' && <PresensiQrPesertaTab presensi={presensi} />}
      {currentTab === 'scan' && (
        <PresensiScanPanel presensi={presensi} sesis={sesis} sesiId={sesiId} onSesiChange={setSesiId} onChecked={fetchDetail} />
      )}
      {currentTab === 'kehadiran' && <PresensiKehadiranTab presensi={presensi} sesis={sesis} onChanged={fetchDetail} />}
      {currentTab === 'riwayat' && <PresensiRiwayatTab presensi={presensi} sesis={sesis} />}
      {currentTab === 'form' && <PresensiFormFieldsTab presensi={presensi} onSaved={fetchDetail} />}
      {currentTab === 'settings' && <PresensiSettingsTab presensi={presensi} sesis={sesis} onSaved={fetchDetail} />}
    </div>
  );
}
