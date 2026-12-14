import type { Transaction, Debt } from '../types/finance';

export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatIDRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return formatIDR(amount);
}

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCurrentTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getCurrentMonthPrefix(): string {
  return getTodayDateStr().slice(0, 7);
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatIndonesianDate(dateStr: string, withDay = true): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: withDay ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatMonthLabel(monthPrefix: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthPrefix)) return monthPrefix;
  const [y, m] = monthPrefix.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function getDaysDiffFromToday(targetDateStr: string): number {
  const todayStr = getTodayDateStr();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [dy, dm, dd] = targetDateStr.split('-').map(Number);
  const tMs = Date.UTC(ty, tm - 1, td);
  const dMs = Date.UTC(dy, dm - 1, dd);
  return Math.round((dMs - tMs) / 86_400_000);
}

export function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function sanitizeId(val: string): string {
  const cleaned = val.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length > 0 ? cleaned.slice(0, 128) : 'none';
}

export function parseTagsInput(raw: string): string[] {
  return raw
    .split(',')
    .map((t) => t.trim().slice(0, 24))
    .filter((t) => t.length > 0)
    .slice(0, 5);
}

export function exportTransactionsToCSV(rows: Transaction[], filename: string): void {
  const headers = [
    'Tanggal',
    'Jam',
    'Jenis',
    'Judul',
    'Kategori',
    'Subkategori',
    'Sifat',
    'Nominal (IDR)',
    'Metode Bayar',
    'Dompet',
    'Tag',
    'Catatan',
  ];

  const escapeCell = (v: string | number | boolean) => {
    const str = String(v ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.date,
        r.time,
        r.type === 'expense' ? 'Pengeluaran' : 'Pendapatan',
        r.title,
        r.category,
        r.subcategory,
        r.type === 'expense'
          ? r.isEssential
            ? 'Kebutuhan Pokok'
            : 'Keinginan'
          : r.isEssential
            ? 'Pendapatan Tetap'
            : 'Pendapatan Tambahan',
        Math.round(r.amount),
        r.paymentMethod,
        r.walletName || '-',
        r.tags.join('; '),
        r.notes,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportDebtsToCSV(rows: Debt[], filename: string): void {
  const headers = [
    'Jenis',
    'Pihak',
    'Judul',
    'Pokok (IDR)',
    'Bunga (%)',
    'Total Kewajiban (IDR)',
    'Sudah Dibayar (IDR)',
    'Sisa (IDR)',
    'Tenor (Cicilan)',
    'Tanggal Mulai',
    'Jatuh Tempo',
    'Status',
    'Prioritas',
    'Catatan',
  ];

  const escapeCell = (v: string | number) => {
    const str = String(v ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const statusMap: Record<Debt['status'], string> = {
    active: 'Aktif',
    partial: 'Dicicil',
    paid: 'Lunas',
  };

  const priorityMap: Record<Debt['priority'], string> = {
    high: 'Tinggi',
    medium: 'Sedang',
    low: 'Rendah',
  };

  const lines = [
    headers.join(','),
    ...rows.map((d) =>
      [
        d.direction === 'payable' ? 'Hutang Saya' : 'Piutang',
        d.counterparty,
        d.title,
        Math.round(d.principalAmount),
        d.interestRate,
        Math.round(d.totalDue),
        Math.round(d.paidAmount),
        Math.round(d.remainingAmount),
        d.installmentCount,
        d.startDate,
        d.dueDate,
        statusMap[d.status],
        priorityMap[d.priority],
        d.notes,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
