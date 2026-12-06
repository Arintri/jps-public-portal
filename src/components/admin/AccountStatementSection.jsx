import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Info,
  Landmark,
  Printer,
  Search,
  Share2,
  X,
} from 'lucide-react';
import ClubLogo from '../ClubLogo';
import ShareCardPreviewModal from './ShareCardPreviewModal';
import {
  formatInr,
  formatShortDate,
  getHandoverAmount,
  getHandoverDate,
  getHandoverId,
  getPaymentAmount,
  getPaymentDate,
  getPaymentId,
  getPaymentMode,
  getPaymentType,
  getTodayIsoDate,
} from './adminHelpers';

function shiftIsoDays(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function AccountStatementSection({
  payments = [],
  handovers = [],
  onToast,
}) {
  const todayIso = getTodayIsoDate();

  const [rangePreset, setRangePreset] = useState('all'); // 'all' | 'today' | '7d' | 'month' | 'custom'
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState(todayIso);
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'credit' | 'debit'
  const [searchQuery, setSearchQuery] = useState('');

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  useEffect(() => {
    if (!pdfModalOpen) return;
    document.body.classList.add('jps-statement-print-active');
    return () => {
      document.body.classList.remove('jps-statement-print-active');
    };
  }, [pdfModalOpen]);

  const handlePresetChange = (preset) => {
    setRangePreset(preset);
    if (preset === 'all') {
      setFromDate('');
      setToDate(todayIso);
    } else if (preset === 'today') {
      setFromDate(todayIso);
      setToDate(todayIso);
    } else if (preset === '7d') {
      setFromDate(shiftIsoDays(todayIso, -6));
      setToDate(todayIso);
    } else if (preset === 'month') {
      setFromDate(`${todayIso.slice(0, 7)}-01`);
      setToDate(todayIso);
    }
  };

  // Combine Credits (payments) & Debits (cashier handovers) into unified chronological ledger
  const allLedgerEntries = useMemo(() => {
    const entries = [];

    payments.forEach((p, idx) => {
      const amt = getPaymentAmount(p);
      if (amt <= 0) return;
      const dateKey = getPaymentDate(p) || todayIso;
      const recAt = String(
        p?.Recorded_At ?? p?.Created_At ?? p?.Timestamp ?? ''
      ).trim();
      const memberName =
        String(p?.Full_Name ?? p?.Member_Name ?? p?.fullName ?? '').trim() ||
        'Member Collection';
      const jpsId = String(p?.JPS_ID ?? p?.jpsId ?? '').trim();
      const rcpt = String(p?.Receipt_No ?? p?.receiptNo ?? '').trim();
      const remarks = String(p?.Remarks ?? p?.remarks ?? '').trim();

      entries.push({
        uid: `CR_${getPaymentId(p) || idx}`,
        kind: 'credit',
        date: dateKey,
        sortTimestamp: recAt,
        orderWeight: 0,
        idx,
        particulars: memberName,
        subLabel: [jpsId, getPaymentType(p), rcpt ? `Rcpt: ${rcpt}` : '', remarks]
          .filter(Boolean)
          .join(' • '),
        mode: getPaymentMode(p),
        credit: amt,
        debit: 0,
      });
    });

    handovers.forEach((h, idx) => {
      const amt = getHandoverAmount(h);
      if (amt <= 0) return;
      const dateKey = getHandoverDate(h) || todayIso;
      const recAt = String(h?.Created_At ?? h?.Recorded_At ?? '').trim();
      const cashierName =
        String(h?.Cashier_Name ?? h?.cashierName ?? '').trim() ||
        'Club Cashier';
      const remarks = String(h?.Remarks ?? h?.remarks ?? '').trim();
      const modeRaw = String(h?.Mode ?? h?.mode ?? 'Cash').trim() || 'Cash';

      entries.push({
        uid: `DR_${getHandoverId(h) || idx}`,
        kind: 'debit',
        date: dateKey,
        sortTimestamp: recAt,
        orderWeight: 1,
        idx,
        particulars: `Handover to ${cashierName}`,
        subLabel: ['Cashier Deposit', remarks].filter(Boolean).join(' • '),
        mode: modeRaw,
        credit: 0,
        debit: amt,
      });
    });

    entries.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.sortTimestamp && b.sortTimestamp && a.sortTimestamp !== b.sortTimestamp) {
        return a.sortTimestamp.localeCompare(b.sortTimestamp);
      }
      if (a.orderWeight !== b.orderWeight) return a.orderWeight - b.orderWeight;
      return a.idx - b.idx;
    });

    return entries;
  }, [payments, handovers, todayIso]);

  const effectiveFrom = rangePreset === 'all' ? '' : fromDate;
  const effectiveTo = rangePreset === 'all' ? '' : toDate || todayIso;

  const statementData = useMemo(() => {
    let openingBalance = 0;
    let periodCredits = 0;
    let periodCashCredits = 0;
    let periodUpiCredits = 0;
    let periodDebits = 0;
    let running = 0;

    const periodRows = [];

    for (const entry of allLedgerEntries) {
      if (effectiveFrom && entry.date < effectiveFrom) {
        openingBalance += entry.credit - entry.debit;
        continue;
      }
      if (effectiveTo && entry.date > effectiveTo) {
        continue;
      }

      if (periodRows.length === 0) {
        running = openingBalance;
      }

      running += entry.credit - entry.debit;

      if (entry.credit > 0) {
        periodCredits += entry.credit;
        if (entry.mode === 'UPI') periodUpiCredits += entry.credit;
        else periodCashCredits += entry.credit;
      }
      if (entry.debit > 0) {
        periodDebits += entry.debit;
      }

      periodRows.push({
        ...entry,
        balance: running,
      });
    }

    const closingBalance = openingBalance + periodCredits - periodDebits;

    return {
      openingBalance,
      periodCredits,
      periodCashCredits,
      periodUpiCredits,
      periodDebits,
      closingBalance,
      periodRows,
    };
  }, [allLedgerEntries, effectiveFrom, effectiveTo]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return statementData.periodRows.filter((row) => {
      if (typeFilter === 'credit' && row.kind !== 'credit') return false;
      if (typeFilter === 'debit' && row.kind !== 'debit') return false;
      if (!q) return true;
      return (
        row.particulars.toLowerCase().includes(q) ||
        row.subLabel.toLowerCase().includes(q) ||
        row.mode.toLowerCase().includes(q) ||
        row.date.includes(q)
      );
    });
  }, [statementData.periodRows, typeFilter, searchQuery]);

  const dateRangeLabel = useMemo(() => {
    if (rangePreset === 'all') return 'All Dates (Complete Ledger)';
    if (rangePreset === 'today') return `Today (${formatShortDate(todayIso)})`;
    const startText = effectiveFrom ? formatShortDate(effectiveFrom) : 'Start';
    const endText = effectiveTo ? formatShortDate(effectiveTo) : 'Today';
    return `${startText} to ${endText}`;
  }, [rangePreset, effectiveFrom, effectiveTo, todayIso]);

  const latestCardEntries = useMemo(
    () => statementData.periodRows.slice(-8),
    [statementData.periodRows]
  );

  const shareCaption = [
    `*JATESWAR PRAGATI SANGHA — ACCOUNT STATEMENT*`,
    `Period: ${dateRangeLabel}`,
    `Opening Balance: ₹${formatInr(statementData.openingBalance)}`,
    `Total Credits (+): ₹${formatInr(statementData.periodCredits)}`,
    `Total Handovers / Withdrawals (-): ₹${formatInr(statementData.periodDebits)}`,
    `*Closing Balance (Cash in Hand): ₹${formatInr(statementData.closingBalance)}*`,
  ].join('\n');

  return (
    <div className="space-y-5">
      {/* Passbook Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Opening Balance
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            ₹{formatInr(statementData.openingBalance)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-medium">
            Brought forward before period
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Total Credits (+)
            </span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            + ₹{formatInr(statementData.periodCredits)}
          </div>
          <div className="mt-1 text-xs text-slate-600 font-semibold">
            Cash: ₹{formatInr(statementData.periodCashCredits)} • UPI: ₹
            {formatInr(statementData.periodUpiCredits)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Withdrawals / Handovers (−)
            </span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">
            − ₹{formatInr(statementData.periodDebits)}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-medium">
            Deposited to Club Cashier
          </div>
        </div>

        <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Closing Balance (In Hand)
            </span>
            <Landmark className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-1 text-2xl font-black text-white">
            ₹{formatInr(statementData.closingBalance)}
          </div>
          <div className="mt-1 text-xs text-amber-200 font-semibold">
            {dateRangeLabel}
          </div>
        </div>
      </div>

      {/* Date Range, Filters & Share Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Date Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
              <Calendar className="w-3.5 h-3.5" />
              Period:
            </span>
            {[
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: '7d', label: 'Last 7 Days' },
              { id: 'month', label: 'This Month' },
              { id: 'custom', label: 'Custom Range' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetChange(p.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  rangePreset === p.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Credit vs Debit Filter */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
            {[
              { id: 'all', label: 'All Entries' },
              { id: 'credit', label: 'Credits (+)' },
              { id: 'debit', label: 'Handovers (−)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  typeFilter === opt.id
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {rangePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor="stmt-from"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
              >
                From Date
              </label>
              <input
                id="stmt-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="stmt-to"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
              >
                To Date
              </label>
              <input
                id="stmt-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ledger by member name, cashier, JPS ID, receipt, or remarks..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share Statement Card (PNG)
            </button>

            <button
              type="button"
              onClick={() => setPdfModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-sm font-bold shadow-xs transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Full Statement (A4 PDF)
            </button>
          </div>
        </div>
      </div>

      {/* Passbook Chronological Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-extrabold text-slate-900">
            Passbook Ledger ({visibleRows.length}{' '}
            {visibleRows.length === 1 ? 'Entry' : 'Entries'})
          </div>
          <div className="text-xs font-semibold text-slate-600">
            Opening: <strong>₹{formatInr(statementData.openingBalance)}</strong>{' '}
            → Closing:{' '}
            <strong className="text-indigo-900">
              ₹{formatInr(statementData.closingBalance)}
            </strong>
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No transactions found in this period or filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Particulars &amp; Reference</th>
                  <th className="py-3 px-3">Mode</th>
                  <th className="py-3 px-4 text-right text-emerald-700">
                    Credit (+ ₹)
                  </th>
                  <th className="py-3 px-4 text-right text-rose-700">
                    Withdrawal (− ₹)
                  </th>
                  <th className="py-3 px-4 text-right">Balance (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRows.map((row) => (
                  <tr key={row.uid} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-700">
                      {formatShortDate(row.date)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        {row.particulars}
                      </div>
                      {row.subLabel && (
                        <div className="text-xs text-slate-500">
                          {row.subLabel}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-bold ${
                          row.mode === 'UPI'
                            ? 'bg-indigo-50 text-indigo-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.mode}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      {row.credit > 0 ? `+ ₹${formatInr(row.credit)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-rose-700 whitespace-nowrap">
                      {row.debit > 0 ? `− ₹${formatInr(row.debit)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                      ₹{formatInr(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-bold text-sm">
                  <td colSpan={3} className="py-3.5 px-4">
                    Period Totals ({dateRangeLabel})
                  </td>
                  <td className="py-3.5 px-4 text-right text-emerald-300 whitespace-nowrap">
                    + ₹{formatInr(statementData.periodCredits)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-rose-300 whitespace-nowrap">
                    − ₹{formatInr(statementData.periodDebits)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-amber-300 whitespace-nowrap">
                    ₹{formatInr(statementData.closingBalance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Mini-Passbook Branded PNG Modal */}
      <ShareCardPreviewModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        modalTitle="Account Statement Card (WhatsApp PNG)"
        filename={`JPS_Account_Statement_${todayIso}`}
        shareTitle="JPS Account Statement"
        shareCaption={shareCaption}
        badgeLabel="MINI PASSBOOK"
        cardTitle="Account Statement"
        cardSubtitle={dateRangeLabel}
        onToast={onToast}
      >
        {/* Selected Date Range Strip */}
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700">
          <span>Statement Period: {dateRangeLabel}</span>
          <span>
            Entries in Period: {statementData.periodRows.length}
          </span>
        </div>

        {/* 4 Passbook Summary Blocks */}
        <div className="grid grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Opening Balance
            </div>
            <div className="mt-1 text-xl font-black text-slate-900">
              ₹{formatInr(statementData.openingBalance)}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
              Total Credits
            </div>
            <div className="mt-1 text-xl font-black text-emerald-700">
              + ₹{formatInr(statementData.periodCredits)}
            </div>
          </div>

          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-800">
              Withdrawals / Handovers
            </div>
            <div className="mt-1 text-xl font-black text-rose-700">
              − ₹{formatInr(statementData.periodDebits)}
            </div>
          </div>

          <div className="rounded-xl border-2 border-amber-400 bg-slate-900 text-white p-3.5 shadow-sm">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              Closing Balance
            </div>
            <div className="mt-1 text-xl font-black text-white">
              ₹{formatInr(statementData.closingBalance)}
            </div>
            <div className="text-[10px] font-semibold text-amber-200 mt-0.5">
              Cash in Hand
            </div>
          </div>
        </div>

        {/* Latest 6-8 Ledger Entries */}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-900 text-amber-300 text-xs font-extrabold uppercase tracking-wider flex items-center justify-between">
            <span>Latest Ledger Entries</span>
            <span className="text-slate-300 font-semibold normal-case">
              Last {latestCardEntries.length} of{' '}
              {statementData.periodRows.length} entries
            </span>
          </div>

          {latestCardEntries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No transactions recorded in this date range.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Particulars</th>
                  <th className="py-2 px-3">Mode</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {latestCardEntries.map((row) => (
                  <tr key={row.uid}>
                    <td className="py-2 px-3 whitespace-nowrap font-semibold text-slate-600">
                      {formatShortDate(row.date)}
                    </td>
                    <td className="py-2 px-3 font-bold text-slate-900">
                      {row.particulars}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap font-semibold text-slate-600">
                      {row.mode}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-extrabold whitespace-nowrap ${
                        row.credit > 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.credit > 0
                        ? `+ ₹${formatInr(row.credit)}`
                        : `− ₹${formatInr(row.debit)}`}
                    </td>
                    <td className="py-2 px-3 text-right font-extrabold text-slate-900 whitespace-nowrap">
                      ₹{formatInr(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </ShareCardPreviewModal>

      {/* Bank-Style Full Statement A4 PDF Modal */}
      {pdfModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="statement-modal-backdrop fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-labelledby="statement-pdf-title"
          >
            {/* Print Toolbar */}
            <div className="print:hidden bg-slate-900 text-white border-b border-slate-800 px-4 sm:px-6 py-3 shrink-0">
              <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    id="statement-pdf-title"
                    className="text-sm sm:text-base font-extrabold"
                  >
                    Official Account Statement — Bank-Style A4 PDF
                  </h2>
                  <p className="text-xs text-amber-300 font-semibold">
                    {dateRangeLabel} • {statementData.periodRows.length} Entries
                    • Closing Balance: ₹
                    {formatInr(statementData.closingBalance)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Print / Save as PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfModalOpen(false)}
                    className="p-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                    aria-label="Close statement PDF preview"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="max-w-6xl mx-auto mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-300">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  Choose &ldquo;Save as PDF&rdquo; and enable &ldquo;Background
                  graphics&rdquo; before sending the PDF on WhatsApp.
                </span>
              </div>
            </div>

            {/* A4 Sheet Area */}
            <div className="statement-scroll-area flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-800/75">
              <div
                className="statement-print-root mx-auto bg-white text-slate-900 shadow-2xl"
                style={{
                  width: '210mm',
                  maxWidth: '100%',
                  padding: '10mm',
                  boxSizing: 'border-box',
                }}
              >
                {/* Official Bank-Style Club Header */}
                <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-slate-900 mb-4">
                  <div className="flex items-center gap-3">
                    <ClubLogo
                      sizeClass="w-12 h-12"
                      textClass="text-sm"
                      className="ring-1 ring-amber-500"
                    />
                    <div>
                      <h1 className="text-lg font-black tracking-wide text-slate-950">
                        JATESWAR PRAGATI SANGHA — ACCOUNT STATEMENT
                      </h1>
                      <p className="text-[11px] font-semibold text-slate-600">
                        Estd. 1952 • Regd. No. S/IL/6804 of 2001-2002 • P.O.
                        Jateswar, Alipurduar
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[11px] font-bold text-slate-700 shrink-0">
                    <div>Period: {dateRangeLabel}</div>
                    <div>Generated: {formatShortDate(todayIso)}</div>
                  </div>
                </div>

                {/* Statement Summary Strip */}
                <div className="grid grid-cols-4 gap-2.5 mb-4 text-[11px]">
                  <div className="rounded-lg border border-slate-300 bg-slate-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Opening Balance
                    </div>
                    <div className="text-sm font-extrabold text-slate-950 mt-0.5">
                      ₹{formatInr(statementData.openingBalance)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-emerald-800">
                      Total Credits (+)
                    </div>
                    <div className="text-sm font-extrabold text-emerald-800 mt-0.5">
                      + ₹{formatInr(statementData.periodCredits)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-rose-300 bg-rose-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-rose-800">
                      Withdrawals (−)
                    </div>
                    <div className="text-sm font-extrabold text-rose-800 mt-0.5">
                      − ₹{formatInr(statementData.periodDebits)}
                    </div>
                  </div>
                  <div className="rounded-lg border-2 border-slate-900 bg-amber-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-700">
                      Closing Balance
                    </div>
                    <div className="text-sm font-black text-slate-950 mt-0.5">
                      ₹{formatInr(statementData.closingBalance)}
                    </div>
                  </div>
                </div>

                {/* Chronological Ledger Table */}
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="py-2 px-2 border border-slate-700 text-left">
                        Sl.
                      </th>
                      <th className="py-2 px-2 border border-slate-700 text-left">
                        Date
                      </th>
                      <th className="py-2 px-2 border border-slate-700 text-left">
                        Particulars &amp; Reference
                      </th>
                      <th className="py-2 px-2 border border-slate-700 text-left">
                        Mode
                      </th>
                      <th className="py-2 px-2 border border-slate-700 text-right">
                        Credit (+ ₹)
                      </th>
                      <th className="py-2 px-2 border border-slate-700 text-right">
                        Debit (− ₹)
                      </th>
                      <th className="py-2 px-2 border border-slate-700 text-right">
                        Balance (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {statementData.periodRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-6 text-center border border-slate-300 text-slate-500"
                        >
                          No transactions recorded in this period.
                        </td>
                      </tr>
                    ) : (
                      statementData.periodRows.map((row, idx) => (
                        <tr
                          key={row.uid}
                          className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                        >
                          <td className="py-1.5 px-2 border border-slate-300 font-semibold">
                            {idx + 1}
                          </td>
                          <td className="py-1.5 px-2 border border-slate-300 whitespace-nowrap">
                            {formatShortDate(row.date)}
                          </td>
                          <td className="py-1.5 px-2 border border-slate-300">
                            <div className="font-bold text-slate-900">
                              {row.particulars}
                            </div>
                            {row.subLabel && (
                              <div className="text-[10px] text-slate-600">
                                {row.subLabel}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 px-2 border border-slate-300">
                            {row.mode}
                          </td>
                          <td className="py-1.5 px-2 border border-slate-300 text-right font-bold text-emerald-800 whitespace-nowrap">
                            {row.credit > 0
                              ? `+ ₹${formatInr(row.credit)}`
                              : '—'}
                          </td>
                          <td className="py-1.5 px-2 border border-slate-300 text-right font-bold text-rose-800 whitespace-nowrap">
                            {row.debit > 0
                              ? `− ₹${formatInr(row.debit)}`
                              : '—'}
                          </td>
                          <td className="py-1.5 px-2 border border-slate-300 text-right font-extrabold whitespace-nowrap">
                            ₹{formatInr(row.balance)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-900 text-white font-extrabold">
                      <td
                        colSpan={4}
                        className="py-2 px-2 border border-slate-700"
                      >
                        STATEMENT TOTALS ({dateRangeLabel})
                      </td>
                      <td className="py-2 px-2 border border-slate-700 text-right text-emerald-300">
                        + ₹{formatInr(statementData.periodCredits)}
                      </td>
                      <td className="py-2 px-2 border border-slate-700 text-right text-rose-300">
                        − ₹{formatInr(statementData.periodDebits)}
                      </td>
                      <td className="py-2 px-2 border border-slate-700 text-right text-amber-300">
                        ₹{formatInr(statementData.closingBalance)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* Cashier & Secretary Signature Blocks */}
                <div className="mt-12 pt-4 flex items-end justify-between gap-8 text-xs font-bold text-slate-800">
                  <div className="text-center min-w-[180px]">
                    <div className="border-t border-slate-800 pt-1.5">
                      Admin / Collector Signature
                    </div>
                  </div>
                  <div className="text-center min-w-[180px]">
                    <div className="border-t border-slate-800 pt-1.5">
                      Club Cashier Signature
                    </div>
                  </div>
                  <div className="text-center min-w-[180px]">
                    <div className="border-t border-slate-800 pt-1.5">
                      Secretary / President
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
