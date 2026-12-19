import { Metadata } from 'next';
import Link from 'next/link';
import PublicResponsesClient from '@/components/form/PublicResponsesClient';

// Rekap pendaftar tidak lagi dibuka berdasarkan slug (endpoint publik dihapus di backend
// demi privasi data peserta). Halaman ini meminta token pemantau dari pengelola formulir,
// lalu memuat data lewat POST /form-monitor/responses di sisi klien.
export const metadata: Metadata = {
  title: 'Rekap Pendaftar — Akses Pemantau',
  robots: { index: false, follow: false },
};

export default async function PublicResponsesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return (
    <div className="min-h-screen bg-[#f0f4f9] text-slate-800 flex flex-col justify-between selection:bg-[#c20000]/10 selection:text-[#c20000]">
      <main className="flex-1 py-6 sm:py-10 px-4 sm:px-6">
        <PublicResponsesClient slug={slug} />
      </main>

      <footer className="py-6 text-center text-xs text-slate-400 border-t border-slate-200/60">
        <p>
          Layanan Rekap Spreadsheet Digital &bull;{' '}
          <Link href="/" className="hover:text-[#c20000] underline">
            PC IMM Kota Surakarta
          </Link>
        </p>
      </footer>
    </div>
  );
}
