import { useMemo, useState } from 'react';
import type { Transaction } from '../types/finance';
import {
  formatIDR,
  formatIDRCompact,
  formatIndonesianDate,
  shiftDateStr,
} from '../utils/formatters';

interface CashflowChartsProps {
  transactions: Transaction[];
  anchorDate: string;
  onSelectDate: (date: string) => void;
}

export function CashflowCharts({
  transactions,
  anchorDate,
  onSelectDate,
}: CashflowChartsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // 14-day window ending on anchorDate
  const dailySeries = useMemo(() => {
    const days: { date: string; shortLabel: string; income: number; expense: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = shiftDateStr(anchorDate, -i);
      const dayPart = d.slice(8, 10);
      days.push({ date: d, shortLabel: dayPart, income: 0, expense: 0 });
    }
    const map = new Map(days.map((d) => [d.date, d]));
    transactions.forEach((tx) => {
      const slot = map.get(tx.date);
      if (!slot) return;
      if (tx.type === 'income') slot.income += tx.amount;
      else slot.expense += tx.amount;
    });
    return days;
  }, [transactions, anchorDate]);

  const maxVal = useMemo(() => {
    let m = 100000;
    dailySeries.forEach((d) => {
      if (d.income > m) m = d.income;
      if (d.expense > m) m = d.expense;
    });
    return m;
  }, [dailySeries]);

  // Month-to-anchor category breakdown for expenses
  const activeMonth = anchorDate.slice(0, 7);
  const categoryStats = useMemo(() => {
    const monthExpenses = transactions.filter(
      (t) => t.type === 'expense' && t.date.startsWith(activeMonth)
    );
    const total = monthExpenses.reduce((acc, t) => acc + t.amount, 0);
    const essentialTotal = monthExpenses
      .filter((t) => t.isEssential)
      .reduce((acc, t) => acc + t.amount, 0);

    const byCat = new Map<string, number>();
    monthExpenses.forEach((t) => {
      byCat.set(t.category, (byCat.get(t.category) || 0) + t.amount);
    });

    const items = Array.from(byCat.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    return { total, essentialTotal, nonEssentialTotal: total - essentialTotal, items };
  }, [transactions, activeMonth]);

  const hoveredDay = hoveredIdx !== null ? dailySeries[hoveredIdx] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 14-day Cashflow Bar Chart */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Tren Arus Kas 14 Hari Terakhir
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik batang tanggal untuk meninjau buku kas hari tersebut
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
              Pendapatan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
              Pengeluaran
            </span>
          </div>
        </div>

        <div className="relative h-56 flex items-end gap-1.5 pt-6 pb-1 border-b border-slate-200">
          {hoveredDay && (
            <div className="absolute top-0 right-0 bg-slate-900 text-white text-xs rounded-lg px-3 py-2 z-10 pointer-events-none space-y-0.5">
              <p className="font-medium text-slate-200">{formatIndonesianDate(hoveredDay.date)}</p>
              <p className="font-mono tabular-nums text-emerald-300">
                Masuk: {formatIDR(hoveredDay.income)}
              </p>
              <p className="font-mono tabular-nums text-red-300">
                Keluar: {formatIDR(hoveredDay.expense)}
              </p>
            </div>
          )}

          {dailySeries.map((day, idx) => {
            const incHeight = Math.round((day.income / maxVal) * 100);
            const expHeight = Math.round((day.expense / maxVal) * 100);
            const isSelected = day.date === anchorDate;

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectDate(day.date)}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`flex-1 h-full flex flex-col justify-end items-center gap-1.5 group rounded-md px-0.5 transition-colors ${
                  isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                }`}
                title={`${formatIndonesianDate(day.date)} · Masuk ${formatIDRCompact(day.income)} · Keluar ${formatIDRCompact(day.expense)}`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-0.5 pt-2">
                  <div
                    className="w-2 sm:w-2.5 bg-emerald-600 rounded-t-xs transition-all"
                    style={{ height: day.income > 0 ? `${Math.max(4, incHeight)}%` : '2px', opacity: day.income > 0 ? 1 : 0.15 }}
                  />
                  <div
                    className="w-2 sm:w-2.5 bg-red-600 rounded-t-xs transition-all"
                    style={{ height: day.expense > 0 ? `${Math.max(4, expHeight)}%` : '2px', opacity: day.expense > 0 ? 1 : 0.15 }}
                  />
                </div>
                <span
                  className={`font-mono text-[11px] tabular-nums pb-1 ${
                    isSelected ? 'font-bold text-blue-700' : 'text-slate-500'
                  }`}
                >
                  {day.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Expense Category Breakdown */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Komposisi Pengeluaran Bulan Ini
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total keluar: <span className="font-mono tabular-nums font-medium text-slate-700">{formatIDR(categoryStats.total)}</span>
              </p>
            </div>
          </div>

          {categoryStats.items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada pengeluaran tercatat pada bulan ini.
            </div>
          ) : (
            <div className="space-y-3">
              {categoryStats.items.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-slate-800 truncate">{item.category}</span>
                    <span className="font-mono tabular-nums text-slate-600 shrink-0">
                      {formatIDR(item.amount)} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.max(2, item.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-slate-500 block">Kebutuhan Pokok</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900 text-sm">
              {formatIDR(categoryStats.essentialTotal)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Keinginan / Gaya Hidup</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900 text-sm">
              {formatIDR(categoryStats.nonEssentialTotal)}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
