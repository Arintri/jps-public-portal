import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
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
  sortMembersBySlNo,
} from './adminHelpers';

export default function PaidMembersSection({
  sortedMembers = [],
  payments = [],
  onOpenReceipt,
  onToast,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'paid' | 'partial'
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'renewal' | 'new_member'
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  useEffect(() => {
    if (!pdfModalOpen) return;
    document.body.classList.add('jps-paid-list-print-active');
    return () => {
      document.body.classList.remove('jps-paid-list-print-active');
    };
  }, [pdfModalOpen]);

  // Build enriched paid members list (approved members who have paid > 0 or Paid/Partial status)
  const paidMemberRecords = useMemo(() => {
    const approved = sortMembersBySlNo(sortedMembers.filter(isMemberApproved));
    const list = [];

    for (const member of approved) {
      const payCat = getPaymentStatusCategory(member);
      const totalPaid = getMemberTotalPaid(member, payments);
      if (totalPaid <= 0 && payCat === 'unpaid') continue;

      const installments = getMemberInstallments(member, payments);
      let cashPaid = 0;
      let upiPaid = 0;
      let lastDate = '';
      let lastMode = '';

      if (installments.length > 0) {
        const sortedInst = [...installments].sort((a, b) =>
          (getPaymentDate(a) || '').localeCompare(getPaymentDate(b) || '')
        );
        for (const inst of sortedInst) {
          const amt = getPaymentAmount(inst);
          const mode = getPaymentMode(inst);
          if (mode === 'UPI') upiPaid += amt;
          else cashPaid += amt;
          const d = getPaymentDate(inst);
          if (d) lastDate = d;
          lastMode = mode;
        }
      } else {
        cashPaid = totalPaid;
        lastMode = 'Cash';
        lastDate = member?.Submitted_At || '';
      }

      list.push({
        member,
        payCat: payCat === 'unpaid' ? 'partial' : payCat,
        category: getMemberCategory(member),
        totalPaid,
        cashPaid,
        upiPaid,
        installmentCount: installments.length || (totalPaid > 0 ? 1 : 0),
        lastMode: lastMode || 'Cash',
        lastDate,
      });
    }

    return list;
  }, [sortedMembers, payments]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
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
      const slStr = String(m.Sl_No ?? '').toLowerCase();
      const jpsStr = String(m.JPS_ID ?? '').toLowerCase();
      const nameStr = String(m.Full_Name ?? '').toLowerCase();
      const mobileStr = String(m.Mobile ?? '').toLowerCase();
      return (
        slStr === q ||
        slStr.startsWith(q) ||
        jpsStr.includes(q) ||
        nameStr.includes(q) ||
        mobileStr.includes(q)
      );
    });
  }, [paidMemberRecords, searchQuery, statusFilter, categoryFilter]);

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

    for (const rec of filteredRecords) {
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

    // Recent / top highlights (prioritize most recent payment date, then higher paid amount)
    const highlights = [...filteredRecords]
      .sort((a, b) => {
        const dA = a.lastDate || '';
        const dB = b.lastDate || '';
        if (dA !== dB) return dB.localeCompare(dA);
        return b.totalPaid - a.totalPaid;
      })
      .slice(0, 6);

    return {
      totalCount: filteredRecords.length,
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
  }, [filteredRecords]);

  const activeFilterSummary = useMemo(() => {
    const parts = [];
    if (statusFilter === 'paid') parts.push('Fully Paid');
    else if (statusFilter === 'partial') parts.push('Partial Paid');
    else parts.push('All Paid & Partial');

    if (categoryFilter === 'renewal') parts.push('Renewal');
    else if (categoryFilter === 'new_member') parts.push('New Member');
    else parts.push('All Types');

    return parts.join(' • ');
  }, [statusFilter, categoryFilter]);

  const todayDisplay = formatShortDate(getTodayIsoDate());

  const shareCaption = [
    `*JATESWAR PRAGATI SANGHA — PAID MEMBERS SUMMARY (${todayDisplay})*`,
    `Filter: ${activeFilterSummary}`,
    `Total Paid Members: *${summary.totalCount}* (Fully Paid: ${summary.fullyPaidCount} | Partial: ${summary.partialCount})`,
    `Renewal: ${summary.renewalCount} (₹${formatInr(summary.renewalAmount)}) | New Member: ${summary.newMemberCount} (₹${formatInr(summary.newMemberAmount)})`,
    `Total Collected: *₹${formatInr(summary.totalCollected)}* (Cash: ₹${formatInr(summary.cashTotal)} | UPI: ₹${formatInr(summary.upiTotal)})`,
  ].join('\n');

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
            Total Collected
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            ₹{formatInr(summary.totalCollected)}
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-600">
            Cash: ₹{formatInr(summary.cashTotal)} • UPI: ₹
            {formatInr(summary.upiTotal)}
          </div>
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
              { id: 'all', label: 'All Paid' },
              { id: 'paid', label: 'Fully Paid' },
              { id: 'partial', label: 'Partial Paid' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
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

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search paid members by Name, JPS ID, Sl. No., or Mobile..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Share2 className="w-4 h-4" />
              Preview &amp; Share on WhatsApp (PNG)
            </button>

            <button
              type="button"
              onClick={() => setPdfModalOpen(true)}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-amber-300 text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" />
              Save Paid List (A4 PDF)
            </button>
          </div>
        </div>
      </div>

      {/* Paid Members Table / Mobile Cards */}
      {filteredRecords.length === 0 ? (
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
                  {filteredRecords.map((rec, idx) => {
                    const m = rec.member;
                    const key = getMemberRowIndex(m) ?? m.JPS_ID ?? idx;
                    return (
                      <tr key={key} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 font-bold text-slate-600 whitespace-nowrap">
                          {m.Sl_No ? `#${m.Sl_No}` : '—'}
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
                      Total ({filteredRecords.length} Paid Members)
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
            {filteredRecords.map((rec, idx) => {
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
                        {m.Sl_No && (
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                            #{m.Sl_No}
                          </span>
                        )}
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
        modalTitle="Paid Members Summary Card (WhatsApp PNG)"
        filename={`JPS_Paid_Members_Summary_${getTodayIsoDate()}`}
        shareTitle="JPS Paid Members Summary"
        shareCaption={shareCaption}
        badgeLabel="PAID MEMBERS SUMMARY"
        cardTitle="Collection & Paid Status"
        cardSubtitle={activeFilterSummary}
        onToast={onToast}
      >
        {/* Top Metrics Grid */}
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
                  ₹{formatInr(summary.renewalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-teal-800">
                  New Member ({summary.newMemberCount})
                </span>
                <span className="text-slate-900">
                  ₹{formatInr(summary.newMemberAmount)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Recent / Top Highlights */}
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
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-extrabold">
                    #{rec.member.Sl_No || '—'}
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
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      rec.payCat === 'paid'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {rec.payCat === 'paid' ? 'Paid' : 'Partial'}
                  </span>
                  <span className="text-sm font-black text-emerald-700 min-w-[75px] text-right">
                    ₹{formatInr(rec.totalPaid)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </ShareCardPreviewModal>

      {/* A4 Printable Paid Members PDF Modal */}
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
                    Paid Members List — A4 Print / PDF
                  </h2>
                  <p className="text-xs text-amber-300 font-semibold">
                    {filteredRecords.length} Members • Total ₹
                    {formatInr(summary.totalCollected)} ({activeFilterSummary})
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
                        JATESWAR PRAGATI SANGHA — PAID MEMBERS REGISTER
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

                {/* Summary Strip */}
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
                    <span className="text-slate-500 font-semibold">Total:</span>{' '}
                    <strong className="text-emerald-800">
                      ₹{formatInr(summary.totalCollected)}
                    </strong>
                  </div>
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
                        Total Paid (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.map((rec, idx) => (
                      <tr
                        key={getMemberRowIndex(rec.member) ?? idx}
                        className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                      >
                        <td className="py-1.5 px-2 border border-slate-300 font-bold">
                          {rec.member.Sl_No ? `#${rec.member.Sl_No}` : '—'}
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
                          ₹{formatInr(rec.totalPaid)}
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
                        GRAND TOTAL ({filteredRecords.length} PAID MEMBERS)
                      </td>
                      <td className="py-2 px-2 border border-slate-700 text-right text-amber-300">
                        ₹{formatInr(summary.totalCollected)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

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
