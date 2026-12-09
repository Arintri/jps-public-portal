import { API_URL } from '../constants/formConfig.js';

/**
 * Sends a CORS-safe POST request to the Google Apps Script Web App.
 *
 * @param {object} payload
 * @returns {Promise<any>}
 */
export async function postToApi(payload) {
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

  if (!result || result.success !== true) {
    throw new Error(
      result?.error ||
        result?.message ||
        'Request could not be completed. Please try again.'
    );
  }

  return result;
}

export async function searchMember(jpsId) {
  const result = await postToApi({
    action: 'searchMember',
    jpsId: String(jpsId ?? '').trim(),
  });
  return result.member;
}

export async function updateExistingMember(payload) {
  const result = await postToApi({
    action: 'updateExistingMember',
    ...payload,
  });
  return result.member;
}

export async function memberLogin(jpsId, mobile) {
  const result = await postToApi({
    action: 'memberLogin',
    jpsId: String(jpsId ?? '').trim(),
    mobile: String(mobile ?? '').trim(),
  });
  return result.member;
}

export async function getPhotoBase64(photoUrl) {
  const result = await postToApi({
    action: 'getPhotoBase64',
    photoUrl,
  });
  return result.base64;
}

export async function trackApplication(mobile) {
  const result = await postToApi({
    action: 'trackApplication',
    mobile: String(mobile ?? '').trim(),
  });
  return result.member;
}

export async function adminGetMembers(pin) {
  const result = await postToApi({
    action: 'adminGetMembers',
    pin: String(pin ?? '').trim(),
  });
  return Array.isArray(result.members) ? result.members : [];
}

export async function adminAddMember(pin, payload) {
  return postToApi({
    action: 'adminAddMember',
    pin: String(pin ?? '').trim(),
    ...payload,
  });
}

export async function adminUpdateMember(pin, payload) {
  return postToApi({
    action: 'adminUpdateMember',
    pin: String(pin ?? '').trim(),
    ...payload,
  });
}

export async function adminApproveAndPay(
  pin,
  { rowIndex, amountPaid, receiptNo }
) {
  return postToApi({
    action: 'adminApproveAndPay',
    pin: String(pin ?? '').trim(),
    rowIndex,
    amountPaid,
    receiptNo,
  });
}

export async function adminApproveOnly({ pin, rowIndex }) {
  return postToApi({
    action: 'adminApproveOnly',
    pin: String(pin ?? '').trim(),
    rowIndex,
  });
}

export async function adminMarkFormsPrinted({
  pin,
  rowIndexes,
  reset = false,
}) {
  return postToApi({
    action: 'adminMarkFormsPrinted',
    pin: String(pin ?? '').trim(),
    rowIndexes,
    reset,
  });
}

export async function adminDeleteMember(pin, rowIndex) {
  return postToApi({
    action: 'adminDeleteMember',
    pin: String(pin ?? '').trim(),
    rowIndex,
  });
}

export async function adminGetAccountsData(pin) {
  const result = await postToApi({
    action: 'adminGetAccountsData',
    pin: String(pin ?? '').trim(),
  });
  return {
    ...result,
    payments: Array.isArray(result.payments)
      ? result.payments
      : Array.isArray(result.installments)
      ? result.installments
      : [],
    handovers: Array.isArray(result.handovers)
      ? result.handovers
      : Array.isArray(result.cashierHandovers)
      ? result.cashierHandovers
      : [],
  };
}

export async function adminRecordPayment(pin, payload) {
  return postToApi({
    action: 'adminRecordPayment',
    pin: String(pin ?? '').trim(),
    ...payload,
  });
}

export async function adminUpdatePaymentStatus(pin, { rowIndex, paymentStatus }) {
  return postToApi({
    action: 'adminUpdatePaymentStatus',
    pin: String(pin ?? '').trim(),
    rowIndex,
    paymentStatus,
  });
}

export async function adminDeletePayment(pin, paymentId) {
  return postToApi({
    action: 'adminDeletePayment',
    pin: String(pin ?? '').trim(),
    paymentId,
  });
}

export async function adminAddHandover(pin, payload) {
  return postToApi({
    action: 'adminAddHandover',
    pin: String(pin ?? '').trim(),
    ...payload,
  });
}

export async function adminDeleteHandover(pin, handoverId) {
  return postToApi({
    action: 'adminDeleteHandover',
    pin: String(pin ?? '').trim(),
    handoverId,
  });
}

// --- Live Concert E-Token Booking & Counter Pickup APIs ---

export async function concertGetPublicConfig() {
  return postToApi({
    action: 'concertGetPublicConfig',
  });
}

export async function concertCreateBooking({
  buyerName,
  mobile,
  email,
  category,
  qty,
  utr,
  screenshotBase64,
}) {
  return postToApi({
    action: 'concertCreateBooking',
    buyerName: String(buyerName ?? '').trim(),
    mobile: String(mobile ?? '').trim(),
    email: String(email ?? '').trim(),
    category,
    qty: Number(qty) || 1,
    utr: String(utr ?? '').trim(),
    screenshotBase64: String(screenshotBase64 ?? '').trim(),
  });
}

export async function concertLookupTickets({ mobile }) {
  return postToApi({
    action: 'concertLookupTickets',
    mobile: String(mobile ?? '').trim(),
  });
}

export async function adminConcertGetData({ pin }) {
  return postToApi({
    action: 'adminConcertGetData',
    pin: String(pin ?? '').trim(),
  });
}

export async function adminConcertSaveConfig({ pin, config }) {
  return postToApi({
    action: 'adminConcertSaveConfig',
    pin: String(pin ?? '').trim(),
    config,
  });
}

export async function adminConcertUpdateBooking({
  pin,
  rowIndex,
  status,
  remarks,
}) {
  const numericRowIndex = Number(rowIndex);
  if (!Number.isFinite(numericRowIndex) || numericRowIndex <= 0) {
    throw new Error('Invalid booking rowIndex for concert update.');
  }
  const rawStatus = String(status ?? '').trim();
  const normalizedStatus = rawStatus
    ? rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1).toLowerCase()
    : 'Approved';

  return postToApi({
    action: 'adminConcertUpdateBooking',
    pin: String(pin ?? '').trim(),
    rowIndex: numericRowIndex,
    status: normalizedStatus,
    remarks: remarks !== undefined && remarks !== null ? String(remarks) : '',
  });
}

export async function adminConcertVerifyQr({ pin, ticketNo }) {
  return postToApi({
    action: 'adminConcertVerifyQr',
    pin: String(pin ?? '').trim(),
    ticketNo: String(ticketNo ?? '').trim(),
  });
}

/**
 * Normalizes a DOB string from Google Sheets (ISO timestamp, DD/MM/YYYY, or YYYY-MM-DD)
 * into YYYY-MM-DD for HTML date inputs.
 */
export function normalizeDobForInput(dobValue) {
  if (!dobValue) return '';
  const str = String(dobValue).trim();
  if (!str) return '';

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // ISO timestamp e.g. 1999-05-14T18:30:00.000Z
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      const yyyy = parsed.getFullYear();
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const dd = String(parsed.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
    return str.slice(0, 10);
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const dd = dmyMatch[1].padStart(2, '0');
    const mm = dmyMatch[2].padStart(2, '0');
    const yyyy = dmyMatch[3];
    return `${yyyy}-${mm}-${dd}`;
  }

  return '';
}

/**
 * Maps a backend member record to camelCase form state.
 */
export function mapMemberToFormData(member) {
  if (!member) return null;
  return {
    fullName: String(member.Full_Name ?? '').toUpperCase(),
    guardianName: String(member.Guardian_Name ?? ''),
    address: String(member.Address ?? ''),
    po: String(member.PO ?? '').trim() || 'Jateswar',
    district: String(member.District ?? '').trim() || 'Alipurduar',
    dob: normalizeDobForInput(member.DOB),
    age:
      member.Age !== undefined && member.Age !== null
        ? String(member.Age).trim()
        : '',
    sex: String(member.Sex ?? ''),
    mobile:
      member.Mobile !== undefined && member.Mobile !== null
        ? String(member.Mobile).replace(/\D/g, '').slice(0, 10)
        : '',
    occupation: String(member.Occupation ?? ''),
    bloodGroup: String(member.Blood_Group ?? ''),
    education: String(member.Education ?? ''),
  };
}

/**
 * Maps a backend member record + resolved photoBase64 for OfficialPaperForm.
 */
export function mapMemberToPaperFormData(member, photoBase64 = '') {
  const form = mapMemberToFormData(member);
  return {
    ...form,
    photoBase64,
  };
}

/**
 * Evaluates whether a member's profile satisfies all required fields for
 * downloading the Official Membership Form.
 */
export function getProfileCompletion(member) {
  const hasText = (val) => Boolean(String(val ?? '').trim());
  const cleanMobile = String(member?.Mobile ?? '').replace(/\D/g, '');

  const items = [
    { key: 'fullName', label: 'Full Name', done: hasText(member?.Full_Name) },
    {
      key: 'guardianName',
      label: "Father's / Mother's Name",
      done: hasText(member?.Guardian_Name),
    },
    { key: 'address', label: 'Address', done: hasText(member?.Address) },
    {
      key: 'dobOrAge',
      label: 'DOB or Age',
      done: hasText(member?.DOB) || hasText(member?.Age),
    },
    { key: 'sex', label: 'Sex', done: hasText(member?.Sex) },
    {
      key: 'mobile',
      label: 'Mobile (10 digits)',
      done: /^\d{10}$/.test(cleanMobile),
    },
    { key: 'photo', label: 'Photograph', done: hasText(member?.Photo_URL) },
  ];

  const completedCount = items.filter((item) => item.done).length;
  const totalCount = items.length;
  const percentage = Math.round((completedCount / totalCount) * 100);
  const missingFields = items
    .filter((item) => !item.done)
    .map((item) => item.label);

  return {
    items,
    completedCount,
    totalCount,
    percentage,
    missingFields,
    isComplete: missingFields.length === 0,
  };
}
