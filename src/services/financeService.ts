import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Debt,
  DebtDirection,
  DebtPayment,
  DebtPriority,
  PaymentMethod,
  Transaction,
  TransactionType,
  UserProfile,
  Wallet,
  WalletType,
} from '../types/finance';
import { getCurrentTimeStr, getTodayDateStr, sanitizeId, sanitizeStr, shiftDateStr } from '../utils/formatters';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Pengguna belum masuk.');
  }
  return uid;
}

// =========================================================
// User Profile & Budget Settings
// =========================================================

export async function ensureUserProfile(displayName: string): Promise<UserProfile> {
  const uid = requireUid();
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      uid,
      displayName: sanitizeStr(displayName || 'Pengguna KasHarian', 100) || 'Pengguna KasHarian',
      dailyBudgetTarget: 150000,
      monthlyBudgetTarget: 4500000,
      currency: 'IDR' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: payload.uid,
      displayName: payload.displayName,
      dailyBudgetTarget: payload.dailyBudgetTarget,
      monthlyBudgetTarget: payload.monthlyBudgetTarget,
      currency: 'IDR',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserBudgetTargets(
  displayName: string,
  dailyBudgetTarget: number,
  monthlyBudgetTarget: number
): Promise<void> {
  const uid = requireUid();
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await updateDoc(ref, {
      displayName: sanitizeStr(displayName || 'Pengguna KasHarian', 100) || 'Pengguna KasHarian',
      dailyBudgetTarget: Math.max(0, Math.round(dailyBudgetTarget)),
      monthlyBudgetTarget: Math.max(0, Math.round(monthlyBudgetTarget)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================
// Wallets
// =========================================================

export async function fetchWallets(): Promise<Wallet[]> {
  const uid = requireUid();
  const path = 'wallets';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Wallet, 'id'>) }));
    return items.sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWallet(input: {
  name: string;
  walletType: WalletType;
  initialBalance: number;
}): Promise<string> {
  const uid = requireUid();
  const colRef = collection(db, 'wallets');
  const newDoc = doc(colRef);
  const path = `wallets/${newDoc.id}`;
  const initialBalance = Math.max(0, Math.round(input.initialBalance));
  try {
    await setDoc(newDoc, {
      ownerId: uid,
      name: sanitizeStr(input.name, 60) || 'Dompet Baru',
      walletType: input.walletType,
      initialBalance,
      currentBalance: initialBalance,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newDoc.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWalletMeta(
  walletId: string,
  input: { name: string; walletType: WalletType }
): Promise<void> {
  requireUid();
  const path = `wallets/${walletId}`;
  try {
    await updateDoc(doc(db, 'wallets', walletId), {
      name: sanitizeStr(input.name, 60) || 'Dompet',
      walletType: input.walletType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adjustWalletBalance(walletId: string, newBalance: number): Promise<void> {
  requireUid();
  const path = `wallets/${walletId}`;
  try {
    await updateDoc(doc(db, 'wallets', walletId), {
      currentBalance: Math.round(newBalance),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWallet(walletId: string): Promise<void> {
  requireUid();
  const path = `wallets/${walletId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'wallets', walletId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Transactions (Pengeluaran & Pendapatan)
// =========================================================

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  date: string;
  time: string;
  category: string;
  subcategory: string;
  title: string;
  paymentMethod: PaymentMethod;
  walletId: string;
  walletName: string;
  notes: string;
  isEssential: boolean;
  tags: string[];
}

export async function fetchTransactions(maxRows = 500): Promise<Transaction[]> {
  const uid = requireUid();
  const path = 'transactions';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }));
    return items.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.time.localeCompare(a.time);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTransaction(input: TransactionInput): Promise<string> {
  const uid = requireUid();
  const colRef = collection(db, 'transactions');
  const newTxRef = doc(colRef);
  const path = `transactions/${newTxRef.id}`;
  const cleanAmount = Math.max(1, Math.round(input.amount));
  const cleanWalletId = sanitizeId(input.walletId);

  try {
    const batch = writeBatch(db);
    batch.set(newTxRef, {
      ownerId: uid,
      type: input.type,
      amount: cleanAmount,
      date: input.date,
      time: input.time,
      category: sanitizeStr(input.category, 50) || 'Lainnya',
      subcategory: sanitizeStr(input.subcategory, 60),
      title: sanitizeStr(input.title, 100) || 'Transaksi',
      paymentMethod: input.paymentMethod,
      walletId: cleanWalletId,
      walletName: cleanWalletId === 'none' ? '' : sanitizeStr(input.walletName, 60),
      notes: sanitizeStr(input.notes, 500),
      isEssential: Boolean(input.isEssential),
      tags: input.tags.map((t) => sanitizeStr(t, 24)).filter(Boolean).slice(0, 5),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (cleanWalletId !== 'none') {
      const delta = input.type === 'income' ? cleanAmount : -cleanAmount;
      batch.update(doc(db, 'wallets', cleanWalletId), {
        currentBalance: increment(delta),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return newTxRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  existingTx: Transaction,
  input: TransactionInput
): Promise<void> {
  requireUid();
  const path = `transactions/${existingTx.id}`;
  const cleanAmount = Math.max(1, Math.round(input.amount));
  const newWalletId = sanitizeId(input.walletId);
  const oldWalletId = sanitizeId(existingTx.walletId);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'transactions', existingTx.id), {
      type: input.type,
      amount: cleanAmount,
      date: input.date,
      time: input.time,
      category: sanitizeStr(input.category, 50) || 'Lainnya',
      subcategory: sanitizeStr(input.subcategory, 60),
      title: sanitizeStr(input.title, 100) || 'Transaksi',
      paymentMethod: input.paymentMethod,
      walletId: newWalletId,
      walletName: newWalletId === 'none' ? '' : sanitizeStr(input.walletName, 60),
      notes: sanitizeStr(input.notes, 500),
      isEssential: Boolean(input.isEssential),
      tags: input.tags.map((t) => sanitizeStr(t, 24)).filter(Boolean).slice(0, 5),
      updatedAt: serverTimestamp(),
    });

    const oldImpact = existingTx.type === 'income' ? existingTx.amount : -existingTx.amount;
    const newImpact = input.type === 'income' ? cleanAmount : -cleanAmount;

    if (oldWalletId === newWalletId && oldWalletId !== 'none') {
      const netDelta = newImpact - oldImpact;
      if (netDelta !== 0) {
        batch.update(doc(db, 'wallets', oldWalletId), {
          currentBalance: increment(netDelta),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      if (oldWalletId !== 'none') {
        batch.update(doc(db, 'wallets', oldWalletId), {
          currentBalance: increment(-oldImpact),
          updatedAt: serverTimestamp(),
        });
      }
      if (newWalletId !== 'none') {
        batch.update(doc(db, 'wallets', newWalletId), {
          currentBalance: increment(newImpact),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(tx: Transaction): Promise<void> {
  requireUid();
  const path = `transactions/${tx.id}`;
  const cleanWalletId = sanitizeId(tx.walletId);

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'transactions', tx.id));
    if (cleanWalletId !== 'none') {
      const reverseDelta = tx.type === 'income' ? -tx.amount : tx.amount;
      batch.update(doc(db, 'wallets', cleanWalletId), {
        currentBalance: increment(reverseDelta),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Debts & Receivables (Hutang & Piutang)
// =========================================================

export interface DebtInput {
  direction: DebtDirection;
  counterparty: string;
  title: string;
  principalAmount: number;
  interestRate: number;
  totalDue: number;
  installmentCount: number;
  startDate: string;
  dueDate: string;
  priority: DebtPriority;
  notes: string;
}

export async function fetchDebts(): Promise<Debt[]> {
  const uid = requireUid();
  const path = 'debts';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Debt, 'id'>) }));
    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createDebt(input: DebtInput): Promise<string> {
  const uid = requireUid();
  const colRef = collection(db, 'debts');
  const newRef = doc(colRef);
  const path = `debts/${newRef.id}`;

  const principalAmount = Math.max(1, Math.round(input.principalAmount));
  const totalDue = Math.max(principalAmount, Math.round(input.totalDue));
  const installmentCount = Math.max(1, Math.min(600, Math.round(input.installmentCount)));

  try {
    await setDoc(newRef, {
      ownerId: uid,
      direction: input.direction,
      counterparty: sanitizeStr(input.counterparty, 80) || 'Pihak Lain',
      title: sanitizeStr(input.title, 100) || 'Catatan Hutang',
      principalAmount,
      interestRate: Math.max(0, Math.min(1000, Number(input.interestRate) || 0)),
      totalDue,
      paidAmount: 0,
      remainingAmount: totalDue,
      installmentCount,
      startDate: input.startDate,
      dueDate: input.dueDate,
      status: 'active',
      priority: input.priority,
      notes: sanitizeStr(input.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDebtDetails(existingDebt: Debt, input: DebtInput): Promise<void> {
  requireUid();
  const path = `debts/${existingDebt.id}`;
  const principalAmount = Math.max(1, Math.round(input.principalAmount));
  const totalDue = Math.max(principalAmount, existingDebt.paidAmount, Math.round(input.totalDue));
  const remainingAmount = totalDue - existingDebt.paidAmount;
  const status =
    remainingAmount === 0 ? 'paid' : existingDebt.paidAmount > 0 ? 'partial' : 'active';

  try {
    await updateDoc(doc(db, 'debts', existingDebt.id), {
      direction: input.direction,
      counterparty: sanitizeStr(input.counterparty, 80) || 'Pihak Lain',
      title: sanitizeStr(input.title, 100) || 'Catatan Hutang',
      principalAmount,
      interestRate: Math.max(0, Math.min(1000, Number(input.interestRate) || 0)),
      totalDue,
      remainingAmount,
      installmentCount: Math.max(1, Math.min(600, Math.round(input.installmentCount))),
      startDate: input.startDate,
      dueDate: input.dueDate,
      status,
      priority: input.priority,
      notes: sanitizeStr(input.notes, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchDebtPayments(debtId: string): Promise<DebtPayment[]> {
  const uid = requireUid();
  const path = `debts/${debtId}/payments`;
  try {
    const q = query(
      collection(db, 'debts', debtId, 'payments'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DebtPayment, 'id'>) }));
    return items.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordDebtPayment(input: {
  debt: Debt;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  notes: string;
  recordToCashflow: boolean;
  walletId: string;
  walletName: string;
}): Promise<void> {
  const uid = requireUid();
  const { debt } = input;
  const payAmount = Math.min(debt.remainingAmount, Math.max(1, Math.round(input.amount)));
  const newPaid = debt.paidAmount + payAmount;
  const newRemaining = Math.max(0, debt.totalDue - newPaid);
  const newStatus = newRemaining === 0 ? 'paid' : 'partial';

  const paymentRef = doc(collection(db, 'debts', debt.id, 'payments'));
  const debtRef = doc(db, 'debts', debt.id);
  const path = `debts/${debt.id}/payments/${paymentRef.id}`;
  const cleanWalletId = sanitizeId(input.walletId);

  try {
    const batch = writeBatch(db);
    let linkedTransactionId = 'none';

    if (input.recordToCashflow) {
      const txRef = doc(collection(db, 'transactions'));
      linkedTransactionId = txRef.id;
      const txType: TransactionType = debt.direction === 'payable' ? 'expense' : 'income';
      const txTitle =
        debt.direction === 'payable'
          ? `Cicilan Hutang: ${debt.title}`
          : `Penerimaan Piutang: ${debt.title}`;

      batch.set(txRef, {
        ownerId: uid,
        type: txType,
        amount: payAmount,
        date: input.date,
        time: getCurrentTimeStr(),
        category: debt.direction === 'payable' ? 'Cicilan & Hutang' : 'Pengembalian & Piutang',
        subcategory: debt.direction === 'payable' ? 'Bayar Cicilan' : 'Penerimaan Piutang',
        title: sanitizeStr(txTitle, 100),
        paymentMethod: input.paymentMethod,
        walletId: cleanWalletId,
        walletName: cleanWalletId === 'none' ? '' : sanitizeStr(input.walletName, 60),
        notes: sanitizeStr(
          input.notes || `${debt.direction === 'payable' ? 'Bayar ke' : 'Terima dari'} ${debt.counterparty}`,
          500
        ),
        isEssential: true,
        tags: [debt.direction === 'payable' ? 'hutang' : 'piutang'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (cleanWalletId !== 'none') {
        const delta = txType === 'income' ? payAmount : -payAmount;
        batch.update(doc(db, 'wallets', cleanWalletId), {
          currentBalance: increment(delta),
          updatedAt: serverTimestamp(),
        });
      }
    }

    batch.set(paymentRef, {
      ownerId: uid,
      debtId: debt.id,
      amount: payAmount,
      date: input.date,
      paymentMethod: input.paymentMethod,
      notes: sanitizeStr(input.notes, 300),
      linkedTransactionId,
      createdAt: serverTimestamp(),
    });

    batch.update(debtRef, {
      paidAmount: newPaid,
      remainingAmount: newRemaining,
      status: newStatus,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDebtWithPayments(debtId: string): Promise<void> {
  const uid = requireUid();
  const path = `debts/${debtId}`;
  try {
    const paymentsSnap = await getDocs(
      query(collection(db, 'debts', debtId, 'payments'), where('ownerId', '==', uid), limit(50))
    );
    const batch = writeBatch(db);
    paymentsSnap.docs.forEach((p) => batch.delete(p.ref));
    batch.delete(doc(db, 'debts', debtId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// Explicit One-Time Demo Seed (User Triggered Only, <= 10 docs)
// =========================================================

export async function seedSampleFinancialData(): Promise<void> {
  const uid = requireUid();
  const today = getTodayDateStr();
  const yesterday = shiftDateStr(today, -1);
  const twoDaysAgo = shiftDateStr(today, -2);

  try {
    const cashWalletRef = doc(collection(db, 'wallets'));
    const bankWalletRef = doc(collection(db, 'wallets'));

    // Batch 1: Create wallets with currentBalance == initialBalance
    const batch1 = writeBatch(db);
    batch1.set(cashWalletRef, {
      ownerId: uid,
      name: 'Dompet Tunai',
      walletType: 'cash',
      initialBalance: 850000,
      currentBalance: 850000,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch1.set(bankWalletRef, {
      ownerId: uid,
      name: 'Rekening Bank Utama',
      walletType: 'bank',
      initialBalance: 6500000,
      currentBalance: 6500000,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch1.commit();

    // Batch 2: Create sample transactions, debts, and sync wallet balances
    const batch2 = writeBatch(db);
    const sampleTxs = [
      {
        type: 'income',
        amount: 5500000,
        date: twoDaysAgo,
        time: '09:00',
        category: 'Gaji Pokok',
        subcategory: 'Gaji Bulanan',
        title: 'Gaji Bulanan Kantor',
        paymentMethod: 'Transfer Bank',
        walletId: bankWalletRef.id,
        walletName: 'Rekening Bank Utama',
        notes: 'Transfer gaji pokok periode bulan berjalan.',
        isEssential: true,
        tags: ['gaji', 'rutin'],
      },
      {
        type: 'expense',
        amount: 450000,
        date: twoDaysAgo,
        time: '19:15',
        category: 'Tagihan & Utilitas',
        subcategory: 'Listrik PLN',
        title: 'Token Listrik & Internet Rumah',
        paymentMethod: 'Transfer Bank',
        walletId: bankWalletRef.id,
        walletName: 'Rekening Bank Utama',
        notes: 'Token PLN 250rb + Wifi bulanan 200rb.',
        isEssential: true,
        tags: ['tagihan', 'rumah'],
      },
      {
        type: 'expense',
        amount: 55000,
        date: yesterday,
        time: '12:30',
        category: 'Makanan & Minuman',
        subcategory: 'Sarapan / Makan Siang',
        title: 'Makan Siang & Es Teh',
        paymentMethod: 'Tunai',
        walletId: cashWalletRef.id,
        walletName: 'Dompet Tunai',
        notes: 'Makan siang di warung dekat kantor.',
        isEssential: true,
        tags: ['makan'],
      },
      {
        type: 'income',
        amount: 750000,
        date: yesterday,
        time: '16:40',
        category: 'Usaha & Freelance',
        subcategory: 'Jasa / Proyek Klien',
        title: 'Proyek Desain Grafis Sampingan',
        paymentMethod: 'Transfer Bank',
        walletId: bankWalletRef.id,
        walletName: 'Rekening Bank Utama',
        notes: 'Pelunasan invoice klien proyek UMKM.',
        isEssential: false,
        tags: ['freelance'],
      },
      {
        type: 'expense',
        amount: 30000,
        date: today,
        time: '08:10',
        category: 'Transportasi',
        subcategory: 'BBM / Bensin',
        title: 'Isi Pertalite Motor',
        paymentMethod: 'Tunai',
        walletId: cashWalletRef.id,
        walletName: 'Dompet Tunai',
        notes: 'SPBU berangkat kerja.',
        isEssential: true,
        tags: ['transport'],
      },
      {
        type: 'expense',
        amount: 28000,
        date: today,
        time: '10:25',
        category: 'Makanan & Minuman',
        subcategory: 'Kopi & Jajan',
        title: 'Kopi Susu Gula Aren',
        paymentMethod: 'QRIS',
        walletId: bankWalletRef.id,
        walletName: 'Rekening Bank Utama',
        notes: 'Ngopi pagi sambil meeting.',
        isEssential: false,
        tags: ['kopi'],
      },
    ];

    sampleTxs.forEach((tx) => {
      const ref = doc(collection(db, 'transactions'));
      batch2.set(ref, {
        ownerId: uid,
        ...tx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch2.update(cashWalletRef, {
      currentBalance: increment(-85000),
      updatedAt: serverTimestamp(),
    });

    batch2.update(bankWalletRef, {
      currentBalance: increment(5772000),
      updatedAt: serverTimestamp(),
    });

    const debt1Ref = doc(collection(db, 'debts'));
    batch2.set(debt1Ref, {
      ownerId: uid,
      direction: 'payable',
      counterparty: 'Koperasi Kantor',
      title: 'Cicilan Laptop Kerja',
      principalAmount: 3600000,
      interestRate: 0,
      totalDue: 3600000,
      paidAmount: 1200000,
      remainingAmount: 2400000,
      installmentCount: 6,
      startDate: shiftDateStr(today, -60),
      dueDate: shiftDateStr(today, 14),
      status: 'partial',
      priority: 'high',
      notes: 'Cicilan Rp 600.000 setiap tanggal 28, sudah masuk bulan ke-2.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const debt2Ref = doc(collection(db, 'debts'));
    batch2.set(debt2Ref, {
      ownerId: uid,
      direction: 'receivable',
      counterparty: 'Rizky Pratama',
      title: 'Talangan Tiket Perjalanan',
      principalAmount: 450000,
      interestRate: 0,
      totalDue: 450000,
      paidAmount: 0,
      remainingAmount: 450000,
      installmentCount: 1,
      startDate: shiftDateStr(today, -5),
      dueDate: shiftDateStr(today, 7),
      status: 'active',
      priority: 'medium',
      notes: 'Janji diganti minggu depan saat gajian.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}
