import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  IndianRupee,
  Info,
  Printer,
  Receipt,
  Search,
  Share2,
  X,
} from 'lucide-react';
import ClubLogo from '../ClubLogo';
import DrivePhoto from '../DrivePhoto';
import MemberCategoryBadge from './MemberCategoryBadge';
import ShareCardPreviewModal from './ShareCardPreviewModal';
import {
  formatInr,
  formatShortDate,
  getMemberCategory,
  getMemberInstallments,
  getMemberRowIndex,
  getMemberTotalPaid,
  getPaymentAmount,
  getPaymentDate,
  getPaymentMode,
  getPaymentStatusCategory,
  getTodayIsoDate,
  isMemberApproved,
  normalizeDateKey,
  sortMembersBySlNo,
} from './adminHelpers';

function getPaymentTimestampMs(p) {
  const raw = p?.Recorded_At ?? p?.Created_At ?? p?.Timestamp ?? '';
  const str = String(raw).trim();
  if (!str) return null;
  const parsed = Date.parse(str);
  return Number.isFinite(parsed) ? parsed : null;
}

function getPaymentTimestampStr(p) {
  return String(p?.Recorded_At ?? p?.Created_At ?? p?.Timestamp ?? '').trim();
}

function compareMasterOrder(aMember, bMember) {
  const aSl = parseInt(aMember?.Sl_No, 10);
  const bSl = parseInt(bMember?.Sl_No, 10);
  const aSlValid = !Number.isNaN(aSl) && aSl > 0;
  const bSlValid = !Number.isNaN(bSl) && bSl > 0;
  if (aSlValid && bSlValid && aSl !== bSl) return aSl - bSl;
  if (aSlValid && !bSlValid) return -1;
  if (!aSlValid && bSlValid) return 1;

  const aJps = String(aMember?.JPS_ID ?? '').trim();
  const bJps = String(bMember?.JPS_ID ?? '').trim();
  if (aJps !== bJps) {
    return aJps.localeCompare(bJps, undefined, { numeric: true });
  }

  return (
    (Number(getMemberRowIndex(aMember)) || 0) -
    (Number(getMemberRowIndex(bMember)) || 0)
  );
}

function compareInstallmentChrono(a, b) {
  const dateA =
    getPaymentDate(a) ||
    normalizeDateKey(a?.Recorded_At ?? a?.Created_At ?? a?.Timestamp ?? '') ||
    '9999-12-31';
  const dateB =
    getPaymentDate(b) ||
    normalizeDateKey(b?.Recorded_At ?? b?.Created_At ?? b?.Timestamp ?? '') ||
    '9999-12-31';
  if (dateA !== dateB) return dateA.localeCompare(dateB);

  const msA = getPaymentTimestampMs(a);
  const msB = getPaymentTimestampMs(b);
  if (msA !== null && msB !== null && msA !== msB) return msA - msB;

  const strA = getPaymentTimestampStr(a);
  const strB = getPaymentTimestampStr(b);
  if (strA && strB && strA !== strB) return strA.localeCompare(strB);

  const rowA = Number(a?.rowIndex ?? a?.Row_Index ?? Number.MAX_SAFE_INTEGER);
  const rowB = Number(b?.rowIndex ?? b?.Row_Index ?? Number.MAX_SAFE_INTEGER);
  if (Number.isFinite(rowA) && Number.isFinite(rowB) && rowA !== rowB) {
    return rowA - rowB;
  }
  return 0;
}

export default function PaidMembersSection({
  sortedMembers = [],
  payments = [],
  onOpenReceipt,
  onOpenCollectPayment,
  onToast,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'paid' | 'partial' | 'unpaid'
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'renewal' | 'new_member'
  const [maskAmountsInExports, setMaskAmountsInExports] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const isUnpaidView = statusFilter === 'unpaid';

  useEffect(() => {
    if (!pdfModalOpen) return;
    document.body.classList.add('jps-paid-list-print-active');
    return () => {
      document.body.classList.remove('jps-paid-list-print-active');
    };
  }, [pdfModalOpen]);

  // Split approved members into Paid (locked first-payment sequential paidSerialNo) vs Not Renewed / Due
  const {
    paidMemberRecords,
    notRenewedRecords,
    fullyPaidTotalCount,
    partialTotalCount,
  } = useMemo(() => {
    const approved = sortMembersBySlNo(sortedMembers.filter(isMemberApproved));
    const rawPaid = [];
    const unpaidRaw = [];
    let fullCnt = 0;
    let partialCnt = 0;

    for (const member of approved) {
      const payCat = getPaymentStatusCategory(member);
      const totalPaid = getMemberTotalPaid(member, payments);

      if (totalPaid <= 0 && payCat === 'unpaid') {
        unpaidRaw.push({
          member,
          category: getMemberCategory(member),
          totalPaid: 0,
        });
        continue;
      }

      const resolvedPayCat = payCat === 'unpaid' ? 'partial' : payCat;
      if (resolvedPayCat === 'paid') fullCnt += 1;
      else partialCnt += 1;

      const installments = getMemberInstallments(member, payments);
      let cashPaid = 0;
      let upiPaid = 0;
      let firstDate = '';
      let firstTsMs = null;
      let firstTsStr = '';
      let lastDate = '';
      let lastMode = '';

      if (installments.length > 0) {
        const sortedInst = [...installments].sort(compareInstallmentChrono);
        const firstInst = sortedInst[0];
        const lastInst = sortedInst[sortedInst.length - 1];

        firstDate =
          getPaymentDate(firstInst) ||
          normalizeDateKey(
            firstInst?.Recorded_At ??
              firstInst?.Created_At ??
              firstInst?.Timestamp ??
              ''
          ) ||
          '9999-12-31';
        firstTsMs = getPaymentTimestampMs(firstInst);
        firstTsStr = getPaymentTimestampStr(firstInst);

        for (const inst of sortedInst) {
          const amt = getPaymentAmount(inst);
          const mode = getPaymentMode(inst);
          if (mode === 'UPI') upiPaid += amt;
          else cashPaid += amt;
        }

        lastDate = getPaymentDate(lastInst) || firstDate;
        lastMode = getPaymentMode(lastInst);
      } else {
        cashPaid = totalPaid;
        lastMode = 'Cash';
        firstDate = normalizeDateKey(member?.Submitted_At) || '9999-12-31';
        firstTsMs = getPaymentTimestampMs({ Timestamp: member?.Submitted_At });
        firstTsStr = String(member?.Submitted_At ?? '').trim();
        lastDate = member?.Submitted_At || '';
      }

      rawPaid.push({
        member,
        payCat: resolvedPayCat,
        category: getMemberCategory(member),
        totalPaid,
        cashPaid,
        upiPaid,
        installmentCount: installments.length || (totalPaid > 0 ? 1 : 0),
        firstDate,
        firstTsMs,
        firstTsStr,
        lastMode: lastMode || 'Cash',
        lastDate,
      });
    }

    // Lock paidSerialNo (1, 2, 3...) strictly to earliest/first payment date & timestamp ascending
    rawPaid.sort((a, b) => {
      if (a.firstDate !== b.firstDate) {
        return a.firstDate.localeCompare(b.firstDate);
      }
      if (
        a.firstTsMs !== null &&
        b.firstTsMs !== null &&
        a.firstTsMs !== b.firstTsMs
      ) {
        return a.firstTsMs - b.firstTsMs;
      }
      if (a.firstTsStr && b.firstTsStr && a.firstTsStr !== b.firstTsStr) {
        return a.firstTsStr.localeCompare(b.firstTsStr);
      }
      return compareMasterOrder(a.member, b.member);
    });

    const paidWithSerial = rawPaid.map((rec, idx) => ({
      ...rec,
      paidSerialNo: idx + 1,
    }));

    const unpaidWithSerial = unpaidRaw.map((rec, idx) => ({
      ...rec,
      unpaidSerialNo: idx + 1,
    }));

    return {
      paidMemberRecords: paidWithSerial,
      notRenewedRecords: unpaidWithSerial,
      fullyPaidTotalCount: fullCnt,
      partialTotalCount: partialCnt,
    };
  }, [sortedMembers, payments]);

  const filteredPaidRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qNoHash = q.replace(/^#/, '');
    return paidMemberRecords.filter((rec) => {
      if (statusFilter === 'paid' && rec.payCat !== 'paid') return false;
      if (statusFilter === 'partial' && rec.payCat !== 'partial') return false;

      if (categoryFilter === 'renewal' && rec.category !== 'Renewal') {
        return false;
      }
      if (categoryFilter === 'new_member' && rec.category !== 'New Member') {
        return false;
      }

      if (!q) return true;
      const m = rec.member;
      const paidSlStr = String(rec.paidSerialNo);
      const jpsStr = String(m.JPS_ID ?? '').toLowerCase();
      const nameStr = String(m.Full_Name ?? '').toLowerCase();
      const mobileStr = String(m.Mobile ?? '').toLowerCase();
      return (
        (Boolean(qNoHash) &&
          (paidSlStr === qNoHash || paidSlStr.startsWith(qNoHash))) ||
        jpsStr.includes(q) ||
        nameStr.includes(q) ||
        mobileStr.includes(q)
      );
    });
  }, [paidMemberRecords, searchQuery, statusFilter, categoryFilter]);

  const filteredUnpaidRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qNoHash = q.replace(/^#/, '');
    return notRenewedRecords.filter((rec) => {
      if (categoryFilter === 'renewal' && rec.category !== 'Renewal') {
        return false;
      }
      if (categoryFilter === 'new_member' && rec.category !== 'New Member') {
        return false;
      }

      if (!q) return true;
      const m = rec.member;
      const slStr = String(rec.unpaidSerialNo);
      const jpsStr = String(m.JPS_ID ?? '').toLowerCase();
      const nameStr = String(m.Full_Name ?? '').toLowerCase();
      const mobileStr = String(m.Mobile ?? '').toLowerCase();
      return (
        (Boolean(qNoHash) &&
          (slStr === qNoHash || slStr.startsWith(qNoHash))) ||
        jpsStr.includes(q) ||
        nameStr.includes(q) ||
        mobileStr.includes(q)
      );
    });
  }, [notRenewedRecords, searchQuery, categoryFilter]);

  // Category-matched paid records for KPI context when viewing Not Renewed tab
  const paidForKpi = useMemo(() => {
    if (!isUnpaidView) return filteredPaidRecords;
    return paidMemberRecords.filter((rec) => {
      if (categoryFilter === 'renewal' && rec.category !== 'Renewal') {
        return false;
      }
      if (categoryFilter === 'new_member' && rec.category !== 'New Member') {
        return false;
      }
      return true;
    });
  }, [isUnpaidView, filteredPaidRecords, paidMemberRecords, categoryFilter]);

  const summary = useMemo(() => {
    let fullyPaidCount = 0;
    let partialCount = 0;
    let renewalCount = 0;
    let newMemberCount = 0;
    let renewalAmount = 0;
    let newMemberAmount = 0;
    let totalCollected = 0;
    let cashTotal = 0;
    let upiTotal = 0;

    for (const rec of paidForKpi) {
      if (rec.payCat === 'paid') fullyPaidCount += 1;
      else partialCount += 1;

      if (rec.category === 'New Member') {
        newMemberCount += 1;
        newMemberAmount += rec.totalPaid;
      } else {
        renewalCount += 1;
        renewalAmount += rec.totalPaid;
      }

      totalCollected += rec.totalPaid;
      cashTotal += rec.cashPaid;
      upiTotal += rec.upiPaid;
    }

    // Recent / top highlights preserving each member's locked paidSerialNo
    const highlights = [...paidForKpi]
      .sort((a, b) => {
        const dA = a.lastDate || '';
        const dB = b.lastDate || '';
        if (dA !== dB) return dB.localeCompare(dA);
        return b.paidSerialNo - a.paidSerialNo;
      })
      .slice(0, 6);

    return {
      totalCount: paidForKpi.length,
      fullyPaidCount,
      partialCount,
      renewalCount,
      newMemberCount,
      renewalAmount,
      newMemberAmount,
      totalCollected,
      cashTotal,
      upiTotal,
      highlights,
    };
  }, [paidForKpi]);

  const unpaidSummary = useMemo(() => {
    let renewalCount = 0;
    let newMemberCount = 0;
    for (const rec of filteredUnpaidRecords) {
      if (rec.category === 'New Member') newMemberCount += 1;
      else renewalCount += 1;
    }
    return {
      totalCount: filteredUnpaidRecords.length,
      renewalCount,
      newMemberCount,
      previewRows: filteredUnpaidRecords.slice(0, 8),
    };
  }, [filteredUnpaidRecords]);

  const activeFilterSummary = useMemo(() => {
    const parts = [];
    if (statusFilter === 'paid') parts.push('Fully Paid');
    else if (statusFilter === 'partial') parts.push('Partial Paid');
    else if (statusFilter === 'unpaid') parts.push('Not Renewed / Due');
    else parts.push('All Paid & Partial');

    if (categoryFilter === 'renewal') parts.push('Renewal');
    else if (categoryFilter === 'new_member') parts.push('New Member');
    else parts.push('All Types');

    return parts.join(' • ');
  }, [statusFilter, categoryFilter]);

  const activeExportCount = isUnpaidView
    ? filteredUnpaidRecords.length
    : filteredPaidRecords.length;

  const todayDisplay = formatShortDate(getTodayIsoDate());

  const shareCaption = useMemo(() => {
    if (isUnpaidView) {
      return [
        `*JATESWAR PRAGATI SANGHA — NOT RENEWED / DUE LIST (${todayDisplay})*`,
        `Filter: ${activeFilterSummary}`,
        `Total Not Renewed Members: *${unpaidSummary.totalCount}* (Renewal Due: ${unpaidSummary.renewalCount} | New Member Due: ${unpaidSummary.newMemberCount})`,
        `Please complete your membership renewal / fee submission at the earliest.`,
      ].join('\n');
    }

    if (maskAmountsInExports) {
      return [
        `*JATESWAR PRAGATI SANGHA — PAID MEMBERS SUMMARY (${todayDisplay})*`,
        `Filter: ${activeFilterSummary}`,
        `Total Paid Members: *${summary.totalCount}* (Fully Paid: ${summary.fullyPaidCount} | Partial: ${summary.partialCount})`,
        `Renewal: ${summary.renewalCount} | New Member: ${summary.newMemberCount}`,
      ].join('\n');
    }

    return [
      `*JATESWAR PRAGATI SANGHA — PAID MEMBERS SUMMARY (${todayDisplay})*`,
      `Filter: ${activeFilterSummary}`,
      `Total Paid Members: *${summary.totalCount}* (Fully Paid: ${summary.fullyPaidCount} | Partial: ${summary.partialCount})`,
      `Renewal: ${summary.renewalCount} (₹${formatInr(summary.renewalAmount)}) | New Member: ${summary.newMemberCount} (₹${formatInr(summary.newMemberAmount)})`,
      `Total Collected: *₹${formatInr(summary.totalCollected)}* (Cash: ₹${formatInr(summary.cashTotal)} | UPI: ₹${formatInr(summary.upiTotal)})`,
    ].join('\n');
  }, [
    isUnpaidView,
    todayDisplay,
    activeFilterSummary,
    unpaidSummary,
    maskAmountsInExports,
    summary,
  ]);

  const renderMaskToggleButton = (compact = false) => (
    <button
      type="button"
      onClick={() => setMaskAmountsInExports((prev) => !prev)}
      aria-pressed={maskAmountsInExports}
      title="Toggle whether ₹ amounts appear in WhatsApp PNG & A4 PDF exports"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border font-bold transition cursor-pointer ${
        compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2.5 text-xs sm:text-sm'
      } ${
        maskAmountsInExports
          ? 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100 shadow-2xs'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      {maskAmountsInExports ? (
        <>
          <EyeOff className="w-4 h-4 text-amber-700 shrink-0" />
          <span>Mask Amounts (Public Share)</span>
        </>
      ) : (
        <>
          <Eye className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Show Amounts (₹)</span>
        </>
      )}
    </button>
  );

  return (
    <div className="space-y-5">
      {/* KPI Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Paid Members
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {summary.totalCount}
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-600">
            <span className="text-emerald-700">
              Paid: {summary.fullyPaidCount}
            </span>{' '}
            •{' '}
            <span className="text-amber-700">
              Partial: {summary.partialCount}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {isUnpaidView ? 'Not Renewed / Due' : 'Total Collected'}
          </div>
          {isUnpaidView ? (
            <>
              <div className="mt-1 text-2xl font-extrabold text-rose-700">
                {unpaidSummary.totalCount}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-600">
                Renewal: {unpaidSummary.renewalCount} • New:{' '}
                {unpaidSummary.newMemberCount}
              </div>
            </>
          ) : (
            <>
              <div className="mt-1 text-2xl font-extrabold text-emerald-700">
                ₹{formatInr(summary.totalCollected)}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-600">
                Cash: ₹{formatInr(summary.cashTotal)} • UPI: ₹
                {formatInr(summary.upiTotal)}
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Renewal Members
          </div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-700">
            {summary.renewalCount}
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-600">
            Amount: ₹{formatInr(summary.renewalAmount)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            New Members
          </div>
          <div className="mt-1 text-2xl font-extrabold text-teal-700">
            {summary.newMemberCount}
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-600">
            Amount: ₹{formatInr(summary.newMemberAmount)}
          </div>
        </div>
      </div>

      {/* Filters & WhatsApp / PDF Share Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Status Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: `All Paid (${paidMemberRecords.length})` },
              { id: 'paid', label: `Fully Paid (${fullyPaidTotalCount})` },
              { id: 'partial', label: `Partial Paid (${partialTotalCount})` },
              {
                id: 'unpaid',
                label: `Not Renewed / Due (${notRenewedRecords.length})`,
              },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    active
                      ? tab.id === 'unpaid'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : tab.id === 'unpaid'
                      ? 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Category Filter Chips */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
            {[
              { id: 'all', label: 'All Types' },
              { id: 'renewal', label: 'Renewal' },
              { id: 'new_member', label: 'New Member' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategoryFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  categoryFilter === opt.id
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col xl:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isUnpaidView
                  ? 'Search due members by Sl. No., JPS ID, Name, or Mobile...'
                  : 'Search paid members by Paid Sl. (#1, #2...), JPS ID, Name, or Mobile...'
              }
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isUnpaidView && renderMaskToggleButton(false)}

            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              disabled={activeExportCount === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Share2 className="w-4 h-4" />
              Preview &amp; Share on WhatsApp (PNG)
            </button>

            <button
              type="button"
              onClick={() => setPdfModalOpen(true)}
              disabled={activeExportCount === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-amber-300 text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" />
              {isUnpaidView
                ? 'Save Not Renewed List (A4 PDF)'
                : 'Save Paid List (A4 PDF)'}
            </button>
          </div>
        </div>
      </div>

      {/* VIEW A: NOT RENEWED / DUE LIST */}
      {isUnpaidView ? (
        filteredUnpaidRecords.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            No Not Renewed / Due members match the current filters.
          </div>
        ) : (
          <>
            <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <th className="py-3 px-3">Sl.</th>
                      <th className="py-3 px-3">Photo</th>
                      <th className="py-3 px-3">JPS ID</th>
                      <th className="py-3 px-3">Member Name</th>
                      <th className="py-3 px-3">Mobile</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Due / Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUnpaidRecords.map((rec, idx) => {
                      const m = rec.member;
                      const key = getMemberRowIndex(m) ?? m.JPS_ID ?? idx;
                      return (
                        <tr key={key} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3 font-extrabold text-slate-700 whitespace-nowrap">
                            #{rec.unpaidSerialNo}
                          </td>
                          <td className="py-3 px-3">
                            <div className="w-9 h-11 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
                              <DrivePhoto
                                photoUrl={m.Photo_URL}
                                alt={m.Full_Name || 'Member'}
                                emptyLabel="—"
                              />
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-bold">
                              {m.JPS_ID || '—'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-900">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{m.Full_Name || '—'}</span>
                              <MemberCategoryBadge member={m} compact />
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-xs font-semibold text-slate-700">
                            {m.Mobile || '—'}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                              Not Renewed
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {onOpenCollectPayment ? (
                              <button
                                type="button"
                                onClick={() => onOpenCollectPayment(m)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                              >
                                <IndianRupee className="w-3.5 h-3.5" />
                                Collect Fee
                              </button>
                            ) : (
                              <span className="text-xs font-bold text-rose-700">
                                ₹0 Paid • Due
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-900 text-white font-bold text-sm">
                      <td colSpan={7} className="py-3 px-4">
                        Total ({filteredUnpaidRecords.length} Not Renewed
                        Members)
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="lg:hidden space-y-3">
              {filteredUnpaidRecords.map((rec, idx) => {
                const m = rec.member;
                const key = getMemberRowIndex(m) ?? m.JPS_ID ?? idx;
                return (
                  <div
                    key={key}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-10 h-12 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                          <DrivePhoto
                            photoUrl={m.Photo_URL}
                            alt={m.Full_Name || 'Member'}
                            emptyLabel="—"
                          />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                              #{rec.unpaidSerialNo}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 text-[11px] font-bold">
                              {m.JPS_ID || '—'}
                            </span>
                            <MemberCategoryBadge member={m} compact />
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
                              Not Renewed
                            </span>
                          </div>
                          <h4 className="text-sm font-extrabold text-slate-900 truncate">
                            {m.Full_Name || '—'}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {m.Mobile || 'No Mobile'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-extrabold text-rose-700">
                          ₹0 • Due
                        </div>
                        {onOpenCollectPayment && (
                          <button
                            type="button"
                            onClick={() => onOpenCollectPayment(m)}
                            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            <IndianRupee className="w-3 h-3" />
                            Collect
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="rounded-xl bg-slate-900 text-white px-4 py-3 text-xs font-bold">
                Total ({filteredUnpaidRecords.length} Not Renewed Members)
              </div>
            </div>
          </>
        )
      ) : /* VIEW B: PAID / PARTIAL MEMBERS TABLE & MOBILE CARDS */
      filteredPaidRecords.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          No paid or partial members match the current filters.
        </div>
      ) : (
        <>
          <div className="hidden lg:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-3 px-3">Sl.</th>
                    <th className="py-3 px-3">Photo</th>
                    <th className="py-3 px-3">JPS ID</th>
                    <th className="py-3 px-3">Member Name</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Last Mode / Date</th>
                    <th className="py-3 px-3 text-right">Total Paid (₹)</th>
                    <th className="py-3 px-4 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPaidRecords.map((rec, idx) => {
                    const m = rec.member;
                    const key = getMemberRowIndex(m) ?? m.JPS_ID ?? idx;
                    return (
                      <tr key={key} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 font-extrabold text-slate-800 whitespace-nowrap">
                          #{rec.paidSerialNo}
                        </td>
                        <td className="py-3 px-3">
                          <div className="w-9 h-11 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
                            <DrivePhoto
                              photoUrl={m.Photo_URL}
                              alt={m.Full_Name || 'Member'}
                              emptyLabel="—"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-bold">
                            {m.JPS_ID || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{m.Full_Name || '—'}</span>
                            <MemberCategoryBadge member={m} compact />
                          </div>
                          {m.Mobile && (
                            <div className="text-[11px] font-medium text-slate-500">
                              {m.Mobile}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              rec.payCat === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {rec.payCat === 'paid' ? 'Fully Paid' : 'Partial'}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-700">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-800 mr-1.5">
                            {rec.lastMode}
                          </span>
                          <span>{formatShortDate(rec.lastDate)}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                          ₹{formatInr(rec.totalPaid)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenReceipt?.(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Receipt PNG
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white font-bold text-sm">
                    <td colSpan={6} className="py-3 px-4">
                      Total ({filteredPaidRecords.length} Paid Members)
                    </td>
                    <td className="py-3 px-3 text-right text-amber-300 whitespace-nowrap">
                      ₹{formatInr(summary.totalCollected)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="lg:hidden space-y-3">
            {filteredPaidRecords.map((rec, idx) => {
              const m = rec.member;
              const key = getMemberRowIndex(m) ?? m.JPS_ID ?? idx;
              return (
                <div
                  key={key}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                          #{rec.paidSerialNo}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 text-[11px] font-bold">
                          {m.JPS_ID || '—'}
                        </span>
                        <MemberCategoryBadge member={m} compact />
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            rec.payCat === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {rec.payCat === 'paid' ? 'Fully Paid' : 'Partial'}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 truncate">
                        {m.Full_Name || '—'}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {rec.lastMode} • {formatShortDate(rec.lastDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-extrabold text-emerald-700">
                        ₹{formatInr(rec.totalPaid)}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenReceipt?.(m)}
                        className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-bold cursor-pointer"
                      >
                        <Receipt className="w-3 h-3" />
                        Receipt
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Branded PNG Summary Card Modal */}
      <ShareCardPreviewModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        modalTitle={
          isUnpaidView
            ? 'Not Renewed / Due List Card (WhatsApp PNG)'
            : 'Paid Members Summary Card (WhatsApp PNG)'
        }
        filename={
          isUnpaidView
            ? `JPS_Not_Renewed_Members_${getTodayIsoDate()}`
            : `JPS_Paid_Members_Summary_${getTodayIsoDate()}`
        }
        shareTitle={
          isUnpaidView
            ? 'JPS Not Renewed / Due Member List'
            : 'JPS Paid Members Summary'
        }
        shareCaption={shareCaption}
        badgeLabel={isUnpaidView ? 'NOT RENEWED / DUE' : 'PAID MEMBERS SUMMARY'}
        cardTitle={
          isUnpaidView
            ? 'Not Renewed / Due Member List'
            : 'Collection & Paid Status'
        }
        cardSubtitle={activeFilterSummary}
        headerControls={
          !isUnpaidView ? (
            <>
              <span className="text-xs font-bold text-slate-600">
                Export Privacy:{' '}
                <strong className="text-slate-900">
                  {maskAmountsInExports
                    ? 'Amounts Masked (Public Group Share)'
                    : 'Amounts Visible (Committee View)'}
                </strong>
              </span>
              {renderMaskToggleButton(true)}
            </>
          ) : null
        }
        onToast={onToast}
      >
        {isUnpaidView ? (
          <>
            {/* Top Metrics Grid for Not Renewed / Due PNG */}
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl border-2 border-rose-400 bg-rose-50/70 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-900">
                  Not Renewed / Due
                </div>
                <div className="mt-1 text-3xl font-black text-rose-800">
                  {unpaidSummary.totalCount}
                </div>
                <div className="mt-1 text-xs font-bold text-rose-700">
                  Renewal Pending Members
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Renewal Due
                </div>
                <div className="mt-1 text-3xl font-black text-indigo-800">
                  {unpaidSummary.renewalCount}
                </div>
                <div className="mt-1 text-xs font-bold text-slate-600">
                  Existing Club Members
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  New Member Due
                </div>
                <div className="mt-1 text-3xl font-black text-teal-800">
                  {unpaidSummary.newMemberCount}
                </div>
                <div className="mt-1 text-xs font-bold text-slate-600">
                  New Applications
                </div>
              </div>
            </div>

            {/* Not Renewed Member Preview List */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 text-amber-300 text-xs font-extrabold uppercase tracking-wider flex items-center justify-between">
                <span>Not Renewed / Due Member List</span>
                <span className="text-slate-300 font-semibold normal-case">
                  Showing {unpaidSummary.previewRows.length} of{' '}
                  {unpaidSummary.totalCount}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {unpaidSummary.previewRows.map((rec, i) => (
                  <div
                    key={getMemberRowIndex(rec.member) ?? i}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-extrabold">
                        #{rec.unpaidSerialNo}
                      </span>
                      <span className="font-bold text-slate-900 truncate">
                        {rec.member.Full_Name || '—'}
                      </span>
                      <span className="text-indigo-700 font-bold">
                        ({rec.member.JPS_ID || '—'})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rec.category === 'New Member'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {rec.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-bold">
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px]">
                        Not Renewed
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Top Metrics Grid for Paid PNG */}
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Total Paid Members
                </div>
                <div className="mt-1 text-3xl font-black text-slate-900">
                  {summary.totalCount}
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-xs font-bold">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Full: {summary.fullyPaidCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    Partial: {summary.partialCount}
                  </span>
                </div>
              </div>

              {maskAmountsInExports ? (
                <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50/70 p-4 flex flex-col justify-center">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                    Public Group Share
                  </div>
                  <div className="mt-1 text-base font-black text-emerald-800">
                    Total: {summary.totalCount} Paid Members
                  </div>
                  <div className="mt-1 text-[11px] font-bold text-slate-600">
                    Amounts hidden for public sharing
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50/70 p-4">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                    Total Collected
                  </div>
                  <div className="mt-1 text-3xl font-black text-emerald-800">
                    ₹{formatInr(summary.totalCollected)}
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-slate-700">
                    Cash: ₹{formatInr(summary.cashTotal)} &nbsp;|&nbsp; UPI: ₹
                    {formatInr(summary.upiTotal)}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Category Breakdown
                </div>
                <div className="mt-2 space-y-1 text-xs font-bold">
                  <div className="flex justify-between">
                    <span className="text-indigo-800">
                      Renewal ({summary.renewalCount})
                    </span>
                    <span className="text-slate-900">
                      {maskAmountsInExports
                        ? 'Members'
                        : `₹${formatInr(summary.renewalAmount)}`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-teal-800">
                      New Member ({summary.newMemberCount})
                    </span>
                    <span className="text-slate-900">
                      {maskAmountsInExports
                        ? 'Members'
                        : `₹${formatInr(summary.newMemberAmount)}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent / Top Highlights with locked paidSerialNo */}
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 text-amber-300 text-xs font-extrabold uppercase tracking-wider flex items-center justify-between">
                <span>Recent &amp; Notable Paid Members</span>
                <span className="text-slate-300 font-semibold normal-case">
                  Showing {summary.highlights.length} of {summary.totalCount}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {summary.highlights.map((rec, i) => (
                  <div
                    key={getMemberRowIndex(rec.member) ?? i}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs bg-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-extrabold">
                        #{rec.paidSerialNo}
                      </span>
                      <span className="font-bold text-slate-900 truncate">
                        {rec.member.Full_Name || '—'}
                      </span>
                      <span className="text-indigo-700 font-bold">
                        ({rec.member.JPS_ID || '—'})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rec.category === 'New Member'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {rec.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-bold">
                      <span className="text-slate-500">
                        {rec.lastMode} • {formatShortDate(rec.lastDate)}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          rec.payCat === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {rec.payCat === 'paid' ? 'Paid ✓' : 'Partial'}
                      </span>
                      {!maskAmountsInExports && (
                        <span className="text-sm font-black text-emerald-700 min-w-[75px] text-right">
                          ₹{formatInr(rec.totalPaid)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </ShareCardPreviewModal>

      {/* A4 Printable Paid / Not Renewed List PDF Modal */}
      {pdfModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="paid-list-modal-backdrop fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paid-list-pdf-title"
          >
            {/* Print Toolbar */}
            <div className="print:hidden bg-slate-900 text-white border-b border-slate-800 px-4 sm:px-6 py-3 shrink-0">
              <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    id="paid-list-pdf-title"
                    className="text-sm sm:text-base font-extrabold"
                  >
                    {isUnpaidView
                      ? 'Not Renewed / Due Member List — A4 Print / PDF'
                      : 'Paid Members List — A4 Print / PDF'}
                  </h2>
                  <p className="text-xs text-amber-300 font-semibold">
                    {isUnpaidView
                      ? `${filteredUnpaidRecords.length} Not Renewed Members (${activeFilterSummary})`
                      : maskAmountsInExports
                      ? `${filteredPaidRecords.length} Paid Members • Public Share (Amounts Masked)`
                      : `${filteredPaidRecords.length} Members • Total ₹${formatInr(
                          summary.totalCollected
                        )} (${activeFilterSummary})`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isUnpaidView && renderMaskToggleButton(true)}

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
                    aria-label="Close Paid List PDF preview"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="max-w-6xl mx-auto mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-300">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  Choose &ldquo;Save as PDF&rdquo; and enable &ldquo;Background
                  graphics&rdquo; so the navy header prints crisply.
                </span>
              </div>
            </div>

            {/* A4 Sheet Area */}
            <div className="paid-list-scroll-area flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-800/75">
              <div
                className="paid-list-print-root mx-auto bg-white text-slate-900 shadow-2xl"
                style={{
                  width: '210mm',
                  maxWidth: '100%',
                  padding: '10mm',
                  boxSizing: 'border-box',
                }}
              >
                {/* Official Club Header */}
                <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-slate-900 mb-4">
                  <div className="flex items-center gap-3">
                    <ClubLogo
                      sizeClass="w-12 h-12"
                      textClass="text-sm"
                      className="ring-1 ring-amber-500"
                    />
                    <div>
                      <h1 className="text-lg font-black tracking-wide text-slate-950">
                        {isUnpaidView
                          ? 'JATESWAR PRAGATI SANGHA — NOT RENEWED / DUE MEMBER LIST'
                          : 'JATESWAR PRAGATI SANGHA — PAID MEMBERS REGISTER'}
                      </h1>
                      <p className="text-[11px] font-semibold text-slate-600">
                        Estd. 1952 • Regd. No. S/IL/6804 of 2001-2002 • P.O.
                        Jateswar, Alipurduar
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[11px] font-bold text-slate-700 shrink-0">
                    <div>Date: {todayDisplay}</div>
                    <div>Filter: {activeFilterSummary}</div>
                  </div>
                </div>

                {isUnpaidView ? (
                  <>
                    {/* Summary Strip for Not Renewed PDF */}
                    <div className="grid grid-cols-3 gap-2 mb-4 text-[11px] bg-slate-50 border border-slate-300 rounded-lg p-2.5">
                      <div>
                        <span className="text-slate-500 font-semibold">
                          Total Not Renewed:
                        </span>{' '}
                        <strong className="text-rose-800">
                          {unpaidSummary.totalCount} Members
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 font-semibold">
                          Renewal Due:
                        </span>{' '}
                        <strong className="text-slate-950">
                          {unpaidSummary.renewalCount}
                        </strong>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 font-semibold">
                          New Member Due:
                        </span>{' '}
                        <strong className="text-slate-950">
                          {unpaidSummary.newMemberCount}
                        </strong>
                      </div>
                    </div>

                    {/* Full Not Renewed Members Table */}
                    <table className="w-full border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-900 text-white">
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Sl. No.
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            JPS ID
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Member Name
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Mobile
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Category
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredUnpaidRecords.map((rec, idx) => (
                          <tr
                            key={getMemberRowIndex(rec.member) ?? idx}
                            className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                          >
                            <td className="py-1.5 px-2 border border-slate-300 font-bold">
                              #{rec.unpaidSerialNo}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 font-semibold">
                              {rec.member.JPS_ID || '—'}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 font-bold">
                              {rec.member.Full_Name || '—'}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300">
                              {rec.member.Mobile || '—'}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300">
                              {rec.category}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 font-bold text-rose-700">
                              Not Renewed / Due
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-900 text-white font-extrabold">
                          <td
                            colSpan={6}
                            className="py-2 px-2 border border-slate-700"
                          >
                            TOTAL ({filteredUnpaidRecords.length} NOT RENEWED
                            MEMBERS)
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </>
                ) : (
                  <>
                    {/* Summary Strip for Paid PDF */}
                    <div className="grid grid-cols-4 gap-2 mb-4 text-[11px] bg-slate-50 border border-slate-300 rounded-lg p-2.5">
                      <div>
                        <span className="text-slate-500 font-semibold">
                          Paid Members:
                        </span>{' '}
                        <strong className="text-slate-950">
                          {summary.totalCount}
                        </strong>{' '}
                        (F:{summary.fullyPaidCount} / P:{summary.partialCount})
                      </div>
                      <div>
                        <span className="text-slate-500 font-semibold">
                          Renewal / New:
                        </span>{' '}
                        <strong className="text-slate-950">
                          {summary.renewalCount} / {summary.newMemberCount}
                        </strong>
                      </div>
                      {maskAmountsInExports ? (
                        <>
                          <div>
                            <span className="text-slate-500 font-semibold">
                              Mode:
                            </span>{' '}
                            <strong className="text-slate-950">
                              Public Share
                            </strong>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-500 font-semibold">
                              Amounts:
                            </span>{' '}
                            <strong className="text-amber-800">Masked</strong>
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <span className="text-slate-500 font-semibold">
                              Cash / UPI:
                            </span>{' '}
                            <strong className="text-slate-950">
                              ₹{formatInr(summary.cashTotal)} / ₹
                              {formatInr(summary.upiTotal)}
                            </strong>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-500 font-semibold">
                              Total:
                            </span>{' '}
                            <strong className="text-emerald-800">
                              ₹{formatInr(summary.totalCollected)}
                            </strong>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Full Paid Members Table */}
                    <table className="w-full border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-900 text-white">
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Sl. No.
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            JPS ID
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Member Name
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Category
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Status
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-left">
                            Last Mode / Date
                          </th>
                          <th className="py-2 px-2 border border-slate-700 text-right">
                            {maskAmountsInExports ? 'Paid' : 'Total Paid (₹)'}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPaidRecords.map((rec, idx) => (
                          <tr
                            key={getMemberRowIndex(rec.member) ?? idx}
                            className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                          >
                            <td className="py-1.5 px-2 border border-slate-300 font-bold">
                              #{rec.paidSerialNo}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 font-semibold">
                              {rec.member.JPS_ID || '—'}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 font-bold">
                              {rec.member.Full_Name || '—'}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300">
                              {rec.category}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 font-semibold">
                              {rec.payCat === 'paid' ? 'Fully Paid' : 'Partial'}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300">
                              {rec.lastMode} • {formatShortDate(rec.lastDate)}
                            </td>
                            <td className="py-1.5 px-2 border border-slate-300 text-right font-extrabold">
                              {maskAmountsInExports
                                ? rec.payCat === 'paid'
                                  ? 'Paid ✓'
                                  : 'Partial'
                                : `₹${formatInr(rec.totalPaid)}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-900 text-white font-extrabold">
                          <td
                            colSpan={maskAmountsInExports ? 7 : 6}
                            className="py-2 px-2 border border-slate-700"
                          >
                            {maskAmountsInExports
                              ? `TOTAL: ${filteredPaidRecords.length} PAID MEMBERS`
                              : `GRAND TOTAL (${filteredPaidRecords.length} PAID MEMBERS)`}
                          </td>
                          {!maskAmountsInExports && (
                            <td className="py-2 px-2 border border-slate-700 text-right text-amber-300">
                              ₹{formatInr(summary.totalCollected)}
                            </td>
                          )}
                        </tr>
                      </tfoot>
                    </table>
                  </>
                )}

                <div className="mt-6 flex items-center justify-between text-[10px] font-semibold text-slate-500">
                  <span>Official Digital Accounts • Jateswar Pragati Sangha</span>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                    Verified Club Ledger Export
                  </span>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
