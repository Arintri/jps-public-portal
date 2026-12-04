import {
  ArrowRight,
  BarChart3,
  CameraOff,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  Users,
  Wallet,
} from 'lucide-react';
import FinancialSummaryCards from './FinancialSummaryCards';
import {
  formatInr,
  formatShortDate,
  getPaymentAmount,
  getPaymentDate,
  getPaymentId,
  getPaymentMode,
  getPaymentType,
} from './adminHelpers';

export default function OverviewSection({
  stats,
  totalCollected,
  cashTotal,
  upiTotal,
  totalDeposited,
  balanceInHand,
  payments,
  onNavigateSection,
}) {
  const recentPayments = [...payments].slice(-5).reverse();

  const memberKpis = [
    {
      label: 'Total Members',
      value: stats.total,
      icon: Users,
      box: 'bg-white border-slate-200 text-slate-900',
      iconCls: 'bg-indigo-50 text-indigo-600',
      section: 'members',
    },
    {
      label: 'Pending Approvals',
      value: stats.pending,
      icon: Clock,
      box: 'bg-amber-50 border-amber-300 text-amber-950',
      iconCls: 'bg-amber-200/70 text-amber-800',
      section: 'pending',
    },
    {
      label: 'Approved Members',
      value: stats.approved,
      icon: CheckCircle2,
      box: 'bg-white border-slate-200 text-slate-900',
      iconCls: 'bg-emerald-50 text-emerald-600',
      section: 'members',
    },
    {
      label: 'Fully Paid',
      value: stats.paid,
      icon: CreditCard,
      box: 'bg-white border-slate-200 text-slate-900',
      iconCls: 'bg-emerald-50 text-emerald-700',
      section: 'payments',
    },
    {
      label: 'Partial Paid',
      value: stats.partial,
      icon: IndianRupee,
      box: 'bg-white border-slate-200 text-slate-900',
      iconCls: 'bg-amber-50 text-amber-700',
      section: 'payments',
    },
    {
      label: 'Missing Photo',
      value: stats.missingPhoto,
      icon: CameraOff,
      box: 'bg-white border-slate-200 text-slate-900',
      iconCls: 'bg-slate-100 text-slate-600',
      section: 'members',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live Accounts & Cashier Balance */}
      <FinancialSummaryCards
        totalCollected={totalCollected}
        cashTotal={cashTotal}
        upiTotal={upiTotal}
        totalDeposited={totalDeposited}
        balanceInHand={balanceInHand}
      />

      {/* Member KPI Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {memberKpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigateSection(kpi.section)}
              className={`text-left rounded-2xl border p-4 shadow-xs hover:border-indigo-400 transition cursor-pointer ${kpi.box}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold opacity-80">
                  {kpi.label}
                </span>
                <div className={`p-1.5 rounded-lg ${kpi.iconCls}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 text-2xl font-extrabold">{kpi.value}</div>
            </button>
          );
        })}
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigateSection('pending')}
          className="flex items-center justify-between p-4 rounded-2xl bg-amber-50 border border-amber-300 hover:bg-amber-100/70 text-amber-950 font-bold text-sm transition cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-700" />
            Review Pending ({stats.pending})
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('payments')}
          className="flex items-center justify-between p-4 rounded-2xl bg-emerald-50 border border-emerald-300 hover:bg-emerald-100/70 text-emerald-950 font-bold text-sm transition cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-emerald-700" />
            Collect Installments
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('handover')}
          className="flex items-center justify-between p-4 rounded-2xl bg-indigo-50 border border-indigo-200 hover:bg-indigo-100/70 text-indigo-950 font-bold text-sm transition cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-indigo-700" />
            Cashier Handover
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('reports')}
          className="flex items-center justify-between p-4 rounded-2xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 font-bold text-sm transition cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-700" />
            Reports &amp; WhatsApp
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Recent Payments Ledger Preview */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Recent Installments Recorded
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSection('payments')}
            className="text-xs font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer"
          >
            View All &rarr;
          </button>
        </div>

        {recentPayments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No installment records found yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentPayments.map((p, idx) => (
                  <tr key={getPaymentId(p) || idx} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 whitespace-nowrap text-slate-600">
                      {formatShortDate(getPaymentDate(p))}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-900">
                      {p.Full_Name || p.fullName || p.JPS_ID || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {getPaymentType(p)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-xs font-semibold text-slate-700">
                        {getPaymentMode(p)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      ₹{formatInr(getPaymentAmount(p))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
