import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Crop,
  Edit3,
  Loader2,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { BLOOD_GROUP_OPTIONS, SEX_OPTIONS } from '../../constants/formConfig';
import {
  adminAddMember,
  adminUpdateMember,
  getPhotoBase64,
} from '../../utils/api';
import {
  calculateAgeFromDob,
} from '../../utils/imageUtils';
import DrivePhoto from '../DrivePhoto';
import PhotoCropModal from '../PhotoCropModal';
import { getMemberRowIndex, mapMemberToAdminForm } from './adminHelpers';

export default function AdminMemberModal({
  isOpen,
  mode, // 'add' | 'edit'
  member,
  members,
  pin,
  onClose,
  onSwitchToEdit,
  onSaved,
}) {
  const isEditMode = mode === 'edit' && Boolean(member);
  const [formData, setFormData] = useState(() =>
    mapMemberToAdminForm(isEditMode ? member : null)
  );
  const [newPhotoBase64, setNewPhotoBase64] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [isLoadingExistingPhoto, setIsLoadingExistingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormData(mapMemberToAdminForm(isEditMode ? member : null));
    setNewPhotoBase64('');
    setAllowDuplicate(false);
    setPhotoError('');
    setSaveError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [isOpen, isEditMode, member]);

  // Smart Duplicate Protection (Add mode only)
  const duplicateMobileMatch = useMemo(() => {
    if (isEditMode) return null;
    const cleanMobile = formData.mobile.trim();
    if (!/^\d{10}$/.test(cleanMobile)) return null;
    return (
      members.find(
        (m) =>
          String(m.Mobile ?? '')
            .replace(/\D/g, '')
            .slice(0, 10) === cleanMobile
      ) || null
    );
  }, [isEditMode, formData.mobile, members]);

  const duplicateNameMatch = useMemo(() => {
    if (isEditMode) return null;
    if (formData.mobile.trim()) return null;
    const cleanName = formData.fullName.trim().toUpperCase();
    if (!cleanName) return null;
    return (
      members.find(
        (m) => String(m.Full_Name ?? '').trim().toUpperCase() === cleanName
      ) || null
    );
  }, [isEditMode, formData.mobile, formData.fullName, members]);

  useEffect(() => {
    if (!duplicateMobileMatch && allowDuplicate) {
      setAllowDuplicate(false);
    }
  }, [duplicateMobileMatch, allowDuplicate]);

  if (!isOpen) return null;

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image file (JPG, PNG, etc.).');
      return;
    }

    setPhotoError('');
    setCropImageSrc(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAdjustExistingPhoto = async () => {
    setPhotoError('');
    if (newPhotoBase64) {
      setCropImageSrc(newPhotoBase64);
      return;
    }
    const photoUrl = isEditMode ? String(member?.Photo_URL || '').trim() : '';
    if (!photoUrl) return;

    setIsLoadingExistingPhoto(true);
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
      setIsLoadingExistingPhoto(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name === 'fullName') {
      setFormData((prev) => ({ ...prev, fullName: value.toUpperCase() }));
      return;
    }

    if (name === 'dob') {
      const calculatedAge = calculateAgeFromDob(value);
      setFormData((prev) => ({
        ...prev,
        dob: value,
        age: calculatedAge || prev.age,
      }));
      return;
    }

    if (name === 'age') {
      setFormData((prev) => ({
        ...prev,
        age: value.replace(/\D/g, '').slice(0, 3),
      }));
      return;
    }

    if (name === 'mobile') {
      setFormData((prev) => ({
        ...prev,
        mobile: value.replace(/\D/g, '').slice(0, 10),
      }));
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const isSaveBlockedByDuplicate =
    !isEditMode && Boolean(duplicateMobileMatch) && !allowDuplicate;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaveBlockedByDuplicate) return;

    setSaveError('');
    setIsSaving(true);

    try {
      const payload = {
        fullName: formData.fullName.trim().toUpperCase(),
        guardianName: formData.guardianName.trim(),
        address: formData.address.trim(),
        po: formData.po.trim() || 'Jateswar',
        district: formData.district.trim() || 'Alipurduar',
        dob: formData.dob,
        age: formData.age.trim(),
        sex: formData.sex,
        mobile: formData.mobile.trim(),
        occupation: formData.occupation.trim(),
        bloodGroup: formData.bloodGroup,
        education: formData.education.trim(),
        voterId: formData.voterId.trim(),
        aadhaarNo: formData.aadhaarNo.trim(),
        memberType: formData.memberType,
        status: formData.status,
        paymentStatus: formData.paymentStatus,
        amountPaid: formData.amountPaid.trim(),
        receiptNo: formData.receiptNo.trim(),
      };

      if (newPhotoBase64) {
        payload.photoBase64 = newPhotoBase64;
      }

      let result;
      if (isEditMode) {
        payload.rowIndex = getMemberRowIndex(member);
        if (member.JPS_ID) {
          payload.jpsId = member.JPS_ID;
        }
        result = await adminUpdateMember(pin, payload);
      } else {
        if (allowDuplicate) {
          payload.allowDuplicate = true;
        }
        result = await adminAddMember(pin, payload);
      }

      onSaved(result, isEditMode ? 'edit' : 'add');
    } catch (err) {
      setSaveError(
        err.message || 'Failed to save member record. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-member-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 border-b-2 border-amber-500">
          <div>
            <h2
              id="admin-member-modal-title"
              className="text-base sm:text-lg font-bold"
            >
              {isEditMode
                ? `Edit Member — ${member.JPS_ID || 'Pending ID'}`
                : 'Add New Member (Admin)'}
            </h2>
            <p className="text-xs text-slate-300">
              All fields are optional — partial records can be saved and updated
              later.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-5 sm:p-6 space-y-5 overflow-y-auto"
        >
          {/* Duplicate Mobile Warning (Red) */}
          {duplicateMobileMatch && (
            <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-sm text-red-900">
                  <p className="font-bold">
                    Duplicate Mobile Number Detected!
                  </p>
                  <p className="mt-0.5">
                    Existing Member:{' '}
                    <strong>{duplicateMobileMatch.Full_Name || '—'}</strong> •{' '}
                    JPS ID:{' '}
                    <strong>
                      {duplicateMobileMatch.JPS_ID || 'Pending ID'}
                    </strong>{' '}
                    • Status:{' '}
                    <strong>{duplicateMobileMatch.Status || 'Pending'}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pl-8">
                <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-red-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDuplicate}
                    onChange={(e) => setAllowDuplicate(e.target.checked)}
                    className="h-4 w-4 rounded border-red-400 text-red-600 focus:ring-red-600 cursor-pointer"
                  />
                  Allow Duplicate Mobile (same family)
                </label>

                <button
                  type="button"
                  onClick={() => onSwitchToEdit(duplicateMobileMatch)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Existing Member
                </button>
              </div>
            </div>
          )}

          {/* Duplicate Name Soft Warning (Yellow) */}
          {duplicateNameMatch && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Similar name already exists ({duplicateNameMatch.Full_Name} •{' '}
                {duplicateNameMatch.JPS_ID || 'Pending ID'}) — please verify
                before saving.
              </span>
            </div>
          )}

          {/* Photo Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-24 h-30 rounded-lg border-2 border-dashed border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
              {isLoadingExistingPhoto ? (
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              ) : (
                <DrivePhoto
                  photoUrl={isEditMode ? member.Photo_URL : ''}
                  previewBase64={newPhotoBase64}
                  alt={formData.fullName || 'Member'}
                  emptyLabel="No Photo"
                />
              )}
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2">
              <input
                ref={fileInputRef}
                id="admin-photo-upload"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <label
                  htmlFor="admin-photo-upload"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold cursor-pointer transition"
                >
                  <Camera className="w-4 h-4" />
                  {newPhotoBase64 || (isEditMode && member.Photo_URL)
                    ? 'Change Photo'
                    : 'Upload Photo'}
                </label>

                {(newPhotoBase64 || (isEditMode && member.Photo_URL)) && (
                  <button
                    type="button"
                    disabled={isLoadingExistingPhoto}
                    onClick={handleAdjustExistingPhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-60"
                  >
                    {isLoadingExistingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Crop className="w-3.5 h-3.5" />
                    )}
                    Crop / Adjust Photo
                  </button>
                )}

                {newPhotoBase64 && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewPhotoBase64('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-red-50 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear New Photo
                  </button>
                )}
              </div>
              {newPhotoBase64 && (
                <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Compressed JPEG photo ready
                </p>
              )}
              {photoError && (
                <p className="text-xs text-red-600">{photoError}</p>
              )}
            </div>
          </div>

          {/* Core Identity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Full Name (BLOCK LETTERS)
              </label>
              <input
                name="fullName"
                type="text"
                value={formData.fullName}
                onChange={handleInputChange}
                placeholder="FULL NAME"
                className={`${inputClass} uppercase font-semibold`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Father&apos;s / Mother&apos;s Name
              </label>
              <input
                name="guardianName"
                type="text"
                value={formData.guardianName}
                onChange={handleInputChange}
                placeholder="Guardian Name"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Mobile No. (10 digits)
              </label>
              <input
                name="mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={formData.mobile}
                onChange={handleInputChange}
                placeholder="10-digit mobile"
                className={inputClass}
              />
            </div>
          </div>

          {/* Address Row */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Address in Full
              </label>
              <input
                name="address"
                type="text"
                value={formData.address}
                onChange={handleInputChange}
                placeholder="Village / Para / House No."
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Post Office (P.O.)
              </label>
              <input
                name="po"
                type="text"
                value={formData.po}
                onChange={handleInputChange}
                placeholder="Jateswar"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                District
              </label>
              <input
                name="district"
                type="text"
                value={formData.district}
                onChange={handleInputChange}
                placeholder="Alipurduar"
                className={inputClass}
              />
            </div>
          </div>

          {/* Demographics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Date of Birth
              </label>
              <input
                name="dob"
                type="date"
                value={formData.dob}
                onChange={handleInputChange}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Age
              </label>
              <input
                name="age"
                type="text"
                inputMode="numeric"
                value={formData.age}
                onChange={handleInputChange}
                placeholder="Age"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Sex
              </label>
              <select
                name="sex"
                value={formData.sex}
                onChange={handleInputChange}
                className={inputClass}
              >
                <option value="">Select</option>
                {SEX_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Blood Group
              </label>
              <select
                name="bloodGroup"
                value={formData.bloodGroup}
                onChange={handleInputChange}
                className={inputClass}
              >
                <option value="">Select</option>
                {BLOOD_GROUP_OPTIONS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Occupation, Education, Voter ID, Aadhaar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Occupation
              </label>
              <input
                name="occupation"
                type="text"
                value={formData.occupation}
                onChange={handleInputChange}
                placeholder="Occupation"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Education
              </label>
              <input
                name="education"
                type="text"
                value={formData.education}
                onChange={handleInputChange}
                placeholder="Qualification"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Voter ID No.
              </label>
              <input
                name="voterId"
                type="text"
                value={formData.voterId}
                onChange={handleInputChange}
                placeholder="Voter ID"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Aadhaar No.
              </label>
              <input
                name="aadhaarNo"
                type="text"
                value={formData.aadhaarNo}
                onChange={handleInputChange}
                placeholder="Aadhaar No."
                className={inputClass}
              />
            </div>
          </div>

          {/* Admin Status & Payment Controls */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-bold text-indigo-950 mb-1">
                Member Type
              </label>
              <select
                name="memberType"
                value={formData.memberType}
                onChange={handleInputChange}
                className={inputClass}
              >
                <option value="New">New</option>
                <option value="Existing">Existing</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-indigo-950 mb-1">
                Approval Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleInputChange}
                className={inputClass}
              >
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-indigo-950 mb-1">
                Payment Status
              </label>
              <select
                name="paymentStatus"
                value={formData.paymentStatus}
                onChange={handleInputChange}
                className={inputClass}
              >
                <option value="Unpaid">Unpaid</option>
                <option value="Partial">Partial</option>
                <option value="Paid">Paid</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-indigo-950 mb-1">
                Amount Paid (₹)
              </label>
              <input
                name="amountPaid"
                type="text"
                value={formData.amountPaid}
                onChange={handleInputChange}
                placeholder="e.g. 100"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-indigo-950 mb-1">
                Receipt No.
              </label>
              <input
                name="receiptNo"
                type="text"
                value={formData.receiptNo}
                onChange={handleInputChange}
                placeholder="Receipt No."
                className={inputClass}
              />
            </div>
          </div>

          {saveError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs sm:text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                isSaving || isLoadingExistingPhoto || isSaveBlockedByDuplicate
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-bold text-sm shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {isEditMode ? 'Update Member Record' : 'Add Member'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <PhotoCropModal
        isOpen={Boolean(cropImageSrc)}
        imageSrc={cropImageSrc}
        title={`Crop Photo — ${formData.fullName || 'Member'}`}
        onCancel={() => setCropImageSrc(null)}
        onConfirm={({ base64 }) => {
          setNewPhotoBase64(base64);
          setCropImageSrc(null);
        }}
      />
    </div>
  );
}
