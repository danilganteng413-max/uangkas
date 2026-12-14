import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Globe,
  Plus,
  Trash2,
  Wallet as WalletIcon,
} from 'lucide-react';
import {
  WALLET_TYPE_LABELS,
  type PublicMonitor,
  type UserProfile,
  type Wallet,
  type WalletType,
} from '../types/finance';
import { formatIDR } from '../utils/formatters';

interface WalletAndBudgetViewProps {
  profile: UserProfile | null;
  wallets: Wallet[];
  monitorConfig: PublicMonitor | null;
  readOnly?: boolean;
  onCreateWallet: (input: {
    name: string;
    walletType: WalletType;
    initialBalance: number;
  }) => Promise<void>;
  onUpdateWalletMeta: (
    walletId: string,
    input: { name: string; walletType: WalletType }
  ) => Promise<void>;
  onAdjustWalletBalance: (walletId: string, newBalance: number) => Promise<void>;
  onDeleteWallet: (walletId: string) => Promise<void>;
  onSaveBudgetTargets: (
    displayName: string,
    dailyTarget: number,
    monthlyTarget: number
  ) => Promise<void>;
  onTogglePublicMonitor: (enable: boolean, accountTitle: string) => Promise<void>;
}

export function WalletAndBudgetView({
  profile,
  wallets,
  monitorConfig,
  readOnly = false,
  onCreateWallet,
  onUpdateWalletMeta,
  onAdjustWalletBalance,
  onDeleteWallet,
  onSaveBudgetTargets,
  onTogglePublicMonitor,
}: WalletAndBudgetViewProps) {
  const [name, setName] = useState('');
  const [walletType, setWalletType] = useState<WalletType>('cash');
  const [initialBalanceStr, setInitialBalanceStr] = useState('');
  const [creatingWallet, setCreatingWallet] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<WalletType>('cash');
  const [editBalanceStr, setEditBalanceStr] = useState('');

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [dailyTargetStr, setDailyTargetStr] = useState(
    String(profile?.dailyBudgetTarget ?? 150000)
  );
  const [monthlyTargetStr, setMonthlyTargetStr] = useState(
    String(profile?.monthlyBudgetTarget ?? 4500000)
  );
  const [savingBudget, setSavingBudget] = useState(false);
  const [budgetSavedMsg, setBudgetSavedMsg] = useState(false);

  const [publicTitle, setPublicTitle] = useState(
    monitorConfig?.accountTitle || profile?.displayName || 'Buku Kas Harian'
  );
  const [togglingPublic, setTogglingPublic] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setDailyTargetStr(String(profile.dailyBudgetTarget));
      setMonthlyTargetStr(String(profile.monthlyBudgetTarget));
    }
  }, [profile]);

  useEffect(() => {
    if (monitorConfig?.accountTitle) {
      setPublicTitle(monitorConfig.accountTitle);
    } else if (profile?.displayName) {
      setPublicTitle(profile.displayName);
    }
  }, [monitorConfig, profile]);

  const totalBalance = wallets.reduce((acc, w) => acc + w.currentBalance, 0);
  const isPublic = Boolean(monitorConfig?.isPublic);
  const shareUrl = monitorConfig
    ? `${window.location.origin}/?pantau=${monitorConfig.id}`
    : profile
      ? `${window.location.origin}/?pantau=${profile.uid}`
      : '';

  const handleAddWallet = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const initBal = Math.max(0, Math.round(Number(initialBalanceStr.replace(/[^\d]/g, '')) || 0));
    setCreatingWallet(true);
    try {
      await onCreateWallet({ name: name.trim(), walletType, initialBalance: initBal });
      setName('');
      setInitialBalanceStr('');
    } finally {
      setCreatingWallet(false);
    }
  };

  const startEdit = (w: Wallet) => {
    setEditingId(w.id);
    setEditName(w.name);
    setEditType(w.walletType);
    setEditBalanceStr(String(Math.round(w.currentBalance)));
  };

  const handleSaveEdit = async (w: Wallet) => {
    if (!editName.trim()) return;
    if (editName.trim() !== w.name || editType !== w.walletType) {
      await onUpdateWalletMeta(w.id, { name: editName.trim(), walletType: editType });
    }
    const parsedBal = Math.round(Number(editBalanceStr.replace(/[^\d-]/g, '')) || 0);
    if (parsedBal !== w.currentBalance) {
      await onAdjustWalletBalance(w.id, parsedBal);
    }
    setEditingId(null);
  };

  const handleBudgetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBudget(true);
    setBudgetSavedMsg(false);
    try {
      const daily = Math.max(0, Math.round(Number(dailyTargetStr.replace(/[^\d]/g, '')) || 0));
      const monthly = Math.max(0, Math.round(Number(monthlyTargetStr.replace(/[^\d]/g, '')) || 0));
      await onSaveBudgetTargets(displayName.trim() || 'Pengguna', daily, monthly);
      setBudgetSavedMsg(true);
      setTimeout(() => setBudgetSavedMsg(false), 3000);
    } finally {
      setSavingBudget(false);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard blocked fallback
    }
  };

  return (
    <div className="space-y-6">
      {/* Public Internet Monitoring Panel (Owner Only) */}
      {!readOnly && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-blue-50 rounded-lg shrink-0">
                <Globe className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Pantau Publik Lewat Internet
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Aktifkan agar semua orang dapat memantau saldo, pengeluaran, pendapatan, dan hutang
                  akun ini secara real-time (hanya-baca, tanpa bisa mengubah data).
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={togglingPublic}
              onClick={async () => {
                setTogglingPublic(true);
                try {
                  await onTogglePublicMonitor(!isPublic, publicTitle);
                } finally {
                  setTogglingPublic(false);
                }
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isPublic
                  ? 'bg-slate-900 hover:bg-slate-800 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {togglingPublic
                ? 'Menyinkronkan...'
                : isPublic
                  ? 'Nonaktifkan Pantau Publik'
                  : 'Aktifkan Pantau Publik'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
            <div>
              <label
                className="block text-xs font-medium text-slate-600 mb-1"
                htmlFor="public-title"
              >
                Nama Tampilan Publik
              </label>
              <div className="flex gap-2">
                <input
                  id="public-title"
                  type="text"
                  maxLength={80}
                  value={publicTitle}
                  onChange={(e) => setPublicTitle(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  placeholder="Misal: Kas Operasional / KasHarian"
                />
                {isPublic && (
                  <button
                    type="button"
                    disabled={togglingPublic}
                    onClick={async () => {
                      setTogglingPublic(true);
                      try {
                        await onTogglePublicMonitor(true, publicTitle);
                      } finally {
                        setTogglingPublic(false);
                      }
                    }}
                    className="px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
                  >
                    Perbarui
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1" htmlFor="share-link">
                Tautan Pemantauan Internet {isPublic ? '(Aktif)' : '(Belum Aktif)'}
              </label>
              <div className="flex gap-2">
                <input
                  id="share-link"
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-3 py-2 font-mono text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-blue-600" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-blue-600" />
                      Salin
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={readOnly ? 'lg:col-span-12 space-y-5' : 'lg:col-span-7 space-y-5'}>
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Dompet & Rekening Kas
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Saldo per sumber dana
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-xs text-slate-500 block">Total Gabungan</span>
                <span className="font-mono text-lg font-semibold tabular-nums text-slate-900">
                  {formatIDR(totalBalance)}
                </span>
              </div>
            </div>

            {wallets.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 border-t border-slate-200">
                Belum ada dompet tercatat.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {wallets.map((w) => {
                  const isEditing = !readOnly && editingId === w.id;
                  return (
                    <div
                      key={w.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      {isEditing ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            maxLength={60}
                            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                          />
                          <select
                            value={editType}
                            onChange={(e) => setEditType(e.target.value as WalletType)}
                            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
                          >
                            <option value="cash">Kas Tunai</option>
                            <option value="bank">Rekening Bank</option>
                            <option value="ewallet">E-Wallet</option>
                            <option value="other">Lainnya</option>
                          </select>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={editBalanceStr}
                            onChange={(e) =>
                              setEditBalanceStr(e.target.value.replace(/[^\d-]/g, ''))
                            }
                            className="px-3 py-1.5 font-mono text-sm tabular-nums border border-slate-300 rounded-lg"
                          />
                        </div>
                      ) : (
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="p-2 bg-blue-50 rounded-lg shrink-0">
                            <WalletIcon className="w-4 h-4 text-blue-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{w.name}</p>
                            <p className="text-xs text-slate-500">
                              {WALLET_TYPE_LABELS[w.walletType]} · Awal{' '}
                              <span className="font-mono tabular-nums">
                                {formatIDR(w.initialBalance)}
                              </span>
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        {!isEditing && (
                          <span
                            className={`font-mono text-base font-semibold tabular-nums ${
                              w.currentBalance < 0 ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {formatIDR(w.currentBalance)}
                          </span>
                        )}

                        {!readOnly &&
                          (isEditing ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(w)}
                                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(w)}
                                className="p-1.5 hover:bg-blue-50 rounded-md"
                                aria-label={`Ubah ${w.name}`}
                              >
                                <Edit3 className="w-4 h-4 text-blue-600" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteWallet(w.id)}
                                className="p-1.5 hover:bg-blue-50 rounded-md"
                                aria-label={`Hapus ${w.name}`}
                              >
                                <Trash2 className="w-4 h-4 text-blue-600" />
                              </button>
                            </div>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {!readOnly && (
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-slate-900 mb-3.5">
                Tambah Dompet Baru
              </h3>
              <form
                onSubmit={handleAddWallet}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-5">
                  <label
                    className="block text-xs font-medium text-slate-600 mb-1"
                    htmlFor="new-wallet-name"
                  >
                    Nama Dompet / Bank
                  </label>
                  <input
                    id="new-wallet-name"
                    type="text"
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Misal: BCA, GoPay, Tunai"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div className="sm:col-span-3">
                  <label
                    className="block text-xs font-medium text-slate-600 mb-1"
                    htmlFor="new-wallet-type"
                  >
                    Jenis
                  </label>
                  <select
                    id="new-wallet-type"
                    value={walletType}
                    onChange={(e) => setWalletType(e.target.value as WalletType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="cash">Kas Tunai</option>
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">E-Wallet</option>
                    <option value="other">Lainnya</option>
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <label
                    className="block text-xs font-medium text-slate-600 mb-1"
                    htmlFor="new-wallet-bal"
                  >
                    Saldo Awal (Rp)
                  </label>
                  <input
                    id="new-wallet-bal"
                    type="text"
                    inputMode="numeric"
                    value={
                      initialBalanceStr ? Number(initialBalanceStr).toLocaleString('id-ID') : ''
                    }
                    onChange={(e) => setInitialBalanceStr(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="0"
                    className="w-full px-3 py-2 font-mono text-sm tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-12 pt-1 flex justify-end">
                  <button
                    type="submit"
                    disabled={creatingWallet}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 text-white" />
                    {creatingWallet ? 'Menambahkan...' : 'Tambah Dompet'}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>

        {!readOnly && (
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Target Anggaran</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Batas pengeluaran harian dan bulanan
              </p>
            </div>

            <form onSubmit={handleBudgetSubmit} className="space-y-4 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1" htmlFor="prof-name">
                  Nama Profil
                </label>
                <input
                  id="prof-name"
                  type="text"
                  maxLength={100}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-300 rounded-lg"
                  required
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700 mb-1"
                  htmlFor="daily-target"
                >
                  Target Harian (Rp)
                </label>
                <input
                  id="daily-target"
                  type="text"
                  inputMode="numeric"
                  value={dailyTargetStr ? Number(dailyTargetStr).toLocaleString('id-ID') : ''}
                  onChange={(e) => setDailyTargetStr(e.target.value.replace(/[^\d]/g, ''))}
                  className="w-full px-3 py-2 font-mono text-sm tabular-nums text-slate-900 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label
                  className="block text-sm font-medium text-slate-700 mb-1"
                  htmlFor="monthly-target"
                >
                  Target Bulanan (Rp)
                </label>
                <input
                  id="monthly-target"
                  type="text"
                  inputMode="numeric"
                  value={monthlyTargetStr ? Number(monthlyTargetStr).toLocaleString('id-ID') : ''}
                  onChange={(e) => setMonthlyTargetStr(e.target.value.replace(/[^\d]/g, ''))}
                  className="w-full px-3 py-2 font-mono text-sm tabular-nums text-slate-900 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                {budgetSavedMsg ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700">
                    <Check className="w-4 h-4 text-blue-600" />
                    Tersimpan
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={savingBudget}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {savingBudget ? 'Menyimpan...' : 'Simpan Target'}
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
