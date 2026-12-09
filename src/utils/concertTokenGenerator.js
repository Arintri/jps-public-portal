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
const PASS_HEIGHT = 725;
const BANNER_HEIGHT = 430;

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

/**
 * Draws a source image region into a destination rect with object-fit: cover
 * math, strictly preserving aspect ratio (never stretches).
 */
export function drawImageCover(
  ctx,
  img,
  srcRect,
  destRect,
  alignX = 0.5,
  alignY = 0.35
) {
  const sxBase = srcRect?.x ?? 0;
  const syBase = srcRect?.y ?? 0;
  const swBase = srcRect?.w ?? img.naturalWidth;
  const shBase = srcRect?.h ?? img.naturalHeight;
  if (!swBase || !shBase || !destRect.w || !destRect.h) return;

  const srcAspect = swBase / shBase;
  const destAspect = destRect.w / destRect.h;

  let sx = sxBase;
  let sy = syBase;
  let sw = swBase;
  let sh = shBase;

  if (srcAspect > destAspect) {
    sw = shBase * destAspect;
    sx = sxBase + (swBase - sw) * alignX;
  } else {
    sh = swBase / destAspect;
    sy = syBase + (shBase - sh) * alignY;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    img,
    sx,
    sy,
    sw,
    sh,
    destRect.x,
    destRect.y,
    destRect.w,
    destRect.h
  );
  ctx.restore();
}

/**
 * Draws a source image region into a destination rect with object-fit: contain
 * math, strictly preserving aspect ratio with zero clipping or stretching.
 */
export function drawImageContain(ctx, img, srcRect, destRect) {
  const sx = srcRect?.x ?? 0;
  const sy = srcRect?.y ?? 0;
  const sw = srcRect?.w ?? img.naturalWidth;
  const sh = srcRect?.h ?? img.naturalHeight;
  if (!sw || !sh || !destRect.w || !destRect.h) return;

  const scale = Math.min(destRect.w / sw, destRect.h / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;
  const dx = destRect.x + (destRect.w - drawW) / 2;
  const dy = destRect.y + (destRect.h - drawH) / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);
  ctx.restore();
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
 * Generates an official 960x725px Collector-Style JPS Concert E-Token Pass (PNG)
 * preserving natural aspect ratios of the concert artwork and club logo.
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

  // 1. Generate QR Data URL safely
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

  // --- TOP HERO BANNER STRIP (960 x 430px) ---
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PASS_WIDTH, BANNER_HEIGHT);
  ctx.clip();

  // Stage backdrop gradient for top hero strip
  const stageGrad = ctx.createLinearGradient(0, 0, PASS_WIDTH, BANNER_HEIGHT);
  if (isVip) {
    stageGrad.addColorStop(0, '#09090b');
    stageGrad.addColorStop(0.6, '#271206');
    stageGrad.addColorStop(1, '#0c0a09');
  } else {
    stageGrad.addColorStop(0, '#041f1c');
    stageGrad.addColorStop(0.6, '#0b132b');
    stageGrad.addColorStop(1, '#081426');
  }
  ctx.fillStyle = stageGrad;
  ctx.fillRect(0, 0, PASS_WIDTH, BANNER_HEIGHT);

  if (bannerImg) {
    // Left main poster region (~74.5% VIP / ~72.5% General, skipping right printed ticket stub)
    const srcFraction = isVip ? 0.745 : 0.725;
    const posterSrcRect = {
      x: 0,
      y: 0,
      w: Math.round(bannerImg.naturalWidth * srcFraction),
      h: bannerImg.naturalHeight,
    };

    // Subtle zoomed ambient backdrop behind the stage
    ctx.save();
    ctx.globalAlpha = 0.2;
    drawImageCover(
      ctx,
      bannerImg,
      posterSrcRect,
      { x: 0, y: 0, w: PASS_WIDTH, h: BANNER_HEIGHT },
      0.5,
      0.35
    );
    ctx.restore();

    // Dark vignette over ambient background
    const rightFade = ctx.createLinearGradient(540, 0, PASS_WIDTH, 0);
    rightFade.addColorStop(0, 'rgba(8, 20, 38, 0.15)');
    rightFade.addColorStop(
      1,
      isVip ? 'rgba(12, 10, 9, 0.96)' : 'rgba(8, 20, 38, 0.96)'
    );
    ctx.fillStyle = rightFade;
    ctx.fillRect(0, 0, PASS_WIDTH, BANNER_HEIGHT);

    // Draw primary artwork with strict aspect ratio (contain) on left showcase (0..695)
    // Zero stretching, zero clipped heads or concert titles
    const posterDestRect = {
      x: 16,
      y: 14,
      w: 682,
      h: BANNER_HEIGHT - 28,
    };
    drawImageContain(ctx, bannerImg, posterSrcRect, posterDestRect);
  } else {
    // Graceful text fallback if artwork file is missing
    ctx.fillStyle = brightGold;
    ctx.font = '900 24px Inter, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JATESWAR PRAGATI SANGHA PRESENTS', 355, 185);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillText('LIVE CONCERT — ANKITA BHATTACHARYA & TRAP BAND', 355, 232);
  }

  // Bottom vignette blending smoothly into pass body
  const bottomVignette = ctx.createLinearGradient(
    0,
    BANNER_HEIGHT - 36,
    0,
    BANNER_HEIGHT
  );
  bottomVignette.addColorStop(0, isVip ? 'rgba(12, 10, 9, 0)' : 'rgba(8, 20, 38, 0)');
  bottomVignette.addColorStop(
    1,
    isVip ? 'rgba(12, 10, 9, 0.95)' : 'rgba(8, 20, 38, 0.95)'
  );
  ctx.fillStyle = bottomVignette;
  ctx.fillRect(0, BANNER_HEIGHT - 36, PASS_WIDTH, 36);
  ctx.restore();

  // --- RIGHT BRANDING COLUMN INSIDE TOP HERO STRIP (x: 712 .. 944) ---
  const brandCenterX = 828;

  // Club Logo Crest (contained with 1:1 preserved aspect ratio)
  const logoSize = 78;
  const logoX = brandCenterX - logoSize / 2;
  const logoY = 30;
  ctx.save();
  ctx.beginPath();
  ctx.arc(brandCenterX, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    drawImageContain(
      ctx,
      logoImg,
      { x: 0, y: 0, w: logoImg.naturalWidth, h: logoImg.naturalHeight },
      { x: logoX + 2, y: logoY + 2, w: logoSize - 4, h: logoSize - 4 }
    );
  } else {
    ctx.fillStyle = accentGold;
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JPS', brandCenterX, logoY + logoSize / 2);
  }
  ctx.restore();
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(brandCenterX, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('JATESWAR PRAGATI', brandCenterX, 124);
  ctx.fillText('SANGHA', brandCenterX, 145);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = '600 10.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('Estd. 1952 • Regd. S/IL/6804', brandCenterX, 170);

  // Official E-Token Badge
  const badgeW = 216;
  const badgeH = 44;
  const badgeX = brandCenterX - badgeW / 2;
  const badgeY = 202;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 12);
  ctx.fillStyle = isVip ? 'rgba(245, 158, 11, 0.96)' : 'rgba(16, 185, 129, 0.96)';
  ctx.fill();
  ctx.strokeStyle = isVip ? brightGold : '#a7f3d0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#020617';
  ctx.font = '900 12.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('OFFICIAL E-TOKEN', brandCenterX, badgeY + 8);
  ctx.font = '800 10.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('COUNTER PICKUP PASS', brandCenterX, badgeY + 25);

  // Event Quick Box on Right Column
  drawRoundedRect(ctx, badgeX, 266, badgeW, 134, 12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = brightGold;
  ctx.font = '800 10.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('74TH ANNUAL CONCERT', brandCenterX, 280);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(CONCERT_EVENT.dateLabel, brandCenterX, 304);
  ctx.font = '700 12.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(CONCERT_EVENT.timeLabel, brandCenterX, 326);
  ctx.fillText(`Venue: ${CONCERT_EVENT.venue}`, brandCenterX, 348);

  ctx.fillStyle = themeAccent;
  ctx.font = '800 12px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(categoryLabel.toUpperCase(), brandCenterX, 374);

  // Subtle gold accent separator line at y = BANNER_HEIGHT
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(16, BANNER_HEIGHT);
  ctx.lineTo(PASS_WIDTH - 16, BANNER_HEIGHT);
  ctx.stroke();

  // --- BOTTOM PASS DETAILS & QR STUB (y = 430 .. 725) ---
  const bodyTop = BANNER_HEIGHT;

  // Left Side: E-Token Badge + Category + Status
  const tokenBoxX = 28;
  const tokenBoxY = bodyTop + 18;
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
  drawRoundedRect(ctx, 318, tokenBoxY, 336, 31, 8);
  ctx.fillStyle = isVip ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.22)';
  ctx.fill();
  ctx.strokeStyle = themeAccent;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(`CATEGORY: ${categoryLabel.toUpperCase()}`, 332, tokenBoxY + 8);

  // Status Pill
  drawRoundedRect(ctx, 318, tokenBoxY + 37, 336, 31, 8);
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
    tokenBoxY + 46
  );

  // Buyer & Event Info Grid (Left Side)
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

  drawFieldCard(
    28,
    bodyTop + 100,
    376,
    54,
    'PASS HOLDER NAME',
    String(buyerName || '—').toUpperCase()
  );
  drawFieldCard(416, bodyTop + 100, 238, 54, 'MOBILE NUMBER', mobile || '—');
  drawFieldCard(28, bodyTop + 164, 238, 54, 'BOOKING ID', bookingId || '—');
  drawFieldCard(
    278,
    bodyTop + 164,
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
  ctx.moveTo(stubDividerX, bodyTop + 16);
  ctx.lineTo(stubDividerX, PASS_HEIGHT - 56);
  ctx.stroke();
  ctx.restore();

  // Right Side QR Stub
  const qrCenterX = 816;
  const qrSize = 178;
  const qrBoxX = qrCenterX - qrSize / 2;
  const qrBoxY = bodyTop + 18;

  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrSize, qrSize, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = accentGold;
  ctx.lineWidth = 3;
  ctx.stroke();

  if (qrImg) {
    drawImageContain(
      ctx,
      qrImg,
      { x: 0, y: 0, w: qrImg.naturalWidth, h: qrImg.naturalHeight },
      { x: qrBoxX + 9, y: qrBoxY + 9, w: qrSize - 18, h: qrSize - 18 }
    );
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = brightGold;
  ctx.font = '800 12px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText('SCAN AT CLUB COUNTER', qrCenterX, qrBoxY + qrSize + 8);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    truncateText(ctx, cleanToken, 210),
    qrCenterX,
    qrBoxY + qrSize + 26
  );

  // Bottom Instruction Bar (y = 679 .. 725)
  const footerTop = PASS_HEIGHT - 46;
  ctx.fillStyle = isVip
    ? 'rgba(245, 158, 11, 0.16)'
    : 'rgba(16, 185, 129, 0.16)';
  ctx.fillRect(0, footerTop, PASS_WIDTH, 46);

  ctx.strokeStyle = isVip
    ? 'rgba(251, 191, 36, 0.45)'
    : 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, footerTop);
  ctx.lineTo(PASS_WIDTH, footerTop);
  ctx.stroke();

  ctx.fillStyle = isVip ? brightGold : '#a7f3d0';
  ctx.font = '700 12.5px Inter, system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'Show this Official E-Token at the JPS Club Counter to collect your physical printed ticket. Valid for 1-time pickup only.',
    PASS_WIDTH / 2,
    footerTop + 23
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
  allTokens,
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

  const tokenSummary =
    Array.isArray(allTokens) && allTokens.length > 1
      ? allTokens.join(', ')
      : tokenNo;

  const caption = [
    `*JATESWAR PRAGATI SANGHA — OFFICIAL CONCERT E-TOKEN*`,
    `Event: Live Concert — Ankita Bhattacharya & Trap Band (05/01/2027, 8 PM, Jateswar)`,
    `E-Token No(s): *${tokenSummary}*`,
    `Category: *${category}*`,
    `Holder: ${buyerName}`,
    `Booking ID: ${bookingId}`,
    `Counter Pickup: Show this Official E-Token at the JPS Club Counter to collect your physical printed ticket (1-time pickup only).`,
    `View / Download anytime: https://jpragatisangha.vercel.app/concert`,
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
