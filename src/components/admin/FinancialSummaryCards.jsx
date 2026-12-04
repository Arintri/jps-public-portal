import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import { formatInr } from './adminHelpers';

export default function FinancialSummaryCards({
  totalCollected,
  cashTotal,
  upiTotal,
  totalDeposited,
  balanceInHand,
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* 1. Total Collected by Admin */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Collected by Admin
            </div>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-slate-900">
              ₹{formatInr(totalCollected)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>
            Cash: <strong className="text-slate-900">₹{formatInr(cashTotal)}</strong>
          </span>
          <span>
            UPI: <strong className="text-slate-900">₹{formatInr(upiTotal)}</strong>
          </span>
        </div>
      </div>

      {/* 2. Deposited to Cashier */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Deposited to Cashier
            </div>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-indigo-700">
              ₹{formatInr(totalDeposited)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 shrink-0">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 text-xs font-medium text-slate-500">
          Total amount handed over to Club Cashier
        </div>
      </div>

      {/* 3. Balance in Admin's Hand */}
      <div
        className={`rounded-2xl border-2 p-5 shadow-xs flex flex-col justify-between ${
          balanceInHand > 0
            ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-400'
            : 'bg-emerald-50/70 border-emerald-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div
              className={`text-xs font-bold uppercase tracking-wider ${
                balanceInHand > 0 ? 'text-amber-900' : 'text-emerald-800'
              }`}
            >
              Balance in Admin&apos;s Hand
            </div>
            <div
              className={`mt-1.5 text-2xl sm:text-3xl font-extrabold ${
                balanceInHand > 0 ? 'text-amber-950' : 'text-emerald-950'
              }`}
            >
              ₹{formatInr(balanceInHand)}
            </div>
          </div>
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              balanceInHand > 0
                ? 'bg-amber-400/30 text-amber-900'
                : 'bg-emerald-200/70 text-emerald-800'
            }`}
          >
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div
          className={`mt-4 pt-3 border-t text-xs font-semibold ${
            balanceInHand > 0
              ? 'border-amber-200 text-amber-900'
              : 'border-emerald-200 text-emerald-800'
          }`}
        >
          Total Collected − Deposited to Cashier
        </div>
      </div>
    </div>
  );
}
