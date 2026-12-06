import { normalizeDobForInput } from '../../utils/api.js';

export function getMemberRowIndex(member) {
  return member?.rowIndex ?? member?.Row_Index ?? member?.row ?? member?.Sl_No;
}

export function isMemberApproved(member) {
  return String(member?.Status ?? '').trim().toLowerCase() === 'approved';
}

/**
 * Categorizes a member as 'New Member' (Member_Type includes 'new' or Sl_No > 283)
 * vs 'Renewal' (existing members 1-283).
 */
export function getMemberCategory(member) {
  if (!member) return 'Renewal';
  const memberType = String(member.Member_Type || '').toLowerCase();
  const slNo = Number(member.Sl_No);
  if (memberType.includes('new') || slNo > 283) {
    return 'New Member';
  }
  return 'Renewal';
}

export function getDefaultPaymentType(member) {
  return getMemberCategory(member) === 'New Member'
    ? 'New Membership Fees'
    : 'Membership Renewal Fees';
}

export function getPaymentStatusCategory(member) {
  const raw = String(member?.Payment_Status ?? '').trim().toLowerCase();
  if (raw === 'paid' || raw === 'fully paid') return 'paid';
  if (raw === 'partial') return 'partial';
  return 'unpaid';
}

export function isMemberPaid(member) {
  return getPaymentStatusCategory(member) === 'paid';
}

export function isMemberMissingPhoto(member) {
  return !String(member?.Photo_URL ?? '').trim();
}

export function isFormComplete(member, { ignorePhoto = false } = {}) {
  if (!member) return false;
  const hasText = (val) => Boolean(String(val ?? '').trim());
  const hasName = hasText(member.Full_Name) || hasText(member.Name);
  const hasGuardian =
    hasText(member.Guardian_Name) || hasText(member.Father_Name);
  const hasMobile = hasText(member.Mobile);
  const hasAddress = hasText(member.Address);
  const hasPhoto = ignorePhoto || hasText(member.Photo_URL);

  return hasName && hasGuardian && hasMobile && hasAddress && hasPhoto;
}

export function isFormPrinted(member) {
  return String(member?.Form_Printed || '')
    .trim()
    .toLowerCase()
    .startsWith('printed');
}

/**
 * Sorts members strictly by numeric Sl_No ascending (1, 2, 3... 283, 284...),
 * placing unapproved/pending members without a numeric Sl_No at the bottom.
 */
export function sortMembersBySlNo(members) {
  return [...members].sort((a, b) => {
    const aNum = parseInt(a?.Sl_No, 10);
    const bNum = parseInt(b?.Sl_No, 10);
    const aValid = !Number.isNaN(aNum) && aNum > 0;
    const bValid = !Number.isNaN(bNum) && bNum > 0;

    if (aValid && bValid) return aNum - bNum;
    if (aValid && !bValid) return -1;
    if (!aValid && bValid) return 1;

    const aRow = Number(getMemberRowIndex(a)) || 0;
    const bRow = Number(getMemberRowIndex(b)) || 0;
    return aRow - bRow;
  });
}

export function getPaymentId(p) {
  return p?.Payment_ID ?? p?.paymentId ?? p?.id ?? p?.ID ?? '';
}

export function getPaymentAmount(p) {
  const val = Number(p?.Amount ?? p?.amount ?? p?.Amount_Paid ?? 0);
  return Number.isFinite(val) ? val : 0;
}

export function getPaymentMode(p) {
  const raw = String(p?.Mode ?? p?.mode ?? p?.Payment_Mode ?? 'Cash').trim();
  return raw.toLowerCase() === 'upi' ? 'UPI' : 'Cash';
}

export function getPaymentType(p) {
  const raw = String(
    p?.Payment_Type ?? p?.paymentType ?? p?.Type ?? 'Renewal'
  ).trim();
  return raw || 'Renewal';
}

export function getPaymentDate(p) {
  const raw =
    p?.Date ?? p?.date ?? p?.Payment_Date ?? p?.Created_At ?? p?.Timestamp ?? '';
  return normalizeDateKey(raw);
}

export function getHandoverId(h) {
  return h?.Handover_ID ?? h?.handoverId ?? h?.id ?? h?.ID ?? '';
}

export function getHandoverAmount(h) {
  const val = Number(h?.Amount ?? h?.amount ?? 0);
  return Number.isFinite(val) ? val : 0;
}

export function getHandoverDate(h) {
  return normalizeDateKey(h?.Date ?? h?.date ?? h?.Created_At ?? '');
}

export function normalizeDateKey(dateValue) {
  if (!dateValue) return '';
  const str = String(dateValue).trim();
  if (!str) return '';

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const d = new Date(str);
    if (!Number.isNaN(d.getTime())) {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
    return str.slice(0, 10);
  }

  const dmy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  return str;
}

export function formatShortDate(dateValue) {
  const key = normalizeDateKey(dateValue);
  if (!key) return '—';
  const match = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return key;
}

export function getTodayIsoDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatInr(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Matches all installment records belonging to a specific member.
 */
export function getMemberInstallments(member, allPayments = []) {
  if (!member || !Array.isArray(allPayments) || allPayments.length === 0) {
    return [];
  }

  const mJpsId = String(member.JPS_ID ?? '').trim().toUpperCase();
  const mRowIndex = String(getMemberRowIndex(member) ?? '').trim();
  const mSlNo = String(member.Sl_No ?? '').trim();

  return allPayments.filter((p) => {
    const pJpsId = String(p.JPS_ID ?? p.jpsId ?? '').trim().toUpperCase();
    if (mJpsId && pJpsId) {
      return mJpsId === pJpsId;
    }

    const pRow = String(p.Row_Index ?? p.rowIndex ?? '').trim();
    if (mRowIndex && pRow) {
      return mRowIndex === pRow;
    }

    const pSl = String(p.Sl_No ?? p.slNo ?? '').trim();
    if (mSlNo && pSl) {
      return mSlNo === pSl;
    }

    return false;
  });
}

/**
 * Returns the live running total paid (₹) for a member.
 */
export function getMemberTotalPaid(member, allPayments = []) {
  const installments = getMemberInstallments(member, allPayments);
  if (installments.length > 0) {
    return installments.reduce((sum, p) => sum + getPaymentAmount(p), 0);
  }
  const sheetAmt = Number(member?.Amount_Paid ?? 0);
  return Number.isFinite(sheetAmt) ? sheetAmt : 0;
}

export function mapMemberToAdminForm(member) {
  if (!member) {
    return {
      fullName: '',
      guardianName: '',
      address: '',
      po: 'Jateswar',
      district: 'Alipurduar',
      dob: '',
      age: '',
      sex: '',
      mobile: '',
      occupation: '',
      bloodGroup: '',
      education: '',
      voterId: '',
      aadhaarNo: '',
      memberType: 'New',
      status: 'Pending',
      paymentStatus: 'Unpaid',
      amountPaid: '',
      receiptNo: '',
    };
  }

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
    voterId: String(
      member.Voter_ID ?? member.Voter_Id ?? member.voterId ?? ''
    ),
    aadhaarNo: String(
      member.Aadhaar_No ?? member.Aadhaar ?? member.aadhaarNo ?? ''
    ),
    memberType: String(member.Member_Type ?? '').trim() || 'New',
    status: String(member.Status ?? '').trim() || 'Pending',
    paymentStatus: String(member.Payment_Status ?? '').trim() || 'Unpaid',
    amountPaid:
      member.Amount_Paid !== undefined && member.Amount_Paid !== null
        ? String(member.Amount_Paid).trim()
        : '',
    receiptNo: String(member.Receipt_No ?? ''),
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(headers, rows, filenamePrefix) {
  const csvContent =
    '\uFEFF' +
    [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const dateStamp = getTodayIsoDate();
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function exportMembersToCsv(
  members,
  allPayments = [],
  filenamePrefix = 'JPS_Members_Payment_Status'
) {
  const headers = [
    'Sl_No',
    'JPS_ID',
    'Member_Type',
    'Member_Category',
    'Status',
    'Full_Name',
    'Guardian_Name',
    'Address',
    'PO',
    'District',
    'DOB',
    'Age',
    'Sex',
    'Mobile',
    'Occupation',
    'Blood_Group',
    'Education',
    'Voter_ID',
    'Aadhaar_No',
    'Payment_Status',
    'Total_Paid_INR',
    'Receipt_No',
    'Photo_URL',
    'Submitted_At',
  ];

  const rows = members.map((m) => [
    m.Sl_No ?? '',
    m.JPS_ID ?? '',
    m.Member_Type ?? '',
    getMemberCategory(m),
    m.Status ?? '',
    m.Full_Name ?? '',
    m.Guardian_Name ?? '',
    m.Address ?? '',
    m.PO ?? '',
    m.District ?? '',
    m.DOB ?? '',
    m.Age ?? '',
    m.Sex ?? '',
    m.Mobile ?? '',
    m.Occupation ?? '',
    m.Blood_Group ?? '',
    m.Education ?? '',
    m.Voter_ID ?? m.Voter_Id ?? m.voterId ?? '',
    m.Aadhaar_No ?? m.Aadhaar ?? m.aadhaarNo ?? '',
    m.Payment_Status ?? '',
    getMemberTotalPaid(m, allPayments),
    m.Receipt_No ?? '',
    m.Photo_URL ?? '',
    m.Submitted_At ?? '',
  ]);

  downloadCsvFile(headers, rows, filenamePrefix);
}

export function exportInstallmentsCsv(
  payments,
  filenamePrefix = 'JPS_Installments_Ledger'
) {
  const headers = [
    'Payment_ID',
    'Date',
    'JPS_ID',
    'Sl_No',
    'Full_Name',
    'Mobile',
    'Receipt_No',
    'Type',
    'Mode',
    'Amount_INR',
    'Remarks',
  ];

  const rows = payments.map((p) => [
    getPaymentId(p),
    getPaymentDate(p),
    p.JPS_ID ?? p.jpsId ?? '',
    p.Sl_No ?? p.slNo ?? '',
    p.Full_Name ?? p.fullName ?? '',
    p.Mobile ?? p.mobile ?? '',
    p.Receipt_No ?? p.receiptNo ?? '',
    getPaymentType(p),
    getPaymentMode(p),
    getPaymentAmount(p),
    p.Remarks ?? p.remarks ?? '',
  ]);

  downloadCsvFile(headers, rows, filenamePrefix);
}

export function exportHandoversCsv(
  handovers,
  filenamePrefix = 'JPS_Cashier_Handover'
) {
  const headers = [
    'Handover_ID',
    'Date',
    'Cashier_Name',
    'Mode',
    'Amount_INR',
    'Remarks',
  ];

  const rows = handovers.map((h) => [
    getHandoverId(h),
    getHandoverDate(h),
    h.Cashier_Name ?? h.cashierName ?? 'Club Cashier',
    h.Mode ?? h.mode ?? 'Cash',
    getHandoverAmount(h),
    h.Remarks ?? h.remarks ?? '',
  ]);

  downloadCsvFile(headers, rows, filenamePrefix);
}
