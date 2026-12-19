import { Metadata } from 'next';
import Link from 'next/link';
import { KameraPresensiClient } from './KameraPresensiClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kamera Presensi',
  robots: { index: false, follow: false },
};

export default async function KameraPresensiPage({ params }: { params: Promise<{ scanToken: string }> }) {
  const { scanToken } = await params;

  return (
    <div className="min-h-screen bg-[#f0f4f9] text-slate-800 flex flex-col justify-between">
      <main className="flex-1 py-6 sm:py-10 px-4">
        <KameraPresensiClient scanToken={scanToken} />
      </main>
      <footer className="py-6 text-center text-xs text-slate-400 border-t border-slate-200/60">
        <p>
          Kamera Petugas Presensi &bull; <Link href="/" className="hover:text-[#c20000] underline">PC IMM Kota Surakarta</Link>
        </p>
      </footer>
    </div>
  );
}
