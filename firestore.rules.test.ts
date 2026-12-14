/**
 * Payload-First Security TDD specification tests for KasHarian Firestore Rules.
 * Run against Firebase Local Emulator Suite (`@firebase/rules-unit-testing`) when available.
 */
export interface SecurityTestCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'list' | 'get' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  payload?: Record<string, unknown>;
}

export const dirtyDozenSecurityCases: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Identity spoofing: ownerId does not match request.auth.uid',
    collectionPath: '/transactions/tx_spoof_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'victim_uid', type: 'expense', amount: 25000 },
  },
  {
    id: 'DD-02',
    description: 'Shadow field injection on transaction create',
    collectionPath: '/transactions/tx_shadow_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'attacker_uid', type: 'expense', amount: 25000, isAdmin: true },
  },
  {
    id: 'DD-03',
    description: 'Unverified email token rejected on write',
    collectionPath: '/wallets/wallet_unverified',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'unverified_uid', name: 'Kas', walletType: 'cash', initialBalance: 0, currentBalance: 0 },
  },
  {
    id: 'DD-04',
    description: 'Negative transaction amount rejected',
    collectionPath: '/transactions/tx_neg_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user_1', type: 'expense', amount: -50000 },
  },
  {
    id: 'DD-05',
    description: 'Client-forged createdAt timestamp rejected',
    collectionPath: '/transactions/tx_time_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user_1', type: 'income', amount: 100000, createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-06',
    description: 'Oversized/invalid document ID rejected by isValidId()',
    collectionPath: `/transactions/${'x'.repeat(140)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Unscoped list query on /transactions rejected',
    collectionPath: '/transactions',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Malformed date string rejected',
    collectionPath: '/transactions/tx_date_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user_1', date: '14/12/2026' },
  },
  {
    id: 'DD-09',
    description: 'Over-limit or non-string tags array rejected',
    collectionPath: '/transactions/tx_tags_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user_1', tags: [123, 'a', 'b', 'c', 'd', 'e'] },
  },
  {
    id: 'DD-10',
    description: 'Debt arithmetic mismatch (remainingAmount != totalDue - paidAmount)',
    collectionPath: '/debts/debt_math_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user_1', totalDue: 1000000, paidAmount: 200000, remainingAmount: 999999 },
  },
  {
    id: 'DD-11',
    description: 'Orphaned DebtPayment without atomic parent Debt update rejected via getAfter()',
    collectionPath: '/debts/debt_1/payments/pay_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'user_1', debtId: 'debt_1', amount: 100000 },
  },
  {
    id: 'DD-12',
    description: 'Update on terminal paid Debt rejected',
    collectionPath: '/debts/debt_paid_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { remainingAmount: 50000, status: 'active' },
  },
];
