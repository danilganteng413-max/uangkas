import { useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Database,
  HandCoins,
  Plus,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import type { Debt, Transaction, TransactionType, UserProfile, Wallet } from '../types/finance';
import {
  formatIDR,
  formatIndonesianDate,
  getTodayDateStr,
  getYesterdayDateStr,
  shiftDateStr,
} from '../utils/formatters';
import { CashflowCharts } from './CashflowCharts';

interface DashboardViewProps {
  profile: UserProfile | null;
  wallets: Wallet[];
  transactions: Transaction[];
  debts: Debt[];
  loading: boolean;
  selectedDate: string;
  readOnly?: boolean;
  onSelectDate: (date: string) => void;
  onOpenNewTx: (type: TransactionType, date?: string) => void;
  onInspectTx: (tx: Transaction) => void;
  onSeedSample: () => Promise<void>;
  seeding: boolean;
  onNavigateTab: (tab: 'debts' | 'wallets' | 'expenses' | 'income') => void;
}

export function DashboardView({
  profile,
  wallets,
  transactions,
  debts,
  loading,
  selectedDate,
  readOnly = false,
  onSelectDate,
  onOpenNewTx,
  onInspectTx,
  onSeedSample,
  seeding,
  onNavigateTab,
}: DashboardViewProps) {
  const today = getTodayDateStr();
  const yesterday = getYesterdayDateStr();
  const activeMonth = selectedDate.slice(0, 7);

  const metrics = useMemo(() => {
    const totalWalletBalance = wallets.reduce((acc, w) => acc + w.currentBalance, 0);

    const dayTxs = transactions.filter((t) => t.date === selectedDate);
    const dayExpense = dayTxs
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    const dayIncome = dayTxs
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);

    const monthTxs = transactions.filter((t) => t.date.startsWith(activeMonth));
    const monthExpense = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    const monthIncome = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);

    const activePayables = debts
      .filter((d) => d.direction === 'payable' && d.status !== 'paid')
      .reduce((acc, d) => acc + d.remainingAmount, 0);
    const activeReceivables = debts
      .filter((d) => d.direction === 'receivable' && d.status !== 'paid')
      .reduce((acc, d) => acc + d.remainingAmount, 0);

    return {
      totalWalletBalance,
      dayTxs,
      dayExpense,
      dayIncome,
      monthExpense,
      monthIncome,
      monthNet: monthIncome - monthExpense,
      activePayables,
      activeReceivables,
    };
  }, [wallets, transactions, debts, selectedDate, activeMonth]);

  const dailyTarget = profile?.dailyBudgetTarget || 0;
  const dailyBudgetPct =
    dailyTarget > 0 ? Math.min(100, Math.round((metrics.dayExpense / dailyTarget) * 100)) : 0;
  const dailyRemaining = dailyTarget - metrics.dayExpense;
  const isOverDailyBudget = dailyTarget > 0 && metrics.dayExpense > dailyTarget;
  const isNearDailyBudget = dailyTarget > 0 && !isOverDailyBudget && dailyBudgetPct >= 80;

  const isCompletelyEmpty =
    !readOnly && !loading && transactions.length === 0 && wallets.length === 0 && debts.length === 0;

  return (
    <div className="space-y-5">
      {isCompletelyEmpty && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Mulai Catat Keuangan Harian
            </h2>
            <p className="text-sm text-slate-600">
              Catat transaksi pertama Anda atau muat contoh data simulasi.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Database className="w-4 h-4 text-blue-600" />
              {seeding ? 'Memuat...' : 'Muat Contoh Data'}
            </button>
            <button
              type="button"
              onClick={() => onOpenNewTx('expense', selectedDate)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-white" />
              Catat Pertama
            </button>
          </div>
        </section>
      )}

      {/* Simple 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('wallets')}
          className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Total Saldo</span>
            <WalletIcon className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {loading ? '...' : formatIDR(metrics.totalWalletBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{wallets.length} dompet aktif</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('expenses')}
          className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Keluar ({selectedDate === today ? 'Hari Ini' : formatIndonesianDate(selectedDate, false)})
            </span>
            <ArrowDownRight className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-red-700">
            {loading ? '...' : formatIDR(metrics.dayExpense)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {dailyTarget > 0
              ? isOverDailyBudget
                ? `Lewat ${formatIDR(Math.abs(dailyRemaining))}`
                : `Sisa batas ${formatIDR(dailyRemaining)}`
              : 'Tanpa batas harian'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('income')}
          className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Arus Kas Bulan Ini</span>
            <TrendingUp className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <p
            className={`mt-2 font-mono text-xl font-semibold tabular-nums ${
              metrics.monthNet >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {loading
              ? '...'
              : `${metrics.monthNet >= 0 ? '+' : '-'} ${formatIDR(Math.abs(metrics.monthNet))}`}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums truncate">
            Masuk {formatIDR(metrics.monthIncome)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('debts')}
          className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-4 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">Sisa Hutang</span>
            <HandCoins className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {loading ? '...' : formatIDR(metrics.activePayables)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Piutang: {formatIDR(metrics.activeReceivables)}
          </p>
        </button>
      </section>

      {/* Date Control & Quick Entry */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onSelectDate(today)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  selectedDate === today
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => onSelectDate(yesterday)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  selectedDate === yesterday
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kemarin
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectDate(shiftDateStr(selectedDate, -1))}
                className="p-2 hover:bg-slate-100 border border-slate-200 rounded-lg"
                aria-label="Tanggal sebelumnya"
              >
                <ChevronLeft className="w-4 h-4 text-blue-600" />
              </button>
              <div className="relative flex items-center">
                <Calendar className="w-4 h-4 text-blue-600 absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && onSelectDate(e.target.value)}
                  className="pl-9 pr-3 py-1.5 font-mono text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  aria-label="Pilih tanggal"
                />
              </div>
              <button
                type="button"
                onClick={() => onSelectDate(shiftDateStr(selectedDate, 1))}
                className="p-2 hover:bg-slate-100 border border-slate-200 rounded-lg"
                aria-label="Tanggal berikutnya"
              >
                <ChevronRight className="w-4 h-4 text-blue-600" />
              </button>
            </div>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenNewTx('expense', selectedDate)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <ArrowDownRight className="w-4 h-4 text-blue-600" />
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => onOpenNewTx('income', selectedDate)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <ArrowUpRight className="w-4 h-4 text-blue-600" />
                Pendapatan
              </button>
            </div>
          )}
        </div>

        {dailyTarget > 0 && (
          <div className="pt-2.5 border-t border-slate-200 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">Batas Harian</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isOverDailyBudget
                    ? 'text-red-700'
                    : isNearDailyBudget
                      ? 'text-amber-700'
                      : 'text-slate-800'
                }`}
              >
                {formatIDR(metrics.dayExpense)} / {formatIDR(dailyTarget)} ({dailyBudgetPct}%)
              </span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  isOverDailyBudget
                    ? 'bg-red-600'
                    : isNearDailyBudget
                      ? 'bg-amber-500'
                      : 'bg-blue-600'
                }`}
                style={{ width: `${dailyBudgetPct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Daily Ledger List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Buku Kas · {formatIndonesianDate(selectedDate)}
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {metrics.dayTxs.length} catatan
          </span>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-200">
            {[1, 2, 3].map((n) => (
              <div key={n} className="px-5 py-3.5 flex items-center justify-between animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-4 bg-slate-200 rounded w-20" />
              </div>
            ))}
          </div>
        ) : metrics.dayTxs.length === 0 ? (
          <div className="px-6 py-8 text-center space-y-3">
            <p className="text-sm text-slate-500">
              Tidak ada transaksi pada {formatIndonesianDate(selectedDate)}.
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onOpenNewTx('expense', selectedDate)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-white" />
                Catat Transaksi
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {metrics.dayTxs.map((tx) => {
              const isExp = tx.type === 'expense';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onInspectTx(tx)}
                  className="w-full text-left px-5 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex items-center gap-3.5">
                    <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                      {tx.time}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{tx.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {tx.category}
                        {tx.subcategory ? ` · ${tx.subcategory}` : ''} · {tx.paymentMethod}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
                      isExp ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {isExp ? '-' : '+'} {formatIDR(tx.amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <CashflowCharts
        transactions={transactions}
        anchorDate={selectedDate}
        onSelectDate={onSelectDate}
      />
    </div>
  );
}
