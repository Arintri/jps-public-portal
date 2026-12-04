import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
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
} from './adminHelpers';

export default function ReportsSection({
  sortedMembers,
  payments,
  handovers,
  totalCollected,
  cashTotal,
  upiTotal,
  totalDeposited,
  balanceInHand,
}) {
  const [waTab, setWaTab] = useState('summary'); // 'summary' | 'paid' | 'unpaid'
  const [copied, setCopied] = useState(false);

  const todayIso = getTodayIsoDate();
  const todayDisplay = formatShortDate(todayIso);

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

    for (const m of sortedMembers) {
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

    const totalMembers = sortedMembers.length || 1;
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
  }, [payments, sortedMembers, todayIso]);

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
        `*Member Payment Status (${sortedMembers.length} Total):*`,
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
    sortedMembers.length,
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
            Member Payment Breakdown ({sortedMembers.length} Total)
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

      {/* CSV Exports Bar */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-slate-900">CSV Exports</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => exportMembersToCsv(sortedMembers, payments)}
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

      {/* Daily WhatsApp Group Share Box */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-emerald-950 text-white border-b-2 border-emerald-500 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold">
            <MessageSquare className="w-5 h-5 text-emerald-400" />
            Daily WhatsApp Group Share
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
                onClick={() => setWaTab(tab.id)}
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

        <div className="p-5 space-y-4">
          <textarea
            readOnly
            rows={10}
            value={whatsAppText}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 text-xs sm:text-sm font-mono text-slate-800 focus:outline-none"
          />

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Copied for WhatsApp!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy for WhatsApp
                </>
              )}
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(whatsAppText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-xs transition"
            >
              <ExternalLink className="w-4 h-4" />
              Open in WhatsApp
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
