import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Crop,
  Download,
  Edit3,
  FileText,
  IndianRupee,
  Loader2,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  adminApproveOnly,
  adminUpdateMember,
  getPhotoBase64,
} from '../../utils/api';
import DrivePhoto from '../DrivePhoto';
import PhotoCropModal from '../PhotoCropModal';
import BulkFormPrintModal from './BulkFormPrintModal';
import ManualRegisterPdfModal from './ManualRegisterPdfModal';
import MemberCategoryBadge from './MemberCategoryBadge';
import VoterListPdfModal from './VoterListPdfModal';
import {
  exportMembersToCsv,
  formatInr,
  getMemberCategory,
  getMemberRowIndex,
  getMemberTotalPaid,
  getPaymentStatusCategory,
  isMemberApproved,
  isMemberMissingPhoto,
  mapMemberToAdminForm,
} from './adminHelpers';

const CATEGORY_FILTER_OPTIONS = [
  { id: 'all', label: 'All Types' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'new_member', label: 'New Member' },
];

export default function MembersTableSection({
  section, // 'members' | 'pending' | 'payments'
  pin,
  sortedMembers,
  payments,
  searchQuery,
  onSearchChange,
  subFilter,
  onSubFilterChange,
  onOpenAddMember,
  onOpenEditMember,
  onOpenCollectPayment,
  onApproveOnlySuccess,
  onOpenReceipt,
  onOpenFormPng,
  onOpenDeleteMember,
  preparingFormKey,
  onRefreshData,
  onToast,
}) {
  const [voterListOpen, setVoterListOpen] = useState(false);
  const [bulkPrintOpen, setBulkPrintOpen] = useState(false);
  const [manualRegisterOpen, setManualRegisterOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [approveOnlyMember, setApproveOnlyMember] = useState(null);
  const [isApprovingOnly, setIsApprovingOnly] = useState(false);
  const [approveOnlyError, setApproveOnlyError] = useState('');

  // Re-crop existing member photo state
  const [cropTargetMember, setCropTargetMember] = useState(null);
  const [cropImageSrc, setCropImageSrc] = useState('');
  const [loadingCropKey, setLoadingCropKey] = useState(null);
  const [cropError, setCropError] = useState('');

  useEffect(() => {
    setCategoryFilter('all');
  }, [section]);

  const handleConfirmApproveOnly = async () => {
    if (!approveOnlyMember || isApprovingOnly) return;
    setIsApprovingOnly(true);
    setApproveOnlyError('');
    try {
      const result = await adminApproveOnly({
        pin,
        rowIndex: getMemberRowIndex(approveOnlyMember),
      });
      const approvedTarget = approveOnlyMember;
      setApproveOnlyMember(null);
      if (onApproveOnlySuccess) {
        await onApproveOnlySuccess(result, approvedTarget);
      }
    } catch (err) {
      setApproveOnlyError(err.message || 'Failed to approve member.');
    } finally {
      setIsApprovingOnly(false);
    }
  };

  const handleStartRowCrop = async (member, rowKey) => {
    const photoUrl = String(member?.Photo_URL || '').trim();
    if (!photoUrl) return;
    setCropError('');
    setLoadingCropKey(rowKey);
    try {
      const base64 = await getPhotoBase64(photoUrl);
      if (!base64) {
        throw new Error('Could not load member photograph for cropping.');
      }
      setCropTargetMember(member);
      setCropImageSrc(base64);
    } catch (err) {
      setCropError(
        err?.message ||
          `Could not load photo for ${member.Full_Name || 'member'}.`
      );
    } finally {
      setLoadingCropKey(null);
    }
  };

  const handleSaveRowCrop = async ({ base64 }) => {
    if (!cropTargetMember || !base64) return;
    const targetMember = cropTargetMember;
    const baseForm = mapMemberToAdminForm(targetMember);
    const payload = {
      ...baseForm,
      rowIndex: getMemberRowIndex(targetMember),
      photoBase64: base64,
    };
    if (targetMember.JPS_ID) {
      payload.jpsId = targetMember.JPS_ID;
    }

    await adminUpdateMember(pin, payload);
    setCropTargetMember(null);
    setCropImageSrc('');
    if (onRefreshData) {
      await onRefreshData();
    }
    onToast?.(
      `Updated cropped passport photo for ${
        targetMember.Full_Name || targetMember.JPS_ID || 'member'
      }.`
    );
  };

  const filterOptions =
    section === 'payments'
      ? [
          { id: 'all', label: 'All' },
          { id: 'paid', label: 'Fully Paid' },
          { id: 'partial', label: 'Partial' },
          { id: 'unpaid', label: 'Unpaid' },
        ]
      : section === 'members'
      ? [
          { id: 'all', label: 'All Approved' },
          { id: 'missing_photo', label: 'Missing Photo' },
        ]
      : [];

  const q = searchQuery.trim().toLowerCase();

  const filtered = sortedMembers.filter((m) => {
    if (section === 'pending' && isMemberApproved(m)) return false;

    if (section === 'members') {
      if (!isMemberApproved(m)) return false;
      if (subFilter === 'missing_photo' && !isMemberMissingPhoto(m)) return false;
      if (
        categoryFilter === 'renewal' &&
        getMemberCategory(m) !== 'Renewal'
      ) {
        return false;
      }
      if (
        categoryFilter === 'new_member' &&
        getMemberCategory(m) !== 'New Member'
      ) {
        return false;
      }
    }

    if (section === 'payments') {
      if (!isMemberApproved(m)) return false;
      const cat = getPaymentStatusCategory(m);
      if (subFilter === 'paid' && cat !== 'paid') return false;
      if (subFilter === 'partial' && cat !== 'partial') return false;
      if (subFilter === 'unpaid' && cat !== 'unpaid') return false;
    }

    if (!q) return true;
    const name = String(m.Full_Name ?? '').toLowerCase();
    const jpsId = String(m.JPS_ID ?? '').toLowerCase();
    const mobile = String(m.Mobile ?? '').toLowerCase();
    const slNo = String(m.Sl_No ?? '').toLowerCase();
    return (
      name.includes(q) ||
      jpsId.includes(q) ||
      mobile.includes(q) ||
      slNo === q
    );
  });

  const renderPaymentBadge = (cat) => {
    if (cat === 'paid') {
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
          Fully Paid
        </span>
      );
    }
    if (cat === 'partial') {
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
          Partial
        </span>
      );
    }
    return (
      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
        Unpaid
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Search, Filter Chips & Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3.5">
        {(filterOptions.length > 0 || section === 'members') && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {filterOptions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {filterOptions.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSubFilterChange(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      subFilter === tab.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {section === 'members' && (
              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 gap-0.5">
                {CATEGORY_FILTER_OPTIONS.map((opt) => (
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
            )}
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by Name, JPS ID, Sl. No., or Mobile..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAddMember}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add New Member
            </button>

            <button
              type="button"
              onClick={() => exportMembersToCsv(filtered, payments)}
              disabled={filtered.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-sm font-semibold transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              Export CSV ({filtered.length})
            </button>

            {section === 'members' && (
              <>
                <button
                  type="button"
                  onClick={() => setBulkPrintOpen(true)}
                  disabled={sortedMembers.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-300 text-slate-950 text-sm font-extrabold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <FileText className="w-4 h-4" />
                  Bulk Print Forms (PDF)
                </button>

                <button
                  type="button"
                  onClick={() => setVoterListOpen(true)}
                  disabled={sortedMembers.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-amber-300 text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Printer className="w-4 h-4" />
                  Voter List PDF
                </button>

                <button
                  type="button"
                  onClick={() => setManualRegisterOpen(true)}
                  disabled={filtered.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <ClipboardList className="w-4 h-4" />
                  Manual Register (A4 PDF)
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {cropError && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-red-800 font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{cropError}</span>
          </div>
          <button
            type="button"
            onClick={() => setCropError('')}
            className="p-1 text-red-700 hover:text-red-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          {section === 'pending'
            ? 'No pending membership approvals right now.'
            : 'No member records match the selected filter or search query.'}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden xl:block bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-3.5 px-3">Sl.</th>
                    <th className="py-3.5 px-3">Photo</th>
                    <th className="py-3.5 px-3">JPS ID</th>
                    <th className="py-3.5 px-3">Full Name</th>
                    <th className="py-3.5 px-3">Mobile</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-3">Payment</th>
                    <th className="py-3.5 px-3 text-right">Total Paid</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((member, idx) => {
                    const rowKey =
                      getMemberRowIndex(member) ?? member.JPS_ID ?? idx;
                    const approved = isMemberApproved(member);
                    const payCat = getPaymentStatusCategory(member);
                    const totalPaid = getMemberTotalPaid(member, payments);
                    const isPreparingThis = preparingFormKey === rowKey;

                    return (
                      <tr
                        key={rowKey}
                        className="hover:bg-slate-50/80 transition"
                      >
                        <td className="py-3 px-3 whitespace-nowrap font-bold text-slate-600">
                          {member.Sl_No ? `#${member.Sl_No}` : '—'}
                        </td>

                        <td className="py-3 px-3">
                          <div className="w-10 h-12 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
                            <DrivePhoto
                              photoUrl={member.Photo_URL}
                              alt={member.Full_Name || 'Member'}
                              emptyLabel="—"
                            />
                          </div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {member.JPS_ID ? (
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-bold">
                              {member.JPS_ID}
                            </span>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold">
                              Pending ID
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 font-bold text-slate-900">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{member.Full_Name || '—'}</span>
                            <MemberCategoryBadge member={member} compact />
                          </div>
                          {member.Receipt_No && (
                            <div className="text-[11px] font-medium text-slate-500">
                              Rcpt: {member.Receipt_No}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-700">
                          {member.Mobile || '—'}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              approved
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {member.Status || 'Pending'}
                          </span>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {renderPaymentBadge(payCat)}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap text-right font-extrabold text-slate-900">
                          ₹{formatInr(totalPaid)}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenCollectPayment(member)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                            >
                              {approved ? (
                                <>
                                  <IndianRupee className="w-3.5 h-3.5" />
                                  Collect ₹
                                </>
                              ) : (
                                <>
                                  <CreditCard className="w-3.5 h-3.5" />
                                  Approve &amp; Collect
                                </>
                              )}
                            </button>

                            {!approved && (
                              <button
                                type="button"
                                onClick={() => {
                                  setApproveOnlyMember(member);
                                  setApproveOnlyError('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Approve (Unpaid)
                              </button>
                            )}

                            {totalPaid > 0 && (
                              <button
                                type="button"
                                onClick={() => onOpenReceipt(member)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition cursor-pointer"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                Receipt PNG
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onOpenEditMember(member)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
                              title="Edit Member"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>

                            {!isMemberMissingPhoto(member) && (
                              <button
                                type="button"
                                disabled={loadingCropKey === rowKey}
                                onClick={() =>
                                  handleStartRowCrop(member, rowKey)
                                }
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                                title="Crop / Adjust Photo"
                              >
                                {loadingCropKey === rowKey ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Crop className="w-3.5 h-3.5" />
                                )}
                                Crop
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onOpenFormPng(member)}
                              disabled={isPreparingThis}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                              title="Official Form PNG"
                            >
                              {isPreparingThis ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <FileText className="w-3.5 h-3.5" />
                              )}
                              Form
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenDeleteMember(member)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 hover:border-red-600 transition cursor-pointer"
                              title="Delete Member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / Tablet Cards */}
          <div className="xl:hidden space-y-3">
            {filtered.map((member, idx) => {
              const rowKey = getMemberRowIndex(member) ?? member.JPS_ID ?? idx;
              const approved = isMemberApproved(member);
              const payCat = getPaymentStatusCategory(member);
              const totalPaid = getMemberTotalPaid(member, payments);
              const isPreparingThis = preparingFormKey === rowKey;

              return (
                <div
                  key={rowKey}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-16 h-20 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                      <DrivePhoto
                        photoUrl={member.Photo_URL}
                        alt={member.Full_Name || 'Member'}
                        emptyLabel="No Photo"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {member.Sl_No && (
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                            #{member.Sl_No}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 text-[11px] font-bold">
                          {member.JPS_ID || 'Pending ID'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            approved
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {member.Status || 'Pending'}
                        </span>
                        <MemberCategoryBadge member={member} compact />
                        {renderPaymentBadge(payCat)}
                      </div>

                      <h3 className="text-sm font-extrabold text-slate-900 truncate">
                        {member.Full_Name || 'Unnamed Member'}
                      </h3>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span>
                          Mobile: <strong>{member.Mobile || '—'}</strong>
                        </span>
                        <span className="font-extrabold text-slate-900">
                          Total Paid: ₹{formatInr(totalPaid)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onOpenCollectPayment(member)}
                      className={`${
                        !approved || totalPaid > 0 ? '' : 'col-span-2'
                      } inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer`}
                    >
                      {approved ? (
                        <>
                          <IndianRupee className="w-3.5 h-3.5" />
                          Collect ₹
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-3.5 h-3.5" />
                          Approve &amp; Collect
                        </>
                      )}
                    </button>

                    {!approved && (
                      <button
                        type="button"
                        onClick={() => {
                          setApproveOnlyMember(member);
                          setApproveOnlyError('');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Approve (Unpaid)
                      </button>
                    )}

                    {totalPaid > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(member)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        Receipt PNG
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenEditMember(member)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>

                    {!isMemberMissingPhoto(member) && (
                      <button
                        type="button"
                        disabled={loadingCropKey === rowKey}
                        onClick={() => handleStartRowCrop(member, rowKey)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {loadingCropKey === rowKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Crop className="w-3.5 h-3.5" />
                        )}
                        Crop / Adjust Photo
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenFormPng(member)}
                      disabled={isPreparingThis}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {isPreparingThis ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      Form PNG
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenDeleteMember(member)}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {section === 'members' && (
        <>
          <VoterListPdfModal
            isOpen={voterListOpen}
            onClose={() => setVoterListOpen(false)}
            approvedMembers={sortedMembers}
            filteredMembers={filtered}
          />

          <BulkFormPrintModal
            isOpen={bulkPrintOpen}
            onClose={() => setBulkPrintOpen(false)}
            members={sortedMembers}
            pin={pin}
            onRefreshData={onRefreshData}
          />

          <ManualRegisterPdfModal
            isOpen={manualRegisterOpen}
            onClose={() => setManualRegisterOpen(false)}
            members={filtered}
            payments={payments}
            activeFilterLabel={
              [
                subFilter === 'missing_photo'
                  ? 'Missing Photo'
                  : 'All Approved',
                categoryFilter === 'renewal'
                  ? 'Renewal'
                  : categoryFilter === 'new_member'
                  ? 'New Member'
                  : null,
                searchQuery.trim()
                  ? `Search: "${searchQuery.trim()}"`
                  : null,
              ]
                .filter(Boolean)
                .join(' • ') || 'All Approved'
            }
          />
        </>
      )}

      {approveOnlyMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-only-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-slate-900 px-5 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-amber-400" />
                <h3
                  id="approve-only-title"
                  className="text-base font-extrabold"
                >
                  Approve Without Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !isApprovingOnly && setApproveOnlyMember(null)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close confirmation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                Approve{' '}
                <strong className="text-slate-950">
                  {approveOnlyMember.Full_Name || 'this applicant'}
                </strong>{' '}
                without payment? They will receive the next{' '}
                <strong>JPS ID</strong> and move to <strong>All Members</strong>{' '}
                as <strong>Unpaid (New Member)</strong>.
              </p>

              {approveOnlyError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-800 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{approveOnlyError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isApprovingOnly}
                  onClick={() => setApproveOnlyMember(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isApprovingOnly}
                  onClick={handleConfirmApproveOnly}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
                >
                  {isApprovingOnly ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Approving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Confirm Approval
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <PhotoCropModal
        isOpen={Boolean(cropTargetMember && cropImageSrc)}
        imageSrc={cropImageSrc}
        title={`Crop / Adjust Photo — ${
          cropTargetMember?.Full_Name || 'Member'
        }`}
        onCancel={() => {
          setCropTargetMember(null);
          setCropImageSrc('');
        }}
        onConfirm={handleSaveRowCrop}
      />
    </div>
  );
}
