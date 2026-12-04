import { Trash2, X } from 'lucide-react';

export default function AdminDeleteModal({
  isOpen,
  member,
  onClose,
  onConfirmDelete,
}) {
  if (!isOpen || !member) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-member-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 bg-red-50 border-b border-red-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-red-900 font-bold text-base">
            <Trash2 className="w-5 h-5 text-red-600" />
            <h2 id="delete-member-modal-title">Delete Member Record</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-red-100 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Remove{' '}
            <strong className="text-slate-900">
              {member.Full_Name || 'this member'}
            </strong>{' '}
            ({member.JPS_ID || 'Pending ID'})? You will have{' '}
            <strong>10 seconds to Undo</strong> before it is permanently
            deleted from Google Sheets.
          </p>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => onConfirmDelete(member)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Delete Member
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
