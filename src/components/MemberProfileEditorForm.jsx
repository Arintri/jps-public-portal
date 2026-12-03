import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  Save,
  Trash2,
} from 'lucide-react';
import { BLOOD_GROUP_OPTIONS, SEX_OPTIONS } from '../constants/formConfig';
import { useLanguage } from '../context/LanguageContext';
import {
  calculateAgeFromDob,
  compressImageToBase64,
} from '../utils/imageUtils';
import { mapMemberToFormData, updateExistingMember } from '../utils/api';
import DrivePhoto from './DrivePhoto';

export default function MemberProfileEditorForm({
  member,
  submitLabel,
  highlightEmptyMobile = false,
  onUpdated,
  onCancel,
}) {
  const { t } = useLanguage();
  const [formData, setFormData] = useState(() => mapMemberToFormData(member));
  const [newPhotoBase64, setNewPhotoBase64] = useState('');
  const [errors, setErrors] = useState({});
  const [photoError, setPhotoError] = useState('');
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const fileInputRef = useRef(null);

  const initialMobileEmpty = !String(member?.Mobile ?? '').trim();

  const sexLabelMap = {
    Male: t('sexMale'),
    Female: t('sexFemale'),
    Other: t('sexOther'),
  };

  useEffect(() => {
    setFormData(mapMemberToFormData(member));
    setNewPhotoBase64('');
    setErrors({});
    setPhotoError('');
    setSaveError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [member]);

  const clearFieldError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError('');
    setIsCompressingPhoto(true);
    try {
      const base64 = await compressImageToBase64(file, 500, 0.75);
      setNewPhotoBase64(base64);
    } catch (err) {
      setPhotoError(err.message || 'Could not process the selected image.');
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const handleClearNewPhoto = () => {
    setNewPhotoBase64('');
    setPhotoError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name === 'fullName') {
      setFormData((prev) => ({ ...prev, fullName: value.toUpperCase() }));
      clearFieldError('fullName');
      return;
    }

    if (name === 'dob') {
      const calculatedAge = calculateAgeFromDob(value);
      setFormData((prev) => ({
        ...prev,
        dob: value,
        age: calculatedAge || prev.age,
      }));
      clearFieldError('age');
      return;
    }

    if (name === 'age') {
      const digitsOnly = value.replace(/\D/g, '').slice(0, 3);
      setFormData((prev) => ({ ...prev, age: digitsOnly }));
      clearFieldError('age');
      return;
    }

    if (name === 'mobile') {
      const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
      setFormData((prev) => ({ ...prev, mobile: digitsOnly }));
      clearFieldError('mobile');
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
    clearFieldError(name);
  };

  const validate = () => {
    const nextErrors = {};

    if (!formData.fullName.trim()) {
      nextErrors.fullName = 'errFullNameRequired';
    }

    const cleanMobile = formData.mobile.trim();
    if (!cleanMobile) {
      nextErrors.mobile = 'errMobileRequired';
    } else if (!/^\d{10}$/.test(cleanMobile)) {
      nextErrors.mobile = 'errMobileInvalid';
    }

    if (formData.age && String(formData.age).trim()) {
      const numericAge = Number(formData.age);
      if (!Number.isInteger(numericAge) || numericAge < 1 || numericAge > 120) {
        nextErrors.age = 'errAgeInvalid';
      }
    }

    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveError('');

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        jpsId: member.JPS_ID,
        fullName: formData.fullName.trim().toUpperCase(),
        guardianName: formData.guardianName.trim(),
        address: formData.address.trim(),
        po: formData.po.trim() || 'Jateswar',
        district: formData.district.trim() || 'Alipurduar',
        dob: formData.dob,
        age: formData.age ? String(formData.age).trim() : '',
        sex: formData.sex,
        mobile: formData.mobile.trim(),
        occupation: formData.occupation.trim(),
        bloodGroup: formData.bloodGroup,
        education: formData.education.trim(),
      };

      if (newPhotoBase64) {
        payload.photoBase64 = newPhotoBase64;
      }

      const updatedMember = await updateExistingMember(payload);
      onUpdated(updatedMember);
    } catch (err) {
      setSaveError(
        err.message || 'Failed to update profile. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const inputBaseClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 transition';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {/* Photograph */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <label className="block text-sm font-semibold text-slate-800 mb-2">
          {t('editorPhotoLabel')}
          <span className="ml-1.5 text-xs font-normal text-slate-500">
            {t('editorPhotoHint')}
          </span>
        </label>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-28 h-36 rounded-lg border-2 border-dashed border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
            {isCompressingPhoto ? (
              <div className="flex flex-col items-center text-indigo-600 gap-1">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-[11px]">{t('regPhotoProcessing')}</span>
              </div>
            ) : (
              <DrivePhoto
                photoUrl={member.Photo_URL}
                previewBase64={newPhotoBase64}
                alt={formData.fullName || 'Member'}
                emptyLabel={t('regNoPhoto')}
              />
            )}
          </div>

          <div className="flex-1 w-full text-center sm:text-left space-y-2">
            <input
              ref={fileInputRef}
              id="update-photo-upload"
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="sr-only"
            />

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <label
                htmlFor="update-photo-upload"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer transition"
              >
                <Camera className="w-4 h-4" />
                {newPhotoBase64 || member.Photo_URL
                  ? t('regChangePhoto')
                  : t('editorUploadPhoto')}
              </label>

              {newPhotoBase64 && (
                <button
                  type="button"
                  onClick={handleClearNewPhoto}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 text-slate-700 text-sm font-medium transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  {t('editorRevertPhoto')}
                </button>
              )}
            </div>

            {newPhotoBase64 ? (
              <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('editorNewPhotoReady')}
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                {member.Photo_URL
                  ? t('editorExistingPhotoNote')
                  : t('editorNoPhotoNote')}
              </p>
            )}
          </div>
        </div>

        {photoError && (
          <p className="mt-2 text-xs text-red-600 font-medium">{photoError}</p>
        )}
      </div>

      {/* Full Name & Mobile No */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="update-fullName"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelFullName')} <span className="text-red-600">*</span>
          </label>
          <input
            id="update-fullName"
            name="fullName"
            type="text"
            value={formData.fullName}
            onChange={handleInputChange}
            placeholder={t('regFullNamePlaceholder')}
            className={`${inputBaseClass} uppercase font-medium ${
              errors.fullName ? 'border-red-500' : ''
            }`}
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-red-600">{t(errors.fullName)}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="update-mobile"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelMobileNo')} <span className="text-red-600">*</span>
          </label>
          <input
            id="update-mobile"
            name="mobile"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={formData.mobile}
            onChange={handleInputChange}
            placeholder={t('regMobilePlaceholder')}
            className={`${inputBaseClass} ${
              errors.mobile
                ? 'border-red-500'
                : highlightEmptyMobile && initialMobileEmpty && !formData.mobile
                ? 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-400/20'
                : ''
            }`}
          />
          {errors.mobile ? (
            <p className="mt-1 text-xs text-red-600">{t(errors.mobile)}</p>
          ) : (
            highlightEmptyMobile &&
            initialMobileEmpty && (
              <p className="mt-1 text-xs font-medium text-amber-700">
                {t('editorEmptyMobilePrompt')}
              </p>
            )
          )}
        </div>
      </div>

      {/* Father's / Mother's Name */}
      <div>
        <label
          htmlFor="update-guardianName"
          className="block text-sm font-semibold text-slate-800 mb-1.5"
        >
          {t('labelGuardianName')}
        </label>
        <input
          id="update-guardianName"
          name="guardianName"
          type="text"
          value={formData.guardianName}
          onChange={handleInputChange}
          placeholder={t('regGuardianPlaceholder')}
          className={inputBaseClass}
        />
      </div>

      {/* Address, P.O., District */}
      <div className="space-y-4">
        <div>
          <label
            htmlFor="update-address"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelAddressFull')}
          </label>
          <textarea
            id="update-address"
            name="address"
            rows={2}
            value={formData.address}
            onChange={handleInputChange}
            placeholder={t('regAddressPlaceholder')}
            className={`${inputBaseClass} resize-y`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="update-po"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              {t('regPoLabel')}
            </label>
            <input
              id="update-po"
              name="po"
              type="text"
              value={formData.po}
              onChange={handleInputChange}
              placeholder={t('regPoPlaceholder')}
              className={inputBaseClass}
            />
          </div>

          <div>
            <label
              htmlFor="update-district"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              {t('regDistrictLabel')}
            </label>
            <input
              id="update-district"
              name="district"
              type="text"
              value={formData.district}
              onChange={handleInputChange}
              placeholder={t('regDistrictPlaceholder')}
              className={inputBaseClass}
            />
          </div>
        </div>
      </div>

      {/* DOB, Age, Sex */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label
            htmlFor="update-dob"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelDob')}
          </label>
          <input
            id="update-dob"
            name="dob"
            type="date"
            max={new Date().toISOString().split('T')[0]}
            value={formData.dob}
            onChange={handleInputChange}
            className={inputBaseClass}
          />
        </div>

        <div>
          <label
            htmlFor="update-age"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelAge')}
          </label>
          <input
            id="update-age"
            name="age"
            type="text"
            inputMode="numeric"
            value={formData.age}
            onChange={handleInputChange}
            placeholder={t('regAgePlaceholder')}
            className={`${inputBaseClass} ${
              errors.age ? 'border-red-500' : ''
            }`}
          />
          {errors.age && (
            <p className="mt-1 text-xs text-red-600">{t(errors.age)}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="update-sex"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelSex')}
          </label>
          <select
            id="update-sex"
            name="sex"
            value={formData.sex}
            onChange={handleInputChange}
            className={inputBaseClass}
          >
            <option value="">{t('regSelectSex')}</option>
            {SEX_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {sexLabelMap[opt] || opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Occupation, Blood Group, Education */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label
            htmlFor="update-occupation"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelOccupation')}
          </label>
          <input
            id="update-occupation"
            name="occupation"
            type="text"
            value={formData.occupation}
            onChange={handleInputChange}
            placeholder={t('labelOccupation')}
            className={inputBaseClass}
          />
        </div>

        <div>
          <label
            htmlFor="update-bloodGroup"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelBloodGroup')}
          </label>
          <select
            id="update-bloodGroup"
            name="bloodGroup"
            value={formData.bloodGroup}
            onChange={handleInputChange}
            className={inputBaseClass}
          >
            <option value="">{t('regSelectBloodSimple')}</option>
            {BLOOD_GROUP_OPTIONS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="update-education"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            {t('labelEducation')}
          </label>
          <input
            id="update-education"
            name="education"
            type="text"
            value={formData.education}
            onChange={handleInputChange}
            placeholder={t('labelEducation')}
            className={inputBaseClass}
          />
        </div>
      </div>

      {/* Disabled Identity Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
        <div>
          <label
            htmlFor="update-voterId"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 mb-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            {t('voterIdLabel')}
          </label>
          <input
            id="update-voterId"
            type="text"
            disabled
            placeholder={t('currentlyDisabled')}
            className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-400 placeholder:text-slate-400 cursor-not-allowed"
          />
        </div>

        <div>
          <label
            htmlFor="update-aadhaar"
            className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 mb-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            {t('aadhaarLabel')}
          </label>
          <input
            id="update-aadhaar"
            type="text"
            disabled
            placeholder={t('currentlyDisabled')}
            className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-400 placeholder:text-slate-400 cursor-not-allowed"
          />
        </div>
      </div>

      {saveError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-3.5 flex items-start gap-2.5 text-red-800 text-sm"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p>{saveError}</p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="sm:w-auto px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm transition cursor-pointer"
          >
            {t('cancelBtn')}
          </button>
        )}

        <button
          type="submit"
          disabled={isSaving || isCompressingPhoto}
          className="flex-1 py-3 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-indigo-400 text-white font-bold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              {t('savingUpdates')}
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              {submitLabel || t('saveProfileChangesBtn')}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
