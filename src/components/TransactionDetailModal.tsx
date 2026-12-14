import { Edit3, Trash2, X } from 'lucide-react';
import type { Transaction } from '../types/finance';
import { formatIDR, formatIndonesianDate } from '../utils/formatters';

interface TransactionDetailModalProps {
  tx: Transaction | null;
  readOnly?: boolean;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => Promise<void>;
}

export function TransactionDetailModal({
  tx,
  readOnly = false,
  onClose,
  onEdit,
  onDelete,
}: TransactionDetailModalProps) {
  if (!tx) return null;

  const isExpense = tx.type === 'expense';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-detail-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">
              {isExpense ? 'Rincian Pengeluaran' : 'Rincian Pendapatan'} ·{' '}
              {formatIndonesianDate(tx.date)} · {tx.time}
            </p>
            <h2
              id="tx-detail-title"
              className="font-display text-lg font-semibold text-slate-900 truncate mt-0.5"
            >
              {tx.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-blue-50 rounded-lg transition-colors shrink-0"
            aria-label="Tutup rincian"
          >
            <X className="w-4 h-4 text-blue-600" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="pb-4 border-b border-slate-200 flex items-baseline justify-between gap-4">
            <span className="text-sm text-slate-600">Nominal Transaksi</span>
            <span
              className={`font-mono text-2xl font-semibold tabular-nums ${
                isExpense ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {isExpense ? '-' : '+'} {formatIDR(tx.amount)}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Kategori</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{tx.category}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Subkategori</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{tx.subcategory || '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Metode Pembayaran</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{tx.paymentMethod}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Dompet / Rekening</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {tx.walletName || 'Tidak ditautkan'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Sifat Transaksi</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {isExpense
                  ? tx.isEssential
                    ? 'Kebutuhan Pokok'
                    : 'Keinginan / Gaya Hidup'
                  : tx.isEssential
                    ? 'Pendapatan Tetap'
                    : 'Pendapatan Tambahan'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Tag</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {tx.tags.length > 0 ? tx.tags.join(' · ') : '-'}
              </dd>
            </div>
          </dl>

          <div className="pt-2 border-t border-slate-200">
            <p className="text-xs text-slate-500 mb-1">Catatan Lengkap</p>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {tx.notes || 'Tidak ada catatan tambahan.'}
            </p>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          {!readOnly ? (
            <button
              type="button"
              onClick={async () => {
                await onDelete(tx);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4 text-blue-600" />
              Hapus
            </button>
          ) : (
            <span className="text-xs text-slate-500">Mode pantau hanya-baca</span>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Tutup
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(tx);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Edit3 className="w-4 h-4 text-white" />
                Ubah
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
