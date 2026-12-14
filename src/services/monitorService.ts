import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { Debt, PublicMonitor, Transaction, UserProfile, Wallet } from '../types/finance';
import { sanitizeStr } from '../utils/formatters';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Pengguna belum masuk.');
  return uid;
}

export async function fetchMyMonitorConfig(): Promise<PublicMonitor | null> {
  const uid = requireUid();
  const path = `monitors/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'monitors', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<PublicMonitor, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublicMonitorsList(): Promise<PublicMonitor[]> {
  const path = 'monitors';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicMonitor, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function syncSubcollection<T extends { id: string }>(
  monitorId: string,
  subName: 'wallets' | 'transactions' | 'debts',
  items: T[],
  buildCreatePayload: (item: T) => Record<string, unknown>,
  buildUpdatePayload: (item: T) => Record<string, unknown>
): Promise<void> {
  const uid = requireUid();
  const existingSnap = await getDocs(
    query(collection(db, 'monitors', monitorId, subName), where('ownerId', '==', uid), limit(500))
  );
  const existingIds = new Set(existingSnap.docs.map((d) => d.id));
  const currentIds = new Set(items.map((i) => i.id));

  type Op =
    | { kind: 'delete'; id: string }
    | { kind: 'update'; item: T }
    | { kind: 'create'; item: T };
  const ops: Op[] = [];

  existingIds.forEach((id) => {
    if (!currentIds.has(id)) ops.push({ kind: 'delete', id });
  });
  items.forEach((item) => {
    if (existingIds.has(item.id)) ops.push({ kind: 'update', item });
    else ops.push({ kind: 'create', item });
  });

  // Commit in chunks of 400 to stay safely within Firestore 500-op batch limit
  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((op) => {
      const ref = doc(db, 'monitors', monitorId, subName, op.kind === 'delete' ? op.id : op.item.id);
      if (op.kind === 'delete') {
        batch.delete(ref);
      } else if (op.kind === 'update') {
        batch.update(ref, buildUpdatePayload(op.item));
      } else {
        batch.set(ref, buildCreatePayload(op.item));
      }
    });
    await batch.commit();
  }
}

export async function syncAllToPublicMonitor(
  uid: string,
  wallets: Wallet[],
  transactions: Transaction[],
  debts: Debt[]
): Promise<void> {
  await syncSubcollection(
    uid,
    'wallets',
    wallets,
    (w) => ({
      ownerId: uid,
      name: w.name,
      walletType: w.walletType,
      initialBalance: Math.round(w.initialBalance),
      currentBalance: Math.round(w.currentBalance),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    (w) => ({
      name: w.name,
      walletType: w.walletType,
      initialBalance: Math.round(w.initialBalance),
      currentBalance: Math.round(w.currentBalance),
      updatedAt: serverTimestamp(),
    })
  );

  await syncSubcollection(
    uid,
    'transactions',
    transactions,
    (t) => ({
      ownerId: uid,
      type: t.type,
      amount: Math.round(t.amount),
      date: t.date,
      time: t.time,
      category: t.category,
      subcategory: t.subcategory,
      title: t.title,
      paymentMethod: t.paymentMethod,
      walletId: t.walletId,
      walletName: t.walletName,
      notes: t.notes,
      isEssential: t.isEssential,
      tags: t.tags,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    (t) => ({
      type: t.type,
      amount: Math.round(t.amount),
      date: t.date,
      time: t.time,
      category: t.category,
      subcategory: t.subcategory,
      title: t.title,
      paymentMethod: t.paymentMethod,
      walletId: t.walletId,
      walletName: t.walletName,
      notes: t.notes,
      isEssential: t.isEssential,
      tags: t.tags,
      updatedAt: serverTimestamp(),
    })
  );

  await syncSubcollection(
    uid,
    'debts',
    debts,
    (d) => ({
      ownerId: uid,
      direction: d.direction,
      counterparty: d.counterparty,
      title: d.title,
      principalAmount: Math.round(d.principalAmount),
      interestRate: d.interestRate,
      totalDue: Math.round(d.totalDue),
      paidAmount: Math.round(d.paidAmount),
      remainingAmount: Math.round(d.remainingAmount),
      installmentCount: Math.round(d.installmentCount),
      startDate: d.startDate,
      dueDate: d.dueDate,
      status: d.status,
      priority: d.priority,
      notes: d.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    (d) => ({
      direction: d.direction,
      counterparty: d.counterparty,
      title: d.title,
      principalAmount: Math.round(d.principalAmount),
      interestRate: d.interestRate,
      totalDue: Math.round(d.totalDue),
      paidAmount: Math.round(d.paidAmount),
      remainingAmount: Math.round(d.remainingAmount),
      installmentCount: Math.round(d.installmentCount),
      startDate: d.startDate,
      dueDate: d.dueDate,
      status: d.status,
      priority: d.priority,
      notes: d.notes,
      updatedAt: serverTimestamp(),
    })
  );
}

export async function setPublicMonitorStatus(input: {
  enable: boolean;
  accountTitle: string;
  profile: UserProfile | null;
  wallets: Wallet[];
  transactions: Transaction[];
  debts: Debt[];
}): Promise<PublicMonitor> {
  const uid = requireUid();
  const path = `monitors/${uid}`;
  const ref = doc(db, 'monitors', uid);

  const cleanTitle =
    sanitizeStr(input.accountTitle || input.profile?.displayName || 'KasHarian Publik', 80) ||
    'KasHarian Publik';
  const dailyBudgetTarget = Math.max(0, Math.round(input.profile?.dailyBudgetTarget ?? 150000));
  const monthlyBudgetTarget = Math.max(
    0,
    Math.round(input.profile?.monthlyBudgetTarget ?? 4500000)
  );

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        accountTitle: cleanTitle,
        isPublic: input.enable,
        dailyBudgetTarget,
        monthlyBudgetTarget,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        accountTitle: cleanTitle,
        isPublic: input.enable,
        dailyBudgetTarget,
        monthlyBudgetTarget,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (input.enable) {
      await syncAllToPublicMonitor(uid, input.wallets, input.transactions, input.debts);
    }

    return {
      id: uid,
      ownerId: uid,
      accountTitle: cleanTitle,
      isPublic: input.enable,
      dailyBudgetTarget,
      monthlyBudgetTarget,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncIfMonitorActive(
  wallets: Wallet[],
  transactions: Transaction[],
  debts: Debt[],
  profile?: UserProfile | null
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const ref = doc(db, 'monitors', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data() as Omit<PublicMonitor, 'id'>;
    if (!data.isPublic) return;

    if (profile) {
      await updateDoc(ref, {
        accountTitle: sanitizeStr(data.accountTitle || profile.displayName, 80) || 'KasHarian',
        dailyBudgetTarget: Math.max(0, Math.round(profile.dailyBudgetTarget)),
        monthlyBudgetTarget: Math.max(0, Math.round(profile.monthlyBudgetTarget)),
        updatedAt: serverTimestamp(),
      });
    }
    await syncAllToPublicMonitor(uid, wallets, transactions, debts);
  } catch (error) {
    console.error('Gagal menyinkronkan pantau publik:', error);
  }
}

export function subscribeToPublicMonitor(
  monitorId: string,
  callbacks: {
    onMonitor: (monitor: PublicMonitor | null) => void;
    onWallets: (wallets: Wallet[]) => void;
    onTransactions: (txs: Transaction[]) => void;
    onDebts: (debts: Debt[]) => void;
    onError: (message: string) => void;
  }
): () => void {
  const unsubMonitor = onSnapshot(
    doc(db, 'monitors', monitorId),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onMonitor(null);
        callbacks.onError('Akun pantau publik tidak ditemukan.');
        return;
      }
      const data = snap.data() as Omit<PublicMonitor, 'id'>;
      if (!data.isPublic) {
        callbacks.onMonitor(null);
        callbacks.onError('Pemilik akun menonaktifkan akses pantau publik untuk sementara.');
        return;
      }
      callbacks.onMonitor({ id: snap.id, ...data });
    },
    () => {
      callbacks.onError('Akses pantau publik tidak tersedia atau dinonaktifkan.');
    }
  );

  const unsubWallets = onSnapshot(
    query(collection(db, 'monitors', monitorId, 'wallets'), limit(50)),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Wallet, 'id'>) }));
      callbacks.onWallets(
        items.sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0))
      );
    },
    () => {
      // Handled via monitor status listener
    }
  );

  const unsubTxs = onSnapshot(
    query(collection(db, 'monitors', monitorId, 'transactions'), limit(500)),
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Transaction, 'id'>),
      }));
      callbacks.onTransactions(
        items.sort((a, b) => {
          const dc = b.date.localeCompare(a.date);
          return dc !== 0 ? dc : b.time.localeCompare(a.time);
        })
      );
    },
    () => {
      // Handled via monitor status listener
    }
  );

  const unsubDebts = onSnapshot(
    query(collection(db, 'monitors', monitorId, 'debts'), limit(150)),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Debt, 'id'>) }));
      callbacks.onDebts(items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
    },
    () => {
      // Handled via monitor status listener
    }
  );

  return () => {
    unsubMonitor();
    unsubWallets();
    unsubTxs();
    unsubDebts();
  };
}
