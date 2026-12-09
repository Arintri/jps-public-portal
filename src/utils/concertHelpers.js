export const CONCERT_EVENT = {
  presenter: 'Jateswar Pragati Sangha Presents',
  title: 'Live Concert — Ankita Bhattacharya & Trap Band',
  dateLabel: '05/01/2027',
  shortDateLabel: '05 Jan 2027',
  timeLabel: '8 P.M Onwards',
  venue: 'Jateswar',
};

export const CONCERT_ARTWORK = {
  general: ['/tickets/general-500.png.png', '/tickets/general-500.png'],
  vip: ['/tickets/vip-1000.png.png', '/tickets/vip-1000.png'],
};

export const DEFAULT_CONCERT_CONFIG = {
  bookingOpen: true,
  generalPrice: 500,
  vipPrice: 1000,
  generalQuota: 100,
  vipQuota: 50,
  generalRemaining: 100,
  vipRemaining: 50,
  upiId: '',
  upiPayeeName: 'Jateswar Pragati Sangha',
  upiHolderNote: '',
  offerEnabled: false,
  offerMinQty: 2,
  offerDiscountType: 'flat', // 'flat' | 'per_ticket'
  offerDiscountValue: 100,
  offerLabel: 'Combo Offer: Book 2+ tickets & get ₹100 OFF!',
};

function pickFirst(obj, keys, fallback) {
  if (!obj || typeof obj !== 'object') return fallback;
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
      return obj[key];
    }
  }
  return fallback;
}

function toBool(val, fallback = false) {
  if (typeof val === 'boolean') return val;
  if (val === undefined || val === null || val === '') return fallback;
  const s = String(val).trim().toLowerCase();
  if (['true', '1', 'yes', 'on', 'open'].includes(s)) return true;
  if (['false', '0', 'no', 'off', 'closed', 'paused'].includes(s)) return false;
  return fallback;
}

export function normalizeConcertConfig(rawResponse) {
  const cfg = rawResponse?.config || rawResponse || {};
  const rem = rawResponse?.remaining || cfg?.remaining || {};

  const generalQuota = Math.max(
    0,
    Number(pickFirst(cfg, ['generalQuota', 'General_Quota', 'generalLimit'], 100)) || 0
  );
  const vipQuota = Math.max(
    0,
    Number(pickFirst(cfg, ['vipQuota', 'Vip_Quota', 'VIP_Quota', 'vipLimit'], 50)) || 0
  );

  const generalRemainingRaw = pickFirst(
    rem,
    ['general', 'General', 'generalRemaining'],
    pickFirst(cfg, ['generalRemaining', 'General_Remaining', 'generalLeft'], generalQuota)
  );
  const vipRemainingRaw = pickFirst(
    rem,
    ['vip', 'VIP', 'Vip', 'vipRemaining'],
    pickFirst(cfg, ['vipRemaining', 'Vip_Remaining', 'VIP_Remaining', 'vipLeft'], vipQuota)
  );

  return {
    bookingOpen: toBool(
      pickFirst(cfg, ['bookingOpen', 'Booking_Open', 'isOpen'], true),
      true
    ),
    generalPrice: Math.max(
      1,
      Number(pickFirst(cfg, ['generalPrice', 'General_Price'], 500)) || 500
    ),
    vipPrice: Math.max(
      1,
      Number(pickFirst(cfg, ['vipPrice', 'Vip_Price', 'VIP_Price'], 1000)) || 1000
    ),
    generalQuota,
    vipQuota,
    generalRemaining: Math.max(0, Number(generalRemainingRaw) || 0),
    vipRemaining: Math.max(0, Number(vipRemainingRaw) || 0),
    upiId: String(
      pickFirst(cfg, ['upiId', 'UPI_ID', 'upi_id'], '')
    ).trim(),
    upiPayeeName:
      String(
        pickFirst(
          cfg,
          ['upiPayeeName', 'UPI_Payee_Name', 'payeeName'],
          'Jateswar Pragati Sangha'
        )
      ).trim() || 'Jateswar Pragati Sangha',
    upiHolderNote: String(
      pickFirst(
        cfg,
        ['upiHolderNote', 'UPI_Holder_Note', 'collectorNote'],
        ''
      )
    ).trim(),
    offerEnabled: toBool(
      pickFirst(cfg, ['offerEnabled', 'Offer_Enabled'], false),
      false
    ),
    offerMinQty: Math.max(
      2,
      Number(pickFirst(cfg, ['offerMinQty', 'Offer_Min_Qty'], 2)) || 2
    ),
    offerDiscountType:
      String(
        pickFirst(cfg, ['offerDiscountType', 'Offer_Discount_Type'], 'flat')
      )
        .trim()
        .toLowerCase() === 'per_ticket'
        ? 'per_ticket'
        : 'flat',
    offerDiscountValue: Math.max(
      0,
      Number(
        pickFirst(cfg, ['offerDiscountValue', 'Offer_Discount_Value'], 100)
      ) || 0
    ),
    offerLabel: String(
      pickFirst(
        cfg,
        ['offerLabel', 'Offer_Label'],
        'Combo Offer: Book 2+ tickets & get ₹100 OFF!'
      )
    ).trim(),
  };
}

export function parseTokenList(raw) {
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t ?? '').trim()).filter(Boolean);
  }
  const str = String(raw ?? '').trim();
  if (!str) return [];
  return str
    .split(/[,;\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Parses Checked_In_Tickets entries formatted as either:
 *   "ON-500-001@09-12 23:45" or plain "ON-500-001"
 * Returns normalized uppercase token codes + per-token pickup timestamps.
 */
export function parseCheckedInEntries(raw) {
  const items = parseTokenList(raw);
  const tokenCodes = [];
  const seen = new Set();
  const timestampMap = {};

  for (const item of items) {
    const atIdx = item.indexOf('@');
    const codeRaw = atIdx >= 0 ? item.slice(0, atIdx) : item;
    const tsRaw = atIdx >= 0 ? item.slice(atIdx + 1).trim() : '';
    const cleanCode = codeRaw.trim();
    if (!cleanCode) continue;

    const upperKey = cleanCode.toUpperCase();
    if (!seen.has(upperKey)) {
      seen.add(upperKey);
      tokenCodes.push(cleanCode);
    }
    if (tsRaw && !timestampMap[upperKey]) {
      timestampMap[upperKey] = tsRaw;
    }
  }

  return { tokenCodes, timestampMap };
}

export function normalizeConcertBooking(raw, fallbackIdx = 0) {
  if (!raw || typeof raw !== 'object') return null;

  const parsedRow = Number(
    pickFirst(raw, ['rowIndex', 'Row_Index', 'row'], fallbackIdx + 2)
  );
  const rowIndex =
    Number.isFinite(parsedRow) && parsedRow > 0 ? parsedRow : fallbackIdx + 2;
  const bookingId = String(
    pickFirst(raw, ['bookingId', 'Booking_ID', 'id', 'ID'], '')
  ).trim();
  const buyerName = String(
    pickFirst(raw, ['buyerName', 'Buyer_Name', 'Full_Name', 'name'], '')
  ).trim();
  const mobile = String(
    pickFirst(raw, ['mobile', 'Mobile', 'phone'], '')
  )
    .replace(/\D/g, '')
    .slice(-10);
  const email = String(
    pickFirst(
      raw,
      ['email', 'Email', 'Email_ID', 'emailId', 'buyerEmail', 'Buyer_Email'],
      ''
    )
  ).trim();

  const rawCat = String(
    pickFirst(raw, ['category', 'Category', 'ticketCategory'], 'General')
  ).trim();
  const isVip = rawCat.toLowerCase().includes('vip');
  const category = isVip ? 'VIP' : 'General';

  const qty = Math.max(
    1,
    Number(pickFirst(raw, ['qty', 'Qty', 'quantity', 'Quantity'], 1)) || 1
  );
  const amount = Math.max(
    0,
    Number(
      pickFirst(
        raw,
        ['amount', 'Amount', 'finalAmount', 'Final_Amount', 'Total_Amount'],
        0
      )
    ) || 0
  );
  const discount = Math.max(
    0,
    Number(pickFirst(raw, ['discount', 'Discount'], 0)) || 0
  );
  const utr = String(
    pickFirst(raw, ['utr', 'UTR', 'UTR_No', 'Transaction_Ref'], '')
  ).trim();
  const status =
    String(pickFirst(raw, ['status', 'Status'], 'Pending')).trim() || 'Pending';
  const remarks = String(
    pickFirst(raw, ['remarks', 'Remarks', 'physicalTicketNo'], '')
  ).trim();

  const tokens = parseTokenList(
    pickFirst(
      raw,
      [
        'Ticket_Numbers',
        'ticketNumbers',
        'ticket_numbers',
        'tokens',
        'tokenNos',
        'Token_Nos',
        'ticketNos',
        'Ticket_Nos',
        'tickets',
      ],
      ''
    )
  );

  const { tokenCodes: parsedCheckedTokens, timestampMap: checkedTimestamps } =
    parseCheckedInEntries(
      pickFirst(
        raw,
        [
          'Checked_In_Tickets',
          'checkedInTickets',
          'checked_in_tickets',
          'collectedTokens',
          'Collected_Tokens',
        ],
        ''
      )
    );
  const collectedRaw = pickFirst(
    raw,
    ['collected', 'Collected', 'pickupStatus', 'Pickup_Status'],
    false
  );
  const collectedAt =
    String(
      pickFirst(raw, ['collectedAt', 'Collected_At', 'Pickup_Time'], '')
    ).trim() ||
    Object.values(checkedTimestamps)[0] ||
    '';

  const checkedUpperSet = new Set(
    parsedCheckedTokens.map((t) => t.toUpperCase())
  );

  // Align collectedTokens & pendingTokens accurately against booking tokens
  const pendingTokens = tokens.filter(
    (t) => !checkedUpperSet.has(t.toUpperCase())
  );
  const collectedTokens =
    tokens.length > 0
      ? tokens.filter((t) => checkedUpperSet.has(t.toUpperCase()))
      : parsedCheckedTokens;

  const isFullyCollected =
    toBool(collectedRaw, false) ||
    String(collectedRaw).toLowerCase().includes('collected') ||
    status.toLowerCase().includes('collected') ||
    (tokens.length > 0 && pendingTokens.length === 0) ||
    Boolean(collectedAt && tokens.length <= 1 && parsedCheckedTokens.length > 0);

  const createdAt = String(
    pickFirst(raw, ['createdAt', 'Created_At', 'Timestamp', 'Submitted_At'], '')
  ).trim();

  const screenshotUrl = String(
    pickFirst(
      raw,
      ['Screenshot_URL', 'screenshotUrl', 'screenshot_url', 'paymentProofUrl'],
      ''
    )
  ).trim();

  return {
    rowIndex,
    bookingId: bookingId || `ROW-${rowIndex}`,
    buyerName: buyerName || 'Guest Buyer',
    mobile,
    email,
    category,
    isVip,
    qty,
    amount,
    discount,
    utr,
    status,
    remarks,
    tokens,
    collectedTokens,
    pendingTokens,
    checkedTimestamps,
    isFullyCollected,
    isCollected: isFullyCollected,
    collectedAt,
    createdAt,
    screenshotUrl,
  };
}

const DUMMY_UTR_SEQUENCES = new Set([
  '123456789012',
  '012345678901',
  '987654321098',
  '210987654321',
]);

export function validateStrictUtr(rawUtr) {
  const clean = String(rawUtr ?? '').trim();
  if (!/^\d{12}$/.test(clean)) {
    return {
      valid: false,
      error:
        'Enter the exact 12-digit numeric UTR from your UPI payment receipt.',
    };
  }
  if (/^(\d)\1{11}$/.test(clean) || DUMMY_UTR_SEQUENCES.has(clean)) {
    return {
      valid: false,
      error:
        'Please enter your real 12-digit UPI UTR number (dummy sequences are not accepted).',
    };
  }
  return { valid: true, error: '' };
}

export function maskUpiId(rawUpiId) {
  const clean = String(rawUpiId ?? '').trim();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0) return clean ? '****' : '';
  const user = clean.slice(0, atIdx);
  const handle = clean.slice(atIdx);
  const visiblePrefix = user.slice(0, Math.min(2, user.length));
  return `${visiblePrefix}***${handle}`;
}

export function extractDriveFileId(rawUrl) {
  const url = String(rawUrl ?? '').trim();
  if (!url) return '';
  const pathMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (pathMatch) return pathMatch[1];
  const queryMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (queryMatch) return queryMatch[1];
  return '';
}

export function calculateConcertPrice({ category, qty, config }) {
  const isVip = String(category || '').toLowerCase().includes('vip');
  const unitPrice = isVip
    ? Number(config?.vipPrice) || 1000
    : Number(config?.generalPrice) || 500;
  const safeQty = Math.max(1, Number(qty) || 1);
  const subtotal = unitPrice * safeQty;

  const offerEnabled = Boolean(config?.offerEnabled);
  const minQty = Math.max(2, Number(config?.offerMinQty) || 2);
  const discountVal = Math.max(0, Number(config?.offerDiscountValue) || 0);
  const discountType = String(config?.offerDiscountType || 'flat')
    .trim()
    .toLowerCase();

  let discount = 0;
  if (offerEnabled && safeQty >= minQty && discountVal > 0) {
    discount =
      discountType === 'per_ticket' ? discountVal * safeQty : discountVal;
    discount = Math.min(subtotal, discount);
  }

  const finalAmount = Math.max(0, subtotal - discount);
  return {
    unitPrice,
    subtotal,
    discount,
    finalAmount,
    offerApplied: discount > 0,
  };
}

export function getBookingStatusCategory(booking) {
  if (!booking) return 'pending';
  const s = String(booking.status || '').trim().toLowerCase();
  if (s.includes('reject') || s.includes('cancel')) return 'rejected';
  if (booking.isCollected || s.includes('collect')) return 'collected';
  if (s.includes('approv') || s.includes('confirm')) return 'approved';
  return 'pending';
}

export function isTokenCollected(booking, tokenNo) {
  if (!booking) return false;
  if (booking.isFullyCollected || booking.isCollected) return true;
  const raw = String(tokenNo || '').trim();
  const atIdx = raw.indexOf('@');
  const clean = (atIdx >= 0 ? raw.slice(0, atIdx) : raw).trim().toUpperCase();
  if (!clean) return false;
  return (booking.collectedTokens || []).some((t) => {
    const tAt = t.indexOf('@');
    const tClean = (tAt >= 0 ? t.slice(0, tAt) : t).trim().toUpperCase();
    return tClean === clean;
  });
}

export function formatInrCount(val) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(
    num
  );
}

export function isValidOptionalEmail(rawEmail) {
  const clean = String(rawEmail ?? '').trim();
  if (!clean) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

export function buildConcertTokenMailtoUrl(booking, explicitTokens = null) {
  const email = String(booking?.email || '').trim();
  if (!email) return '';

  const tokenList =
    Array.isArray(explicitTokens) && explicitTokens.length > 0
      ? explicitTokens
      : Array.isArray(booking?.tokens)
      ? booking.tokens
      : [];

  const tokensText = tokenList.length > 0 ? tokenList.join(', ') : 'Approved';
  const subject = `JPS Live Concert E-Token Confirmed (${tokensText}) — ${booking?.bookingId || ''}`.trim();
  const body = [
    `Namaskar ${booking?.buyerName || 'Guest'},`,
    '',
    `Your booking for Jateswar Pragati Sangha Presents: ${CONCERT_EVENT.title} (${CONCERT_EVENT.dateLabel}, ${CONCERT_EVENT.timeLabel}, ${CONCERT_EVENT.venue}) has been APPROVED!`,
    '',
    `Booking ID: ${booking?.bookingId || '—'}`,
    `Category & Qty: ${booking?.category || 'General'} x ${booking?.qty || 1}`,
    `Amount Paid: Rs. ${formatInrCount(booking?.amount || 0)}`,
    `Official E-Token No(s): ${tokensText}`,
    '',
    `Counter Pickup Instructions:`,
    `Show your Official E-Token (or download the QR PNG pass) at the JPS Club Counter to collect your reserved physical printed ticket. Valid for 1-time pickup only.`,
    '',
    `Download / View E-Token anytime: https://jpragatisangha.vercel.app/concert`,
    '',
    `Regards,`,
    `Jateswar Pragati Sangha`,
  ].join('\n');

  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}
