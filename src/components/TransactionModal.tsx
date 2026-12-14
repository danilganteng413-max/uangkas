import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type PaymentMethod,
  type Transaction,
  type TransactionType,
  type Wallet,
} from '../types/finance';
import type { TransactionInput } from '../services/financeService';
import {
  formatIDR,
  getCurrentTimeStr,
  getTodayDateStr,
  parseTagsInput,
} from '../utils/formatters';

interface TransactionModalProps {
  open: boolean;
  initialType?: TransactionType;
  initialDate?: string;
  editingTx?: Transaction | null;
  wallets: Wallet[];
  onClose: () => void;
  onSubmit: (input: TransactionInput, editingTx?: Transaction | null) => Promise<void>;
}

const QUICK_AMOUNTS = [15000, 25000, 50000, 100000, 250000, 500000];

export function TransactionModal({
  open,
  initialType = 'expense',
  initialDate,
  editingTx,
  wallets,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(initialDate || getTodayDateStr());
  const [time, setTime] = useState(getCurrentTimeStr());
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [title, setTitle] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [walletId, setWalletId] = useState('none');
  const [isEssential, setIsEssential] = useState(true);
  const [tagsText, setTagsText] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (editingTx) {
      setType(editingTx.type);
      setAmountStr(String(Math.round(editingTx.amount)));
      setDate(editingTx.date);
      setTime(editingTx.time);
      setCategory(editingTx.category);
      setSubcategory(editingTx.subcategory);
      setTitle(editingTx.title);
      setPaymentMethod(editingTx.paymentMethod);
      setWalletId(editingTx.walletId || 'none');
      setIsEssential(editingTx.isEssential);
      setTagsText(editingTx.tags.join(', '));
      setNotes(editingTx.notes);
    } else {
      const catMap = initialType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
      const firstCat = Object.keys(catMap)[0];
      const firstSub = catMap[firstCat]?.[0] || '';
      setType(initialType);
      setAmountStr('');
      setDate(initialDate || getTodayDateStr());
      setTime(getCurrentTimeStr());
      setCategory(firstCat);
      setSubcategory(firstSub);
      setTitle('');
      setPaymentMethod(wallets.length > 0 && wallets[0].walletType === 'bank' ? 'Transfer Bank' : 'Tunai');
      setWalletId(wallets.length > 0 ? wallets[0].id : 'none');
      setIsEssential(true);
      setTagsText('');
      setNotes('');
    }
  }, [open, editingTx, initialType, initialDate, wallets]);

  if (!open) return null;

  const categoryMap = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const categoryKeys = Object.keys(categoryMap);
  const activeSubcategories = categoryMap[category] || [];

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const nextMap = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    const firstCat = Object.keys(nextMap)[0];
    setCategory(firstCat);
    setSubcategory(nextMap[firstCat]?.[0] || '');
  };

  const handleCategoryChange = (nextCat: string) => {
    setCategory(nextCat);
    const subs = categoryMap[nextCat] || [];
    setSubcategory(subs[0] || '');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = Math.round(Number(amountStr.replace(/[^\d]/g, '')));
    if (!parsedAmount || parsedAmount <= 0) {
      setFormError('Nominal harus lebih besar dari Rp 0.');
      return;
    }
    if (!title.trim()) {
      setFormError('Judul atau keterangan singkat wajib diisi.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError('Format tanggal tidak valid.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(time)) {
      setFormError('Format jam tidak valid.');
      return;
    }

    const selectedWallet = wallets.find((w) => w.id === walletId);
    setSubmitting(true);
    try {
      await onSubmit(
        {
          type,
          amount: parsedAmount,
          date,
          time,
          category: category || categoryKeys[0],
          subcategory,
          title: title.trim(),
          paymentMethod,
          walletId: selectedWallet ? selectedWallet.id : 'none',
          walletName: selectedWallet ? selectedWallet.name : '',
          notes: notes.trim(),
          isEssential,
          tags: parseTagsInput(tagsText),
        },
        editingTx
      );
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl my-auto overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="tx-modal-title" className="font-display text-lg font-semibold text-slate-900">
            {editingTx ? 'Ubah Rincian Transaksi' : 'Catat Transaksi Harian'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4 text-blue-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Segmented Type Selector */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pengeluaran (Keluar)
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                type === 'income'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pendapatan (Masuk)
            </button>
          </div>

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {formError}
            </div>
          )}

          {/* Nominal + Quick Amounts */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700" htmlFor="tx-amount">
              Nominal (Rupiah)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-500">
                Rp
              </span>
              <input
                id="tx-amount"
                type="text"
                inputMode="numeric"
                value={amountStr ? Number(amountStr).toLocaleString('id-ID') : ''}
                onChange={(e) => setAmountStr(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="0"
                className="w-full pl-11 pr-4 py-2.5 font-mono text-lg font-semibold tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                required
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountStr(String(amt))}
                  className="px-2.5 py-1 text-xs font-mono tabular-nums text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {formatIDR(amt)}
                </button>
              ))}
            </div>
          </div>

          {/* Title & Date/Time */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-title">
                Judul / Item Transaksi
              </label>
              <input
                id="tx-title"
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  type === 'expense' ? 'Misal: Makan siang, Isi bensin' : 'Misal: Gaji bulanan, Fee proyek'
                }
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-date">
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-time">
                Jam
              </label>
              <input
                id="tx-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-2.5 py-2 font-mono text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>
          </div>

          {/* Category & Subcategory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-cat">
                Kategori Utama
              </label>
              <select
                id="tx-cat"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {categoryKeys.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-subcat">
                Subkategori Rinci
              </label>
              <input
                id="tx-subcat"
                type="text"
                maxLength={60}
                list="subcat-suggestions"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Pilih atau ketik rincian"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <datalist id="subcat-suggestions">
                {activeSubcategories.map((sub) => (
                  <option key={sub} value={sub} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Payment Method & Wallet */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-method">
                Metode Pembayaran
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-wallet">
                Dompet / Rekening Terkait
              </label>
              <select
                id="tx-wallet"
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="none">Tanpa dompet (catat saja)</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatIDR(w.currentBalance)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Nature (Essential vs Discretionary) & Tags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                {type === 'expense' ? 'Sifat Pengeluaran' : 'Sifat Pendapatan'}
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setIsEssential(true)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    isEssential
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {type === 'expense' ? 'Kebutuhan Pokok' : 'Pendapatan Tetap'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEssential(false)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    !isEssential
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {type === 'expense' ? 'Keinginan' : 'Tambahan'}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-tags">
                Tag (pisahkan dengan koma, maks 5)
              </label>
              <input
                id="tx-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Misal: kantor, rutin, mendesak"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="tx-notes">
              Catatan Rinci / Nama Toko / Keterangan Tambahan
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detail barang, lokasi, nomor struk, atau keterangan tambahan..."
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
              {submitting ? 'Menyimpan...' : editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
