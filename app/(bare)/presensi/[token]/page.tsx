import { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { PresensiSelfClient } from './PresensiSelfClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Presensi Kegiatan',
  robots: { index: false, follow: false },
};

export default async function PresensiSelfPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  return (
    <div className="min-h-screen bg-[#f0f4f9] text-slate-800 flex flex-col justify-between selection:bg-[#c20000]/10 selection:text-[#c20000]">
      <main className="flex-1 py-8 sm:py-12 px-4">
        <Suspense
          fallback={
            <div className="flex justify-center py-24">
              <Loader2 className="w-8 h-8 animate-spin text-[#c20000]" />
            </div>
          }
        >
          <PresensiSelfClient token={token} />
        </Suspense>
      </main>

      <footer className="py-6 text-center text-xs text-slate-400 border-t border-slate-200/60">
        <p>
          Layanan Presensi Digital Resmi &bull; <Link href="/" className="hover:text-[#c20000] underline">PC IMM Kota Surakarta</Link>
        </p>
      </footer>
    </div>
  );
}
