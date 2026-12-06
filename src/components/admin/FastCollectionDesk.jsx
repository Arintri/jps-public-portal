import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crop,
  Edit3,
  FileText,
  IndianRupee,
  Loader2,
  MessageCircle,
  Phone,
  QrCode,
  Receipt,
  Search,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  adminDeletePayment,
  adminRecordPayment,
  adminUpdateMember,
  getPhotoBase64,
} from '../../utils/api';
import DrivePhoto from '../DrivePhoto';
import PhotoCropModal from '../PhotoCropModal';
import MemberCategoryBadge from './MemberCategoryBadge';
import UpiQrModal from './UpiQrModal';
import {
  formatInr,
  formatShortDate,
  getDefaultPaymentType,
  getMemberCategory,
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
  isMemberMissingPhoto,
  mapMemberToAdminForm,
  sortMembersBySlNo,
} from './adminHelpers';

const QUICK_AMOUNTS = [100, 200, 500, 1000];

const PICKER_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'partial', label: 'Partial' },
  { id: 'paid', label: 'Paid' },
  { id: 'no_photo', label: 'No Photo' },
];

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Types' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'new_member', label: 'New Member' },
];

export default function FastCollectionDesk({
  approvedMembers,
  payments,
  pin,
  onRefreshData,
  onOpenReceipt,
  onOpenForm,
  preparingFormKey,
  onEditMember,
}) {
  const orderedMembers = useMemo(
    () => sortMembersBySlNo(approvedMembers),
    [approvedMembers]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [pickerFilter, setPickerFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedKey, setSelectedKey] = useState('');
  const lastAutoTypeKeyRef = useRef('');

  // Photo upload & crop state
  const photoInputRef = useRef(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isLoadingCropPhoto, setIsLoadingCropPhoto] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [photoStatusMsg, setPhotoStatusMsg] = useState('');
  const [photoError, setPhotoError] = useState('');

  // Inline fast payment state
  const [amount, setAmount] = useState('');
  const [payMode, setPayMode] = useState('Cash');
  const [payType, setPayType] = useState('Membership Renewal Fees');
  const [payStatus, setPayStatus] = useState('Partial');
  const [payDate, setPayDate] = useState(getTodayIsoDate);
  const [remarks, setRemarks] = useState('');
  const [isRecordingPayment, setIsRecordingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccessBanner, setPaymentSuccessBanner] = useState(null); // { amount, member }
  const [upiQrOpen, setUpiQrOpen] = useState(false);

  // Compact payment history state
  const [historyOpen, setHistoryOpen] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [historyError, setHistoryError] = useState('');

  const getMemberKey = (m) =>
    String(getMemberRowIndex(m) ?? m?.JPS_ID ?? m?.Sl_No ?? '');

  // Filtered member picker list
  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return orderedMembers.filter((m) => {
      const cat = getPaymentStatusCategory(m);
      if (pickerFilter === 'unpaid' && cat !== 'unpaid') return false;
      if (pickerFilter === 'partial' && cat !== 'partial') return false;
      if (pickerFilter === 'paid' && cat !== 'paid') return false;
      if (pickerFilter === 'no_photo' && !isMemberMissingPhoto(m)) return false;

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

      if (!q) return true;
      const slStr = String(m.Sl_No ?? '').toLowerCase();
      const nameStr = String(m.Full_Name ?? '').toLowerCase();
      const mobileStr = String(m.Mobile ?? '').toLowerCase();
      const jpsIdStr = String(m.JPS_ID ?? '').toLowerCase();

      return (
        slStr.startsWith(q) ||
        nameStr.includes(q) ||
        mobileStr.includes(q) ||
        jpsIdStr.includes(q)
      );
    });
  }, [orderedMembers, pickerFilter, categoryFilter, searchQuery]);

  // Keep selectedKey valid
  useEffect(() => {
    if (orderedMembers.length === 0) {
      setSelectedKey('');
      return;
    }
    const stillExists = orderedMembers.some(
      (m) => getMemberKey(m) === selectedKey
    );
    if (!stillExists) {
      setSelectedKey(getMemberKey(orderedMembers[0]));
    }
  }, [orderedMembers, selectedKey]);

  const selectedMember = useMemo(
    () =>
      filteredMembers.find((m) => getMemberKey(m) === selectedKey) ||
      filteredMembers[0] ||
      orderedMembers.find((m) => getMemberKey(m) === selectedKey) ||
      null,
    [orderedMembers, filteredMembers, selectedKey]
  );

  const selectedMemberKey = selectedMember ? getMemberKey(selectedMember) : '';

  // Auto-default Payment Type whenever a different member is active
  useEffect(() => {
    if (!selectedMember || !selectedMemberKey) return;
    if (lastAutoTypeKeyRef.current !== selectedMemberKey) {
      lastAutoTypeKeyRef.current = selectedMemberKey;
      setPayType(getDefaultPaymentType(selectedMember));
    }
  }, [selectedMember, selectedMemberKey]);

  const handleSelectMember = (member) => {
    const nextKey = getMemberKey(member);
    lastAutoTypeKeyRef.current = nextKey;
    setSelectedKey(nextKey);
    setPayType(getDefaultPaymentType(member));
    setAmount('');
    setRemarks('');
    setPayDate(getTodayIsoDate());
    setPaymentError('');
    setPaymentSuccessBanner(null);
    setPhotoStatusMsg('');
    setPhotoError('');
    setConfirmDeleteId('');
    setHistoryError('');
    setUpiQrOpen(false);
  };

  const selectedInstallments = useMemo(
    () => getMemberInstallments(selectedMember, payments),
    [selectedMember, payments]
  );
  const selectedTotalPaid = useMemo(
    () => getMemberTotalPaid(selectedMember, payments),
    [selectedMember, payments]
  );
  const selectedPayCategory = getPaymentStatusCategory(selectedMember);

  // 1-Click Direct Photo Upload (opens Passport Cropper first)
  const handleDirectPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedMember) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image file (JPG, PNG, etc.).');
      return;
    }

    setPhotoError('');
    setPhotoStatusMsg('');
    setCropImageSrc(file);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  };

  const handleAdjustExistingPhoto = async () => {
    const photoUrl = String(selectedMember?.Photo_URL || '').trim();
    if (!photoUrl) return;
    setPhotoError('');
    setPhotoStatusMsg('');
    setIsLoadingCropPhoto(true);
    try {
      const base64 = await getPhotoBase64(photoUrl);
      if (!base64) {
        throw new Error('Could not load existing member photograph.');
      }
      setCropImageSrc(base64);
    } catch (err) {
      setPhotoError(
        err?.message || 'Could not fetch existing photo for cropping.'
      );
    } finally {
      setIsLoadingCropPhoto(false);
    }
  };

  const handleConfirmCroppedPhoto = async ({ base64 }) => {
    if (!selectedMember || !base64) return;
    setCropImageSrc(null);
    setPhotoError('');
    setPhotoStatusMsg('');
    setIsUploadingPhoto(true);

    try {
      const baseForm = mapMemberToAdminForm(selectedMember);
      const payload = {
        ...baseForm,
        rowIndex: getMemberRowIndex(selectedMember),
        photoBase64: base64,
      };
      if (selectedMember.JPS_ID) {
        payload.jpsId = selectedMember.JPS_ID;
      }

      await adminUpdateMember(pin, payload);
      await onRefreshData();
      setPhotoStatusMsg('Cropped passport photo saved!');
    } catch (err) {
      setPhotoError(err.message || 'Failed to upload photo. Please try again.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // Inline Fast Payment Submit
  const handleRecordFastPayment = async (e) => {
    e.preventDefault();
    if (!selectedMember) return;

    setPaymentError('');
    setPaymentSuccessBanner(null);

    const numericAmount = Number(amount);
    if (!amount || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setPaymentError('Please enter or tap a valid amount greater than ₹0.');
      return;
    }

    setIsRecordingPayment(true);
    try {
      const result = await adminRecordPayment(pin, {
        rowIndex: getMemberRowIndex(selectedMember),
        amount: String(numericAmount),
        mode: payMode,
        date: payDate || getTodayIsoDate(),
        paymentType: payType,
        paymentStatus: payStatus,
        remarks: remarks.trim(),
        approveMember: false,
      });

      const refreshed = await onRefreshData();
      const updatedMember =
        refreshed?.membersList?.find(
          (m) =>
            String(getMemberRowIndex(m)) ===
            String(getMemberRowIndex(selectedMember))
        ) ||
        result?.member ||
        selectedMember;

      setAmount('');
      setRemarks('');
      setPaymentSuccessBanner({
        amount: numericAmount,
        member: updatedMember,
      });
    } catch (err) {
      setPaymentError(err.message || 'Failed to record payment.');
    } finally {
      setIsRecordingPayment(false);
    }
  };

  const handleDeleteInstallment = async (paymentId) => {
    if (!paymentId) return;
    setHistoryError('');
    setDeletingId(paymentId);
    try {
      await adminDeletePayment(pin, paymentId);
      setConfirmDeleteId('');
      await onRefreshData();
    } catch (err) {
      setHistoryError(err.message || 'Failed to delete payment entry.');
    } finally {
      setDeletingId('');
    }
  };

  const renderStatusPill = (cat) => {
    if (cat === 'paid') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
          Fully Paid
        </span>
      );
    }
    if (cat === 'partial') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
          Partial
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
        Unpaid
      </span>
    );
  };

  const selectedRowKey = selectedMember
    ? getMemberRowIndex(selectedMember) ??
      selectedMember.JPS_ID ??
      selectedMember.Full_Name
    : null;
  const isPreparingForm =
    selectedRowKey !== null && preparingFormKey === selectedRowKey;

  const cleanMobile = String(selectedMember?.Mobile ?? '')
    .replace(/\D/g, '')
    .slice(0, 10);
  const hasValidMobile = /^\d{10}$/.test(cleanMobile);

  const fullAddress = selectedMember
    ? [
        selectedMember.Address,
        selectedMember.PO ? `P.O.- ${selectedMember.PO}` : '',
        selectedMember.District ? `Dist.- ${selectedMember.District}` : '',
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left / Top Panel: Instant Member Picker */}
      <section className="lg:col-span-5 xl:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        <div className="p-3.5 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
              <Zap className="w-4 h-4 text-amber-500" />
              Instant Member Picker
            </div>
            <span className="text-xs font-bold text-slate-500">
              {filteredMembers.length} / {orderedMembers.length}
            </span>
          </div>

          {/* Search Bar with Clear button */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Sl. No., Name, Mobile, or JPS ID..."
              autoFocus
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-9 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Member Category Filter */}
          <div className="grid grid-cols-3 rounded-xl border border-slate-200 bg-white p-0.5 gap-0.5">
            {CATEGORY_FILTERS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategoryFilter(opt.id)}
                className={`py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  categoryFilter === opt.id
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Compact Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            {PICKER_FILTERS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setPickerFilter(chip.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  pickerFilter === chip.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Compact Member List */}
        <div className="max-h-[300px] lg:max-h-[calc(100vh-17rem)] overflow-y-auto divide-y divide-slate-100">
          {filteredMembers.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
              No approved members match this search/filter.
            </div>
          ) : (
            filteredMembers.map((member) => {
              const key = getMemberKey(member);
              const isSelected = key === getMemberKey(selectedMember);
              const cat = getPaymentStatusCategory(member);
              const totalPaid = getMemberTotalPaid(member, payments);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectMember(member)}
                  className={`w-full text-left p-3 flex items-center gap-3 transition cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50/90 border-l-4 border-l-indigo-600'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="w-10 h-12 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                    <DrivePhoto
                      photoUrl={member.Photo_URL}
                      alt={member.Full_Name || 'Member'}
                      emptyLabel="—"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-indigo-700 truncate">
                        {member.Sl_No ? `#${member.Sl_No}` : '—'}{' '}
                        {member.JPS_ID ? `• ${member.JPS_ID}` : ''}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <MemberCategoryBadge member={member} compact />
                        {renderStatusPill(cat)}
                      </div>
                    </div>

                    <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
                      {member.Full_Name || 'Unnamed'}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mt-0.5">
                      <span className="truncate">{member.Mobile || 'No Mobile'}</span>
                      <span className="font-extrabold text-slate-800 shrink-0">
                        ₹{formatInr(totalPaid)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right / Main Panel: All-in-One Member Action Desk */}
      <section className="lg:col-span-7 xl:col-span-8 space-y-4">
        {!selectedMember ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            Select an approved member from the picker to start.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {/* 1. Member Header & 1-Click Photo Upload */}
            <div className="p-4 sm:p-5 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border-b-4 border-amber-500">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                {/* Large Photo Preview + Direct Upload Button */}
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <div className="w-24 h-30 sm:w-28 sm:h-34 rounded-xl border-2 border-amber-400/80 bg-slate-950 overflow-hidden flex items-center justify-center shadow-md">
                    {isUploadingPhoto ? (
                      <div className="flex flex-col items-center gap-1 text-amber-300">
                        <Loader2 className="w-6 h-6 animate-spin" />
                        <span className="text-[10px] font-semibold">
                          Uploading...
                        </span>
                      </div>
                    ) : (
                      <DrivePhoto
                        photoUrl={selectedMember.Photo_URL}
                        alt={selectedMember.Full_Name}
                        emptyLabel="No Photo"
                      />
                    )}
                  </div>

                  <input
                    ref={photoInputRef}
                    id="fast-desk-photo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleDirectPhotoUpload}
                    className="sr-only"
                  />
                  <label
                    htmlFor="fast-desk-photo-upload"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-xs transition cursor-pointer ${
                      isUploadingPhoto ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {selectedMember.Photo_URL
                      ? 'Change Photo'
                      : 'Upload Photo'}
                  </label>

                  {selectedMember.Photo_URL && (
                    <button
                      type="button"
                      disabled={isLoadingCropPhoto || isUploadingPhoto}
                      onClick={handleAdjustExistingPhoto}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-200 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      {isLoadingCropPhoto ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Crop className="w-3 h-3" />
                      )}
                      Crop / Adjust
                    </button>
                  )}
                </div>

                {/* Member Details */}
                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-xs font-extrabold">
                      Sl. #{selectedMember.Sl_No || '—'}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-amber-200 text-xs font-bold">
                      {selectedMember.JPS_ID || '—'}
                    </span>
                    <MemberCategoryBadge member={selectedMember} />
                    {renderStatusPill(selectedPayCategory)}
                  </div>

                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white break-words">
                    {selectedMember.Full_Name || 'Unnamed Member'}
                  </h2>

                  <div className="text-xs sm:text-sm text-slate-200 space-y-1">
                    {selectedMember.Guardian_Name && (
                      <div>
                        <span className="text-slate-400">Father/Guardian: </span>
                        <span className="font-semibold">
                          {selectedMember.Guardian_Name}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <span>
                        <span className="text-slate-400">Mobile: </span>
                        <strong className="text-white">
                          {selectedMember.Mobile || 'Not provided'}
                        </strong>
                      </span>

                      {hasValidMobile && (
                        <span className="inline-flex items-center gap-1.5">
                          <a
                            href={`tel:${cleanMobile}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold transition"
                            title="Call Member"
                          >
                            <Phone className="w-3 h-3" />
                            Call
                          </a>
                          <a
                            href={`https://wa.me/91${cleanMobile}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition"
                            title="WhatsApp Member"
                          >
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp
                          </a>
                        </span>
                      )}
                    </div>

                    {fullAddress && (
                      <div className="text-xs text-slate-300">
                        <span className="text-slate-400">Address: </span>
                        {fullAddress}
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Total Paid Badge */}
                <div className="bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-center shrink-0 min-w-[130px]">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Total Paid
                  </div>
                  <div className="text-2xl font-extrabold text-white mt-0.5">
                    ₹{formatInr(selectedTotalPaid)}
                  </div>
                  {selectedMember.Receipt_No && (
                    <div className="text-[10px] text-slate-300 mt-0.5">
                      Rcpt: {selectedMember.Receipt_No}
                    </div>
                  )}
                </div>
              </div>

              {(photoStatusMsg || photoError) && (
                <div className="mt-3">
                  {photoStatusMsg && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {photoStatusMsg}
                    </div>
                  )}
                  {photoError && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-500/20 border border-red-400/40 text-red-200 text-xs font-semibold">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {photoError}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. 1-Click Action Bar */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenReceipt(selectedMember)}
                disabled={selectedTotalPaid <= 0}
                title={
                  selectedTotalPaid <= 0
                    ? 'Record a payment first to generate a Money Receipt'
                    : 'Open Money Receipt PNG'
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 disabled:text-slate-400 text-slate-950 font-bold text-xs sm:text-sm shadow-2xs transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Receipt className="w-4 h-4" />
                Money Receipt (PNG)
              </button>

              <button
                type="button"
                onClick={() => onOpenForm(selectedMember)}
                disabled={isPreparingForm}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 font-bold text-xs sm:text-sm transition cursor-pointer disabled:opacity-60"
              >
                {isPreparingForm ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                Official Form
              </button>

              <button
                type="button"
                onClick={() => onEditMember(selectedMember)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs sm:text-sm transition cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit Profile
              </button>
            </div>

            {/* 3. Inline Fast Payment Box */}
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <IndianRupee className="w-4 h-4 text-emerald-600" />
                  Fast Payment Collection
                </h3>
                <span className="text-xs text-slate-500">
                  Instant entry (no modal)
                </span>
              </div>

              {/* Post-Payment Success Banner with 1-Click Receipt PNG */}
              {paymentSuccessBanner && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>
                      Collected ₹{formatInr(paymentSuccessBanner.amount)} for{' '}
                      {paymentSuccessBanner.member?.Full_Name}!
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenReceipt(paymentSuccessBanner.member)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-xs transition cursor-pointer"
                  >
                    <Receipt className="w-4 h-4" />
                    Open Receipt PNG Now
                  </button>
                </div>
              )}

              <form
                onSubmit={handleRecordFastPayment}
                noValidate
                className="space-y-4"
              >
                {/* Quick Amount Chips + Custom Numeric Input */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {QUICK_AMOUNTS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setAmount(String(preset));
                          if (paymentError) setPaymentError('');
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-extrabold border transition cursor-pointer ${
                          Number(amount) === preset
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                        }`}
                      >
                        ₹{preset}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={amount}
                        onChange={(e) => {
                          setAmount(e.target.value);
                          if (paymentError) setPaymentError('');
                        }}
                        placeholder="Custom ₹"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-extrabold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Remarks (Optional)
                      </label>
                      <input
                        type="text"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        placeholder="Optional note"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 1-Tap Segmented Controls: Mode, Type, Status */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Mode
                    </div>
                    <div className="flex items-stretch gap-1.5">
                      <div className="flex-1 grid grid-cols-2 rounded-xl border border-slate-300 bg-slate-100 p-0.5 gap-0.5">
                        {['Cash', 'UPI'].map((mOpt) => (
                          <button
                            key={mOpt}
                            type="button"
                            onClick={() => setPayMode(mOpt)}
                            className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                              payMode === mOpt
                                ? 'bg-slate-900 text-white shadow-2xs'
                                : 'text-slate-700 hover:text-slate-950'
                            }`}
                          >
                            {mOpt}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setUpiQrOpen(true)}
                        title="Generate Dynamic UPI QR Code"
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold whitespace-nowrap transition cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Show UPI QR</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Type
                    </div>
                    <div className="grid grid-cols-2 rounded-xl border border-slate-300 bg-slate-100 p-0.5 gap-0.5">
                      {[
                        { val: 'Membership Renewal Fees', label: 'Renewal' },
                        { val: 'New Membership Fees', label: 'New Member' },
                      ].map((tOpt) => (
                        <button
                          key={tOpt.val}
                          type="button"
                          onClick={() => setPayType(tOpt.val)}
                          className={`py-2 px-1 rounded-lg text-xs font-bold transition cursor-pointer truncate ${
                            payType === tOpt.val
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-slate-700 hover:text-slate-950'
                          }`}
                        >
                          {tOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Status
                    </div>
                    <div className="grid grid-cols-2 rounded-xl border border-slate-300 bg-slate-100 p-0.5 gap-0.5">
                      {[
                        { val: 'Partial', label: 'Partial' },
                        { val: 'Paid', label: 'Fully Paid' },
                      ].map((sOpt) => (
                        <button
                          key={sOpt.val}
                          type="button"
                          onClick={() => setPayStatus(sOpt.val)}
                          className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                            payStatus === sOpt.val
                              ? sOpt.val === 'Paid'
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-amber-500 text-slate-950 shadow-2xs'
                              : 'text-slate-700 hover:text-slate-950'
                          }`}
                        >
                          {sOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {paymentError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs sm:text-sm text-red-700"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{paymentError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isRecordingPayment}
                  className="w-full py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:bg-emerald-400 text-white font-extrabold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {isRecordingPayment ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Recording Payment...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      Collect ₹{amount ? formatInr(amount) : '0'}
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* 4. Compact Payment History */}
            <div className="border-t border-slate-200 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setHistoryOpen((prev) => !prev)}
                className="w-full px-5 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <span>
                  Payment History ({selectedInstallments.length}{' '}
                  {selectedInstallments.length === 1 ? 'entry' : 'entries'})
                </span>
                {historyOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {historyOpen && (
                <div className="px-4 pb-4 space-y-2">
                  {historyError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium">
                      {historyError}
                    </div>
                  )}

                  {selectedInstallments.length === 0 ? (
                    <div className="text-xs text-slate-500 py-2 px-1">
                      No installments recorded for this member yet.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">
                      {selectedInstallments.map((inst, idx) => {
                        const pId = getPaymentId(inst);
                        const isConfirming = confirmDeleteId === pId && pId;
                        const isDeletingThis = deletingId === pId && pId;

                        return (
                          <div
                            key={pId || idx}
                            className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-700">
                                {formatShortDate(getPaymentDate(inst))}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 font-bold text-slate-700">
                                {getPaymentMode(inst)}
                              </span>
                              <span className="text-slate-600">
                                {getPaymentType(inst)}
                                {inst.Remarks ? ` (${inst.Remarks})` : ''}
                              </span>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="font-extrabold text-emerald-700 text-sm">
                                ₹{formatInr(getPaymentAmount(inst))}
                              </span>

                              {pId &&
                                (isConfirming ? (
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
                                    title="Delete installment"
                                    className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <UpiQrModal
        isOpen={upiQrOpen}
        onClose={() => setUpiQrOpen(false)}
        member={selectedMember}
        initialAmount={amount}
        paymentType={payType}
        onConfirmUpi={(confirmedAmount) => {
          setPayMode('UPI');
          if (confirmedAmount) setAmount(confirmedAmount);
          setPaymentError('');
        }}
      />

      <PhotoCropModal
        isOpen={Boolean(cropImageSrc)}
        imageSrc={cropImageSrc}
        title={`Crop Photo — ${selectedMember?.Full_Name || 'Member'}`}
        onCancel={() => setCropImageSrc(null)}
        onConfirm={handleConfirmCroppedPhoto}
      />
    </div>
  );
}
