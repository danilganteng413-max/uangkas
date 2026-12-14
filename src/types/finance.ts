import type { Timestamp } from 'firebase/firestore';

export type TransactionType = 'expense' | 'income';

export type PaymentMethod =
  | 'Tunai'
  | 'Transfer Bank'
  | 'QRIS'
  | 'E-Wallet'
  | 'Kartu Debit'
  | 'Kartu Kredit';

export type WalletType = 'cash' | 'bank' | 'ewallet' | 'other';

export type DebtDirection = 'payable' | 'receivable';
export type DebtStatus = 'active' | 'partial' | 'paid';
export type DebtPriority = 'high' | 'medium' | 'low';

export interface UserProfile {
  uid: string;
  displayName: string;
  dailyBudgetTarget: number;
  monthlyBudgetTarget: number;
  currency: 'IDR';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Wallet {
  id: string;
  ownerId: string;
  name: string;
  walletType: WalletType;
  initialBalance: number;
  currentBalance: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  category: string;
  subcategory: string;
  title: string;
  paymentMethod: PaymentMethod;
  walletId: string; // 'none' or wallet doc ID
  walletName: string;
  notes: string;
  isEssential: boolean;
  tags: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Debt {
  id: string;
  ownerId: string;
  direction: DebtDirection;
  counterparty: string;
  title: string;
  principalAmount: number;
  interestRate: number;
  totalDue: number;
  paidAmount: number;
  remainingAmount: number;
  installmentCount: number;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: DebtStatus;
  priority: DebtPriority;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DebtPayment {
  id: string;
  ownerId: string;
  debtId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  notes: string;
  linkedTransactionId: string; // 'none' or transaction ID
  createdAt?: Timestamp;
}

export interface PublicMonitor {
  id: string;
  ownerId: string;
  accountTitle: string;
  isPublic: boolean;
  dailyBudgetTarget: number;
  monthlyBudgetTarget: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Tunai',
  'Transfer Bank',
  'QRIS',
  'E-Wallet',
  'Kartu Debit',
  'Kartu Kredit',
];

export const EXPENSE_CATEGORIES: Record<string, string[]> = {
  'Makanan & Minuman': ['Sarapan / Makan Siang', 'Makan Malam', 'Kopi & Jajan', 'Bahan Masak'],
  'Transportasi': ['BBM / Bensin', 'Transportasi Umum', 'Ojek / Taksi Online', 'Parkir & Tol', 'Servis Kendaraan'],
  'Belanja Harian': ['Kebutuhan Dapur', 'Perlengkapan Mandi', 'Pakaian & Aksesoris', 'Elektronik'],
  'Tagihan & Utilitas': ['Listrik PLN', 'Air PDAM', 'Internet & Pulsa', 'Sewa / Kos / Kontrakan', 'BPJS & Asuransi'],
  'Kesehatan': ['Obat & Vitamin', 'Dokter / Klinik', 'Olahraga & Kebugaran'],
  'Rumah Tangga': ['Perabotan', 'Perbaikan Rumah', 'Kebersihan'],
  'Pendidikan': ['Kursus / Buku', 'Biaya Sekolah / Kuliah', 'Alat Tulis'],
  'Hiburan & Gaya Hidup': ['Langganan Streaming', 'Nonton / Rekreasi', 'Hobi'],
  'Keluarga & Sosial': ['Kirim Orang Tua', 'Sedekah / Zakat', 'Hadiah & Undangan'],
  'Cicilan & Hutang': ['Bayar Cicilan', 'Pelunasan Hutang', 'Biaya Admin Bank'],
  'Lainnya': ['Pengeluaran Tak Terduga', 'Lain-lain'],
};

export const INCOME_CATEGORIES: Record<string, string[]> = {
  'Gaji Pokok': ['Gaji Bulanan', 'Upah Mingguan / Harian'],
  'Tunjangan & Bonus': ['Uang Makan / Transport', 'THR / Bonus Kinerja', 'Lembur'],
  'Usaha & Freelance': ['Penjualan Produk', 'Jasa / Proyek Klien', 'Komisi'],
  'Investasi & Dividen': ['Bunga Tabungan / Deposito', 'Dividen Saham / Reksadana', 'Hasil Sewa'],
  'Pengembalian & Piutang': ['Penerimaan Piutang', 'Refund / Cashback'],
  'Hadiah & Hibah': ['Pemberian Keluarga', 'Hadiah'],
  'Lainnya': ['Pemasukan Lain-lain'],
};

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Kas Tunai',
  bank: 'Rekening Bank',
  ewallet: 'Dompet Digital (E-Wallet)',
  other: 'Akun Lainnya',
};
