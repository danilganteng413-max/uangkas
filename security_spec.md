# Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document in `users`, `wallets`, `transactions`, `debts`, and `debts/{debtId}/payments` belongs exclusively to a single verified Firebase Auth user (`ownerId == request.auth.uid` or `uid == request.auth.uid`). Cross-user reads, list queries, creates, updates, and deletes are strictly forbidden.
2. **Email Verification Gate**: All writes require `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` (or `uid`), `createdAt`, and `debtId` cannot be altered after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **Atomic Debt Payment Sync**: Creating a `DebtPayment` in `/debts/{debtId}/payments/{paymentId}` must occur in the same batch as updating the parent `/debts/{debtId}` document's `paidAmount`, `remainingAmount`, `status`, and `updatedAt`.
5. **Terminal Debt State Locking**: Once a `Debt` reaches `status == 'paid'` and `remainingAmount == 0`, no further updates are permitted.
6. **Wallet Reference Integrity**: When a `Transaction` specifies a `walletId` other than `"none"`, that wallet must exist and belong to `request.auth.uid`.
7. **Strict Schema & Bounds**: All strings enforce `.size()` bounds and regex formats (`YYYY-MM-DD`, `HH:mm`, ID regex). Shadow/extra fields are rejected via `keys().hasAll(...) && keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Transaction Create**: `{ ownerId: "victim-uid", type: "expense", amount: 50000, ... }` -> `PERMISSION_DENIED`
2. **Shadow Field Injection on Create**: `{ ownerId: "my-uid", ..., isAdmin: true }` -> `PERMISSION_DENIED`
3. **Unverified Email Spoof**: Request where `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`
4. **Negative or Zero Transaction Amount**: `{ ownerId: "my-uid", type: "expense", amount: -10000, ... }` -> `PERMISSION_DENIED`
5. **Client-Forged Timestamp**: `{ ..., createdAt: "2020-01-01T00:00:00Z" }` -> `PERMISSION_DENIED`
6. **1MB Resource Poisoning in ID**: `docId = "a".repeat(200)` or invalid characters `"../admin"` -> `PERMISSION_DENIED`
7. **Blanket List Query Scraping**: `list` query on `/transactions` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`
8. **Invalid Date Format**: `{ ..., date: "14-12-2026" }` -> `PERMISSION_DENIED`
9. **Over-limit Tags Array / Non-String Tag**: `{ ..., tags: [123, "a", "b", "c", "d", "e"] }` -> `PERMISSION_DENIED`
10. **Debt Arithmetic Tampering**: Creating a Debt where `remainingAmount != totalDue - paidAmount` or `paidAmount > totalDue` -> `PERMISSION_DENIED`
11. **Orphaned DebtPayment Without Parent Update**: Creating `/debts/{debtId}/payments/{paymentId}` outside an atomic batch updating parent `paidAmount` -> `PERMISSION_DENIED`
12. **Mutation of Paid/Terminal Debt**: Updating a `Debt` whose existing `status == "paid"` -> `PERMISSION_DENIED`

## 3. Verification
Refer to `firestore.rules.test.ts` for the test suite verifying that each of the 12 payloads is rejected with `PERMISSION_DENIED` while legitimate owner operations succeed.
