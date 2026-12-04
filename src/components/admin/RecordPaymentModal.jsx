import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  IndianRupee,
  Loader2,
  QrCode,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import {
  adminDeletePayment,
  adminRecordPayment,
  adminUpdatePaymentStatus,
} from '../../utils/api';
import UpiQrModal from './UpiQrModal';
import {
  formatInr,
  formatShortDate,
  getMemberInstallments,
  getMemberRowIndex,
  getMemberTotalPaid,
  getPaymentAmount,
  getPaymentDate,
  getPaymentId,
  getPaymentMode,
  getPaymentStatusCategory,
  getPaymentType,
  getTodayIsoDate,
  isMemberApproved,
} from './adminHelpers';

export default function RecordPaymentModal({
  isOpen,
  member,
  payments,
  pin,
  onClose,
  onPaymentRecorded,
  onDataChanged,
  onOpenReceipt,
}) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayIsoDate);
  const [mode, setMode] = useState('Cash');
  const [paymentType, setPaymentType] = useState('Renewal');
  const [paymentStatus, setPaymentStatus] = useState('Partial');
  const [remarks, setRemarks] = useState('');
  const [approveMember, setApproveMember] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [error, setError] = useState('');
  const [upiQrOpen, setUpiQrOpen] = useState(false);

  const isPending = !isMemberApproved(member);
  const installments = getMemberInstallments(member, payments);
  const runningTotal = getMemberTotalPaid(member, payments);
  const currentCategory = getPaymentStatusCategory(member);

  useEffect(() => {
    if (!isOpen || !member) return;
    setAmount('');
    setDate(getTodayIsoDate());
    setMode('Cash');
    setPaymentType(
      String(member.Member_Type ?? '').trim().toLowerCase() === 'new' &&
        !isMemberApproved(member)
        ? 'New Membership Fees'
        : 'Membership Renewal Fees'
    );
    setPaymentStatus('Partial');
    setRemarks('');
    setApproveMember(!isMemberApproved(member));
    setConfirmDeleteId('');
    setDeletingId('');
    setError('');
    setUpiQrOpen(false);
  }, [isOpen, member]);

  if (!isOpen || !member) return null;

  const rowIndex = getMemberRowIndex(member);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const numericAmount = Number(amount);
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid payment amount greater than ₹0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        rowIndex,
        amount: String(numericAmount),
        mode,
        date: date || getTodayIsoDate(),
        paymentType,
        paymentStatus,
        remarks: remarks.trim(),
        approveMember: isPending ? approveMember : false,
      };
      const result = await adminRecordPayment(pin, payload);
      onPaymentRecorded(result, member, numericAmount);
    } catch (err) {
      setError(err.message || 'Failed to record installment payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDirectStatusChange = async (nextStatus) => {
    setError('');
    setIsUpdatingStatus(true);
    try {
      await adminUpdatePaymentStatus(pin, {
        rowIndex,
        paymentStatus: nextStatus,
      });
      await onDataChanged(`Updated payment status for ${member.Full_Name} to ${nextStatus}.`);
    } catch (err) {
      setError(err.message || 'Failed to update payment status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDeleteInstallment = async (paymentId) => {
    if (!paymentId) return;
    setError('');
    setDeletingId(paymentId);
    try {
      await adminDeletePayment(pin, paymentId);
      setConfirmDeleteId('');
      await onDataChanged(`Deleted installment entry from ${member.Full_Name}.`);
    } catch (err) {
      setError(err.message || 'Failed to delete installment entry.');
    } finally {
      setDeletingId('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-payment-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 border-b-2 border-amber-500">
          <div className="flex items-center gap-2.5 min-w-0">
            <IndianRupee className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2
                id="record-payment-modal-title"
                className="text-base sm:text-lg font-bold truncate"
              >
                {isPending
                  ? 'Approve & Collect Installment'
                  : 'Collect Payment / Installment'}
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {member.Full_Name} •{' '}
                {member.JPS_ID ? `${member.JPS_ID} ` : 'Pending ID '}
                {member.Sl_No ? `(Sl. #${member.Sl_No})` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Running Total & Direct Status Toggle */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Current Running Total Paid
              </div>
              <div className="mt-0.5 flex items-center gap-2.5">
                <span className="text-2xl font-extrabold text-slate-900">
                  ₹{formatInr(runningTotal)}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    currentCategory === 'paid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : currentCategory === 'partial'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {currentCategory === 'paid'
                    ? 'Fully Paid'
                    : currentCategory === 'partial'
                    ? 'Partial'
                    : 'Unpaid'}
                </span>
              </div>
              {member.Receipt_No && (
                <div className="text-xs text-slate-600 mt-1">
                  Receipt No.: <strong>{member.Receipt_No}</strong>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Quick Status Control
              </div>
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 gap-0.5">
                {['Unpaid', 'Partial', 'Paid'].map((statusOpt) => {
                  const isActive =
                    (statusOpt === 'Paid' && currentCategory === 'paid') ||
                    (statusOpt === 'Partial' && currentCategory === 'partial') ||
                    (statusOpt === 'Unpaid' && currentCategory === 'unpaid');
                  return (
                    <button
                      key={statusOpt}
                      type="button"
                      disabled={isUpdatingStatus || isActive}
                      onClick={() => handleDirectStatusChange(statusOpt)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer disabled:cursor-default ${
                        isActive
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {statusOpt === 'Paid' ? 'Fully Paid' : statusOpt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Previous Installment History */}
          {installments.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Previous Installments ({installments.length})
                </h3>
                {runningTotal > 0 && onOpenReceipt && (
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(member)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    Preview Receipt PNG
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3">Mode</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                      <th className="py-2 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {installments.map((inst, idx) => {
                      const pId = getPaymentId(inst);
                      const isConfirming = confirmDeleteId === pId && pId;
                      const isDeletingThis = deletingId === pId && pId;

                      return (
                        <tr key={pId || idx} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 whitespace-nowrap">
                            {formatShortDate(getPaymentDate(inst))}
                          </td>
                          <td className="py-2 px-3">
                            <div>{getPaymentType(inst)}</div>
                            {inst.Remarks && (
                              <div className="text-[11px] text-slate-500">
                                {inst.Remarks}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                              {getPaymentMode(inst)}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                            ₹{formatInr(getPaymentAmount(inst))}
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {pId ? (
                              isConfirming ? (
                                <span className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={Boolean(isDeletingThis)}
                                    onClick={() => handleDeleteInstallment(pId)}
                                    className="px-2 py-0.5 rounded bg-red-600 text-white font-bold cursor-pointer"
                                  >
                                    {isDeletingThis ? '...' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId('')}
                                    className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                                  >
                                    No
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(pId)}
                                  title="Delete mistaken installment"
                                  className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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

          {/* New Installment Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Record New Installment
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pay-amount"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Amount (₹) <span className="text-red-600">*</span>
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  min="1"
                  step="1"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter any amount (₹)"
                  autoFocus
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="pay-date"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Payment Date
                </label>
                <input
                  id="pay-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pay-mode"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Payment Mode
                </label>
                <div className="flex items-stretch gap-2">
                  <select
                    id="pay-mode"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setUpiQrOpen(true)}
                    title="Generate Dynamic UPI QR Code"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold whitespace-nowrap transition cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Show UPI QR</span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="pay-type"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Payment Type
                </label>
                <select
                  id="pay-type"
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                >
                  <option value="Membership Renewal Fees">
                    Membership Renewal Fees
                  </option>
                  <option value="New Membership Fees">
                    New Membership Fees
                  </option>
                </select>
              </div>
            </div>

            {/* Admin Status Decision */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-2">
              <div className="text-xs font-bold text-indigo-950">
                Admin Status Decision (After this payment):
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm font-bold cursor-pointer transition ${
                    paymentStatus === 'Partial'
                      ? 'bg-amber-100 border-amber-400 text-amber-950'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="adminPaymentStatus"
                    value="Partial"
                    checked={paymentStatus === 'Partial'}
                    onChange={() => setPaymentStatus('Partial')}
                    className="accent-amber-600"
                  />
                  Partial
                </label>

                <label
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm font-bold cursor-pointer transition ${
                    paymentStatus === 'Paid'
                      ? 'bg-emerald-100 border-emerald-500 text-emerald-950'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="adminPaymentStatus"
                    value="Paid"
                    checked={paymentStatus === 'Paid'}
                    onChange={() => setPaymentStatus('Paid')}
                    className="accent-emerald-600"
                  />
                  Fully Paid
                </label>
              </div>
            </div>

            {isPending && (
              <label className="flex items-center gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs sm:text-sm font-semibold text-emerald-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={approveMember}
                  onChange={(e) => setApproveMember(e.target.checked)}
                  className="h-4 w-4 rounded border-emerald-500 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                />
                Approve &amp; Assign Next JPS ID simultaneously
              </label>
            )}

            <div>
              <label
                htmlFor="pay-remarks"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Remarks{' '}
                <span className="font-normal text-slate-500">(Optional)</span>
              </label>
              <input
                id="pay-remarks"
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. 1st installment, Puja subscription..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs sm:text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Record Payment
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <UpiQrModal
        isOpen={upiQrOpen}
        onClose={() => setUpiQrOpen(false)}
        member={member}
        initialAmount={amount}
        paymentType={paymentType}
        onConfirmUpi={(confirmedAmount) => {
          setMode('UPI');
          if (confirmedAmount) setAmount(confirmedAmount);
          setError('');
        }}
      />
    </div>
  );
}
