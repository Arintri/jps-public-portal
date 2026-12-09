import QRCode from 'qrcode';
import {
  CONCERT_ARTWORK,
  CONCERT_EVENT,
  formatInrCount,
} from './concertHelpers';
import {
  downloadBrandedPngCard,
  shareBrandedPngCard,
} from './whatsappCardShare';

const PASS_WIDTH = 960;
const PASS_HEIGHT = 560;
const BANNER_HEIGHT = 265;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadOptionalImage(src, timeoutMs = 2500) {
  return new Promise((resolve) => {
    try {
      if (typeof Image === 'undefined' || !src) {
        resolve(null);
        return;
      }
      const img = new Image();
      let done = false;
      const finish = (result) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        img.onload = null;
        img.onerror = null;
        resolve(result);
      };
      const timer = setTimeout(() => finish(null), timeoutMs);
      img.onload = () => finish(img.naturalWidth > 0 ? img : null);
      img.onerror = () => finish(null);
      img.src = src;
    } catch {
      resolve(null);
    }
  });
}

async function loadFirstAvailableImage(candidates = [], timeoutMs = 2500) {
  for (const src of candidates) {
    try {
      const img = await loadOptionalImage(src, timeoutMs);
      if (img) return img;
    } catch {
      // Continue trying fallback candidates
    }
  }
  return null;
}

function drawCroppedArtworkCover(ctx, img, srcFractionW, dx, dy, dw, dh) {
  const fullSrcW = img.naturalWidth * srcFractionW;
  const fullSrcH = img.naturalHeight;
  if (!fullSrcW || !fullSrcH) return;

  const targetAspect = dw / dh;
  const srcAspect = fullSrcW / fullSrcH;

  let sx = 0;
  let sy = 0;
  let sWidth = fullSrcW;
  let sHeight = fullSrcH;

  if (srcAspect > targetAspect) {
    sWidth = fullSrcH * targetAspect;
    sx = (fullSrcW - sWidth) * 0.25;
  } else {
    sHeight = fullSrcW / targetAspect;
    sy = (fullSrcH - sHeight) * 0.35;
  }

  ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
}

function truncateText(ctx, text, maxWidth) {
  const str = String(text || '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  let clipped = str;
  while (
    clipped.length > 1 &&
    ctx.measureText(`${clipped}...`).width > maxWidth
  ) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

/**
 * Generates an official 960x560px Collector-Style JPS Concert E-Token Pass (PNG)
 * backed by the official concert artwork banner (/tickets/general-500 or /tickets/vip-1000).
 */
export async function generateConcertTokenCanvas({
  tokenNo = 'ON-500-001',
  category = 'General',
  buyerName = 'Guest Buyer',
  mobile = '',
  bookingId = 'JPS-CONCERT',
  unitPrice,
  collected = false,
}) {
  const cleanToken = String(tokenNo || 'ON-500-001').trim();
  const isVip =
    String(category || '').toLowerCase().includes('vip') ||
    cleanToken.toUpperCase().includes('VIP');

  const resolvedPrice =
    Number(unitPrice) > 0 ? Number(unitPrice) : isVip ? 1000 : 500;
  const categoryLabel = isVip
    ? `VIP • ₹${formatInrCount(resolvedPrice)}`
    : `General • ₹${formatInrCount(resolvedPrice)}`;

  // 1. Generate QR Data URL safely first
  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(cleanToken, {
      width: 210,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  } catch (err) {
    console.error('Failed to generate E-Token QR code:', err);
    throw new Error(
      `Could not generate QR code for token ${cleanToken}: ${
        err?.message || 'Unknown error'
      }`
    );
  }

  // 2. Load banner artwork, club logo, and decoded QR image safely with fallbacks
  const artworkCandidates = isVip ? CONCERT_ARTWORK.vip : CONCERT_ARTWORK.general;
  const [bannerImg, logoImg, qrImg] = await Promise.all([
    loadFirstAvailableImage(artworkCandidates, 2800),
    loadOptionalImage('/club-logo.png', 1500),
    loadOptionalImage(qrDataUrl, 2000),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = PASS_WIDTH;
  canvas.height = PASS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  const bodyBgColor = isVip ? '#0c0a09' : '#081426';
  const accentGold = '#fbbf24';
  const brightGold = '#fde68a';
  const accentEmerald = '#10b981';
  const themeAccent = isVip ? accentGold : accentEmerald;

  // Base fill
  ctx.fillStyle = bodyBgColor;
  ctx.fillRect(0, 0, PASS_WIDTH, PASS_HEIGHT);

  // --- TOP HERO BANNER STRIP (960 x 265px) ---
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PASS_WIDTH, BANNER_HEIGHT);
  ctx.clip();

  if (bannerImg) {
    // Draw main left artwork (~76% width, skipping right printed stub)
    drawCroppedArtworkCover(ctx, bannerImg, 0.76, 0, 0, PASS_WIDTH, BANNER_HEIGHT);
  } else {
    // Graceful gradient fallback if artwork file is missing
    const fallbackGrad = ctx.createLinearGradient(0, 0, PASS_WIDTH, BANNER_HEIGHT);
    if (isVip) {
      fallbackGrad.addColorStop(0, '#09090b');
      fallbackGrad.addColorStop(0.5, '#451a03');
      fallbackGrad.addColorStop(1, '#1c1917');
    } else {
      fallbackGrad.addColorStop(0, '#064e3b');
      fallbackGrad.addColorStop(0.55, '#0f172a');
      fallbackGrad.addColorStop(1, '#042f2e');
    }
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(0, 0, PASS_WIDTH, BANNER_HEIGHT);

    ctx.fillStyle = brightGold;
    ctx.font = '900 30px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JATESWAR PRAGATI SANGHA PRESENTS', PASS_WIDTH / 2, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(
      'LIVE CONCERT — ANKITA BHATTACHARYA & TRAP BAND',
      PASS_WIDTH / 2,
      154
    );
  }

  // Subtle top dark gradient for badge legibility
  const topVignette = ctx.createLinearGradient(0, 0, 0, 95);
  topVignette.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  topVignette.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = topVignette;
  ctx.fillRect(0, 0, PASS_WIDTH, 95);

  // Smooth bottom dark-gradient vignette blending seamlessly into pass body
  const bottomVignette = ctx.createLinearGradient(
    0,
    BANNER_HEIGHT - 105,
    0,
    BANNER_HEIGHT
  );
  bottomVignette.addColorStop(0, isVip ? 'rgba(12, 10, 9, 0)' : 'rgba(8, 20, 38, 0)');
  bottomVignette.addColorStop(
    1,
    isVip ? 'rgba(12, 10, 9, 0.98)' : 'rgba(8, 20, 38, 0.98)'
  );
  ctx.fillStyle = bottomVignette;
  ctx.fillRect(0, BANNER_HEIGHT - 105, PASS_WIDTH, 105);
  ctx.restore();

  // Top-left Club Logo Crest
  const logoX = 24;
  const logoY = 20;
  const logoSize = 54;
  ctx.save();
  ctx.beginPath();
  ctx.arc(
    logoX + logoSize / 2,
    logoY + logoSize / 2,
    logoSize / 2,
    0,
    Math.PI * 2
  );
  ctx.closePath();
  ctx.fillStyle = accentGold;
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JPS', logoX + logoSize / 2, logoY + logoSize / 2);
  }
  ctx.restore();
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(
    logoX + logoSize / 2,
    logoY + logoSize / 2,
    logoSize / 2,
    0,
    Math.PI * 2
  );
  ctx.stroke();

  // Top-right Official Pill Badge
  const pillW = 310;
  const pillH = 34;
  const pillX = PASS_WIDTH - pillW - 24;
  const pillY = 24;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 17);
  ctx.fillStyle = isVip ? 'rgba(245, 158, 11, 0.95)' : 'rgba(16, 185, 129, 0.95)';
  ctx.fill();
  ctx.strokeStyle = isVip ? brightGold : '#a7f3d0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#020617';
  ctx.font = '900 12.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'OFFICIAL E-TOKEN • COUNTER PICKUP',
    pillX + pillW / 2,
    pillY + pillH / 2 + 0.5
  );

  // Subtle gold accent separator line at y = 265 + side notches
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(16, BANNER_HEIGHT);
  ctx.lineTo(PASS_WIDTH - 16, BANNER_HEIGHT);
  ctx.stroke();

  // --- BOTTOM PASS DETAILS & QR STUB (y = 265 .. 560) ---
  // Subtle glow inside pass body
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = themeAccent;
  ctx.beginPath();
  ctx.arc(170, 430, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Left Side: E-Token Badge + Category + Status
  const tokenBoxX = 28;
  const tokenBoxY = 282;
  drawRoundedRect(ctx, tokenBoxX, tokenBoxY, 275, 68, 12);
  ctx.fillStyle = isVip ? accentGold : '#f59e0b';
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#09090b';
  ctx.font = '800 10.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('E-TOKEN NO.', tokenBoxX + 14, tokenBoxY + 10);

  ctx.font = '900 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    truncateText(ctx, cleanToken, 248),
    tokenBoxX + 14,
    tokenBoxY + 26
  );

  // Category & Price Pill
  drawRoundedRect(ctx, 318, 282, 336, 31, 8);
  ctx.fillStyle = isVip ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.22)';
  ctx.fill();
  ctx.strokeStyle = themeAccent;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(`CATEGORY: ${categoryLabel.toUpperCase()}`, 332, 290);

  // Status Pill
  drawRoundedRect(ctx, 318, 319, 336, 31, 8);
  ctx.fillStyle = collected
    ? 'rgba(239, 68, 68, 0.24)'
    : 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = collected ? '#f87171' : 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = collected ? '#fecaca' : '#e2e8f0';
  ctx.font = '700 12px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    collected
      ? 'STATUS: PHYSICAL TICKET COLLECTED'
      : 'STATUS: READY FOR COUNTER PICKUP',
    332,
    328
  );

  // Buyer & Event Info Grid (Left Side, y: 364 .. 496)
  const drawFieldCard = (x, y, w, h, label, value) => {
    drawRoundedRect(ctx, x, y, w, h, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = brightGold;
    ctx.font = '700 10px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(label, x + 12, y + 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, value || '—', w - 24), x + 12, y + 25);
  };

  drawFieldCard(28, 364, 376, 54, 'PASS HOLDER NAME', String(buyerName || '—').toUpperCase());
  drawFieldCard(416, 364, 238, 54, 'MOBILE NUMBER', mobile || '—');
  drawFieldCard(28, 428, 238, 54, 'BOOKING ID', bookingId || '—');
  drawFieldCard(
    278,
    428,
    376,
    54,
    'EVENT DATE • TIME • VENUE',
    `${CONCERT_EVENT.dateLabel} • ${CONCERT_EVENT.timeLabel} • ${CONCERT_EVENT.venue}`
  );

  // Dashed vertical QR stub divider
  const stubDividerX = 678;
  ctx.save();
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(stubDividerX, 280);
  ctx.lineTo(stubDividerX, 502);
  ctx.stroke();
  ctx.restore();

  // Right Side QR Stub
  const qrCenterX = 816;
  const qrSize = 178;
  const qrBoxX = qrCenterX - qrSize / 2;
  const qrBoxY = 282;

  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrSize, qrSize, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 3;
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, qrBoxX + 9, qrBoxY + 9, qrSize - 18, qrSize - 18);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = brightGold;
  ctx.font = '800 12px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('SCAN AT CLUB COUNTER', qrCenterX, 469);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(truncateText(ctx, cleanToken, 210), qrCenterX, 487);

  // Bottom Instruction Bar (y = 514 .. 560)
  ctx.fillStyle = isVip
    ? 'rgba(245, 158, 11, 0.16)'
    : 'rgba(16, 185, 129, 0.16)';
  ctx.fillRect(0, 514, PASS_WIDTH, PASS_HEIGHT - 514);

  ctx.strokeStyle = isVip
    ? 'rgba(251, 191, 36, 0.45)'
    : 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 514);
  ctx.lineTo(PASS_WIDTH, 514);
  ctx.stroke();

  ctx.fillStyle = isVip ? brightGold : '#a7f3d0';
  ctx.font = '700 12.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'Show this Official E-Token at the JPS Club Counter to collect your physical printed ticket. Valid for 1-time pickup only.',
    PASS_WIDTH / 2,
    537
  );

  // Outer frame border & perforated side notches at y = BANNER_HEIGHT
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 2, 2, PASS_WIDTH - 4, PASS_HEIGHT - 4, 18);
  ctx.stroke();

  const drawSideNotch = (nx) => {
    ctx.save();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(nx, BANNER_HEIGHT, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accentGold;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  };
  drawSideNotch(2);
  drawSideNotch(PASS_WIDTH - 2);

  return canvas;
}

export async function generateConcertTokenPng(params) {
  const canvas = await generateConcertTokenCanvas(params);
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Could not export E-Token PNG blob.'));
    }, 'image/png');
  });
  const safeToken = String(params?.tokenNo || 'ETOKEN').replace(
    /[^a-zA-Z0-9_-]+/g,
    '_'
  );
  const filename = `JPS_Concert_EToken_${safeToken}.png`;
  return { canvas, dataUrl, blob, filename };
}

export async function downloadConcertTokenPng(params) {
  const { canvas, filename } = await generateConcertTokenPng(params);
  return downloadBrandedPngCard({
    elementOrCanvas: canvas,
    filename,
  });
}

export async function shareConcertTokenWhatsApp({
  tokenNo,
  category,
  buyerName,
  mobile,
  bookingId,
  unitPrice,
  collected,
  onToast,
}) {
  const { canvas, filename } = await generateConcertTokenPng({
    tokenNo,
    category,
    buyerName,
    mobile,
    bookingId,
    unitPrice,
    collected,
  });

  const caption = [
    `*JATESWAR PRAGATI SANGHA — OFFICIAL CONCERT E-TOKEN*`,
    `Event: Live Concert — Ankita Bhattacharya & Trap Band (05/01/2027, 8 PM, Jateswar)`,
    `E-Token No.: *${tokenNo}*`,
    `Category: *${category}*`,
    `Holder: ${buyerName}`,
    `Booking ID: ${bookingId}`,
    `Show this Official E-Token at the JPS Club Counter to collect your physical printed ticket.`,
  ].join('\n');

  return shareBrandedPngCard({
    elementOrCanvas: canvas,
    filename,
    title: `JPS Concert E-Token ${tokenNo}`,
    caption,
    phone: mobile,
    onToast,
  });
}
