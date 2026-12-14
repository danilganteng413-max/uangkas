import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type Debt,
  type PaymentMethod,
  type Wallet,
} from '../types/finance';
import { formatIDR, getTodayDateStr } from '../utils/formatters';

interface DebtPaymentModalProps {
  debt: Debt | null;
  wallets: Wallet[];
  onClose: () => void;
  onSubmit: (input: {
    debt: Debt;
    amount: number;
    date: string;
    paymentMethod: PaymentMethod;
    notes: string;
    recordToCashflow: boolean;
    walletId: string;
    walletName: string;
  }) => Promise<void>;
}

export function DebtPaymentModal({
  debt,
  wallets,
  onClose,
  onSubmit,
}: DebtPaymentModalProps) {
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Transfer Bank');
  const [recordToCashflow, setRecordToCashflow] = useState(true);
  const [walletId, setWalletId] = useState('none');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!debt) return;
    setFormError(null);
    const suggestedInstallment = Math.min(
      debt.remainingAmount,
      Math.max(1, Math.round(debt.totalDue / Math.max(1, debt.installmentCount)))
    );
    setAmountStr(String(suggestedInstallment));
    setDate(getTodayDateStr());
    setPaymentMethod('Transfer Bank');
    setRecordToCashflow(true);
    setWalletId(wallets.length > 0 ? wallets[0].id : 'none');
    setNotes('');
  }, [debt, wallets]);

  if (!debt) return null;

  const suggestedInstallment = Math.min(
    debt.remainingAmount,
    Math.max(1, Math.round(debt.totalDue / Math.max(1, debt.installmentCount)))
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = Math.round(Number(amountStr.replace(/[^\d]/g, '')));
    if (!parsed || parsed <= 0) {
      setFormError('Nominal pembayaran harus lebih besar dari Rp 0.');
      return;
    }
    if (parsed > debt.remainingAmount) {
      setFormError(`Nominal melebihi sisa kewajiban (${formatIDR(debt.remainingAmount)}).`);
      return;
    }

    const selectedWallet = wallets.find((w) => w.id === walletId);
    setSubmitting(true);
    try {
      await onSubmit({
        debt,
        amount: parsed,
        date,
        paymentMethod,
        notes: notes.trim(),
        recordToCashflow,
        walletId: recordToCashflow && selectedWallet ? selectedWallet.id : 'none',
        walletName: recordToCashflow && selectedWallet ? selectedWallet.name : '',
      });
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pay-debt-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              {debt.direction === 'payable' ? 'Catat Pembayaran Hutang' : 'Catat Penerimaan Piutang'}
            </p>
            <h2
              id="pay-debt-title"
              className="font-display text-lg font-semibold text-slate-900 truncate"
            >
              {debt.title} · {debt.counterparty}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4 text-blue-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-sm">
            <span className="text-slate-600">Sisa Belum Lunas</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900">
              {formatIDR(debt.remainingAmount)}
            </span>
          </div>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="pay-amount">
              Nominal Pembayaran (Rp)
            </label>
            <input
              id="pay-amount"
              type="text"
              inputMode="numeric"
              value={amountStr ? Number(amountStr).toLocaleString('id-ID') : ''}
              onChange={(e) => setAmountStr(e.target.value.replace(/[^\d]/g, ''))}
              className="w-full px-3.5 py-2.5 font-mono text-lg font-semibold tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              required
            />
            <div className="flex flex-wrap gap-2 mt-2">
              <button
                type="button"
                onClick={() => setAmountStr(String(suggestedInstallment))}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
              >
                1x Cicilan ({formatIDR(suggestedInstallment)})
              </button>
              <button
                type="button"
                onClick={() => setAmountStr(String(Math.max(1, Math.round(debt.remainingAmount / 2))))}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
              >
                50% Sisa
              </button>
              <button
                type="button"
                onClick={() => setAmountStr(String(debt.remainingAmount))}
                className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap"
              >
                Lunasi Penuh
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="pay-date">
                Tanggal Bayar
              </label>
              <input
                id="pay-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="pay-method">
                Metode Pembayaran
              </label>
              <select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={recordToCashflow}
                onChange={(e) => setRecordToCashflow(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span className="text-sm text-slate-700">
                Catat juga ke arus kas harian & perbarui saldo dompet secara otomatis
              </span>
            </label>

            {recordToCashflow && (
              <div>
                <label
                  className="block text-xs font-medium text-slate-600 mb-1"
                  htmlFor="pay-wallet"
                >
                  Pilih Dompet / Rekening
                </label>
                <select
                  id="pay-wallet"
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg"
                >
                  <option value="none">Tanpa dompet (catat ke arus kas saja)</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatIDR(w.currentBalance)})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="pay-notes">
              Catatan Pembayaran
            </label>
            <input
              id="pay-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: Cicilan ke-3 via mobile banking"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
            >
              {submitting ? 'Memproses...' : 'Simpan Pembayaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
