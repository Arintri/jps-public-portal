import { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Trash2,
  User,
  Lock,
} from 'lucide-react';
import {
  API_URL,
  BLOOD_GROUP_OPTIONS,
  INITIAL_FORM_DATA,
  SEX_OPTIONS,
} from '../constants/formConfig';
import { useLanguage } from '../context/LanguageContext';
import {
  calculateAgeFromDob,
} from '../utils/imageUtils';
import { validateRegistrationForm } from '../utils/formValidation';
import PhotoCropModal from './PhotoCropModal';

function FieldLabel({ htmlFor, label, required = false, hint }) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-sm font-semibold text-slate-800 mb-1.5"
    >
      {label}
      {required && (
        <span className="text-red-600 ml-1" aria-hidden="true">
          *
        </span>
      )}
      {hint && (
        <span className="ml-1.5 text-xs font-normal text-slate-500">
          {hint}
        </span>
      )}
    </label>
  );
}

export default function RegistrationForm({ onSuccess, onTrackApplication }) {
  const { t } = useLanguage();
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [errors, setErrors] = useState({});
  const [photoError, setPhotoError] = useState('');
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [duplicateError, setDuplicateError] = useState(null);
  const fileInputRef = useRef(null);

  const sexLabelMap = {
    Male: t('sexMale'),
    Female: t('sexFemale'),
    Other: t('sexOther'),
  };

  const clearFieldError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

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

  const handleRemovePhoto = () => {
    setFormData((prev) => ({ ...prev, photoBase64: '' }));
    setPhotoError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (type === 'checkbox') {
      setFormData((prev) => ({ ...prev, [name]: checked }));
      clearFieldError(name);
      return;
    }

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
      clearFieldError('dobOrAge');
      clearFieldError('age');
      return;
    }

    if (name === 'age') {
      const digitsOnly = value.replace(/\D/g, '').slice(0, 3);
      setFormData((prev) => ({ ...prev, age: digitsOnly }));
      clearFieldError('dobOrAge');
      clearFieldError('age');
      return;
    }

    if (name === 'mobile') {
      const digitsOnly = value.replace(/\D/g, '').slice(0, 10);
      setFormData((prev) => ({ ...prev, mobile: digitsOnly }));
      clearFieldError('mobile');
      if (duplicateError) setDuplicateError(null);
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
    clearFieldError(name);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setDuplicateError(null);

    const validationErrors = validateRegistrationForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      const firstErrorField = document.querySelector('[data-has-error="true"]');
      if (firstErrorField) {
        firstErrorField.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setIsSubmitting(true);

    const payload = {
      action: 'register',
      fullName: formData.fullName.trim().toUpperCase(),
      guardianName: formData.guardianName.trim(),
      address: formData.address.trim(),
      po: formData.po.trim(),
      district: formData.district.trim(),
      dob: formData.dob,
      age: formData.age ? String(formData.age).trim() : '',
      sex: formData.sex,
      mobile: formData.mobile.trim(),
      occupation: formData.occupation.trim(),
      bloodGroup: formData.bloodGroup,
      education: formData.education.trim(),
      photoBase64: formData.photoBase64,
    };

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}`);
      }

      const rawText = await response.text();
      let result;
      try {
        result = JSON.parse(rawText);
      } catch {
        throw new Error('Unexpected response received from server.');
      }

      if (result && result.success === true) {
        onSuccess(payload);
      } else if (result && result.success === false && result.duplicate === true) {
        setDuplicateError({
          message:
            result.error ||
            result.message ||
            'An application with this mobile number already exists.',
          mobile: payload.mobile,
        });
      } else {
        throw new Error(
          result?.error ||
            result?.message ||
            'Registration could not be completed. Please try again.'
        );
      }
    } catch (err) {
      setSubmitError(
        err.message ||
          'Network error while submitting application. Please check your connection and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBaseClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 transition';

  const errorInputClass =
    'border-red-500 focus:border-red-600 focus:ring-red-500/20';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
    >
      <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs sm:text-sm font-medium text-slate-700">
          {t('regIntro')}
        </p>
        <span className="text-xs text-red-600 font-medium">
          {t('regMandatoryNote')}
        </span>
      </div>

      <div className="p-4 sm:p-6 md:p-8 space-y-6">
        {/* 1. Photograph Upload */}
        <div
          data-has-error={Boolean(errors.photoBase64 || photoError)}
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
        >
          <FieldLabel
            htmlFor="photo-upload"
            label={t('regPhotoLabel')}
            required
            hint={t('regPhotoHint')}
          />

          <div className="mt-2 flex flex-col sm:flex-row items-center gap-4">
            <div className="relative w-32 h-40 rounded-lg border-2 border-dashed border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
              {formData.photoBase64 ? (
                <img
                  src={formData.photoBase64}
                  alt="Applicant preview"
                  className="w-full h-full object-cover object-[50%_18%]"
                />
              ) : (
                <div className="flex flex-col items-center text-slate-400 px-2 text-center">
                  <User className="w-9 h-9 mb-1" />
                  <span className="text-[11px]">{t('regNoPhoto')}</span>
                </div>
              )}
            </div>

            <div className="flex-1 w-full text-center sm:text-left space-y-2.5">
              <input
                ref={fileInputRef}
                id="photo-upload"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <label
                  htmlFor="photo-upload"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold cursor-pointer shadow-xs transition"
                >
                  <Camera className="w-4 h-4" />
                  {formData.photoBase64
                    ? t('regChangePhoto')
                    : t('regUploadPhoto')}
                </label>

                {formData.photoBase64 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCropImageSrc(formData.photoBase64)}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-sm font-medium transition cursor-pointer"
                    >
                      Adjust Crop
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-300 text-slate-700 text-sm font-medium transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      {t('regRemove')}
                    </button>
                  </>
                )}
              </div>

              <p className="text-xs text-slate-500">{t('regPhotoHelper')}</p>

              {formData.photoBase64 && !photoError && (
                <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('regPhotoReady')}
                </p>
              )}
            </div>
          </div>

          {(errors.photoBase64 || photoError) && (
            <p className="mt-2.5 text-xs font-medium text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {photoError || t(errors.photoBase64)}
            </p>
          )}
        </div>

        {/* 2. Full Name */}
        <div data-has-error={Boolean(errors.fullName)}>
          <FieldLabel
            htmlFor="fullName"
            label={t('regFullNameLabel')}
            required
            hint={t('regFullNameHint')}
          />
          <input
            id="fullName"
            name="fullName"
            type="text"
            value={formData.fullName}
            onChange={handleInputChange}
            placeholder={t('regFullNamePlaceholder')}
            autoComplete="name"
            className={`${inputBaseClass} uppercase font-medium tracking-wide ${
              errors.fullName ? errorInputClass : ''
            }`}
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-red-600">{t(errors.fullName)}</p>
          )}
        </div>

        {/* 3. Father's / Mother's Name */}
        <div data-has-error={Boolean(errors.guardianName)}>
          <FieldLabel
            htmlFor="guardianName"
            label={t('regGuardianLabel')}
            required
          />
          <input
            id="guardianName"
            name="guardianName"
            type="text"
            value={formData.guardianName}
            onChange={handleInputChange}
            placeholder={t('regGuardianPlaceholder')}
            className={`${inputBaseClass} ${
              errors.guardianName ? errorInputClass : ''
            }`}
          />
          {errors.guardianName && (
            <p className="mt-1 text-xs text-red-600">
              {t(errors.guardianName)}
            </p>
          )}
        </div>

        {/* 4. Address + P.O. + District */}
        <div className="space-y-4">
          <div data-has-error={Boolean(errors.address)}>
            <FieldLabel
              htmlFor="address"
              label={t('regAddressLabel')}
              required
              hint={t('regAddressHint')}
            />
            <textarea
              id="address"
              name="address"
              rows={2}
              value={formData.address}
              onChange={handleInputChange}
              placeholder={t('regAddressPlaceholder')}
              className={`${inputBaseClass} resize-y ${
                errors.address ? errorInputClass : ''
              }`}
            />
            {errors.address && (
              <p className="mt-1 text-xs text-red-600">{t(errors.address)}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div data-has-error={Boolean(errors.po)}>
              <FieldLabel htmlFor="po" label={t('regPoLabel')} required />
              <input
                id="po"
                name="po"
                type="text"
                value={formData.po}
                onChange={handleInputChange}
                placeholder={t('regPoPlaceholder')}
                className={`${inputBaseClass} ${
                  errors.po ? errorInputClass : ''
                }`}
              />
              {errors.po && (
                <p className="mt-1 text-xs text-red-600">{t(errors.po)}</p>
              )}
            </div>

            <div data-has-error={Boolean(errors.district)}>
              <FieldLabel
                htmlFor="district"
                label={t('regDistrictLabel')}
                required
              />
              <input
                id="district"
                name="district"
                type="text"
                value={formData.district}
                onChange={handleInputChange}
                placeholder={t('regDistrictPlaceholder')}
                className={`${inputBaseClass} ${
                  errors.district ? errorInputClass : ''
                }`}
              />
              {errors.district && (
                <p className="mt-1 text-xs text-red-600">
                  {t(errors.district)}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 5. Date of Birth OR Age + 6. Sex */}
        <div
          data-has-error={Boolean(errors.dobOrAge || errors.age || errors.sex)}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div>
            <FieldLabel
              htmlFor="dob"
              label={t('regDobLabel')}
              required={!formData.age}
              hint={t('regDobHint')}
            />
            <input
              id="dob"
              name="dob"
              type="date"
              max={new Date().toISOString().split('T')[0]}
              value={formData.dob}
              onChange={handleInputChange}
              className={`${inputBaseClass} ${
                errors.dobOrAge ? errorInputClass : ''
              }`}
            />
          </div>

          <div>
            <FieldLabel
              htmlFor="age"
              label={t('regAgeLabel')}
              required={!formData.dob}
              hint={t('regAgeHint')}
            />
            <input
              id="age"
              name="age"
              type="text"
              inputMode="numeric"
              value={formData.age}
              onChange={handleInputChange}
              placeholder={t('regAgePlaceholder')}
              className={`${inputBaseClass} ${
                errors.dobOrAge || errors.age ? errorInputClass : ''
              }`}
            />
          </div>

          <div>
            <FieldLabel htmlFor="sex" label={t('regSexLabel')} required />
            <select
              id="sex"
              name="sex"
              value={formData.sex}
              onChange={handleInputChange}
              className={`${inputBaseClass} ${
                errors.sex ? errorInputClass : ''
              }`}
            >
              <option value="">{t('regSelectSex')}</option>
              {SEX_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {sexLabelMap[option] || option}
                </option>
              ))}
            </select>
            {errors.sex && (
              <p className="mt-1 text-xs text-red-600">{t(errors.sex)}</p>
            )}
          </div>
        </div>
        {(errors.dobOrAge || errors.age) && (
          <p className="-mt-4 text-xs text-red-600">
            {t(errors.dobOrAge || errors.age)}
          </p>
        )}

        {/* 7. Mobile No. & 8. Blood Group */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div data-has-error={Boolean(errors.mobile)}>
            <FieldLabel
              htmlFor="mobile"
              label={t('regMobileLabel')}
              required
              hint={t('regMobileHint')}
            />
            <input
              id="mobile"
              name="mobile"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={formData.mobile}
              onChange={handleInputChange}
              placeholder={t('regMobilePlaceholder')}
              autoComplete="tel-national"
              className={`${inputBaseClass} ${
                errors.mobile ? errorInputClass : ''
              }`}
            />
            {errors.mobile && (
              <p className="mt-1 text-xs text-red-600">{t(errors.mobile)}</p>
            )}
          </div>

          <div>
            <FieldLabel htmlFor="bloodGroup" label={t('regBloodLabel')} />
            <select
              id="bloodGroup"
              name="bloodGroup"
              value={formData.bloodGroup}
              onChange={handleInputChange}
              className={inputBaseClass}
            >
              <option value="">{t('regSelectBlood')}</option>
              {BLOOD_GROUP_OPTIONS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 9. Occupation & 10. Educational Qualification */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <FieldLabel htmlFor="occupation" label={t('regOccupationLabel')} />
            <input
              id="occupation"
              name="occupation"
              type="text"
              value={formData.occupation}
              onChange={handleInputChange}
              placeholder={t('regOccupationPlaceholder')}
              className={inputBaseClass}
            />
          </div>

          <div>
            <FieldLabel htmlFor="education" label={t('regEducationLabel')} />
            <input
              id="education"
              name="education"
              type="text"
              value={formData.education}
              onChange={handleInputChange}
              placeholder={t('regEducationPlaceholder')}
              className={inputBaseClass}
            />
          </div>
        </div>

        {/* Disabled Identity Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label
              htmlFor="voterId"
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 mb-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              {t('voterIdLabel')}
            </label>
            <input
              id="voterId"
              type="text"
              disabled
              placeholder={t('currentlyDisabled')}
              className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-400 placeholder:text-slate-400 cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="aadhaarNo"
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 mb-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              {t('aadhaarLabel')}
            </label>
            <input
              id="aadhaarNo"
              type="text"
              disabled
              placeholder={t('currentlyDisabled')}
              className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-400 placeholder:text-slate-400 cursor-not-allowed"
            />
          </div>
        </div>

        {/* Declaration Checkbox */}
        <div
          data-has-error={Boolean(errors.declarationAccepted)}
          className={`rounded-xl border p-4 ${
            errors.declarationAccepted
              ? 'border-red-300 bg-red-50/70'
              : 'border-amber-200 bg-amber-50/60'
          }`}
        >
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              name="declarationAccepted"
              checked={formData.declarationAccepted}
              onChange={handleInputChange}
              className="mt-1 h-4 w-4 rounded border-slate-400 text-indigo-600 focus:ring-indigo-600 shrink-0 cursor-pointer"
            />
            <span className="text-sm text-slate-800 leading-relaxed">
              <span className="font-semibold">{t('declarationPrefix')}</span>
              {t('declarationText')}
              <span className="text-red-600 ml-1" aria-hidden="true">
                *
              </span>
            </span>
          </label>
          {errors.declarationAccepted && (
            <p className="mt-2 text-xs font-medium text-red-600 ml-7">
              {t(errors.declarationAccepted)}
            </p>
          )}
        </div>

        {/* Duplicate Mobile Alert */}
        {duplicateError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-amber-950"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold text-red-800">{t('duplicateTitle')}</p>
                <p className="mt-0.5 text-amber-900">
                  {duplicateError.message}
                </p>
              </div>
            </div>

            {onTrackApplication && (
              <div className="pl-8">
                <button
                  type="button"
                  onClick={() => onTrackApplication(duplicateError.mobile)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-xs transition cursor-pointer"
                >
                  {t('duplicateTrackBtn')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* API / Network Error Alert */}
        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 p-4 flex items-start gap-3 text-red-800"
          >
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">{t('submitFailed')}</p>
              <p className="mt-0.5 text-red-700">{submitError}</p>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-indigo-400 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2.5 transition cursor-pointer disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {t('submittingApp')}
              </>
            ) : (
              t('submitApp')
            )}
          </button>
        </div>
      </div>

      <PhotoCropModal
        isOpen={Boolean(cropImageSrc)}
        imageSrc={cropImageSrc}
        title="Crop Passport Photo"
        onCancel={() => setCropImageSrc(null)}
        onConfirm={({ base64 }) => {
          setFormData((prev) => ({ ...prev, photoBase64: base64 }));
          clearFieldError('photoBase64');
          setCropImageSrc(null);
        }}
      />
    </form>
  );
}
