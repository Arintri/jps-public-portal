/**
 * Validates all mandatory registration form fields.
 * Returns translation keys for error messages so UI labels switch dynamically.
 *
 * @param {object} formData
 * @returns {Record<string, string>} Object mapping field names to translation keys
 */
export function validateRegistrationForm(formData) {
  const errors = {};

  if (!formData.photoBase64) {
    errors.photoBase64 = 'errPhotoRequired';
  }

  if (!formData.fullName.trim()) {
    errors.fullName = 'errFullNameRequired';
  }

  if (!formData.guardianName.trim()) {
    errors.guardianName = 'errGuardianRequired';
  }

  if (!formData.address.trim()) {
    errors.address = 'errAddressRequired';
  }

  if (!formData.po.trim()) {
    errors.po = 'errPoRequired';
  }

  if (!formData.district.trim()) {
    errors.district = 'errDistrictRequired';
  }

  const hasDob = Boolean(formData.dob && formData.dob.trim());
  const hasAge = Boolean(formData.age && String(formData.age).trim());

  if (!hasDob && !hasAge) {
    errors.dobOrAge = 'errDobOrAgeRequired';
  } else if (hasAge) {
    const numericAge = Number(formData.age);
    if (!Number.isInteger(numericAge) || numericAge < 1 || numericAge > 120) {
      errors.age = 'errAgeInvalid';
    }
  }

  if (!formData.sex) {
    errors.sex = 'errSexRequired';
  }

  const cleanMobile = formData.mobile.trim();
  if (!cleanMobile) {
    errors.mobile = 'errMobileRequired';
  } else if (!/^\d{10}$/.test(cleanMobile)) {
    errors.mobile = 'errMobileInvalid';
  }

  if (!formData.declarationAccepted) {
    errors.declarationAccepted = 'errDeclarationRequired';
  }

  return errors;
}
