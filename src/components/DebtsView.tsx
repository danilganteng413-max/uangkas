import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { fetchDebtPayments } from '../services/financeService';
import type { Debt, DebtDirection, DebtPayment } from '../types/finance';
import {
  exportDebtsToCSV,
  formatIDR,
  formatIndonesianDate,
  getDaysDiffFromToday,
} from '../utils/formatters';

interface DebtsViewProps {
  debts: Debt[];
  loading: boolean;
  readOnly?: boolean;
  onOpenNewDebt: (direction?: DebtDirection) => void;
  onEditDebt: (debt: Debt) => void;
  onPayDebt: (debt: Debt) => void;
  onDeleteDebt: (debt: Debt) => Promise<void>;
}

type DebtTabFilter = 'all' | 'payable' | 'receivable' | 'paid';

export function DebtsView({
  debts,
  loading,
  readOnly = false,
  onOpenNewDebt,
  onEditDebt,
  onPayDebt,
  onDeleteDebt,
}: DebtsViewProps) {
  const [tab, setTab] = useState<DebtTabFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedDebtId, setExpandedDebtId] = useState<string | null>(null);
  const [paymentHistoryMap, setPaymentHistoryMap] = useState<Record<string, DebtPayment[]>>({});
  const [loadingPaymentsId, setLoadingPaymentsId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let remainingPayable = 0;
    let remainingReceivable = 0;
    let totalPaid = 0;
    let overdueCount = 0;

    debts.forEach((d) => {
      totalPaid += d.paidAmount;
      if (d.status !== 'paid') {
        if (d.direction === 'payable') remainingPayable += d.remainingAmount;
        else remainingReceivable += d.remainingAmount;
        if (getDaysDiffFromToday(d.dueDate) < 0) overdueCount += 1;
      }
    });

    return { remainingPayable, remainingReceivable, totalPaid, overdueCount };
  }, [debts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return debts.filter((d) => {
      if (tab === 'payable' && (d.direction !== 'payable' || d.status === 'paid')) return false;
      if (tab === 'receivable' && (d.direction !== 'receivable' || d.status === 'paid'))
        return false;
      if (tab === 'paid' && d.status !== 'paid') return false;
      if (q) {
        const hay = `${d.counterparty} ${d.title} ${d.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [debts, tab, search]);

  const handleToggleHistory = async (debtId: string) => {
    if (expandedDebtId === debtId) {
      setExpandedDebtId(null);
      return;
    }
    setExpandedDebtId(debtId);
    setLoadingPaymentsId(debtId);
    try {
      const list = await fetchDebtPayments(debtId);
      setPaymentHistoryMap((prev) => ({ ...prev, [debtId]: list }));
    } finally {
      setLoadingPaymentsId(null);
    }
  };

  const priorityLabel: Record<Debt['priority'], string> = {
    high: 'Prioritas Tinggi',
    medium: 'Prioritas Sedang',
    low: 'Prioritas Rendah',
  };

  const statusLabel: Record<Debt['status'], string> = {
    active: 'Aktif',
    partial: 'Dicicil',
    paid: 'Lunas',
  };

  return (
    <div className="space-y-5">
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Hutang, Piutang & Cicilan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rincian pokok, bunga, jatuh tempo, dan progres pelunasan
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportDebtsToCSV(filtered, 'kasharian-hutang-piutang.csv')}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-blue-600" />
              Unduh CSV
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onOpenNewDebt(tab === 'receivable' ? 'receivable' : 'payable')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 text-white" />
                Catat Hutang / Piutang
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200">
          <div>
            <span className="text-xs text-slate-500 block">Sisa Hutang</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-red-700 mt-0.5 block">
              {formatIDR(summary.remainingPayable)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Sisa Piutang</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-emerald-700 mt-0.5 block">
              {formatIDR(summary.remainingReceivable)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Sudah Terbayar</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-slate-900 mt-0.5 block">
              {formatIDR(summary.totalPaid)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Lewat Jatuh Tempo</span>
            <span
              className={`font-mono text-lg font-semibold tabular-nums mt-0.5 block ${
                summary.overdueCount > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {summary.overdueCount} catatan
            </span>
          </div>
        </div>
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(
            [
              ['all', 'Semua'],
              ['payable', 'Hutang Saya'],
              ['receivable', 'Piutang'],
              ['paid', 'Lunas'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === key ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pihak atau judul..."
            className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {[1, 2, 3].map((n) => (
            <div key={n} className="p-5 animate-pulse space-y-3">
              <div className="h-4 bg-slate-200 rounded w-1/3" />
              <div className="h-3 bg-slate-100 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-10 text-center space-y-3">
          <p className="text-sm text-slate-600">Belum ada catatan pada filter ini.</p>
          {!readOnly && (
            <button
              type="button"
              onClick={() => onOpenNewDebt('payable')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-white" />
              Catat Hutang / Piutang
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((debt) => {
            const isPayable = debt.direction === 'payable';
            const isPaid = debt.status === 'paid';
            const pct =
              debt.totalDue > 0
                ? Math.min(100, Math.round((debt.paidAmount / debt.totalDue) * 100))
                : 100;
            const daysDiff = getDaysDiffFromToday(debt.dueDate);
            const dueText = isPaid
              ? 'Lunas'
              : daysDiff < 0
                ? `Terlambat ${Math.abs(daysDiff)} hari`
                : daysDiff === 0
                  ? 'Jatuh tempo hari ini'
                  : `${daysDiff} hari lagi`;
            const perInstallment = Math.round(
              debt.totalDue / Math.max(1, debt.installmentCount)
            );
            const isExpanded = expandedDebtId === debt.id;
            const history = paymentHistoryMap[debt.id] || [];

            return (
              <article
                key={debt.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-slate-500">
                        <span className={isPayable ? 'font-medium text-red-700' : 'font-medium text-emerald-700'}>
                          {isPayable ? 'Hutang Saya' : 'Piutang'}
                        </span>
                        {' · '}
                        <span>{debt.counterparty}</span>
                        {' · '}
                        <span>{priorityLabel[debt.priority]}</span>
                        {' · '}
                        <span>Status: {statusLabel[debt.status]}</span>
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900">
                        {debt.title}
                      </h3>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        Jatuh tempo {formatIndonesianDate(debt.dueDate, false)} ·{' '}
                        <span
                          className={
                            !isPaid && daysDiff < 0
                              ? 'font-semibold text-red-700'
                              : !isPaid && daysDiff <= 5
                                ? 'font-semibold text-amber-700'
                                : 'text-slate-600'
                          }
                        >
                          {dueText}
                        </span>
                      </p>
                    </div>

                    {!readOnly && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => onPayDebt(debt)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
                          >
                            <CreditCard className="w-3.5 h-3.5 text-white" />
                            {isPayable ? 'Bayar' : 'Terima'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleHistory(debt.id)}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
                        >
                          Riwayat
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
                          )}
                        </button>
                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => onEditDebt(debt)}
                            className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                            aria-label={`Ubah ${debt.title}`}
                          >
                            <Edit3 className="w-4 h-4 text-blue-600" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteDebt(debt)}
                          className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
                          aria-label={`Hapus ${debt.title}`}
                        >
                          <Trash2 className="w-4 h-4 text-blue-600" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-500 block">Pokok ({debt.interestRate}%)</span>
                      <span className="font-mono font-medium tabular-nums text-slate-900 text-sm mt-0.5 block">
                        {formatIDR(debt.principalAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Total</span>
                      <span className="font-mono font-medium tabular-nums text-slate-900 text-sm mt-0.5 block">
                        {formatIDR(debt.totalDue)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Terbayar</span>
                      <span className="font-mono font-medium tabular-nums text-emerald-700 text-sm mt-0.5 block">
                        {formatIDR(debt.paidAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Sisa</span>
                      <span
                        className={`font-mono font-semibold tabular-nums text-sm mt-0.5 block ${
                          isPaid ? 'text-emerald-700' : isPayable ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {formatIDR(debt.remainingAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Tenor ({debt.installmentCount}x)</span>
                      <span className="font-mono font-medium tabular-nums text-slate-900 text-sm mt-0.5 block">
                        {formatIDR(perInstallment)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Progres</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-800">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isPaid ? 'bg-emerald-600' : 'bg-blue-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {debt.notes && <p className="text-xs text-slate-600">{debt.notes}</p>}
                </div>

                {isExpanded && !readOnly && (
                  <div className="bg-slate-50 border-t border-slate-200 px-5 py-3.5 space-y-2.5">
                    <h4 className="text-xs font-semibold text-slate-700">Riwayat Pembayaran</h4>
                    {loadingPaymentsId === debt.id ? (
                      <p className="text-xs text-slate-500">Memuat riwayat...</p>
                    ) : history.length === 0 ? (
                      <p className="text-xs text-slate-500">Belum ada pembayaran tercatat.</p>
                    ) : (
                      <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
                        {history.map((pay) => (
                          <div
                            key={pay.id}
                            className="px-4 py-2 flex items-center justify-between gap-4 text-xs"
                          >
                            <div>
                              <span className="font-mono tabular-nums text-slate-800 font-medium">
                                {formatIndonesianDate(pay.date, false)}
                              </span>
                              <span className="text-slate-500">
                                {' · '}
                                {pay.paymentMethod}
                                {pay.notes ? ` · ${pay.notes}` : ''}
                              </span>
                            </div>
                            <span className="font-mono font-semibold tabular-nums text-emerald-700 shrink-0">
                              {formatIDR(pay.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
