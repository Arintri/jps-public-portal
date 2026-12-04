import { useState } from 'react';
import {
  CreditCard,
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
} from 'lucide-react';
import DrivePhoto from '../DrivePhoto';
import VoterListPdfModal from './VoterListPdfModal';
import {
  exportMembersToCsv,
  formatInr,
  getMemberRowIndex,
  getMemberTotalPaid,
  getPaymentStatusCategory,
  isMemberApproved,
  isMemberMissingPhoto,
} from './adminHelpers';

export default function MembersTableSection({
  section, // 'members' | 'pending' | 'payments'
  sortedMembers,
  payments,
  searchQuery,
  onSearchChange,
  subFilter,
  onSubFilterChange,
  onOpenAddMember,
  onOpenEditMember,
  onOpenCollectPayment,
  onOpenReceipt,
  onOpenFormPng,
  onOpenDeleteMember,
  preparingFormKey,
}) {
  const [voterListOpen, setVoterListOpen] = useState(false);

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
              <button
                type="button"
                onClick={() => setVoterListOpen(true)}
                disabled={sortedMembers.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-amber-300 text-sm font-bold shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Printer className="w-4 h-4" />
                Voter List PDF
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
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
                          <div>{member.Full_Name || '—'}</div>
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
                        totalPaid > 0 ? '' : 'col-span-2'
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
        <VoterListPdfModal
          isOpen={voterListOpen}
          onClose={() => setVoterListOpen(false)}
          approvedMembers={sortedMembers}
          filteredMembers={filtered}
        />
      )}
    </div>
  );
}
