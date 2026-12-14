import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Debt, DebtDirection, DebtPriority } from '../types/finance';
import type { DebtInput } from '../services/financeService';
import { formatIDR, getTodayDateStr, shiftDateStr } from '../utils/formatters';

interface DebtModalProps {
  open: boolean;
  editingDebt?: Debt | null;
  defaultDirection?: DebtDirection;
  onClose: () => void;
  onSubmit: (input: DebtInput, editingDebt?: Debt | null) => Promise<void>;
}

export function DebtModal({
  open,
  editingDebt,
  defaultDirection = 'payable',
  onClose,
  onSubmit,
}: DebtModalProps) {
  const [direction, setDirection] = useState<DebtDirection>(defaultDirection);
  const [counterparty, setCounterparty] = useState('');
  const [title, setTitle] = useState('');
  const [principalStr, setPrincipalStr] = useState('');
  const [interestStr, setInterestStr] = useState('0');
  const [customTotalStr, setCustomTotalStr] = useState('');
  const [installmentCountStr, setInstallmentCountStr] = useState('1');
  const [startDate, setStartDate] = useState(getTodayDateStr());
  const [dueDate, setDueDate] = useState(shiftDateStr(getTodayDateStr(), 30));
  const [priority, setPriority] = useState<DebtPriority>('medium');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingDebt) {
      setDirection(editingDebt.direction);
      setCounterparty(editingDebt.counterparty);
      setTitle(editingDebt.title);
      setPrincipalStr(String(Math.round(editingDebt.principalAmount)));
      setInterestStr(String(editingDebt.interestRate));
      setCustomTotalStr(String(Math.round(editingDebt.totalDue)));
      setInstallmentCountStr(String(editingDebt.installmentCount));
      setStartDate(editingDebt.startDate);
      setDueDate(editingDebt.dueDate);
      setPriority(editingDebt.priority);
      setNotes(editingDebt.notes);
    } else {
      const today = getTodayDateStr();
      setDirection(defaultDirection);
      setCounterparty('');
      setTitle('');
      setPrincipalStr('');
      setInterestStr('0');
      setCustomTotalStr('');
      setInstallmentCountStr('1');
      setStartDate(today);
      setDueDate(shiftDateStr(today, 30));
      setPriority('medium');
      setNotes('');
    }
  }, [open, editingDebt, defaultDirection]);

  if (!open) return null;

  const principalNum = Math.round(Number(principalStr.replace(/[^\d]/g, '')) || 0);
  const interestNum = Math.max(0, Number(interestStr) || 0);
  const computedTotal = Math.round(principalNum * (1 + interestNum / 100));
  const finalTotalDue = customTotalStr
    ? Math.max(principalNum, Math.round(Number(customTotalStr.replace(/[^\d]/g, '')) || 0))
    : computedTotal;
  const tenor = Math.max(1, Math.min(600, Math.round(Number(installmentCountStr) || 1)));
  const perInstallment = finalTotalDue > 0 ? Math.round(finalTotalDue / tenor) : 0;

  const handlePrincipalOrInterestChange = (nextPrincipal: string, nextInterest: string) => {
    setPrincipalStr(nextPrincipal);
    setInterestStr(nextInterest);
    const p = Math.round(Number(nextPrincipal.replace(/[^\d]/g, '')) || 0);
    const r = Math.max(0, Number(nextInterest) || 0);
    setCustomTotalStr(p > 0 ? String(Math.round(p * (1 + r / 100))) : '');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!counterparty.trim()) {
      setFormError('Nama pihak pemberi pinjaman atau peminjam wajib diisi.');
      return;
    }
    if (!title.trim()) {
      setFormError('Judul atau keperluan hutang wajib diisi.');
      return;
    }
    if (principalNum <= 0) {
      setFormError('Pokok hutang harus lebih besar dari Rp 0.');
      return;
    }
    if (editingDebt && finalTotalDue < editingDebt.paidAmount) {
      setFormError(
        `Total kewajiban tidak boleh lebih kecil dari jumlah yang sudah dibayar (${formatIDR(editingDebt.paidAmount)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          direction,
          counterparty: counterparty.trim(),
          title: title.trim(),
          principalAmount: principalNum,
          interestRate: interestNum,
          totalDue: finalTotalDue,
          installmentCount: tenor,
          startDate,
          dueDate,
          priority,
          notes: notes.trim(),
        },
        editingDebt
      );
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data hutang.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debt-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl my-auto overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="debt-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {editingDebt ? 'Ubah Rincian Hutang / Piutang' : 'Catat Hutang atau Piutang Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4 text-blue-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setDirection('payable')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                direction === 'payable'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hutang Saya (Kewajiban)
            </button>
            <button
              type="button"
              onClick={() => setDirection('receivable')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                direction === 'receivable'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Piutang (Tagihan Orang)
            </button>
          </div>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="debt-party">
                {direction === 'payable' ? 'Pemberi Pinjaman / Kreditor' : 'Nama Peminjam'}
              </label>
              <input
                id="debt-party"
                type="text"
                maxLength={80}
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder={direction === 'payable' ? 'Misal: Bank Mandiri, Koperasi' : 'Misal: Budi, Andi'}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="debt-title">
                Keperluan / Judul
              </label>
              <input
                id="debt-title"
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Cicilan Motor, Pinjaman Darurat"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                className="block text-sm font-medium text-slate-700 mb-1"
                htmlFor="debt-principal"
              >
                Pokok Awal (Rp)
              </label>
              <input
                id="debt-principal"
                type="text"
                inputMode="numeric"
                value={principalStr ? Number(principalStr).toLocaleString('id-ID') : ''}
                onChange={(e) =>
                  handlePrincipalOrInterestChange(e.target.value.replace(/[^\d]/g, ''), interestStr)
                }
                placeholder="0"
                className="w-full px-3 py-2 font-mono text-sm tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div>
              <label
                className="block text-sm font-medium text-slate-700 mb-1"
                htmlFor="debt-interest"
              >
                Bunga (%)
              </label>
              <input
                id="debt-interest"
                type="number"
                step="0.1"
                min="0"
                max="1000"
                value={interestStr}
                onChange={(e) => handlePrincipalOrInterestChange(principalStr, e.target.value)}
                className="w-full px-3 py-2 font-mono text-sm tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="debt-total">
                Total Kewajiban (Rp)
              </label>
              <input
                id="debt-total"
                type="text"
                inputMode="numeric"
                value={customTotalStr ? Number(customTotalStr).toLocaleString('id-ID') : ''}
                onChange={(e) => setCustomTotalStr(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={String(computedTotal)}
                className="w-full px-3 py-2 font-mono text-sm font-semibold tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-4 text-sm">
            <div>
              <span className="text-slate-500">Estimasi per termin ({tenor}x cicilan): </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {formatIDR(perInstallment)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600" htmlFor="debt-tenor">
                Tenor (x):
              </label>
              <input
                id="debt-tenor"
                type="number"
                min="1"
                max="600"
                value={installmentCountStr}
                onChange={(e) => setInstallmentCountStr(e.target.value)}
                className="w-20 px-2.5 py-1 font-mono text-sm tabular-nums text-slate-900 bg-white border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="debt-start">
                Tanggal Mulai
              </label>
              <input
                id="debt-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="debt-due">
                Jatuh Tempo
              </label>
              <input
                id="debt-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div>
              <label
                className="block text-sm font-medium text-slate-700 mb-1"
                htmlFor="debt-priority"
              >
                Prioritas
              </label>
              <select
                id="debt-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as DebtPriority)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="high">Prioritas Tinggi</option>
                <option value="medium">Prioritas Sedang</option>
                <option value="low">Prioritas Rendah</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="debt-notes">
              Catatan Perjanjian / Nomor Rekening / Syarat
            </label>
            <textarea
              id="debt-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: Jatuh tempo tiap tanggal 5, transfer ke BCA a.n..."
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? 'Menyimpan...' : editingDebt ? 'Simpan Perubahan' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
