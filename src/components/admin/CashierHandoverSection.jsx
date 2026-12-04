import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { adminAddHandover, adminDeleteHandover } from '../../utils/api';
import FinancialSummaryCards from './FinancialSummaryCards';
import {
  formatInr,
  formatShortDate,
  getHandoverAmount,
  getHandoverDate,
  getHandoverId,
  getTodayIsoDate,
} from './adminHelpers';

export default function CashierHandoverSection({
  pin,
  handovers,
  totalCollected,
  cashTotal,
  upiTotal,
  totalDeposited,
  balanceInHand,
  onDataChanged,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [date, setDate] = useState(getTodayIsoDate);
  const [cashierName, setCashierName] = useState('Club Cashier');
  const [mode, setMode] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [actionError, setActionError] = useState('');

  // Chronological running deposited balance
  const handoversWithRunning = useMemo(() => {
    const sorted = [...handovers].sort((a, b) =>
      getHandoverDate(a).localeCompare(getHandoverDate(b))
    );
    let running = 0;
    return sorted.map((h) => {
      running += getHandoverAmount(h);
      return {
        ...h,
        _runningDeposited: running,
      };
    });
  }, [handovers]);

  const openModal = () => {
    setDate(getTodayIsoDate());
    setCashierName('Club Cashier');
    setMode('Cash');
    setAmount('');
    setRemarks('');
    setFormError('');
    setModalOpen(true);
  };

  const handleAddHandover = async (e) => {
    e.preventDefault();
    setFormError('');

    const numericAmount = Number(amount);
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Please enter a valid deposit amount greater than ₹0.');
      return;
    }

    setIsSaving(true);
    try {
      await adminAddHandover(pin, {
        date: date || getTodayIsoDate(),
        cashierName: cashierName.trim() || 'Club Cashier',
        mode,
        amount: String(numericAmount),
        remarks: remarks.trim(),
      });
      setModalOpen(false);
      await onDataChanged(
        `Recorded deposit of ₹${formatInr(numericAmount)} to ${
          cashierName.trim() || 'Club Cashier'
        }.`
      );
    } catch (err) {
      setFormError(err.message || 'Failed to record cashier handover.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (handoverId) => {
    if (!handoverId) return;
    setActionError('');
    setDeletingId(handoverId);
    try {
      await adminDeleteHandover(pin, handoverId);
      setConfirmDeleteId('');
      await onDataChanged('Deleted cashier handover entry.');
    } catch (err) {
      setActionError(err.message || 'Failed to delete handover entry.');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <div className="space-y-6">
      <FinancialSummaryCards
        totalCollected={totalCollected}
        cashTotal={cashTotal}
        upiTotal={upiTotal}
        totalDeposited={totalDeposited}
        balanceInHand={balanceInHand}
      />

      {/* Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Cashier Handover Ledger
            </h2>
            <p className="text-xs text-slate-500">
              Track all deposits transferred from Admin to Club Cashier.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Deposit to Cashier
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700 font-medium"
        >
          {actionError}
        </div>
      )}

      {/* Handover History Table */}
      {handoversWithRunning.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No cashier deposits recorded yet. Click{' '}
          <strong>&ldquo;+ Deposit to Cashier&rdquo;</strong> to record a
          handover.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Cashier Name</th>
                  <th className="py-3.5 px-4">Mode</th>
                  <th className="py-3.5 px-4 text-right">Amount (₹)</th>
                  <th className="py-3.5 px-4 text-right">
                    Running Deposited (₹)
                  </th>
                  <th className="py-3.5 px-4">Remarks</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {handoversWithRunning.map((h, idx) => {
                  const hId = getHandoverId(h);
                  const isConfirming = confirmDeleteId === hId && hId;
                  const isDeletingThis = deletingId === hId && hId;

                  return (
                    <tr key={hId || idx} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-700">
                        {formatShortDate(getHandoverDate(h))}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {h.Cashier_Name ?? h.cashierName ?? 'Club Cashier'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                          {h.Mode ?? h.mode ?? 'Cash'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                        ₹{formatInr(getHandoverAmount(h))}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-800 whitespace-nowrap">
                        ₹{formatInr(h._runningDeposited)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {h.Remarks ?? h.remarks ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {hId ? (
                          isConfirming ? (
                            <span className="inline-flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                disabled={Boolean(isDeletingThis)}
                                onClick={() => handleDelete(hId)}
                                className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                              >
                                {isDeletingThis ? '...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId('')}
                                className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(hId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-xs font-semibold transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          )
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* + Deposit to Cashier Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="handover-modal-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 border-b-2 border-amber-500">
              <h3 id="handover-modal-title" className="text-base font-bold">
                Deposit to Club Cashier
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={isSaving}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleAddHandover}
              noValidate
              className="p-5 space-y-4"
            >
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                Current Balance in Admin&apos;s Hand:{' '}
                <strong className="text-sm">₹{formatInr(balanceInHand)}</strong>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mode
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Cashier Name
                </label>
                <input
                  type="text"
                  value={cashierName}
                  onChange={(e) => setCashierName(e.target.value)}
                  placeholder="Club Cashier"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Amount (₹) <span className="text-red-600">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="Enter deposit amount"
                  autoFocus
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Remarks{' '}
                  <span className="font-normal text-slate-500">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Evening cash deposit"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-bold cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Confirm Deposit
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
