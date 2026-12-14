import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Globe,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { DebtModal } from './components/DebtModal';
import { DebtPaymentModal } from './components/DebtPaymentModal';
import { DebtsView } from './components/DebtsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LedgerView } from './components/LedgerView';
import { TransactionDetailModal } from './components/TransactionDetailModal';
import { TransactionModal } from './components/TransactionModal';
import { WalletAndBudgetView } from './components/WalletAndBudgetView';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import {
  adjustWalletBalance,
  createDebt,
  createTransaction,
  createWallet,
  deleteDebtWithPayments,
  deleteTransaction,
  deleteWallet,
  fetchDebts,
  fetchTransactions,
  fetchWallets,
  recordDebtPayment,
  seedSampleFinancialData,
  updateDebtDetails,
  updateTransaction,
  updateUserBudgetTargets,
  updateWalletMeta,
  type DebtInput,
  type TransactionInput,
} from './services/financeService';
import {
  fetchMyMonitorConfig,
  setPublicMonitorStatus,
  subscribeToPublicMonitor,
  syncIfMonitorActive,
} from './services/monitorService';
import type {
  Debt,
  DebtDirection,
  PaymentMethod,
  PublicMonitor,
  Transaction,
  TransactionType,
  UserProfile,
  Wallet,
  WalletType,
} from './types/finance';
import { getTodayDateStr } from './utils/formatters';

type ActiveTab = 'dashboard' | 'expenses' | 'income' | 'debts' | 'wallets';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'expenses', label: 'Pengeluaran', icon: ArrowDownRight },
  { id: 'income', label: 'Pendapatan', icon: ArrowUpRight },
  { id: 'debts', label: 'Hutang & Piutang', icon: HandCoins },
  { id: 'wallets', label: 'Dompet & Pantau', icon: WalletIcon },
];

interface ConfirmState {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}

function getInitialMonitorIdFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('pantau');
    if (val && /^[a-zA-Z0-9_-]{1,128}$/.test(val)) {
      return val;
    }
  } catch {
    // Ignore
  }
  return null;
}

function FinanceWorkspace() {
  const { user, profile, authReady, signOutUser, refreshProfileState } = useAuth();

  const [publicMonitorId, setPublicMonitorId] = useState<string | null>(() =>
    getInitialMonitorIdFromUrl()
  );
  const [publicMonitor, setPublicMonitor] = useState<PublicMonitor | null>(null);
  const [publicError, setPublicError] = useState<string | null>(null);
  const [publicWallets, setPublicWallets] = useState<Wallet[]>([]);
  const [publicTxs, setPublicTxs] = useState<Transaction[]>([]);
  const [publicDebts, setPublicDebts] = useState<Debt[]>([]);
  const [publicLoading, setPublicLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [myMonitorConfig, setMyMonitorConfig] = useState<PublicMonitor | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txModalType, setTxModalType] = useState<TransactionType>('expense');
  const [txModalDate, setTxModalDate] = useState<string | undefined>(undefined);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [inspectingTx, setInspectingTx] = useState<Transaction | null>(null);

  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [debtModalDirection, setDebtModalDirection] = useState<DebtDirection>('payable');
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [payingDebt, setPayingDebt] = useState<Debt | null>(null);

  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const enterPublicMonitor = useCallback((id: string) => {
    setPublicMonitorId(id);
    setActiveTab('dashboard');
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('pantau', id);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore
    }
  }, []);

  const exitPublicMonitor = useCallback(() => {
    setPublicMonitorId(null);
    setPublicMonitor(null);
    setPublicError(null);
    setActiveTab('dashboard');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('pantau');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore
    }
  }, []);

  // Subscribe to public monitor if active
  useEffect(() => {
    if (!publicMonitorId) return;
    setPublicLoading(true);
    setPublicError(null);
    const unsubscribe = subscribeToPublicMonitor(publicMonitorId, {
      onMonitor: (m) => {
        setPublicMonitor(m);
        setPublicLoading(false);
      },
      onWallets: (w) => {
        setPublicWallets(w);
        setPublicLoading(false);
      },
      onTransactions: (txs) => {
        setPublicTxs(txs);
        setPublicLoading(false);
      },
      onDebts: (d) => {
        setPublicDebts(d);
        setPublicLoading(false);
      },
      onError: (msg) => {
        setPublicError(msg);
        setPublicLoading(false);
      },
    });
    return unsubscribe;
  }, [publicMonitorId]);

  const loadAllData = useCallback(
    async (alsoSyncMonitor = false, updatedProfile?: UserProfile | null) => {
      if (!user) return;
      setLoadingData(true);
      try {
        const [w, txs, d, mon] = await Promise.all([
          fetchWallets(),
          fetchTransactions(),
          fetchDebts(),
          fetchMyMonitorConfig(),
        ]);
        setWallets(w);
        setTransactions(txs);
        setDebts(d);
        setMyMonitorConfig(mon);

        if (alsoSyncMonitor && mon?.isPublic) {
          await syncIfMonitorActive(w, txs, d, updatedProfile ?? profile);
        }
      } catch (err) {
        console.error(err);
        showToast('Gagal memuat data keuangan.', 'error');
      } finally {
        setLoadingData(false);
      }
    },
    [user, profile, showToast]
  );

  useEffect(() => {
    if (authReady && user && !publicMonitorId) {
      loadAllData(false);
    }
  }, [authReady, user, publicMonitorId, loadAllData]);

  // Public Monitor Read-Only View (works without signing in)
  if (publicMonitorId) {
    if (publicError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-blue-600" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Pantau Publik Tidak Tersedia
              </h2>
            </div>
            <p className="text-sm text-slate-600">{publicError}</p>
            <button
              type="button"
              onClick={exitPublicMonitor}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              <ArrowLeft className="w-4 h-4 text-white" />
              Kembali ke Halaman Utama
            </button>
          </div>
        </div>
      );
    }

    const publicProfile: UserProfile | null = publicMonitor
      ? {
          uid: publicMonitor.ownerId,
          displayName: publicMonitor.accountTitle,
          dailyBudgetTarget: publicMonitor.dailyBudgetTarget,
          monthlyBudgetTarget: publicMonitor.monthlyBudgetTarget,
          currency: 'IDR',
        }
      : null;

    const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Ringkasan';

    return (
      <div className="min-h-screen bg-slate-50 flex">
        <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
          <div className="h-16 px-5 flex items-center border-b border-slate-200">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              KasHarian
            </span>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200 space-y-3">
            <div>
              <p className="text-xs font-medium text-blue-700">Pantau Publik · Live</p>
              <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                {publicMonitor?.accountTitle || 'Memuat akun...'}
              </p>
            </div>
            <button
              type="button"
              onClick={exitPublicMonitor}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-blue-600" />
              Keluar Mode Pantau
            </button>
          </div>
        </aside>

        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative w-68 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
                <span className="font-display text-lg font-bold text-slate-900">KasHarian</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-2 rounded-lg"
                >
                  <X className="w-5 h-5 text-blue-600" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap ${
                        isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={exitPublicMonitor}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-blue-600" />
                  Keluar Mode Pantau
                </button>
              </div>
            </aside>
          </div>
        )}

        <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
          <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 -ml-2 hover:bg-blue-50 rounded-lg"
                aria-label="Buka menu"
              >
                <Menu className="w-5 h-5 text-blue-600" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-sm sm:text-base font-semibold text-slate-900 truncate">
                  {publicMonitor?.accountTitle || 'Pantau Publik'} · {currentNavLabel}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                Hanya Baca · Live
              </span>
              <button
                type="button"
                onClick={exitPublicMonitor}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
              >
                Masuk Pemilik
              </button>
            </div>
          </header>

          <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6">
            {activeTab === 'dashboard' && (
              <DashboardView
                profile={publicProfile}
                wallets={publicWallets}
                transactions={publicTxs}
                debts={publicDebts}
                loading={publicLoading}
                selectedDate={selectedDate}
                readOnly
                onSelectDate={setSelectedDate}
                onOpenNewTx={() => {}}
                onInspectTx={setInspectingTx}
                onSeedSample={async () => {}}
                seeding={false}
                onNavigateTab={(t) => setActiveTab(t)}
              />
            )}

            {activeTab === 'expenses' && (
              <LedgerView
                mode="expense"
                transactions={publicTxs}
                loading={publicLoading}
                readOnly
                onOpenNew={() => {}}
                onEdit={() => {}}
                onDelete={async () => {}}
                onInspect={setInspectingTx}
              />
            )}

            {activeTab === 'income' && (
              <LedgerView
                mode="income"
                transactions={publicTxs}
                loading={publicLoading}
                readOnly
                onOpenNew={() => {}}
                onEdit={() => {}}
                onDelete={async () => {}}
                onInspect={setInspectingTx}
              />
            )}

            {activeTab === 'debts' && (
              <DebtsView
                debts={publicDebts}
                loading={publicLoading}
                readOnly
                onOpenNewDebt={() => {}}
                onEditDebt={() => {}}
                onPayDebt={() => {}}
                onDeleteDebt={async () => {}}
              />
            )}

            {activeTab === 'wallets' && (
              <WalletAndBudgetView
                profile={publicProfile}
                wallets={publicWallets}
                monitorConfig={publicMonitor}
                readOnly
                onCreateWallet={async () => {}}
                onUpdateWalletMeta={async () => {}}
                onAdjustWalletBalance={async () => {}}
                onDeleteWallet={async () => {}}
                onSaveBudgetTargets={async () => {}}
                onTogglePublicMonitor={async () => {}}
              />
            )}
          </main>
        </div>

        <TransactionDetailModal
          tx={inspectingTx}
          readOnly
          onClose={() => setInspectingTx(null)}
          onEdit={() => {}}
          onDelete={async () => {}}
        />
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Memeriksa sesi akun...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSelectPublicMonitor={enterPublicMonitor} />;
  }

  // Owner Handlers (each mutating handler syncs to public monitor automatically if enabled)
  const handleOpenNewTx = (type: TransactionType, date?: string) => {
    setEditingTx(null);
    setTxModalType(type);
    setTxModalDate(date);
    setTxModalOpen(true);
  };

  const handleSaveTx = async (input: TransactionInput, prevTx?: Transaction | null) => {
    if (prevTx) {
      await updateTransaction(prevTx, input);
      showToast('Transaksi diperbarui.');
    } else {
      await createTransaction(input);
      showToast(input.type === 'expense' ? 'Pengeluaran dicatat.' : 'Pendapatan dicatat.');
    }
    await loadAllData(true);
  };

  const handleDeleteTx = async (tx: Transaction) => {
    setConfirmState({
      title: 'Hapus Transaksi Ini?',
      description: `Transaksi "${tx.title}" akan dihapus permanen${
        tx.walletId && tx.walletId !== 'none'
          ? ` dan saldo dompet "${tx.walletName}" akan dikembalikan.`
          : '.'
      }`,
      onConfirm: async () => {
        await deleteTransaction(tx);
        showToast('Transaksi dihapus.');
        await loadAllData(true);
      },
    });
  };

  const handleOpenNewDebt = (direction: DebtDirection = 'payable') => {
    setEditingDebt(null);
    setDebtModalDirection(direction);
    setDebtModalOpen(true);
  };

  const handleSaveDebt = async (input: DebtInput, prevDebt?: Debt | null) => {
    if (prevDebt) {
      await updateDebtDetails(prevDebt, input);
      showToast('Data hutang diperbarui.');
    } else {
      await createDebt(input);
      showToast('Catatan hutang baru disimpan.');
    }
    await loadAllData(true);
  };

  const handleRecordDebtPayment = async (input: {
    debt: Debt;
    amount: number;
    date: string;
    paymentMethod: PaymentMethod;
    notes: string;
    recordToCashflow: boolean;
    walletId: string;
    walletName: string;
  }) => {
    await recordDebtPayment(input);
    showToast('Pembayaran cicilan dicatat.');
    await loadAllData(true);
  };

  const handleDeleteDebt = async (debt: Debt) => {
    setConfirmState({
      title: 'Hapus Catatan Hutang?',
      description: `Catatan "${debt.title}" (${debt.counterparty}) beserta riwayatnya akan dihapus.`,
      onConfirm: async () => {
        await deleteDebtWithPayments(debt.id);
        showToast('Catatan hutang dihapus.');
        await loadAllData(true);
      },
    });
  };

  const handleCreateWallet = async (input: {
    name: string;
    walletType: WalletType;
    initialBalance: number;
  }) => {
    await createWallet(input);
    showToast(`Dompet "${input.name}" ditambahkan.`);
    await loadAllData(true);
  };

  const handleUpdateWalletMeta = async (
    walletId: string,
    input: { name: string; walletType: WalletType }
  ) => {
    await updateWalletMeta(walletId, input);
    showToast('Dompet diperbarui.');
    await loadAllData(true);
  };

  const handleAdjustWalletBalance = async (walletId: string, newBalance: number) => {
    await adjustWalletBalance(walletId, newBalance);
    showToast('Saldo dompet disesuaikan.');
    await loadAllData(true);
  };

  const handleDeleteWallet = async (walletId: string) => {
    const target = wallets.find((w) => w.id === walletId);
    setConfirmState({
      title: 'Hapus Dompet Ini?',
      description: `Dompet "${target?.name || ''}" akan dihapus.`,
      onConfirm: async () => {
        await deleteWallet(walletId);
        showToast('Dompet dihapus.');
        await loadAllData(true);
      },
    });
  };

  const handleSaveBudgetTargets = async (
    displayName: string,
    dailyTarget: number,
    monthlyTarget: number
  ) => {
    await updateUserBudgetTargets(displayName, dailyTarget, monthlyTarget);
    const nextProf: UserProfile | null = profile
      ? {
          ...profile,
          displayName,
          dailyBudgetTarget: dailyTarget,
          monthlyBudgetTarget: monthlyTarget,
        }
      : null;
    if (nextProf) refreshProfileState(nextProf);
    if (myMonitorConfig?.isPublic) {
      await syncIfMonitorActive(wallets, transactions, debts, nextProf);
    }
    showToast('Target anggaran disimpan.');
  };

  const handleTogglePublicMonitor = async (enable: boolean, accountTitle: string) => {
    const updated = await setPublicMonitorStatus({
      enable,
      accountTitle,
      profile,
      wallets,
      transactions,
      debts,
    });
    setMyMonitorConfig(updated);
    showToast(
      enable
        ? 'Mode Pantau Publik aktif! Tautan siap dibagikan.'
        : 'Mode Pantau Publik dinonaktifkan.'
    );
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      await seedSampleFinancialData();
      showToast('Contoh data keuangan dimuat.');
      await loadAllData(true);
    } finally {
      setSeeding(false);
    }
  };

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Ringkasan';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 flex items-center border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            KasHarian
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">
              {profile?.displayName || user.displayName || 'Pengguna'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 text-blue-600" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-68 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-lg font-bold text-slate-900">KasHarian</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-lg"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5 text-blue-600" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {profile?.displayName || user.displayName}
                </p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 text-blue-600" />
                Keluar Akun
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 hover:bg-blue-50 rounded-lg"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5 text-blue-600" />
            </button>
            <h1 className="font-display text-base font-semibold text-slate-900 truncate">
              {currentNavLabel}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('wallets')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-blue-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              {myMonitorConfig?.isPublic ? 'Pantau Publik: Aktif' : 'Bagikan Pantau'}
            </button>
            <button
              type="button"
              onClick={() => loadAllData(false)}
              className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
              title="Segarkan data"
              aria-label="Segarkan data"
            >
              <RefreshCw className={`w-4 h-4 text-blue-600 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() =>
                handleOpenNewTx(activeTab === 'income' ? 'income' : 'expense', selectedDate)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 text-white" />
              Catat
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              profile={profile}
              wallets={wallets}
              transactions={transactions}
              debts={debts}
              loading={loadingData}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onOpenNewTx={handleOpenNewTx}
              onInspectTx={setInspectingTx}
              onSeedSample={handleSeedSample}
              seeding={seeding}
              onNavigateTab={(t) => setActiveTab(t)}
            />
          )}

          {activeTab === 'expenses' && (
            <LedgerView
              mode="expense"
              transactions={transactions}
              loading={loadingData}
              onOpenNew={(type) => handleOpenNewTx(type)}
              onEdit={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onDelete={handleDeleteTx}
              onInspect={setInspectingTx}
            />
          )}

          {activeTab === 'income' && (
            <LedgerView
              mode="income"
              transactions={transactions}
              loading={loadingData}
              onOpenNew={(type) => handleOpenNewTx(type)}
              onEdit={(tx) => {
                setEditingTx(tx);
                setTxModalOpen(true);
              }}
              onDelete={handleDeleteTx}
              onInspect={setInspectingTx}
            />
          )}

          {activeTab === 'debts' && (
            <DebtsView
              debts={debts}
              loading={loadingData}
              onOpenNewDebt={handleOpenNewDebt}
              onEditDebt={(debt) => {
                setEditingDebt(debt);
                setDebtModalOpen(true);
              }}
              onPayDebt={(debt) => setPayingDebt(debt)}
              onDeleteDebt={handleDeleteDebt}
            />
          )}

          {activeTab === 'wallets' && (
            <WalletAndBudgetView
              profile={profile}
              wallets={wallets}
              monitorConfig={myMonitorConfig}
              onCreateWallet={handleCreateWallet}
              onUpdateWalletMeta={handleUpdateWalletMeta}
              onAdjustWalletBalance={handleAdjustWalletBalance}
              onDeleteWallet={handleDeleteWallet}
              onSaveBudgetTargets={handleSaveBudgetTargets}
              onTogglePublicMonitor={handleTogglePublicMonitor}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        initialType={txModalType}
        initialDate={txModalDate}
        editingTx={editingTx}
        wallets={wallets}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSaveTx}
      />

      <TransactionDetailModal
        tx={inspectingTx}
        onClose={() => setInspectingTx(null)}
        onEdit={(tx) => {
          setEditingTx(tx);
          setTxModalOpen(true);
        }}
        onDelete={handleDeleteTx}
      />

      <DebtModal
        open={debtModalOpen}
        editingDebt={editingDebt}
        defaultDirection={debtModalDirection}
        onClose={() => {
          setDebtModalOpen(false);
          setEditingDebt(null);
        }}
        onSubmit={handleSaveDebt}
      />

      <DebtPaymentModal
        debt={payingDebt}
        wallets={wallets}
        onClose={() => setPayingDebt(null)}
        onSubmit={handleRecordDebtPayment}
      />

      {confirmState && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              {confirmState.title}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">{confirmState.description}</p>
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await confirmState.onConfirm();
                    setConfirmState(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                {confirmBusy ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-sm font-medium shadow-md ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <FinanceWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
