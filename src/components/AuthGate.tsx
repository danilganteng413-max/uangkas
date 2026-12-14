import { useEffect, useState } from 'react';
import { ArrowRight, BookOpenCheck, Eye, Globe, ShieldCheck, WalletCards } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchPublicMonitorsList } from '../services/monitorService';
import type { PublicMonitor } from '../types/finance';

interface AuthGateProps {
  onSelectPublicMonitor: (monitorId: string) => void;
}

export function AuthGate({ onSelectPublicMonitor }: AuthGateProps) {
  const { signInWithGoogle, signingIn, authError } = useAuth();
  const [publicMonitors, setPublicMonitors] = useState<PublicMonitor[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(true);

  useEffect(() => {
    let active = true;
    fetchPublicMonitorsList()
      .then((list) => {
        if (active) setPublicMonitors(list);
      })
      .catch(() => {
        // Ignore if none
      })
      .finally(() => {
        if (active) setLoadingPublic(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="w-full max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-8 border-b border-slate-200">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          KasHarian
        </span>
        <span className="text-sm text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
          Keuangan Harian · Pengeluaran · Pendapatan · Hutang
        </span>
        <button
          type="button"
          onClick={signInWithGoogle}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Memproses...' : 'Masuk Pemilik'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-10 lg:py-14 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="inline-flex items-center gap-2 text-sm font-medium text-blue-700">
              <Globe className="w-4 h-4 text-blue-600" />
              Terhubung ke Internet · Pantau Real-Time
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              Kelola dan pantau keuangan harian secara rinci dan sederhana.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Catat pengeluaran, pendapatan, saldo dompet, serta cicilan hutang. Pemilik dapat
              mengaktifkan mode pantau publik agar semua orang bisa memantau akun lewat tautan
              internet.
            </p>

            {authError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {authError}
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {signingIn ? 'Menghubungkan...' : 'Masuk sebagai Pemilik (Google)'}
                <ArrowRight className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            <div className="p-4 flex items-start gap-3.5">
              <div className="p-2 bg-blue-50 rounded-lg text-blue-600 shrink-0">
                <BookOpenCheck className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Buku Kas Harian Rinci
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                  Pengeluaran dan pendapatan lengkap dengan jam, kategori, metode bayar, dan dompet.
                </p>
              </div>
            </div>

            <div className="p-4 flex items-start gap-3.5">
              <div className="p-2 bg-blue-50 rounded-lg text-blue-600 shrink-0">
                <WalletCards className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Hutang, Piutang & Cicilan
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                  Catat pokok, bunga, tenor, jatuh tempo, dan riwayat pembayaran cicilan.
                </p>
              </div>
            </div>

            <div className="p-4 flex items-start gap-3.5">
              <div className="p-2 bg-blue-50 rounded-lg text-blue-600 shrink-0">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Pantau Publik Lewat Internet
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                  Tersedia mode hanya-baca secara langsung untuk pemantauan bersama via internet.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Public Accounts Available to Monitor */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Eye className="w-5 h-5 text-blue-600 shrink-0" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Pantau Akun Publik (Tanpa Login)
                </h2>
                <p className="text-xs text-slate-500">
                  Akun yang dibagikan secara publik untuk dipantau siapa saja secara real-time
                </p>
              </div>
            </div>
          </div>

          {loadingPublic ? (
            <p className="text-sm text-slate-500 py-2">Memeriksa akun publik yang aktif...</p>
          ) : publicMonitors.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">
              Belum ada akun yang mengaktifkan mode pantau publik. Pemilik akun dapat masuk dan
              mengaktifkan fitur ini di menu Dompet & Bagikan.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {publicMonitors.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectPublicMonitor(m.id)}
                  className="text-left p-4 border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 rounded-lg transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{m.accountTitle}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Pantau hanya-baca · Aktif</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-blue-600 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="w-full max-w-5xl mx-auto px-6 py-4 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <span>KasHarian</span>
        <span>Terhubung dengan Cloud Firestore</span>
      </footer>
    </div>
  );
}
