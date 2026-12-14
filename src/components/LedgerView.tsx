import { useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import {
  exportTransactionsToCSV,
  formatIDR,
  formatIndonesianDate,
  formatMonthLabel,
  getCurrentMonthPrefix,
} from '../utils/formatters';

interface LedgerViewProps {
  mode: 'expense' | 'income' | 'all';
  transactions: Transaction[];
  loading: boolean;
  readOnly?: boolean;
  onOpenNew: (type: TransactionType) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => Promise<void>;
  onInspect: (tx: Transaction) => void;
}

export function LedgerView({
  mode,
  transactions,
  loading,
  readOnly = false,
  onOpenNew,
  onEdit,
  onDelete,
  onInspect,
}: LedgerViewProps) {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>(getCurrentMonthPrefix());
  const [specificDate, setSpecificDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [natureFilter, setNatureFilter] = useState<'all' | 'essential' | 'optional'>('all');

  const baseTransactions = useMemo(() => {
    if (mode === 'all') return transactions;
    return transactions.filter((t) => t.type === mode);
  }, [transactions, mode]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    set.add(getCurrentMonthPrefix());
    baseTransactions.forEach((t) => set.add(t.date.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [baseTransactions]);

  const categoriesList = useMemo(() => {
    if (mode === 'expense') return Object.keys(EXPENSE_CATEGORIES);
    if (mode === 'income') return Object.keys(INCOME_CATEGORIES);
    return Array.from(
      new Set([...Object.keys(EXPENSE_CATEGORIES), ...Object.keys(INCOME_CATEGORIES)])
    );
  }, [mode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseTransactions.filter((t) => {
      if (specificDate) {
        if (t.date !== specificDate) return false;
      } else if (monthFilter !== 'ALL') {
        if (!t.date.startsWith(monthFilter)) return false;
      }
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (methodFilter !== 'ALL' && t.paymentMethod !== methodFilter) return false;
      if (natureFilter === 'essential' && !t.isEssential) return false;
      if (natureFilter === 'optional' && t.isEssential) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.subcategory} ${t.notes} ${t.walletName} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [baseTransactions, search, monthFilter, specificDate, categoryFilter, methodFilter, natureFilter]);

  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let essentialTotal = 0;
    filtered.forEach((t) => {
      if (t.type === 'income') totalIn += t.amount;
      else totalOut += t.amount;
      if (t.isEssential) essentialTotal += t.amount;
    });
    const activeTotal = mode === 'income' ? totalIn : mode === 'expense' ? totalOut : totalIn - totalOut;
    const avg = filtered.length > 0 ? Math.round((totalIn + totalOut) / filtered.length) : 0;
    return {
      totalIn,
      totalOut,
      activeTotal,
      essentialTotal,
      optionalTotal: totalIn + totalOut - essentialTotal,
      avg,
    };
  }, [filtered, mode]);

  const titleLabel =
    mode === 'expense'
      ? 'Pengeluaran Rinci'
      : mode === 'income'
        ? 'Pendapatan Rinci'
        : 'Semua Riwayat Arus Kas';

  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">{titleLabel}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {filtered.length} catatan ditampilkan
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportTransactionsToCSV(
                  filtered,
                  `kasharian-${mode}-${specificDate || monthFilter}.csv`
                )
              }
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-blue-600" />
              Unduh CSV
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onOpenNew(mode === 'income' ? 'income' : 'expense')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 text-white" />
                {mode === 'income' ? 'Tambah Pendapatan' : 'Tambah Pengeluaran'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200">
          <div>
            <span className="text-xs text-slate-500 block">
              {mode === 'expense'
                ? 'Total Pengeluaran'
                : mode === 'income'
                  ? 'Total Pendapatan'
                  : 'Selisih Bersih'}
            </span>
            <span
              className={`font-mono text-lg font-semibold tabular-nums mt-0.5 block ${
                mode === 'expense'
                  ? 'text-red-700'
                  : mode === 'income'
                    ? 'text-emerald-700'
                    : summary.activeTotal >= 0
                      ? 'text-emerald-700'
                      : 'text-red-700'
              }`}
            >
              {formatIDR(Math.abs(summary.activeTotal))}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Rata-rata</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900 mt-0.5 block">
              {formatIDR(summary.avg)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">
              {mode === 'income' ? 'Tetap' : 'Kebutuhan Pokok'}
            </span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900 mt-0.5 block">
              {formatIDR(summary.essentialTotal)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">
              {mode === 'income' ? 'Tambahan' : 'Keinginan'}
            </span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900 mt-0.5 block">
              {formatIDR(summary.optionalTotal)}
            </span>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, kategori, catatan..."
            className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <select
          value={monthFilter}
          onChange={(e) => {
            setMonthFilter(e.target.value);
            setSpecificDate('');
          }}
          className="px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg"
          aria-label="Filter bulan"
        >
          <option value="ALL">Semua Bulan</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={specificDate}
          onChange={(e) => setSpecificDate(e.target.value)}
          className="px-3 py-2 font-mono text-sm text-slate-900 bg-white border border-slate-200 rounded-lg"
          aria-label="Filter tanggal"
        />

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg"
          aria-label="Filter kategori"
        >
          <option value="ALL">Semua Kategori</option>
          {categoriesList.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
          className="px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg"
          aria-label="Filter metode bayar"
        >
          <option value="ALL">Semua Metode</option>
          {PAYMENT_METHODS.map((pm) => (
            <option key={pm} value={pm}>
              {pm}
            </option>
          ))}
        </select>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setNatureFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              natureFilter === 'all' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            Semua Sifat
          </button>
          <button
            type="button"
            onClick={() => setNatureFilter('essential')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              natureFilter === 'essential' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            {mode === 'income' ? 'Tetap' : 'Pokok'}
          </button>
          <button
            type="button"
            onClick={() => setNatureFilter('optional')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              natureFilter === 'optional' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            {mode === 'income' ? 'Tambahan' : 'Keinginan'}
          </button>
        </div>

        {specificDate && (
          <button
            type="button"
            onClick={() => setSpecificDate('')}
            className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap"
          >
            Hapus filter tanggal ({formatIndonesianDate(specificDate, false)})
          </button>
        )}
      </div>

      {/* Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-200">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="px-5 py-3.5 flex items-center justify-between animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-4 bg-slate-200 rounded w-24" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-3">
            <p className="text-sm text-slate-600">Tidak ada catatan yang sesuai filter.</p>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onOpenNew(mode === 'income' ? 'income' : 'expense')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-4 h-4 text-white" />
                Catat Baru
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Waktu</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4 whitespace-nowrap">Kategori</th>
                  <th className="py-3 px-4 whitespace-nowrap">Metode</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Nominal</th>
                  {!readOnly && <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((tx) => {
                  const isExp = tx.type === 'expense';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap align-top">
                        <div>{tx.date}</div>
                        <div className="text-slate-400">{tx.time}</div>
                      </td>
                      <td className="py-3 px-4 align-top max-w-xs">
                        <button
                          type="button"
                          onClick={() => onInspect(tx)}
                          className="text-left font-medium text-slate-900 hover:text-blue-600 transition-colors block truncate max-w-full"
                        >
                          {tx.title}
                        </button>
                        <div className="text-xs text-slate-500 truncate mt-0.5">
                          {tx.notes || (tx.tags.length > 0 ? tx.tags.join(', ') : '-')}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="text-slate-800">{tx.category}</div>
                        {tx.subcategory && (
                          <div className="text-xs text-slate-500">{tx.subcategory}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="text-slate-800">{tx.paymentMethod}</div>
                        <div className="text-xs text-slate-500">{tx.walletName || '-'}</div>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap align-top ${
                          isExp ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {isExp ? '-' : '+'} {formatIDR(tx.amount)}
                      </td>
                      {!readOnly && (
                        <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              className="p-1.5 hover:bg-blue-50 rounded-md transition-colors"
                              aria-label={`Ubah ${tx.title}`}
                            >
                              <Edit3 className="w-4 h-4 text-blue-600" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(tx)}
                              className="p-1.5 hover:bg-blue-50 rounded-md transition-colors"
                              aria-label={`Hapus ${tx.title}`}
                            >
                              <Trash2 className="w-4 h-4 text-blue-600" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
