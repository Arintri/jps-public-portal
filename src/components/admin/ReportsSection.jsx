import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  ListOrdered,
  Loader2,
  MessageSquare,
  Printer,
  Search,
  Share2,
} from 'lucide-react';
import {
  downloadBrandedPngCard,
  shareBrandedPngCard,
} from '../../utils/whatsappCardShare';
import { BrandedShareCard, ScaledCardPreview } from './BrandedShareCard';
import BulkFormPrintModal from './BulkFormPrintModal';
import {
  exportHandoversCsv,
  exportInstallmentsCsv,
  exportMembersToCsv,
  formatInr,
  formatShortDate,
  getMemberTotalPaid,
  getPaymentAmount,
  getPaymentDate,
  getPaymentMode,
  getPaymentStatusCategory,
  getPaymentType,
  getTodayIsoDate,
  isFormComplete,
  isFormPrinted,
  isMemberApproved,
} from './adminHelpers';

export default function ReportsSection({
  sortedMembers,
  payments,
  handovers,
  pin,
  onRefreshData,
  onToast,
  totalCollected,
  cashTotal,
  upiTotal,
  totalDeposited,
  balanceInHand,
}) {
  const reportCardRef = useRef(null);
  const [waTab, setWaTab] = useState('summary'); // 'summary' | 'paid' | 'unpaid'
  const [copied, setCopied] = useState(false);
  const [showPlainText, setShowPlainText] = useState(false);
  const [isSharingCard, setIsSharingCard] = useState(false);
  const [isDownloadingCard, setIsDownloadingCard] = useState(false);
  const [cardFeedback, setCardFeedback] = useState(null); // { type: 'info' | 'error', text }
  const [sheetSearch, setSheetSearch] = useState('');
  const [bulkPrintOpen, setBulkPrintOpen] = useState(false);

  const todayIso = getTodayIsoDate();
  const todayDisplay = formatShortDate(todayIso);

  const approvedMembers = useMemo(
    () => sortedMembers.filter(isMemberApproved),
    [sortedMembers]
  );

  const memberRunningSheet = useMemo(() => {
    const membersByJpsId = new Map();
    const membersByName = new Map();

    for (const m of approvedMembers) {
      const idKey = String(m?.JPS_ID ?? '').trim().toUpperCase();
      const nameKey = String(m?.Full_Name ?? '').trim().toUpperCase();
      if (idKey && !membersByJpsId.has(idKey)) membersByJpsId.set(idKey, m);
      if (nameKey && !membersByName.has(nameKey)) {
        membersByName.set(nameKey, m);
      }
    }

    const sortedPayments = payments
      .map((p, idx) => ({ p, idx }))
      .sort((a, b) => {
        const dateA = getPaymentDate(a.p) || todayIso;
        const dateB = getPaymentDate(b.p) || todayIso;
        if (dateA !== dateB) return dateA.localeCompare(dateB);

        const recA = String(
          a.p?.Recorded_At ?? a.p?.Created_At ?? a.p?.Timestamp ?? ''
        ).trim();
        const recB = String(
          b.p?.Recorded_At ?? b.p?.Created_At ?? b.p?.Timestamp ?? ''
        ).trim();
        if (recA && recB && recA !== recB) return recA.localeCompare(recB);

        const rowA = Number(a.p?.rowIndex ?? a.p?.Row_Index ?? a.idx);
        const rowB = Number(b.p?.rowIndex ?? b.p?.Row_Index ?? b.idx);
        if (Number.isFinite(rowA) && Number.isFinite(rowB) && rowA !== rowB) {
          return rowA - rowB;
        }
        return a.idx - b.idx;
      });

    const groupedMap = new Map();

    for (const { p } of sortedPayments) {
      const amt = getPaymentAmount(p);
      if (amt <= 0) continue;

      const jpsIdRaw = String(p?.JPS_ID ?? p?.jpsId ?? '').trim();
      const nameRaw = String(
        p?.Full_Name ?? p?.Member_Name ?? p?.fullName ?? ''
      ).trim();

      const idKey = jpsIdRaw.toUpperCase();
      const nameKey = nameRaw.toUpperCase();
      const groupKey = idKey ? `ID:${idKey}` : `NAME:${nameKey || 'UNKNOWN'}`;

      const dateKey = getPaymentDate(p) || todayIso;
      const mode = getPaymentMode(p);

      const matchedMember =
        (idKey && membersByJpsId.get(idKey)) ||
        (nameKey && membersByName.get(nameKey)) ||
        null;

      if (!groupedMap.has(groupKey)) {
        groupedMap.set(groupKey, {
          groupKey,
          jpsId: jpsIdRaw || matchedMember?.JPS_ID || '',
          memberName:
            nameRaw || matchedMember?.Full_Name || jpsIdRaw || 'Unknown Member',
          matchedMember,
          firstPaidDate: dateKey,
          lastPaidDate: dateKey,
          amounts: [amt],
          modesSet: new Set([mode]),
          memberTotal: amt,
        });
      } else {
        const entry = groupedMap.get(groupKey);
        if (!entry.jpsId && (jpsIdRaw || matchedMember?.JPS_ID)) {
          entry.jpsId = jpsIdRaw || matchedMember?.JPS_ID || '';
        }
        if (dateKey < entry.firstPaidDate) entry.firstPaidDate = dateKey;
        if (dateKey > entry.lastPaidDate) entry.lastPaidDate = dateKey;
        entry.amounts.push(amt);
        entry.modesSet.add(mode);
        entry.memberTotal += amt;
      }
    }

    let cumulative = 0;
    const rows = [];
    let slCounter = 1;

    for (const entry of groupedMap.values()) {
      cumulative += entry.memberTotal;
      const statusCat = entry.matchedMember
        ? getPaymentStatusCategory(entry.matchedMember)
        : 'paid';
      const statusLabel =
        statusCat === 'paid'
          ? 'Fully Paid'
          : statusCat === 'partial'
          ? 'Partial'
          : 'Unpaid';

      const installmentCount = entry.amounts.length;
      const breakdownText =
        installmentCount > 1
          ? entry.amounts.map((a) => `₹${formatInr(a)}`).join(' + ')
          : '';

      rows.push({
        slNo: slCounter++,
        groupKey: entry.groupKey,
        firstPaidDate: entry.firstPaidDate,
        lastPaidDate: entry.lastPaidDate,
        jpsId: entry.jpsId,
        memberName: entry.memberName,
        statusCat,
        statusLabel,
        installmentCount,
        breakdownText,
        modes: Array.from(entry.modesSet).join(' / '),
        memberTotal: entry.memberTotal,
        runningSum: cumulative,
      });
    }

    return {
      rows,
      grandTotal: cumulative,
    };
  }, [payments, approvedMembers, todayIso]);

  const filteredSheetRows = useMemo(() => {
    const q = sheetSearch.trim().toLowerCase();
    if (!q) return memberRunningSheet.rows;
    return memberRunningSheet.rows.filter(
      (r) =>
        r.memberName.toLowerCase().includes(q) ||
        r.jpsId.toLowerCase().includes(q)
    );
  }, [memberRunningSheet.rows, sheetSearch]);

  const handleExportRunningSumCsv = () => {
    const headers = [
      'Sl_No',
      'First_Paid_Date',
      'Last_Paid_Date',
      'JPS_ID',
      'Member_Name',
      'Payment_Status',
      'Installments_Count',
      'Breakdown',
      'Mode',
      'Member_Total_Paid',
      'Running_Sum',
    ];

    const escapeCsv = (val) => {
      const str = String(val ?? '');
      return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const csvRows = memberRunningSheet.rows.map((r) => [
      r.slNo,
      formatShortDate(r.firstPaidDate),
      formatShortDate(r.lastPaidDate),
      r.jpsId || '',
      r.memberName,
      r.statusLabel,
      r.installmentCount,
      r.breakdownText || `₹${formatInr(r.memberTotal)}`,
      r.modes,
      r.memberTotal,
      r.runningSum,
    ]);

    const csvContent =
      '\uFEFF' +
      [
        headers.map(escapeCsv).join(','),
        ...csvRows.map((row) => row.map(escapeCsv).join(',')),
      ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `JPS_Running_Sum_Collection_Sheet_${todayIso}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const metrics = useMemo(() => {
    let todayCollection = 0;
    let renewalTotal = 0;
    let newMembershipTotal = 0;

    const byDate = new Map();

    for (const p of payments) {
      const amt = getPaymentAmount(p);
      const dateKey = getPaymentDate(p) || todayIso;
      const mode = getPaymentMode(p);
      const pType = getPaymentType(p).toLowerCase();

      if (dateKey === todayIso) {
        todayCollection += amt;
      }

      if (pType.includes('new')) {
        newMembershipTotal += amt;
      } else {
        renewalTotal += amt;
      }

      const existing = byDate.get(dateKey) || {
        date: dateKey,
        cash: 0,
        upi: 0,
        total: 0,
        count: 0,
      };
      if (mode === 'UPI') existing.upi += amt;
      else existing.cash += amt;
      existing.total += amt;
      existing.count += 1;
      byDate.set(dateKey, existing);
    }

    const sortedDates = Array.from(byDate.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    let cumulative = 0;
    const dateWiseRows = sortedDates.map((row) => {
      cumulative += row.total;
      return { ...row, cumulative };
    });

    let fullyPaidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;
    const paidAndPartialMembers = [];
    const unpaidMembers = [];

    for (const m of approvedMembers) {
      const cat = getPaymentStatusCategory(m);
      if (cat === 'paid') {
        fullyPaidCount += 1;
        paidAndPartialMembers.push({ member: m, cat });
      } else if (cat === 'partial') {
        partialCount += 1;
        paidAndPartialMembers.push({ member: m, cat });
      } else {
        unpaidCount += 1;
        unpaidMembers.push(m);
      }
    }

    const totalMembers = approvedMembers.length || 1;
    const paidPct = Math.round((fullyPaidCount / totalMembers) * 100);
    const partialPct = Math.round((partialCount / totalMembers) * 100);
    const unpaidPct = Math.max(0, 100 - paidPct - partialPct);

    return {
      todayCollection,
      renewalTotal,
      newMembershipTotal,
      dateWiseRows,
      fullyPaidCount,
      partialCount,
      unpaidCount,
      paidPct,
      partialPct,
      unpaidPct,
      paidAndPartialMembers,
      unpaidMembers,
    };
  }, [payments, approvedMembers, todayIso]);

  const whatsAppText = useMemo(() => {
    if (waTab === 'summary') {
      return [
        `*JATESWAR PRAGATI SANGHA — DAILY ACCOUNTS REPORT*`,
        `Date: ${todayDisplay}`,
        ``,
        `*Collection Summary:*`,
        `• Today's Collection: *₹${formatInr(metrics.todayCollection)}*`,
        `• Total Collected: *₹${formatInr(totalCollected)}* (Cash: ₹${formatInr(cashTotal)} | UPI: ₹${formatInr(upiTotal)})`,
        `• Deposited to Cashier: *₹${formatInr(totalDeposited)}*`,
        `• Balance in Admin's Hand: *₹${formatInr(balanceInHand)}*`,
        ``,
        `*Member Payment Status (${approvedMembers.length} Total):*`,
        `✅ Fully Paid: ${metrics.fullyPaidCount}`,
        `🟡 Partial Paid: ${metrics.partialCount}`,
        `🔴 Unpaid: ${metrics.unpaidCount}`,
      ].join('\n');
    }

    if (waTab === 'paid') {
      const lines = metrics.paidAndPartialMembers.map(({ member, cat }) => {
        const sl = member.Sl_No ? `#${member.Sl_No}` : member.JPS_ID || '—';
        const paidAmt = getMemberTotalPaid(member, payments);
        const tag = cat === 'paid' ? 'Fully Paid' : 'Partial';
        return `${sl}. ${member.Full_Name || '—'} — ₹${formatInr(paidAmt)} (${tag})`;
      });
      return [
        `*JATESWAR PRAGATI SANGHA — PAID & PARTIAL MEMBERS (${todayDisplay})*`,
        `Total: ${metrics.paidAndPartialMembers.length} members`,
        ``,
        ...(lines.length > 0 ? lines : ['No paid or partial members yet.']),
      ].join('\n');
    }

    const unpaidLines = metrics.unpaidMembers.map((m) => {
      const sl = m.Sl_No ? `#${m.Sl_No}` : m.JPS_ID || 'Pending';
      return `${sl}. ${m.Full_Name || '—'}`;
    });
    return [
      `*JATESWAR PRAGATI SANGHA — UNPAID MEMBERS REMINDER (${todayDisplay})*`,
      `Remaining: ${metrics.unpaidMembers.length} members`,
      ``,
      ...(unpaidLines.length > 0
        ? unpaidLines
        : ['All members have paid! 🎉']),
    ].join('\n');
  }, [
    waTab,
    todayDisplay,
    metrics,
    totalCollected,
    cashTotal,
    upiTotal,
    totalDeposited,
    balanceInHand,
    approvedMembers.length,
    payments,
  ]);

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsAppText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = whatsAppText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const reportCardMeta = useMemo(() => {
    if (waTab === 'paid') {
      return {
        filename: `JPS_Paid_Partial_Report_${todayIso}`,
        badge: 'PAID & PARTIAL LIST',
        title: 'Paid & Partial Members',
        subtitle: `As of ${todayDisplay}`,
        shareTitle: 'JPS Paid & Partial Members Report',
      };
    }
    if (waTab === 'unpaid') {
      return {
        filename: `JPS_Unpaid_Reminder_${todayIso}`,
        badge: 'PAYMENT REMINDER',
        title: 'Unpaid Members List',
        subtitle: `As of ${todayDisplay}`,
        shareTitle: 'JPS Unpaid Members Reminder',
      };
    }
    return {
      filename: `JPS_Daily_Collection_Report_${todayIso}`,
      badge: 'DAILY ACCOUNTS',
      title: 'Collection & Cash Summary',
      subtitle: `Report Date: ${todayDisplay}`,
      shareTitle: 'JPS Daily & Overall Collection Report',
    };
  }, [waTab, todayIso, todayDisplay]);

  const handleShareReportPng = async () => {
    if (!reportCardRef.current || isSharingCard || isDownloadingCard) return;
    setCardFeedback(null);
    setIsSharingCard(true);
    try {
      const res = await shareBrandedPngCard({
        elementOrCanvas: reportCardRef.current,
        filename: reportCardMeta.filename,
        title: reportCardMeta.shareTitle,
        caption: whatsAppText,
        onToast: (msg) => {
          setCardFeedback({ type: 'info', text: msg });
          onToast?.(msg);
        },
      });
      if (res?.shared) {
        setCardFeedback({ type: 'info', text: res.message });
      }
    } catch (err) {
      setCardFeedback({
        type: 'error',
        text: err?.message || 'Failed to export report card PNG.',
      });
    } finally {
      setIsSharingCard(false);
    }
  };

  const handleDownloadReportPng = async () => {
    if (!reportCardRef.current || isSharingCard || isDownloadingCard) return;
    setCardFeedback(null);
    setIsDownloadingCard(true);
    try {
      await downloadBrandedPngCard({
        element: reportCardRef.current,
        filename: reportCardMeta.filename,
      });
      const msg = 'Branded Report Card PNG downloaded.';
      setCardFeedback({ type: 'info', text: msg });
      onToast?.(msg);
    } catch (err) {
      setCardFeedback({
        type: 'error',
        text: err?.message || 'Failed to download report PNG.',
      });
    } finally {
      setIsDownloadingCard(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Descriptive Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Today&apos;s Collection
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            ₹{formatInr(metrics.todayCollection)}
          </div>
          <div className="mt-1 text-xs text-slate-500">{todayDisplay}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Total Collection
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            ₹{formatInr(totalCollected)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {payments.length} installment entries
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Cash vs UPI
          </div>
          <div className="mt-2 space-y-1 text-sm font-bold text-slate-900">
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">Cash:</span>
              <span>₹{formatInr(cashTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">UPI:</span>
              <span>₹{formatInr(upiTotal)}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Renewal vs New
          </div>
          <div className="mt-2 space-y-1 text-sm font-bold text-slate-900">
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">Renewal:</span>
              <span>₹{formatInr(metrics.renewalTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-semibold">New:</span>
              <span>₹{formatInr(metrics.newMembershipTotal)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Member Payment Breakdown */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Member Payment Breakdown ({approvedMembers.length} Total)
          </h2>
          <div className="flex flex-wrap gap-3 text-xs font-bold">
            <span className="text-emerald-700">
              Fully Paid: {metrics.fullyPaidCount} ({metrics.paidPct}%)
            </span>
            <span className="text-amber-700">
              Partial: {metrics.partialCount} ({metrics.partialPct}%)
            </span>
            <span className="text-rose-700">
              Unpaid: {metrics.unpaidCount} ({metrics.unpaidPct}%)
            </span>
          </div>
        </div>

        <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden flex">
          {metrics.paidPct > 0 && (
            <div
              className="bg-emerald-500 h-full"
              style={{ width: `${metrics.paidPct}%` }}
              title={`Fully Paid: ${metrics.fullyPaidCount}`}
            />
          )}
          {metrics.partialPct > 0 && (
            <div
              className="bg-amber-400 h-full"
              style={{ width: `${metrics.partialPct}%` }}
              title={`Partial: ${metrics.partialCount}`}
            />
          )}
          {metrics.unpaidPct > 0 && (
            <div
              className="bg-rose-400 h-full"
              style={{ width: `${metrics.unpaidPct}%` }}
              title={`Unpaid: ${metrics.unpaidCount}`}
            />
          )}
        </div>
      </section>

      {/* CSV Exports & Bulk Form Printing Bar */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-600" />
              Bulk Official Form Print Desk (A4 PDF)
            </h2>
            <p className="text-xs text-slate-500">
              {
                approvedMembers.filter(
                  (m) => isFormComplete(m) && !isFormPrinted(m)
                ).length
              }{' '}
              unprinted completed forms ready • Smart batching &amp; printed
              status tracking
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBulkPrintOpen(true)}
            disabled={approvedMembers.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-300 text-slate-950 text-xs sm:text-sm font-extrabold shadow-xs transition cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <Printer className="w-4 h-4" />
            Bulk Print Forms (PDF)
          </button>
        </div>

        <h3 className="text-sm font-bold text-slate-800">CSV Exports</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => exportMembersToCsv(approvedMembers, payments)}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-indigo-600" />
            Members &amp; Payment Status CSV
          </button>

          <button
            type="button"
            onClick={() => exportInstallmentsCsv(payments)}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            Full Installments Ledger CSV
          </button>

          <button
            type="button"
            onClick={() => exportHandoversCsv(handovers)}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-amber-600" />
            Cashier Handover Statement CSV
          </button>
        </div>
      </section>

      {/* Member-wise Running Sum Collection Sheet */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <ListOrdered className="w-5 h-5 text-indigo-600 shrink-0" />
            <span>Running Sum Collection Sheet (Member-wise)</span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={sheetSearch}
                onChange={(e) => setSheetSearch(e.target.value)}
                placeholder="Search Name or JPS ID..."
                className="w-full sm:w-56 rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <button
              type="button"
              onClick={handleExportRunningSumCsv}
              disabled={memberRunningSheet.rows.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <Download className="w-4 h-4" />
              Export Running Sum CSV
            </button>
          </div>
        </div>

        {memberRunningSheet.rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No member installment payments recorded yet.
          </div>
        ) : filteredSheetRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No paying members match &ldquo;{sheetSearch}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-3">Sl.</th>
                  <th className="py-3 px-4">First Paid Date</th>
                  <th className="py-3 px-4">JPS ID &amp; Member Name</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4">Installments / Mode</th>
                  <th className="py-3 px-4 text-right">Total Paid (₹)</th>
                  <th className="py-3 px-4 text-right">Running Sum (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSheetRows.map((row) => (
                  <tr key={row.groupKey} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-bold text-slate-600 whitespace-nowrap">
                      {row.slNo}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">
                        {formatShortDate(row.firstPaidDate)}
                      </div>
                      {row.lastPaidDate !== row.firstPaidDate && (
                        <div className="text-[11px] text-slate-500">
                          Last: {formatShortDate(row.lastPaidDate)}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        {row.memberName}
                      </div>
                      {row.jpsId && (
                        <div className="text-[11px] font-semibold text-indigo-700">
                          {row.jpsId}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          row.statusCat === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : row.statusCat === 'partial'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-700">
                          {row.installmentCount}{' '}
                          {row.installmentCount === 1 ? 'part' : 'parts'}
                          {row.breakdownText ? ` (${row.breakdownText})` : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-bold text-slate-700">
                          {row.modes}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      ₹{formatInr(row.memberTotal)}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 font-extrabold text-indigo-950">
                        ₹{formatInr(row.runningSum)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-bold text-sm">
                  <td colSpan={5} className="py-3.5 px-4">
                    Grand Total ({memberRunningSheet.rows.length} Paying{' '}
                    {memberRunningSheet.rows.length === 1 ? 'Member' : 'Members'})
                  </td>
                  <td className="py-3.5 px-4 text-right text-emerald-300 whitespace-nowrap">
                    ₹{formatInr(memberRunningSheet.grandTotal)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-amber-300 whitespace-nowrap">
                    ₹{formatInr(memberRunningSheet.grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Date-wise Collection Table */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center gap-2 font-bold text-slate-900">
          <Calendar className="w-5 h-5 text-indigo-600" />
          Date-wise Collection Summary
        </div>

        {metrics.dateWiseRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No installment payments recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Cash (₹)</th>
                  <th className="py-3 px-4 text-right">UPI (₹)</th>
                  <th className="py-3 px-4 text-right">Daily Total (₹)</th>
                  <th className="py-3 px-4 text-right">Running Sum (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.dateWiseRows.map((row) => (
                  <tr key={row.date} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                      {formatShortDate(row.date)}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        ({row.count})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 whitespace-nowrap">
                      ₹{formatInr(row.cash)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 whitespace-nowrap">
                      ₹{formatInr(row.upi)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                      ₹{formatInr(row.total)}
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap">
                      ₹{formatInr(row.cumulative)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Daily WhatsApp Group Share (Branded PNG Card + Optional Copy Text) */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-emerald-950 text-white border-b-2 border-emerald-500 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold">
            <MessageSquare className="w-5 h-5 text-emerald-400" />
            WhatsApp Group Share (Branded PNG Card)
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'summary', label: 'Daily Collection & Cash' },
              { id: 'paid', label: 'Paid & Partial List' },
              { id: 'unpaid', label: 'Unpaid Reminder List' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setWaTab(tab.id);
                  setCardFeedback(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  waTab === tab.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-emerald-900/60 text-emerald-100 hover:bg-emerald-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Primary Share Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleShareReportPng}
                disabled={isSharingCard || isDownloadingCard}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isSharingCard ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                Share Image on WhatsApp
              </button>

              <button
                type="button"
                onClick={handleDownloadReportPng}
                disabled={isSharingCard || isDownloadingCard}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isDownloadingCard ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Download PNG
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied Text
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Text
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowPlainText((prev) => !prev)}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                {showPlainText ? 'Hide Text' : 'View Text'}
              </button>
            </div>
          </div>

          {cardFeedback && (
            <div
              className={`rounded-xl border p-3 flex items-start gap-2 text-xs sm:text-sm font-semibold ${
                cardFeedback.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-950'
              }`}
            >
              {cardFeedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <span>{cardFeedback.text}</span>
            </div>
          )}

          {/* Branded 800px Report Card Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 sm:p-4">
            <ScaledCardPreview cardWidth={800} cardRef={reportCardRef}>
              <BrandedShareCard
                ref={reportCardRef}
                badgeLabel={reportCardMeta.badge}
                title={reportCardMeta.title}
                subtitle={reportCardMeta.subtitle}
              >
                {waTab === 'summary' && (
                  <>
                    {/* Daily & Overall Financials */}
                    <div className="grid grid-cols-3 gap-4">
                      <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50/70 p-4">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                          Today&apos;s Collection
                        </div>
                        <div className="mt-1 text-3xl font-black text-emerald-800">
                          ₹{formatInr(metrics.todayCollection)}
                        </div>
                        <div className="mt-1 text-xs font-bold text-slate-600">
                          Date: {todayDisplay}
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                          Overall Collected
                        </div>
                        <div className="mt-1 text-3xl font-black text-slate-900">
                          ₹{formatInr(totalCollected)}
                        </div>
                        <div className="mt-1 text-xs font-bold text-slate-700">
                          Cash: ₹{formatInr(cashTotal)} | UPI: ₹
                          {formatInr(upiTotal)}
                        </div>
                      </div>

                      <div className="rounded-xl border-2 border-amber-400 bg-slate-900 text-white p-4">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                          Balance in Admin&apos;s Hand
                        </div>
                        <div className="mt-1 text-3xl font-black text-white">
                          ₹{formatInr(balanceInHand)}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-amber-200">
                          Deposited: ₹{formatInr(totalDeposited)}
                        </div>
                      </div>
                    </div>

                    {/* Renewal vs New & Member Payment Status */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-xl border border-slate-200 p-4 bg-white">
                        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                          Collection by Member Category
                        </div>
                        <div className="space-y-2 text-sm font-bold">
                          <div className="flex justify-between items-center">
                            <span className="text-indigo-800">
                              Renewal Fees
                            </span>
                            <span className="text-slate-900">
                              ₹{formatInr(metrics.renewalTotal)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-teal-800">
                              New Membership Fees
                            </span>
                            <span className="text-slate-900">
                              ₹{formatInr(metrics.newMembershipTotal)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-4 bg-white space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-500">
                          <span>Member Payment Status</span>
                          <span className="text-slate-900">
                            {approvedMembers.length} Approved
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="rounded-lg bg-emerald-50 border border-emerald-200 py-2">
                            <div className="text-lg font-black text-emerald-700">
                              {metrics.fullyPaidCount}
                            </div>
                            <div className="text-[10px] font-bold text-emerald-800">
                              Fully Paid
                            </div>
                          </div>
                          <div className="rounded-lg bg-amber-50 border border-amber-200 py-2">
                            <div className="text-lg font-black text-amber-700">
                              {metrics.partialCount}
                            </div>
                            <div className="text-[10px] font-bold text-amber-800">
                              Partial
                            </div>
                          </div>
                          <div className="rounded-lg bg-rose-50 border border-rose-200 py-2">
                            <div className="text-lg font-black text-rose-700">
                              {metrics.unpaidCount}
                            </div>
                            <div className="text-[10px] font-bold text-rose-800">
                              Unpaid
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {waTab === 'paid' && (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                        <div className="text-[10px] font-extrabold uppercase text-emerald-800">
                          Paid &amp; Partial Members
                        </div>
                        <div className="text-2xl font-black text-emerald-800 mt-0.5">
                          {metrics.paidAndPartialMembers.length}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <div className="text-[10px] font-extrabold uppercase text-slate-500">
                          Fully Paid / Partial
                        </div>
                        <div className="text-2xl font-black text-slate-900 mt-0.5">
                          {metrics.fullyPaidCount} / {metrics.partialCount}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-900 text-white p-3.5">
                        <div className="text-[10px] font-extrabold uppercase text-amber-300">
                          Total Collected
                        </div>
                        <div className="text-2xl font-black text-white mt-0.5">
                          ₹{formatInr(totalCollected)}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2 bg-slate-900 text-amber-300 text-xs font-extrabold uppercase tracking-wider flex justify-between">
                        <span>Paid &amp; Partial Member Highlights</span>
                        <span className="text-slate-300 font-semibold normal-case">
                          Showing{' '}
                          {Math.min(18, metrics.paidAndPartialMembers.length)}{' '}
                          of {metrics.paidAndPartialMembers.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 divide-y divide-x divide-slate-100 bg-white">
                        {metrics.paidAndPartialMembers
                          .slice(0, 18)
                          .map(({ member, cat }, i) => (
                            <div
                              key={member.JPS_ID || member.Sl_No || i}
                              className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0 truncate">
                                <span className="font-extrabold text-indigo-800 mr-1.5">
                                  {member.Sl_No ? `#${member.Sl_No}` : '—'}
                                </span>
                                <span className="font-bold text-slate-900">
                                  {member.Full_Name || '—'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    cat === 'paid'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {cat === 'paid' ? 'Paid' : 'Partial'}
                                </span>
                                <span className="font-black text-emerald-700">
                                  ₹
                                  {formatInr(
                                    getMemberTotalPaid(member, payments)
                                  )}
                                </span>
                              </div>
                            </div>
                          ))}
                      </div>
                      {metrics.paidAndPartialMembers.length > 18 && (
                        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] font-semibold text-slate-600 text-center">
                          + {metrics.paidAndPartialMembers.length - 18} more paid
                          members (export Paid Members PDF for full list)
                        </div>
                      )}
                    </div>
                  </>
                )}

                {waTab === 'unpaid' && (
                  <>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5">
                        <div className="text-[10px] font-extrabold uppercase text-rose-800">
                          Remaining Unpaid
                        </div>
                        <div className="text-2xl font-black text-rose-700 mt-0.5">
                          {metrics.unpaidMembers.length}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                        <div className="text-[10px] font-extrabold uppercase text-slate-500">
                          Total Approved Members
                        </div>
                        <div className="text-2xl font-black text-slate-900 mt-0.5">
                          {approvedMembers.length}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-900 text-white p-3.5">
                        <div className="text-[10px] font-extrabold uppercase text-amber-300">
                          Reminder Date
                        </div>
                        <div className="text-xl font-black text-white mt-0.5">
                          {todayDisplay}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2 bg-slate-900 text-amber-300 text-xs font-extrabold uppercase tracking-wider flex justify-between">
                        <span>Unpaid Members Reminder</span>
                        <span className="text-slate-300 font-semibold normal-case">
                          Showing {Math.min(24, metrics.unpaidMembers.length)} of{' '}
                          {metrics.unpaidMembers.length}
                        </span>
                      </div>
                      {metrics.unpaidMembers.length === 0 ? (
                        <div className="p-6 text-center text-sm font-bold text-emerald-700 bg-white">
                          All approved members have paid!
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 divide-y divide-x divide-slate-100 bg-white">
                            {metrics.unpaidMembers.slice(0, 24).map((m, i) => (
                              <div
                                key={m.JPS_ID || m.Sl_No || i}
                                className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0 truncate">
                                  <span className="font-extrabold text-slate-700 mr-1.5">
                                    {m.Sl_No ? `#${m.Sl_No}` : '—'}
                                  </span>
                                  <span className="font-bold text-slate-900">
                                    {m.Full_Name || '—'}
                                  </span>
                                </div>
                                <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full shrink-0">
                                  Unpaid
                                </span>
                              </div>
                            ))}
                          </div>
                          {metrics.unpaidMembers.length > 24 && (
                            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] font-semibold text-slate-600 text-center">
                              + {metrics.unpaidMembers.length - 24} more unpaid
                              members
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}
              </BrandedShareCard>
            </ScaledCardPreview>
          </div>

          {showPlainText && (
            <textarea
              readOnly
              rows={8}
              value={whatsAppText}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 text-xs sm:text-sm font-mono text-slate-800 focus:outline-none"
            />
          )}
        </div>
      </section>

      <BulkFormPrintModal
        isOpen={bulkPrintOpen}
        onClose={() => setBulkPrintOpen(false)}
        members={approvedMembers}
        pin={pin}
        onRefreshData={onRefreshData}
      />
    </div>
  );
}
